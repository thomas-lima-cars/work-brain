# -*- coding: utf-8 -*-
"""Gera o SDK do Painel de Resultados (desde 16/12, so o banco; antes, os e-mails dos comitentes).

  Agenda (de hora em hora, 9h-18h) / Rodar
    -> Montar Consultas -> MCP Consultas -> Ler Carteira
    -> Cruzar Resultados -> Ler Status Manual -> Pecas do Tema -> Montar Painel -> Virar Arquivo -> Subir no SharePoint

    node _aplica-modelo.js && node _prepara-n8n.js && node prova-local.js
    python build_wf.py            -> .wf.ts com __STATUS_URL__ e __STATUS_LEITURA__ (vai ao git)
    python build_wf.py --envio    -> painel-resultados.envio.wf.ts e n8n/montar-painel.envio.js (fora do
                                     git) com URL= e LEITURA= de ~/.status-pagamento-n8n.env

Decisoes:
- 16/12 (Thomas: "olhar somente para o banco, nao vamos precisar das planilhas
  dos e-mails"): sai o gatilho do Outlook, os dois Extract, o acumulado e os nos
  de resposta. A aprovacao, o pagamento e o cancelamento vem do banco.
- Agenda de hora em hora, 9h-18h: a aprovacao e o pagamento andam durante o dia.
- Ler Carteira com executeOnce: o MCP devolve 13 itens (eventos + 12 partes) e
  no de leitura roda uma vez por item.
- A versao que lia os e-mails (19 nos) esta em _versao-email-15-12/.
- 17/12 (Thomas: "fechou", depois do teste do status manual): Ler Status Manual le a Data Table
  "Status Pagamento Manual" (o que foi lancado a mao no painel, por placa). executeOnce, sempre sai um
  item e, se a tabela falhar, o painel segue com o banco (onError continueRegularOutput).

O codigo dos nos sai de n8n/*.js (enxuto, sem comentario) como LITERAL DE
TEMPLATE. Sai tambem o ESQUELETO (nos Code com um marcador): cria-se o
esqueleto e cada no entra num update_workflow, abaixo de 56 KB por chamada.
NADA vai ao n8n sem o ok final do Thomas.
"""

import os
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))


ENVIO = "--envio" in sys.argv


def chaves():
    arq = os.path.join(os.path.expanduser("~"), ".status-pagamento-n8n.env")
    v = {}
    with open(arq, encoding="utf-8") as f:
        for linha in f:
            if "=" in linha:
                k, _, x = linha.strip().partition("=")
                v[k.strip()] = x.strip()
    assert v.get("URL") and v.get("LEITURA"), "faltou URL= ou LEITURA= em " + arq
    return {"__STATUS_URL__": v["URL"], "__STATUS_LEITURA__": v["LEITURA"]}


def js(nome):
    caminho = os.path.join(AQUI, "n8n", nome)
    with open(caminho, encoding="utf-8") as f:
        fonte = f.read()
    if ENVIO and nome == "montar-painel.js":
        for k, x in chaves().items():
            assert fonte.count(k) == 1, nome + " sem o marcador " + k
            fonte = fonte.replace(k, x)
        with open(os.path.join(AQUI, "n8n", "montar-painel.envio.js"), "w", encoding="utf-8", newline=chr(10)) as f:
            f.write(fonte)
    for proibido, porque in ((chr(92), "barra invertida"), ("`", "crase"), ("${", "${")):
        assert proibido not in fonte, nome + " tem " + porque + " -- quebraria o literal"
    return "`" + fonte + "`"


MARCA = "`return [{ json: { marcador: true } }];`"
CODE = [  # (var, nome do no, arquivo em n8n/, x, y)
    ("consultas", "Montar Consultas", "montar-consultas.js", 224, 0),
    ("cruzar", "Cruzar Resultados", "cruzar-resultados.js", 896, 0),
    ("tema", "Peças do Tema", "pecas-tema.js", 1344, 0),
    ("painel", "Montar Painel", "montar-painel.js", 1568, 0),
    ("arquivo", "Virar Arquivo", "virar-arquivo.js", 1792, 0),
]

MCP_CRED = ("MCP Cars2You Readonly - BD SQL", "Cc8CxzVDwvA3EysZ")
SP_CRED = ("Microsoft SharePoint Conta PowerBI/Automações", "AOTm9J6pFcF0DS6g")
DRIVE = "b!WIoPIE-Ra0WlwvYnLSod44VOGNL5_GRNoDqrqsWDT53xop-CS7vvT4Ura4LiRKaM"
SP_BASE = "https://automakers.sharepoint.com/sites/N8N/_api/v2.0/drives/" + DRIVE + "/root:/"
CARTEIRA = SP_BASE + "Radar%20de%20Estoque/_dados/carteira-comercial.json:/content"
# o projeto Cars2You, onde moram os outros paineis da casa
PROJETO = "yAo7DiqDfz6XfXyv"
# Data Table "Status Pagamento Manual" (status-manual/), o id nao e chave
TABELA_STATUS = "WpYmLg5WycbXx6Nk"


def no_code(var, nome, x, y, code):
    return f"""const {var} = node({{
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {{
    name: '{nome}',
    position: [{x}, {y}],
    parameters: {{ mode: 'runOnceForAllItems', language: 'javaScript', jsCode: {code} }}
  }}
}});"""


