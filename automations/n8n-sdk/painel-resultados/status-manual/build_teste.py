# -*- coding: utf-8 -*-
"""Gera a COPIA DE TESTE do Painel de Resultados no n8n (17/12, pedido do Thomas: "gerada pelo n8n,
adicione um ponto de inicio que inclua a captura do status do n8n atualizado mas nao a captura do banco").

    python status-manual/build_teste.py

Dois pontos de inicio, nenhum agendado de verdade (o workflow fica sem publicar):

  Rodar (banco + status)  -> Montar Consultas -> MCP -> Ler Carteira -> Cruzar Resultados
                             -> Guardar Dados -> Subir Dados (JSON no SharePoint) -> Ler Status Manual -> ...
  So status (sem banco)   -> Ler Dados Guardados (o JSON acima) -> Ler Status Manual -> ...
  ... -> Pecas do Tema -> Montar Painel -> Virar Arquivo -> Subir no SharePoint

Grava em Painel de Resultados/painel-resultados-teste-status.html e guarda os dados do banco em
Painel de Resultados/_dados/painel-resultados-teste-dados.json. O painel publicado nao muda.

Sai:
  teste-sharepoint/esqueleto.wf.ts   os nos Code com marcador (sem chave): cria-se o workflow com ele
  teste-sharepoint/codigo/*.js       o codigo de cada no Code como vai ao n8n (fora do git: o Montar
                                     Painel leva URL e chave de leitura do ~/.status-pagamento-n8n.env)
"""

import os
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
PAINEL = os.path.dirname(AQUI)
SAIDA = os.path.join(AQUI, "teste-sharepoint")
COD = os.path.join(SAIDA, "codigo")
os.makedirs(COD, exist_ok=True)

sys.dont_write_bytecode = True

PREFIXO_TESTE = "painel-resultados-teste-status"
ARQ_DADOS = "painel-resultados-teste-dados.json"
TABELA_STATUS = "WpYmLg5WycbXx6Nk"
MCP_CRED = ("MCP Cars2You Readonly - BD SQL", "Cc8CxzVDwvA3EysZ")
SP_CRED = ("Microsoft SharePoint Conta PowerBI/Automações", "AOTm9J6pFcF0DS6g")
DRIVE = "b!WIoPIE-Ra0WlwvYnLSod44VOGNL5_GRNoDqrqsWDT53xop-CS7vvT4Ura4LiRKaM"
SP_BASE = "https://automakers.sharepoint.com/sites/N8N/_api/v2.0/drives/" + DRIVE + "/root:/"
CARTEIRA = SP_BASE + "Radar%20de%20Estoque/_dados/carteira-comercial.json:/content"
DADOS_URL = SP_BASE + "Painel%20de%20Resultados/_dados/" + ARQ_DADOS + ":/content"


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


def ler(nome):
    with open(os.path.join(PAINEL, "n8n", nome), encoding="utf-8") as f:
        return f.read()


GUARDAR = """const ARQ = '""" + ARQ_DADOS + """';
const dados = $('Cruzar Resultados').first().json.dados;
if (!dados || !Array.isArray(dados.linhas)) throw new Error('Guardar Dados: o Cruzar Resultados nao trouxe as linhas');
const texto = JSON.stringify({ dados: dados });
const caminho = ['Painel de Resultados', '_dados', ARQ].map((p) => encodeURIComponent(p)).join('/');
return [{
  json: { caminho: caminho, bytes: Buffer.byteLength(texto, 'utf8'), agora: dados.agora, linhas: dados.linhas.length },
  binary: { data: { data: Buffer.from(texto, 'utf8').toString('base64'), mimeType: 'application/json', fileName: ARQ, fileExtension: 'json' } }
}];
"""

painel = ler("montar-painel.js")
for k, x in chaves().items():
    assert painel.count(k) == 1, "montar-painel.js sem o marcador " + k
    painel = painel.replace(k, x)
virar = ler("virar-arquivo.js")
assert virar.count("const PREFIXO = 'painel-resultados';") == 1
virar = virar.replace("const PREFIXO = 'painel-resultados';", "const PREFIXO = '" + PREFIXO_TESTE + "';")

