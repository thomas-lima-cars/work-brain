import { workflow, node, trigger, ifElse, expr, newCredential } from '@n8n/workflow-sdk';

/* Painel de Resultados (22/12): a rodada de hora em hora guarda os dados do banco num JSON no SharePoint; a página é
   servida pelo n8n com login por conta (Data Table Acesso Paineis), o status manual de pagamento e de cancelamento numa
   Data Table, com histórico, e a troca de senha. Gerado por painel-resultados/monta_wf.js. Não editar à mão. */

const agenda = trigger({
  type: 'n8n-nodes-base.scheduleTrigger',
  version: 1.3,
  config: {
    name: 'De hora em hora, 9h às 18h',
    position: [0, 0],
    parameters: { rule: { interval: [{ field: 'cronExpression', expression: '0 9-18 * * *' }] } }
  }
});

const rodar = trigger({ type: 'n8n-nodes-base.manualTrigger', version: 1, config: { name: 'Rodar', position: [0, 224] } });

const consultas = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Montar Consultas",
    position: [224,0],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return [{ json: { marcador: true } }];\n" }
  }
});

const mcp = node({
  type: '@n8n/n8n-nodes-langchain.mcpClient',
  version: 1.1,
  config: {
    name: 'MCP Consultas',
    position: [448, 0],
    parameters: {
      serverTransport: 'sse',
      endpointUrl: 'https://mcp-cars2you-readonly.cars2you.com.br/sse',
      authentication: 'bearerAuth',
      tool: { __rl: true, mode: 'id', value: 'run_query', cachedResultName: 'run_query' },
      inputMode: 'json',
      jsonInput: expr("{{ JSON.stringify({ sql: $json.sql, database: $json.database }) }}"),
      options: { timeout: 60000 }
    },
    credentials: { httpBearerAuth: newCredential('MCP Cars2You Readonly - BD SQL', 'Cc8CxzVDwvA3EysZ') }
  }
});

const carteira = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: "Ler Carteira",
    position: [672,0],
    executeOnce: true,
    parameters: {
      method: "GET",
      url: "https://automakers.sharepoint.com/sites/N8N/_api/v2.0/drives/b!WIoPIE-Ra0WlwvYnLSod44VOGNL5_GRNoDqrqsWDT53xop-CS7vvT4Ura4LiRKaM/root:/Radar%20de%20Estoque/_dados/carteira-comercial.json:/content",
      authentication: 'predefinedCredentialType',
      nodeCredentialType: 'microsoftSharePointOAuth2Api',
      options: { timeout: 60000, response: { response: { responseFormat: 'json' } } }
    },
    credentials: { microsoftSharePointOAuth2Api: newCredential('Microsoft SharePoint Conta PowerBI/Automações', 'AOTm9J6pFcF0DS6g') }
  }
});

const cruzar = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Cruzar Resultados",
    position: [896,0],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return [{ json: { marcador: true } }];\n" }
  }
});

const guardar = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Guardar Dados",
    position: [1120,0],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return [{ json: { marcador: true } }];\n" }
  }
});

const subirDados = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: "Subir Dados",
    position: [1344,0],
    parameters: {
      method: "PUT",
      url: expr("{{ \"https://automakers.sharepoint.com/sites/N8N/_api/v2.0/drives/b!WIoPIE-Ra0WlwvYnLSod44VOGNL5_GRNoDqrqsWDT53xop-CS7vvT4Ura4LiRKaM/root:/\" + $json.caminho + \":/content\" }}"),
      authentication: 'predefinedCredentialType',
      nodeCredentialType: 'microsoftSharePointOAuth2Api',
      sendBody: true,
      contentType: 'binaryData',
      inputDataFieldName: 'data',
      options: { timeout: 180000 }
    },
    credentials: { microsoftSharePointOAuth2Api: newCredential('Microsoft SharePoint Conta PowerBI/Automações', 'AOTm9J6pFcF0DS6g') }
  }
});

const whPag = trigger({
  type: 'n8n-nodes-base.webhook',
  version: 2.2,
  config: {
    name: "Webhook Página",
    position: [0,560],
    parameters: { httpMethod: "GET", path: "paineis/resultados", authentication: 'none', responseMode: 'responseNode', options: {} }
  }
});