def http(var, nome, x, y, metodo, url, extra, opcoes, executa_uma=False, erro_segue=False):
    linhas = [f"name: '{nome}'", f"position: [{x}, {y}]"]
    if erro_segue:
        linhas.append("onError: 'continueRegularOutput'")
    if executa_uma:
        linhas.append("executeOnce: true")
    cfg = ",\n    ".join(linhas)
    return f"""const {var} = node({{
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {{
    {cfg},
    parameters: {{
      method: '{metodo}',
      url: {url},
      authentication: 'predefinedCredentialType',
      nodeCredentialType: 'microsoftSharePointOAuth2Api',{extra}
      options: {opcoes}
    }},
    credentials: {{ microsoftSharePointOAuth2Api: newCredential('{SP_CRED[0]}', '{SP_CRED[1]}') }}
  }}
}});"""


SUBIR_BINARIO = """
      sendBody: true,
      contentType: 'binaryData',
      inputDataFieldName: 'data',"""
URL_CAMINHO = "expr('{{ " + chr(34) + SP_BASE + chr(34) + " + $json.caminho + " + chr(34) + ":/content" + chr(34) + " }}')"
JSON_60 = "{ timeout: 60000, response: { response: { responseFormat: 'json' } } }"


def monta(esqueleto):
    cod = {v: (MARCA if esqueleto else js(arq)) for v, _, arq, _, _ in CODE}
    nos = {v: no_code(v, nome, x, y, cod[v]) for v, nome, _, x, y in CODE}
    return f"""import {{ workflow, node, trigger, newCredential, expr }} from '@n8n/workflow-sdk';

/* o painel refeito de hora em hora: a aprovação e o pagamento andam durante o dia */
const agenda = trigger({{
  type: 'n8n-nodes-base.scheduleTrigger',
  version: 1.3,
  config: {{
    name: 'De hora em hora, 9h às 18h',
    position: [0, 0],
    parameters: {{ rule: {{ interval: [{{ field: 'cronExpression', expression: '0 9-18 * * *' }}] }} }}
  }}
}});

const rodar = trigger({{
  type: 'n8n-nodes-base.manualTrigger',
  version: 1,
  config: {{ name: 'Rodar', position: [0, 224] }}
}});

{nos['consultas']}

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

{http('carteira', 'Ler Carteira', 672, 0, 'GET', repr(CARTEIRA), '', JSON_60, executa_uma=True)}

{nos['cruzar']}

const statusManual = node({{
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {{
    name: 'Ler Status Manual',
    position: [1120, 0],
    executeOnce: true,
    alwaysOutputData: true,
    onError: 'continueRegularOutput',
    parameters: {{
      resource: 'row',
      operation: 'get',
      dataTableId: {{ __rl: true, mode: 'id', value: '{TABELA_STATUS}', cachedResultName: 'Status Pagamento Manual' }},
      returnAll: true
    }}
  }}
}});

{nos['tema']}

{nos['painel']}

{nos['arquivo']}

{http('subir', 'Subir no SharePoint', 2016, 0, 'PUT', URL_CAMINHO, SUBIR_BINARIO, '{ timeout: 180000 }')}

export default workflow('painel-resultados', 'Painel de Resultados')
  .add(agenda)
  .to(consultas)
  .to(mcp)
  .to(carteira)
  .to(cruzar)
  .to(statusManual)
  .to(tema)
  .to(painel)
  .to(arquivo)
  .to(subir)
  .add(rodar)
  .to(consultas);
"""


code = monta(False)
esq = monta(True)
saidas = (("painel-resultados.envio.wf.ts", code),) if ENVIO else (("painel-resultados.wf.ts", code), ("painel-resultados.esqueleto.wf.ts", esq))
for nome, texto in saidas:
    with open(os.path.join(AQUI, nome), "w", encoding="utf-8", newline=chr(10)) as f:
        f.write(texto)

print("gerado:", ", ".join(n for n, _ in saidas), len(code), "bytes")
assert esq.count(MARCA) == len(CODE) and code.count(MARCA) == 0
assert code.count("mcpClient") == 1, "esperado 1 no MCP"
assert code.count("n8n-nodes-base.code") == len(CODE) == 5, "esperados 5 nos Code"
assert code.count("httpRequest") == 2, "esperados 2 HTTP: Ler Carteira, Subir"
assert "microsoftOutlook" not in code and "extractFromFile" not in code, "sem e-mail nem planilha"
assert code.count("scheduleTrigger") == 1 and "'0 9-18 * * *'" in code, "agenda 9h-18h de hora em hora"
assert code.count("executeOnce: true") == 2, "Ler Carteira e Ler Status Manual uma vez so"
assert "{{{{" not in code, "chave dobrada sobrando"
assert code.count("n8n-nodes-base.dataTable") == 1 and TABELA_STATUS in code, "uma tabela: Status Pagamento Manual"
assert code.index("name: 'Cruzar Resultados'") < code.index("name: 'Ler Status Manual'") < code.index("name: 'Peças do Tema'")
if ENVIO:
    assert "__STATUS_URL__" not in code and "__STATUS_LEITURA__" not in code, "marcador sobrando no envio"
else:
    assert code.count("__STATUS_URL__") == 1 and code.count("__STATUS_LEITURA__") == 1, "o .wf.ts do git leva so o marcador"
    for k in chaves().values():
        assert k not in code and k not in esq, "chave no .wf.ts do git"
print("checagens: 11 nos (2 gatilhos, 5 Code, 2 HTTP, 1 MCP, 1 Data Table), sem e-mail, sem chave no git")
