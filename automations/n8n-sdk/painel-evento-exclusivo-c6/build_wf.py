# -*- coding: utf-8 -*-
"""Gera o SDK do Evento exclusivo C6.

    Rodar -> Pecas do Tema -> Pecas da Pagina -> Montar Consultas -> MCP Consultas
          -> Montar Painel -> Virar Arquivo -> Subir no SharePoint

    node _aplica-modelo.js && for f in montar-consultas.js montar-painel.js virar-arquivo.js; do node _enxuga.js $f; done
    node prova-local.js && node _divide.js && node prova-divide.js
    python build_wf.py

02/12: para ir ao n8n o Montar Painel vai dividido em tres nos (_divide.js,
n8n/divididos/), como na Rotina Fenauto: a API nao leva os ~98 KB do no
inteiro. Gera o .wf.ts inteiro (referencia) e o ESQUELETO, com os cinco nos
Code num marcador: cria-se o esqueleto e cada no entra num update_workflow.
Conferencia: python _confere_n8n.py <dump do get_workflow_details>.

Adaptado do build_wf.py do Painel de Eventos C6 (26/10): sem Ler
Representantes e sem Ler Nomes -- este painel nao tem representante, entao
nao le tabela de dados nenhuma. O resto e o mesmo: mesmo MCP, mesma conta do
SharePoint, gatilho manual.

O codigo dos nos sai de n8n/*.js (a versao enxuta, sem comentario de bloco) e
entra como LITERAL DE TEMPLATE, cru e legivel -- nao como string JSON
escapada. Cru, so tres coisas quebrariam o literal, e as tres sao barradas aqui.
Depois de sincronizar: python _confere_transcricao.py <dump>.
"""
import os

AQUI = os.path.dirname(os.path.abspath(__file__))


def js(nome):
    caminho = os.path.join(AQUI, "n8n", "divididos", nome)
    with open(caminho, encoding="utf-8") as f:
        fonte = f.read()
    for proibido, porque in ((chr(92), "barra invertida"), ("`", "crase"), ("${", "${")):
        assert proibido not in fonte, nome + " tem " + porque + " -- quebraria o literal"
    return "`" + fonte + "`"


MARCA = "`return [{ json: { marcador: true } }];`"
CODE = [  # (var, nome do no, arquivo em n8n/divididos, x)
    ("tema", "Peças do Tema", "pecas-tema.js", 224),
    ("pagina", "Peças da Página", "pecas-pagina.js", 448),
    ("consultas", "Montar Consultas", "montar-consultas.js", 672),
    ("painel", "Montar Painel", "montar-painel.js", 1120),
    ("arquivo", "Virar Arquivo", "virar-arquivo.js", 1344),
]

MCP_CRED = ("MCP Cars2You Readonly - BD SQL", "Cc8CxzVDwvA3EysZ")
SP_CRED = ("Microsoft SharePoint Conta PowerBI/Automações", "AOTm9J6pFcF0DS6g")
DRIVE = "b!WIoPIE-Ra0WlwvYnLSod44VOGNL5_GRNoDqrqsWDT53xop-CS7vvT4Ura4LiRKaM"
SP_BASE = "https://automakers.sharepoint.com/sites/N8N/_api/v2.0/drives/" + DRIVE + "/root:/"
# o mesmo projeto do painel do C6 (Cars2You). Sem tabela de dados, nada obriga
# a ficar nele -- ficou para os dois paineis irmaos morarem juntos.
PROJETO = "yAo7DiqDfz6XfXyv"


def no_code(var, nome, x, code):
    return f"""const {var} = node({{
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {{
    name: '{nome}',
    position: [{x}, 0],
    parameters: {{ mode: 'runOnceForAllItems', language: 'javaScript', jsCode: {code} }}
  }}
}});"""