const usuPag = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: "Ler Usuarios (Página)",
    position: [224,560],
    executeOnce: true,
    alwaysOutputData: true,
    parameters: { resource: 'row', operation: 'get', dataTableId: { __rl: true, mode: 'id', value: "yYnCUsiEcGeQf8lX", cachedResultName: "Acesso Paineis" }, returnAll: true }
  }
});

const confPag = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Conferir Acesso (Página)",
    position: [448,560],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return [{ json: { marcador: true } }];\n" }
  }
});

const libPag = ifElse({
  version: 2.2,
  config: {
    name: "Liberado? (Página)",
    position: [672,560],
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' },
        conditions: [{ leftValue: expr("{{ $json.liberado }}"), operator: { type: 'boolean', operation: 'true', singleValue: true } }],
        combinator: 'and'
      }
    }
  }
});

const lerGuardados = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: "Ler Dados Guardados",
    position: [896,464],
    executeOnce: true,
    parameters: {
      method: "GET",
      url: "https://automakers.sharepoint.com/sites/N8N/_api/v2.0/drives/b!WIoPIE-Ra0WlwvYnLSod44VOGNL5_GRNoDqrqsWDT53xop-CS7vvT4Ura4LiRKaM/root:/Painel%20de%20Resultados/_dados/painel-resultados-dados.json:/content",
      authentication: 'predefinedCredentialType',
      nodeCredentialType: 'microsoftSharePointOAuth2Api',
      options: { timeout: 60000, response: { response: { responseFormat: 'json' } } }
    },
    credentials: { microsoftSharePointOAuth2Api: newCredential('Microsoft SharePoint Conta PowerBI/Automações', 'AOTm9J6pFcF0DS6g') }
  }
});

const statusPag = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: "Ler Status Manual",
    position: [1120,464],
    executeOnce: true,
    alwaysOutputData: true,
    parameters: { resource: 'row', operation: 'get', dataTableId: { __rl: true, mode: 'id', value: "phFALmnseIBwQxXg", cachedResultName: "Resultados Status Manual" }, returnAll: true }
  }
});

const tema = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Peças do Tema",
    position: [1344,464],
    executeOnce: true,
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return [{ json: { marcador: true } }];\n" }
  }
});

const navegador = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Peças do Navegador",
    position: [1568,464],
    executeOnce: true,
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return [{ json: { marcador: true } }];\n" }
  }
});

const painel = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Montar Painel",
    position: [1792,464],
    executeOnce: true,
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return [{ json: { marcador: true } }];\n" }
  }
});

const respPag = node({
  type: 'n8n-nodes-base.respondToWebhook',
  version: 1.5,
  config: {
    name: "Responder Página",
    position: [2016,464],
    parameters: { respondWith: 'text', responseBody: "={{ $json.html }}", options: { responseCode: 200, responseHeaders: { entries: [{ name: "Content-Type", value: "text/html; charset=utf-8" }, { name: "Cache-Control", value: "no-store" }, { name: "X-Frame-Options", value: "DENY" }] }, enableStreaming: false } }
  }
});

const negPag = node({
  type: 'n8n-nodes-base.respondToWebhook',
  version: 1.5,
  config: {
    name: "Negado (Página)",
    position: [896,656],
    parameters: { respondWith: 'text', responseBody: "=<!DOCTYPE html><html lang=\"pt-BR\"><head><meta charset=\"utf-8\"><title>Painel de Resultados</title></head><body style=\"font-family:system-ui,sans-serif;background:#0f1115;color:#e8e8e8;padding:48px\"><h1 style=\"font-size:20px\">Painel de Resultados</h1><p>{{ $json.mensagem }}</p><p style=\"color:#9aa\">Recarregue a página para entrar de novo, com o mesmo ou com outro usuário.</p></body></html>", options: { responseCode: expr("{{ $json.status }}"), responseHeaders: { entries: [{ name: "Content-Type", value: "text/html; charset=utf-8" }, { name: "Cache-Control", value: "no-store" }, { name: "WWW-Authenticate", value: "Basic realm=\"Paineis Cars2You\", charset=\"UTF-8\"" }] }, enableStreaming: false } }
  }
});

const whSalvar = trigger({
  type: 'n8n-nodes-base.webhook',
  version: 2.2,
  config: {
    name: "Webhook Salvar",
    position: [0,1000],
    parameters: { httpMethod: "POST", path: "paineis/resultados-salvar", authentication: 'none', responseMode: 'responseNode', options: {} }
  }
});

