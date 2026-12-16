# -*- coding: utf-8 -*-
"""Gera o SDK do Painel de Resultados (todos os comitentes; até 14/12, só a LM).

  E-mail (Outlook, caixa Power BI/Automacoes, a cada 10 min)
    -> Dados do E-mail -> Ler Contraproposta -> Anexo de Novo -> Ler Planilha
    -> Ler Acumulado -> Juntar Respostas
  Agenda (de hora em hora, 9h-18h) / Rodar -> Ler Acumulado -> Juntar Respostas
  Juntar Respostas -> Acumulado em Arquivo -> Gravar Acumulado          (so no e-mail)
  Juntar Respostas -> Montar Consultas -> MCP Consultas -> Ler Carteira
    -> Cruzar Respostas -> Pecas do Tema -> Montar Painel -> Virar Arquivo -> Subir no SharePoint

    node _aplica-modelo.js && node _prepara-n8n.js && node prova-local.js
    python build_wf.py

Decisoes (14/12):
- Gatilho no Outlook (Thomas, 14/12: "n8n le o Outlook"). A unica credencial
  de Outlook do n8n e a da conta Power BI/Automacoes: o e-mail da LM precisa
  chegar nessa caixa (regra de encaminhamento).
- Duplicidade: o acumulado e idempotente (mesmo arquivo + mesma hora = nada
  muda), entao e-mail entregue de novo pelo gatilho nao duplica. Sem marcar
  como lido: a caixa e de outros fluxos tambem.
- Agenda de hora em hora: o status de pagamento anda depois do e-mail. A
  agenda nao grava o acumulado (Acumulado em Arquivo devolve nada), para nao
  sobrescrever um e-mail que chegue no meio.
- Ramo do acumulado ACIMA do ramo do painel: na ordem v1 o n8n termina o ramo
  de cima antes do de baixo, entao o acumulado e gravado antes do painel.
- alwaysOutputData nos dois Extract: aba vazia nao pode parar a cadeia (o
  e-mail so com contraproposta, ou so com resposta). O Juntar ignora o item vazio.
- 15/12: todos os comitentes. O Dados do E-mail solta um item por .xlsx (qualquer
  nome) e o Ler Planilha le a 1a aba SEM cabecalho (headerRow: false), porque no
  arquivo da VWFS e no do BB o cabecalho nao esta na linha 1; o Juntar acha o
  cabecalho e o layout (LM, C6, VWFS, o nosso arquivo). Ler Planilha com
  onError continua: planilha quebrada na caixa vira item de erro e fica de fora
  com aviso, sem parar o resto. Cruzar Respostas (a conta) separado do Montar
  Painel (o desenho). Acumulado novo: acumulado-resultados.json; painel novo:
  painel-resultados.html.
- rawData nos dois Extract: os valores em R$ sao numero com formato de moeda;
  sem o valor cru o Extract devolve texto a americana ("44,517.56").

O codigo dos nos sai de n8n/*.js (enxuto, sem comentario) como LITERAL DE
TEMPLATE. Sai tambem o ESQUELETO (nos Code com um marcador): cria-se o
esqueleto e cada no entra num update_workflow, abaixo de 56 KB por chamada.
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
CODE = [  # (var, nome do no, arquivo em n8n/, x, y, executeOnce)
    ("email", "Dados do E-mail", "dados-do-email.js", 224, 0),
    ("anexo", "Anexo de Novo", "anexo-de-novo.js", 672, 0),
    ("juntar", "Juntar Respostas", "juntar-respostas.js", 1344, 0),
    ("acumArq", "Acumulado em Arquivo", "acumulado-em-arquivo.js", 1568, -224),
    ("consultas", "Montar Consultas", "montar-consultas.js", 1568, 0),
    ("cruzar", "Cruzar Respostas", "cruzar-respostas.js", 2240, 0),
    ("tema", "Peças do Tema", "pecas-tema.js", 2464, 0),
    ("painel", "Montar Painel", "montar-painel.js", 2688, 0),
    ("arquivo", "Virar Arquivo", "virar-arquivo.js", 2912, 0),
]

MCP_CRED = ("MCP Cars2You Readonly - BD SQL", "Cc8CxzVDwvA3EysZ")
SP_CRED = ("Microsoft SharePoint Conta PowerBI/Automações", "AOTm9J6pFcF0DS6g")
OUTLOOK_CRED = ("Microsoft Outlook Power BI/Automações", "G3MiTRT9jTVPx6Wn")
DRIVE = "b!WIoPIE-Ra0WlwvYnLSod44VOGNL5_GRNoDqrqsWDT53xop-CS7vvT4Ura4LiRKaM"
SP_BASE = "https://automakers.sharepoint.com/sites/N8N/_api/v2.0/drives/" + DRIVE + "/root:/"
CARTEIRA = SP_BASE + "Radar%20de%20Estoque/_dados/carteira-comercial.json:/content"
ACUMULADO = SP_BASE + "Painel%20de%20Resultados/_dados/acumulado-resultados.json:/content"
# o projeto Cars2You, onde moram os outros paineis da casa
PROJETO = "yAo7DiqDfz6XfXyv"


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


def extrai(var, nome, x, opcoes, erro_segue):
    linhas = [f"name: '{nome}'", f"position: [{x}, 0]", "alwaysOutputData: true"]
    if erro_segue:
        linhas.append("onError: 'continueRegularOutput'")
    cfg = ",\n    ".join(linhas)
    return f"""const {var} = node({{
  type: 'n8n-nodes-base.extractFromFile',
  version: 1.2,
  config: {{
    {cfg},
    parameters: {{ operation: 'xlsx', binaryPropertyName: 'data', options: {opcoes} }}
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

/* os e-mails de resultado dos comitentes, na caixa Power BI/Automações (a única
   credencial de Outlook do n8n): a cada 10 minutos, só e-mail com anexo; o Dados
   do E-mail solta um item por .xlsx e o Juntar Respostas descarta o que não for
   resultado */
const emailLm = trigger({{
  type: 'n8n-nodes-base.microsoftOutlookTrigger',
  version: 1,
  config: {{
    name: 'Chegou Resultado',
    position: [0, 0],
    parameters: {{
      pollTimes: {{ item: [{{ mode: 'everyX', value: 10, unit: 'minutes' }}] }},
      event: 'messageReceived',
      output: 'fields',
      fields: ['subject', 'from', 'receivedDateTime', 'hasAttachments'],
      filters: {{ hasAttachments: true, readStatus: 'both' }},
      options: {{ downloadAttachments: true, attachmentsPrefix: 'attachment_' }}
    }},
    credentials: {{ microsoftOutlookOAuth2Api: newCredential('{OUTLOOK_CRED[0]}', '{OUTLOOK_CRED[1]}') }}
  }}
}});

/* o painel refeito de hora em hora: o status de pagamento anda depois do e-mail */
const agenda = trigger({{
  type: 'n8n-nodes-base.scheduleTrigger',
  version: 1.3,
  config: {{
    name: 'De hora em hora, 9h às 18h',
    position: [896, 224],
    parameters: {{ rule: {{ interval: [{{ field: 'cronExpression', expression: '0 9-18 * * *' }}] }} }}
  }}
}});

const rodar = trigger({{
  type: 'n8n-nodes-base.manualTrigger',
  version: 1,
  config: {{ name: 'Rodar', position: [896, 448] }}
}});

{nos['email']}

{extrai('lerContra', 'Ler Contraproposta', 448, "{ sheetName: 'CONTRAPROPOSTA', rawData: true }", True)}

{nos['anexo']}

{extrai('lerResp', 'Ler Planilha', 896, "{ headerRow: false, rawData: true }", True)}

{http('lerAcum', 'Ler Acumulado', 1120, 0, 'GET', repr(ACUMULADO), '', JSON_60, executa_uma=True, erro_segue=True)}

{nos['juntar']}

{nos['acumArq']}

{http('gravar', 'Gravar Acumulado', 1792, -224, 'PUT', URL_CAMINHO, SUBIR_BINARIO, '{ timeout: 60000 }')}

{nos['consultas']}

const mcp = node({{
  type: '@n8n/n8n-nodes-langchain.mcpClient',
  version: 1.1,
  config: {{
    name: 'MCP Consultas',
    position: [1792, 0],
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

{http('carteira', 'Ler Carteira', 2016, 0, 'GET', repr(CARTEIRA), '', JSON_60, executa_uma=True)}

{nos['cruzar']}

{nos['tema']}

{nos['painel']}

{nos['arquivo']}

{http('subir', 'Subir no SharePoint', 3136, 0, 'PUT', URL_CAMINHO, SUBIR_BINARIO, '{ timeout: 180000 }')}

export default workflow('painel-resultados', 'Painel de Resultados')
  .add(emailLm)
  .to(email)
  .to(lerContra)
  .to(anexo)
  .to(lerResp)
  .to(lerAcum)
  .to(juntar)
  .to(acumArq)
  .to(gravar)
  .add(juntar)
  .to(consultas)
  .to(mcp)
  .to(carteira)
  .to(cruzar)
  .to(tema)
  .to(painel)
  .to(arquivo)
  .to(subir)
  .add(agenda)
  .to(lerAcum)
  .add(rodar)
  .to(lerAcum);
"""


code = monta(False)
esq = monta(True)
for nome, texto in (("painel-resultados.wf.ts", code), ("painel-resultados.esqueleto.wf.ts", esq)):
    with open(os.path.join(AQUI, nome), "w", encoding="utf-8", newline=chr(10)) as f:
        f.write(texto)

print("gerado: painel-resultados.wf.ts", len(code), "bytes · esqueleto", len(esq), "bytes")
assert esq.count(MARCA) == len(CODE) and code.count(MARCA) == 0
assert code.count("mcpClient") == 1, "esperado 1 no MCP"
assert code.count("n8n-nodes-base.code") == len(CODE) == 9, "esperados 9 nos Code"
assert code.count("httpRequest") == 4, "esperados 4 HTTP: Ler Acumulado, Gravar Acumulado, Ler Carteira, Subir"
assert code.count("extractFromFile") == 2 and code.count("rawData: true") == 2, "2 Extract com valor cru"
assert code.count("headerRow: false") == 1, "o Ler Planilha le sem cabecalho"
assert code.count("microsoftOutlookTrigger") == 1 and "send" not in code.split("microsoftOutlookTrigger")[1].split("});")[0], "so le e-mail"
assert "n8n-nodes-base.microsoftOutlook'" not in code, "nenhum no que mexe na caixa (enviar, mover, marcar)"
assert code.count("scheduleTrigger") == 1 and "'0 9-18 * * *'" in code, "agenda 9h-18h de hora em hora"
assert "{{{{" not in code, "chave dobrada sobrando"
assert "dataTable" not in code, "sem tabela de dados"
assert code.index("'Acumulado em Arquivo'") and "position: [1568, -224]" in code, "ramo do acumulado acima do ramo do painel"
print("checagens: 19 nos (3 gatilhos, 9 Code, 2 Extract, 4 HTTP, 1 MCP), so leitura no Outlook, acumulado acima do painel")