def monta(esqueleto):
    cod = {v: (MARCA if esqueleto else js(arq)) for v, _, arq, _ in CODE}
    return f"""import {{ workflow, node, trigger, newCredential, expr }} from '@n8n/workflow-sdk';

const rodar = trigger({{
  type: 'n8n-nodes-base.manualTrigger',
  version: 1,
  config: {{ name: 'Rodar', position: [0, 0] }}
}});

/* a agenda (Thomas, 02/12: "de hora em hora das 9h as 18h ate o fim do
   ultimo evento"): o corte do fim mora no Montar Consultas (FIM_ULTIMO) */
const agenda = trigger({{
  type: 'n8n-nodes-base.scheduleTrigger',
  version: 1.3,
  config: {{
    name: 'De hora em hora, 9h às 18h',
    position: [0, -208],
    parameters: {{ rule: {{ interval: [{{ field: 'cronExpression', expression: '0 9-18 * * *' }}] }} }}
  }}
}});

{no_code('tema', 'Peças do Tema', 224, cod['tema'])}

{no_code('pagina', 'Peças da Página', 448, cod['pagina'])}

{no_code('consultas', 'Montar Consultas', 672, cod['consultas'])}

const mcp = node({{
  type: '@n8n/n8n-nodes-langchain.mcpClient',
  version: 1.1,
  config: {{
    name: 'MCP Consultas',
    position: [896, 0],
    parameters: {{
      serverTransport: 'sse',
      endpointUrl: 'https://mcp-cars2you-readonly.cars2you.com.br/sse',
      authentication: 'bearerAuth',
      tool: {{ __rl: true, mode: 'id', value: 'run_query', cachedResultName: 'run_query' }},
      inputMode: 'json',
      jsonInput: expr('{{{{ JSON.stringify({{ sql: $json.sql, database: $json.database }}) }}}}'),
      options: {{ timeout: 60000 }}
    }},
    credentials: {{ httpBearerAuth: newCredential('{MCP_CRED[0]}', '{MCP_CRED[1]}') }}
  }}
}});

{no_code('painel', 'Montar Painel', 1120, cod['painel'])}

{no_code('arquivo', 'Virar Arquivo', 1344, cod['arquivo'])}

const subir = node({{
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {{
    name: 'Subir no SharePoint',
    position: [1568, 0],
    parameters: {{
      method: 'PUT',
      url: expr('{{{{ "{SP_BASE}" + $json.caminho + ":/content" }}}}'),
      authentication: 'predefinedCredentialType',
      nodeCredentialType: 'microsoftSharePointOAuth2Api',
      sendBody: true,
      contentType: 'binaryData',
      inputDataFieldName: 'data',
      options: {{ timeout: 180000 }}
    }},
    credentials: {{ microsoftSharePointOAuth2Api: newCredential('{SP_CRED[0]}', '{SP_CRED[1]}') }}
  }}
}});

export default workflow('evento-exclusivo-c6', 'Campanha Pós Black Friday')
  .add(rodar)
  .to(tema)
  .to(pagina)
  .to(consultas)
  .to(mcp)
  .to(painel)
  .to(arquivo)
  .to(subir)
  .add(agenda)
  .to(tema);
"""



code = monta(False)
esq = monta(True)
destino = os.path.join(AQUI, "evento-exclusivo-c6.wf.ts")
with open(destino, "w", encoding="utf-8", newline=chr(10)) as f:
    f.write(code)
with open(os.path.join(AQUI, "evento-exclusivo-c6.esqueleto.wf.ts"), "w", encoding="utf-8", newline=chr(10)) as f:
    f.write(esq)

print("gerado: evento-exclusivo-c6.wf.ts", len(code), "bytes · esqueleto", len(esq), "bytes")
assert esq.count(MARCA) == 5 and code.count(MARCA) == 0
assert code.count("mcpClient") == 1, "esperado 1 no MCP"
assert code.count("n8n-nodes-base.code") == 5, "esperados 5 nos Code"
assert "dataTable" not in code, "sem tabela de dados: este painel nao tem representante"
assert "Ler Representantes" not in code and "Ler Nomes" not in code, "sem os nos do representante"
assert code.count("scheduleTrigger") == 1 and "'0 9-18 * * *'" in code, "a agenda: de hora em hora, 9h as 18h (ok do Thomas, 02/12)"
assert "gmail" not in code.lower() and "microsoftOutlook" not in code, "sem e-mail"
print("checagens: 9 nos, 1 MCP, nenhuma tabela de dados, agenda 9h-18h de hora em hora, sem e-mail")