const usuSalvar = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: "Ler Usuarios (Salvar)",
    position: [224,1000],
    executeOnce: true,
    alwaysOutputData: true,
    parameters: { resource: 'row', operation: 'get', dataTableId: { __rl: true, mode: 'id', value: "yYnCUsiEcGeQf8lX", cachedResultName: "Acesso Paineis" }, returnAll: true }
  }
});

const confSalvar = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Conferir Acesso (Salvar)",
    position: [448,1000],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return [{ json: { marcador: true } }];\n" }
  }
});

const libSalvar = ifElse({
  version: 2.2,
  config: {
    name: "Liberado? (Salvar)",
    position: [672,1000],
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' },
        conditions: [{ leftValue: expr("{{ $json.liberado }}"), operator: { type: 'boolean', operation: 'true', singleValue: true } }],
        combinator: 'and'
      }
    }
  }
});

const linhaSalvar = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Ler Linha (Salvar)',
    position: [896, 904],
    executeOnce: true,
    alwaysOutputData: true,
    parameters: {
      resource: 'row', operation: 'get', dataTableId: { __rl: true, mode: 'id', value: "phFALmnseIBwQxXg", cachedResultName: "Resultados Status Manual" }, matchType: 'allConditions',
      filters: { conditions: [{ keyName: 'neg', condition: 'eq', keyValue: expr("{{ String((($('Webhook Salvar').first().json.body || {}).neg) || '-') }}") }] },
      returnAll: true
    }
  }
});

const validar = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Validar Status",
    position: [1120,904],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return [{ json: { marcador: true } }];\n" }
  }
});

const gravarSe = ifElse({
  version: 2.2,
  config: {
    name: "Gravar?",
    position: [1344,904],
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' },
        conditions: [{ leftValue: expr("{{ $json.acao }}"), operator: { type: 'string', operation: 'equals' }, rightValue: "gravar" }],
        combinator: 'and'
      }
    }
  }
});

const soReg = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Só o Registro",
    position: [1568,808],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return [{ json: { marcador: true } }];\n" }
  }
});

const gravarStatus = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Gravar Status',
    position: [1792, 808],
    parameters: {
      resource: 'row', operation: 'upsert', dataTableId: { __rl: true, mode: 'id', value: "phFALmnseIBwQxXg", cachedResultName: "Resultados Status Manual" }, matchType: 'allConditions',
      filters: { conditions: [{ keyName: 'neg', condition: 'eq', keyValue: expr("{{ $json.neg }}") }] },
      columns: {
        mappingMode: 'defineBelow',
        value: { neg: expr("{{ $json.neg }}"), placa: expr("{{ $json.placa }}"), comitente: expr("{{ $json.comitente }}"), pagamento: expr("{{ $json.pagamento }}"), motivo: expr("{{ $json.motivo }}"), obs: expr("{{ $json.obs }}"), quem: expr("{{ $json.quem }}"), usuario: expr("{{ $json.usuario }}"), alterado_em: expr("{{ $json.alterado_em }}") },
        matchingColumns: [],
        schema: [
          { id: "neg", displayName: "neg", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "placa", displayName: "placa", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "comitente", displayName: "comitente", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "pagamento", displayName: "pagamento", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "motivo", displayName: "motivo", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "obs", displayName: "obs", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "quem", displayName: "quem", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "usuario", displayName: "usuario", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "alterado_em", displayName: "alterado_em", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true }
        ]
      }
    }
  }
});

const soHist = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Só o Histórico",
    position: [2016,808],
    executeOnce: true,
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return [{ json: { marcador: true } }];\n" }
  }
});