CODE = [  # (var, nome, codigo, x, y)
    ("consultas", "Montar Consultas", ler("montar-consultas.js"), 224, 0),
    ("cruzar", "Cruzar Resultados", ler("cruzar-resultados.js"), 896, 0),
    ("guardar", "Guardar Dados", GUARDAR, 1120, 0),
    ("tema", "Peças do Tema", ler("pecas-tema.js"), 1792, 0),
    ("painel", "Montar Painel", painel, 2016, 0),
    ("arquivo", "Virar Arquivo", virar, 2240, 0),
]
for var, nome, cod, _, _ in CODE:
    for proibido, porque in ((chr(92), "barra invertida"), ("`", "crase"), ("${", "${")):
        assert proibido not in cod, nome + " tem " + porque
    assert len(cod.encode("utf-8")) <= 56 * 1024, nome + " passa de 56 KB"
    with open(os.path.join(COD, var + ".js"), "w", encoding="utf-8", newline=chr(10)) as f:
        f.write(cod)

MARCA = "`return [{ json: { marcador: true } }];`"


def no_code(var, nome, x, y):
    return f"""const {var} = node({{
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {{
    name: '{nome}',
    position: [{x}, {y}],
    parameters: {{ mode: 'runOnceForAllItems', language: 'javaScript', jsCode: {MARCA} }}
  }}
}});"""


def http(var, nome, x, y, metodo, url, extra, opcoes, executa_uma=False):
    linhas = [f"name: '{nome}'", f"position: [{x}, {y}]"]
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
nos = {v: no_code(v, n, x, y) for v, n, _, x, y in CODE}

esq = f"""import {{ workflow, node, trigger, newCredential, expr }} from '@n8n/workflow-sdk';

/* COPIA DE TESTE do Painel de Resultados (17/12). Nao publicar: roda a mao.
   Rodar (banco + status): a rodada completa, que guarda os dados do banco num JSON no SharePoint.
   So status (sem banco): le o JSON guardado e a tabela de status manual, e remonta o painel.
   Grava em Painel de Resultados/{PREFIXO_TESTE}.html. Gerado por status-manual/build_teste.py. */
const rodar = trigger({{
  type: 'n8n-nodes-base.manualTrigger',
  version: 1,
  config: {{ name: 'Rodar (banco + status)', position: [0, 0] }}
}});

/* agenda so de enfeite: o workflow fica sem publicar, e este ponto roda a mao (Execute) */
const soStatus = trigger({{
  type: 'n8n-nodes-base.scheduleTrigger',
  version: 1.3,
  config: {{
    name: 'Só status (sem banco)',
    position: [0, 320],
    parameters: {{ rule: {{ interval: [{{ field: 'cronExpression', expression: '*/15 9-18 * * 1-6' }}] }} }}
  }}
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

{nos['guardar']}

{http('subirDados', 'Subir Dados', 1344, 0, 'PUT', URL_CAMINHO, SUBIR_BINARIO, '{ timeout: 180000 }')}

{http('lerGuardados', 'Ler Dados Guardados', 1344, 320, 'GET', repr(DADOS_URL), '', JSON_60, executa_uma=True)}

const statusManual = node({{
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {{
    name: 'Ler Status Manual',
    position: [1568, 0],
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

{http('subir', 'Subir no SharePoint', 2464, 0, 'PUT', URL_CAMINHO, SUBIR_BINARIO, '{ timeout: 180000 }')}

export default workflow('painel-resultados-teste-status', 'TESTE Painel de Resultados (status manual)')
  .add(rodar)
  .to(consultas)
  .to(mcp)
  .to(carteira)
  .to(cruzar)
  .to(guardar)
  .to(subirDados)
  .to(statusManual)
  .to(tema)
  .to(painel)
  .to(arquivo)
  .to(subir)
  .add(soStatus)
  .to(lerGuardados)
  .to(statusManual);
"""

with open(os.path.join(SAIDA, "esqueleto.wf.ts"), "w", encoding="utf-8", newline=chr(10)) as f:
    f.write(esq)
for k in chaves().values():
    assert k not in esq, "chave no esqueleto"
assert esq.count(MARCA) == len(CODE)
assert "{{{{" not in esq
print("esqueleto:", len(esq), "bytes ·", len(CODE), "nos Code em teste-sharepoint/codigo/")
for var, nome, cod, _, _ in CODE:
    print("  %-18s %5.1f KB" % (nome, len(cod.encode("utf-8")) / 1024))
