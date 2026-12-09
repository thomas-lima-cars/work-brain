# -*- coding: utf-8 -*-
"""Gera o SDK da Campanha de Audiencia Cars2You.

    Rodar / agenda -> Montar Consultas -> MCP Consultas -> Montar Painel -> Virar Arquivo -> Subir no SharePoint

    node _aplica-modelo.js && for f in montar-consultas.js montar-painel.js virar-arquivo.js; do node _enxuga.js $f; done
    node prova-local.js && python build_wf.py

Adaptado do build_wf.py do Evento exclusivo C6. O Montar Painel enxuto cabe
num no so (< 56 KB, o teto da API), entao sao tres nos Code e nao cinco.
Gera o .wf.ts inteiro e o ESQUELETO (nos Code com um marcador: cria-se o
esqueleto e cada no entra num update_workflow). Agenda: de hora em hora, das
9h as 18h (escolha do Thomas, 07/12); o fim mora no Montar Consultas (TRAVA).
NADA vai ao n8n sem o ok final do Thomas.
"""

import os

AQUI = os.path.dirname(os.path.abspath(__file__))


def js(nome):
    caminho = os.path.join(AQUI, "n8n", nome)
    with open(caminho, encoding="utf-8") as f:
        fonte = f.read()
    for proibido, porque in ((chr(92), "barra invertida"), ("`", "crase"), ("${", "${")):
        assert proibido not in fonte, nome + " tem " + porque + " -- quebraria o literal"
    return "`" + fonte + "`"


MARCA = "`return [{ json: { marcador: true } }];`"
CODE = [  # (var, nome do no, arquivo em n8n/, x)
    ("consultas", "Montar Consultas", "montar-consultas.js", 224),
    ("painel", "Montar Painel", "montar-painel.js", 672),
    ("arquivo", "Virar Arquivo", "virar-arquivo.js", 896),
]

MCP_CRED = ("MCP Cars2You Readonly - BD SQL", "Cc8CxzVDwvA3EysZ")
SP_CRED = ("Microsoft SharePoint Conta PowerBI/Automações", "AOTm9J6pFcF0DS6g")
DRIVE = "b!WIoPIE-Ra0WlwvYnLSod44VOGNL5_GRNoDqrqsWDT53xop-CS7vvT4Ura4LiRKaM"
SP_BASE = "https://automakers.sharepoint.com/sites/N8N/_api/v2.0/drives/" + DRIVE + "/root:/"
# o projeto Cars2You, onde moram os outros paineis da casa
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

/* a agenda (Thomas, 07/12: "n8n de hora em hora"): das 9h as 18h, como os
   outros paineis; o fim da campanha mora no Montar Consultas (TRAVA) */
const agenda = trigger({{
  type: 'n8n-nodes-base.scheduleTrigger',
  version: 1.3,
  config: {{
    name: 'De hora em hora, 9h às 18h',
    position: [0, -208],
    parameters: {{ rule: {{ interval: [{{ field: 'cronExpression', expression: '0 9-18 * * *' }}] }} }}
  }}
}});

{no_code('consultas', 'Montar Consultas', 224, cod['consultas'])}

const mcp = node({{
  type: '@n8n/n8n-nodes-langchain.mcpClient',
  version: 1.1,
  config: {{
    name: 'MCP Consultas',
    position: [448, 0],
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

{no_code('painel', 'Montar Painel', 672, cod['painel'])}

{no_code('arquivo', 'Virar Arquivo', 896, cod['arquivo'])}

const subir = node({{
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {{
    name: 'Subir no SharePoint',
    position: [1120, 0],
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

export default workflow('campanha-audiencia-cars2you', 'Campanha de Audiência Cars2You')
  .add(rodar)
  .to(consultas)
  .to(mcp)
  .to(painel)
  .to(arquivo)
  .to(subir)
  .add(agenda)
  .to(consultas);
"""



code = monta(False)
esq = monta(True)
destino = os.path.join(AQUI, "campanha-audiencia-cars2you.wf.ts")
with open(destino, "w", encoding="utf-8", newline=chr(10)) as f:
    f.write(code)
with open(os.path.join(AQUI, "campanha-audiencia-cars2you.esqueleto.wf.ts"), "w", encoding="utf-8", newline=chr(10)) as f:
    f.write(esq)

print("gerado: campanha-audiencia-cars2you.wf.ts", len(code), "bytes · esqueleto", len(esq), "bytes")
assert esq.count(MARCA) == 3 and code.count(MARCA) == 0
assert code.count("mcpClient") == 1, "esperado 1 no MCP"
assert code.count("n8n-nodes-base.code") == 3, "esperados 3 nos Code"
assert "dataTable" not in code, "sem tabela de dados"
assert code.count("scheduleTrigger") == 1 and "'0 9-18 * * *'" in code, "a agenda: de hora em hora, 9h as 18h (Thomas, 07/12)"
assert "gmail" not in code.lower() and "microsoftOutlook" not in code, "sem e-mail"
print("checagens: 7 nos, 1 MCP, nenhuma tabela de dados, agenda 9h-18h de hora em hora, sem e-mail")