const insHist = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Inserir Histórico',
    position: [2240, 808],
    parameters: {
      resource: 'row', operation: 'insert', dataTableId: { __rl: true, mode: 'id', value: "7K3a7RalWfxA2vCP", cachedResultName: "Resultados Historico" },
      columns: {
        mappingMode: 'defineBelow',
        value: { neg: expr("{{ $json.neg }}"), placa: expr("{{ $json.placa }}"), comitente: expr("{{ $json.comitente }}"), acao: expr("{{ $json.acao }}"), pagamento_antes: expr("{{ $json.pagamento_antes }}"), pagamento: expr("{{ $json.pagamento }}"), motivo_antes: expr("{{ $json.motivo_antes }}"), motivo: expr("{{ $json.motivo }}"), obs: expr("{{ $json.obs }}"), quem: expr("{{ $json.quem }}"), usuario: expr("{{ $json.usuario }}"), em: expr("{{ $json.em }}") },
        matchingColumns: [],
        schema: [
          { id: "neg", displayName: "neg", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "placa", displayName: "placa", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "comitente", displayName: "comitente", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "acao", displayName: "acao", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "pagamento_antes", displayName: "pagamento_antes", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "pagamento", displayName: "pagamento", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "motivo_antes", displayName: "motivo_antes", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "motivo", displayName: "motivo", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "obs", displayName: "obs", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "quem", displayName: "quem", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "usuario", displayName: "usuario", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: "em", displayName: "em", required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true }
        ]
      }
    }
  }
});

const respSalvo = node({
  type: 'n8n-nodes-base.respondToWebhook',
  version: 1.5,
  config: {
    name: "Responder Salvo",
    position: [2464,808],
    parameters: { respondWith: 'text', responseBody: "={{ JSON.stringify($('Validar Status').first().json.resposta) }}", options: { responseCode: 200, responseHeaders: { entries: [{ name: "Content-Type", value: "application/json; charset=utf-8" }, { name: "Cache-Control", value: "no-store" }] }, enableStreaming: false } }
  }
});

const respValidar = node({
  type: 'n8n-nodes-base.respondToWebhook',
  version: 1.5,
  config: {
    name: "Responder Validação",
    position: [1568,1000],
    parameters: { respondWith: 'text', responseBody: "={{ JSON.stringify($json.resposta) }}", options: { responseCode: expr("{{ $json.status }}"), responseHeaders: { entries: [{ name: "Content-Type", value: "application/json; charset=utf-8" }, { name: "Cache-Control", value: "no-store" }] }, enableStreaming: false } }
  }
});

const negSalvar = node({
  type: 'n8n-nodes-base.respondToWebhook',
  version: 1.5,
  config: {
    name: "Negado (Salvar)",
    position: [896,1096],
    parameters: { respondWith: 'text', responseBody: "={{ JSON.stringify({ ok: false, status: $json.status, mensagem: $json.mensagem }) }}", options: { responseCode: expr("{{ $json.status }}"), responseHeaders: { entries: [{ name: "Content-Type", value: "application/json; charset=utf-8" }, { name: "Cache-Control", value: "no-store" }] }, enableStreaming: false } }
  }
});

const whSenha = trigger({
  type: 'n8n-nodes-base.webhook',
  version: 2.2,
  config: {
    name: "Webhook Senha",
    position: [0,1440],
    parameters: { httpMethod: "POST", path: "paineis/resultados-senha", authentication: 'none', responseMode: 'responseNode', options: {} }
  }
});

const usuSenha = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: "Ler Usuarios (Senha)",
    position: [224,1440],
    executeOnce: true,
    alwaysOutputData: true,
    parameters: { resource: 'row', operation: 'get', dataTableId: { __rl: true, mode: 'id', value: "yYnCUsiEcGeQf8lX", cachedResultName: "Acesso Paineis" }, returnAll: true }
  }
});

const confSenha = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Conferir Acesso (Senha)",
    position: [448,1440],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return [{ json: { marcador: true } }];\n" }
  }
});

const libSenha = ifElse({
  version: 2.2,
  config: {
    name: "Liberado? (Senha)",
    position: [672,1440],
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' },
        conditions: [{ leftValue: expr("{{ $json.liberado }}"), operator: { type: 'boolean', operation: 'true', singleValue: true } }],
        combinator: 'and'
      }
    }
  }
});

const validarSenha = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Validar Senha",
    position: [896,1344],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return [{ json: { marcador: true } }];\n" }
  }
});

const trocarSe = ifElse({
  version: 2.2,
  config: {
    name: "Trocar?",
    position: [1120,1344],
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' },
        conditions: [{ leftValue: expr("{{ $json.acao }}"), operator: { type: 'string', operation: 'equals' }, rightValue: "gravar" }],
        combinator: 'and'
      }
    }
  }
});

const soHash = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Só o Hash",
    position: [1344,1248],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return [{ json: { marcador: true } }];\n" }
  }
});

const gravarSenha = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Gravar Senha',
    position: [1568, 1248],
    alwaysOutputData: true,
    parameters: {
      resource: 'row', operation: 'update', dataTableId: { __rl: true, mode: 'id', value: "yYnCUsiEcGeQf8lX", cachedResultName: "Acesso Paineis" }, matchType: 'allConditions',
      filters: { conditions: [{ keyName: 'usuario', condition: 'eq', keyValue: expr("{{ $('Validar Senha').first().json.usuario }}") }] },
      columns: { mappingMode: 'autoMapInputData', value: {}, matchingColumns: [], schema: [] }
    }
  }
});

const trocou = ifElse({
  version: 2.2,
  config: {
    name: "Trocou?",
    position: [1792,1248],
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' },
        conditions: [{ leftValue: expr("{{ !!$json.id }}"), operator: { type: 'boolean', operation: 'true', singleValue: true } }],
        combinator: 'and'
      }
    }
  }
});

const respSenha = node({
  type: 'n8n-nodes-base.respondToWebhook',
  version: 1.5,
  config: {
    name: "Responder Senha",
    position: [2016,1152],
    parameters: { respondWith: 'text', responseBody: "={{ JSON.stringify($('Validar Senha').first().json.resposta) }}", options: { responseCode: 200, responseHeaders: { entries: [{ name: "Content-Type", value: "application/json; charset=utf-8" }, { name: "Cache-Control", value: "no-store" }] }, enableStreaming: false } }
  }
});

const respSenhaErro = node({
  type: 'n8n-nodes-base.respondToWebhook',
  version: 1.5,
  config: {
    name: "Responder Senha Não Gravada",
    position: [2016,1344],
    parameters: { respondWith: 'text', responseBody: "{\"ok\":false,\"mensagem\":\"A senha não foi gravada. Tente de novo; se repetir, avise o admin.\"}", options: { responseCode: 500, responseHeaders: { entries: [{ name: "Content-Type", value: "application/json; charset=utf-8" }, { name: "Cache-Control", value: "no-store" }] }, enableStreaming: false } }
  }
});

const respSenhaVal = node({
  type: 'n8n-nodes-base.respondToWebhook',
  version: 1.5,
  config: {
    name: "Responder Validação (Senha)",
    position: [1344,1440],
    parameters: { respondWith: 'text', responseBody: "={{ JSON.stringify($json.resposta) }}", options: { responseCode: expr("{{ $json.status }}"), responseHeaders: { entries: [{ name: "Content-Type", value: "application/json; charset=utf-8" }, { name: "Cache-Control", value: "no-store" }] }, enableStreaming: false } }
  }
});

const negSenha = node({
  type: 'n8n-nodes-base.respondToWebhook',
  version: 1.5,
  config: {
    name: "Negado (Senha)",
    position: [896,1536],
    parameters: { respondWith: 'text', responseBody: "={{ JSON.stringify({ ok: false, status: $json.status, mensagem: $json.mensagem }) }}", options: { responseCode: expr("{{ $json.status }}"), responseHeaders: { entries: [{ name: "Content-Type", value: "application/json; charset=utf-8" }, { name: "Cache-Control", value: "no-store" }] }, enableStreaming: false } }
  }
});

export default workflow('painel-resultados', 'Painel de Resultados')
  .add(agenda).to(consultas).to(mcp).to(carteira).to(cruzar).to(guardar).to(subirDados)
  .add(rodar).to(consultas)
  .add(whPag).to(usuPag).to(confPag).to(libPag
    .onTrue(lerGuardados.to(statusPag.to(tema.to(navegador.to(painel.to(respPag))))))
    .onFalse(negPag))
  .add(whSalvar).to(usuSalvar).to(confSalvar).to(libSalvar
    .onTrue(linhaSalvar.to(validar.to(gravarSe
      .onTrue(soReg.to(gravarStatus.to(soHist.to(insHist.to(respSalvo)))))
      .onFalse(respValidar))))
    .onFalse(negSalvar))
  .add(whSenha).to(usuSenha).to(confSenha).to(libSenha
    .onTrue(validarSenha.to(trocarSe
      .onTrue(soHash.to(gravarSenha.to(trocou.onTrue(respSenha).onFalse(respSenhaErro))))
      .onFalse(respSenhaVal)))
    .onFalse(negSenha));
