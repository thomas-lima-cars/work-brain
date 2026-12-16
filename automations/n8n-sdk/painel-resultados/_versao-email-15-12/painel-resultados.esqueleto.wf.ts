import { workflow, node, trigger, newCredential, expr } from '@n8n/workflow-sdk';

/* os e-mails de resultado dos comitentes, na caixa Power BI/Automações (a única
   credencial de Outlook do n8n): a cada 10 minutos, só e-mail com anexo; o Dados
   do E-mail solta um item por .xlsx e o Juntar Respostas descarta o que não for
   resultado */
const emailLm = trigger({
  type: 'n8n-nodes-base.microsoftOutlookTrigger',
  version: 1,
  config: {
    name: 'Chegou Resultado',
    position: [0, 0],
    parameters: {
      pollTimes: { item: [{ mode: 'everyX', value: 10, unit: 'minutes' }] },
      event: 'messageReceived',
      output: 'fields',
      fields: ['subject', 'from', 'receivedDateTime', 'hasAttachments'],
      filters: { hasAttachments: true, readStatus: 'both' },
      options: { downloadAttachments: true, attachmentsPrefix: 'attachment_' }
    },
    credentials: { microsoftOutlookOAuth2Api: newCredential('Microsoft Outlook Power BI/Automações', 'G3MiTRT9jTVPx6Wn') }
  }
});

/* o painel refeito de hora em hora: o status de pagamento anda depois do e-mail */
const agenda = trigger({
  type: 'n8n-nodes-base.scheduleTrigger',
  version: 1.3,
  config: {
    name: 'De hora em hora, 9h às 18h',
    position: [896, 224],
    parameters: { rule: { interval: [{ field: 'cronExpression', expression: '0 9-18 * * *' }] } }
  }
});

const rodar = trigger({
  type: 'n8n-nodes-base.manualTrigger',
  version: 1,
  config: { name: 'Rodar', position: [896, 448] }
});

const email = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Dados do E-mail',
    position: [224, 0],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: `return [{ json: { marcador: true } }];` }
  }
});

const lerContra = node({
  type: 'n8n-nodes-base.extractFromFile',
  version: 1.2,
  config: {
    name: 'Ler Contraproposta',
    position: [448, 0],
    alwaysOutputData: true,
    onError: 'continueRegularOutput',
    parameters: { operation: 'xlsx', binaryPropertyName: 'data', options: { sheetName: 'CONTRAPROPOSTA', rawData: true } }
  }
});

const anexo = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Anexo de Novo',
    position: [672, 0],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: `return [{ json: { marcador: true } }];` }
  }
});

const lerResp = node({
  type: 'n8n-nodes-base.extractFromFile',
  version: 1.2,
  config: {
    name: 'Ler Planilha',
    position: [896, 0],
    alwaysOutputData: true,
    onError: 'continueRegularOutput',
    parameters: { operation: 'xlsx', binaryPropertyName: 'data', options: { headerRow: false, rawData: true } }
  }
});

const lerAcum = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: 'Ler Acumulado',
    position: [1120, 0],
    onError: 'continueRegularOutput',
    executeOnce: true,
    parameters: {
      method: 'GET',
      url: 'https://automakers.sharepoint.com/sites/N8N/_api/v2.0/drives/b!WIoPIE-Ra0WlwvYnLSod44VOGNL5_GRNoDqrqsWDT53xop-CS7vvT4Ura4LiRKaM/root:/Painel%20de%20Resultados/_dados/acumulado-resultados.json:/content',
      authentication: 'predefinedCredentialType',
      nodeCredentialType: 'microsoftSharePointOAuth2Api',
      options: { timeout: 60000, response: { response: { responseFormat: 'json' } } }
    },
    credentials: { microsoftSharePointOAuth2Api: newCredential('Microsoft SharePoint Conta PowerBI/Automações', 'AOTm9J6pFcF0DS6g') }
  }
});

const juntar = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Juntar Respostas',
    position: [1344, 0],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: `return [{ json: { marcador: true } }];` }
  }
});

const acumArq = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Acumulado em Arquivo',
    position: [1568, -224],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: `return [{ json: { marcador: true } }];` }
  }
});

const gravar = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: 'Gravar Acumulado',
    position: [1792, -224],
    parameters: {
      method: 'PUT',
      url: expr('{{ "https://automakers.sharepoint.com/sites/N8N/_api/v2.0/drives/b!WIoPIE-Ra0WlwvYnLSod44VOGNL5_GRNoDqrqsWDT53xop-CS7vvT4Ura4LiRKaM/root:/" + $json.caminho + ":/content" }}'),
      authentication: 'predefinedCredentialType',
      nodeCredentialType: 'microsoftSharePointOAuth2Api',
      sendBody: true,
      contentType: 'binaryData',
      inputDataFieldName: 'data',
      options: { timeout: 60000 }
    },
    credentials: { microsoftSharePointOAuth2Api: newCredential('Microsoft SharePoint Conta PowerBI/Automações', 'AOTm9J6pFcF0DS6g') }
  }
});

const consultas = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Montar Consultas',
    position: [1568, 0],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: `return [{ json: { marcador: true } }];` }
  }
});

const mcp = node({
  type: '@n8n/n8n-nodes-langchain.mcpClient',
  version: 1.1,
  config: {
    name: 'MCP Consultas',
    position: [1792, 0],
    parameters: {
      serverTransport: 'sse',
      endpointUrl: 'https://mcp-cars2you-readonly.cars2you.com.br/sse',
      authentication: 'bearerAuth',
      tool: { __rl: true, mode: 'id', value: 'run_query', cachedResultName: 'run_query' },
      inputMode: 'json',
      jsonInput: expr('{{ JSON.stringify({ sql: $json.sql, database: $json.database }) }}'),
      options: { timeout: 60000 }
    },
    credentials: { httpBearerAuth: newCredential('MCP Cars2You Readonly - BD SQL', 'Cc8CxzVDwvA3EysZ') }
  }
});

const carteira = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: 'Ler Carteira',
    position: [2016, 0],
    executeOnce: true,
    parameters: {
      method: 'GET',
      url: 'https://automakers.sharepoint.com/sites/N8N/_api/v2.0/drives/b!WIoPIE-Ra0WlwvYnLSod44VOGNL5_GRNoDqrqsWDT53xop-CS7vvT4Ura4LiRKaM/root:/Radar%20de%20Estoque/_dados/carteira-comercial.json:/content',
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
    name: 'Cruzar Respostas',
    position: [2240, 0],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: `return [{ json: { marcador: true } }];` }
  }
});

const tema = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Peças do Tema',
    position: [2464, 0],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: `return [{ json: { marcador: true } }];` }
  }
});

const painel = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Montar Painel',
    position: [2688, 0],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: `return [{ json: { marcador: true } }];` }
  }
});

const arquivo = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Virar Arquivo',
    position: [2912, 0],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: `return [{ json: { marcador: true } }];` }
  }
});

const subir = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: 'Subir no SharePoint',
    position: [3136, 0],
    parameters: {
      method: 'PUT',
      url: expr('{{ "https://automakers.sharepoint.com/sites/N8N/_api/v2.0/drives/b!WIoPIE-Ra0WlwvYnLSod44VOGNL5_GRNoDqrqsWDT53xop-CS7vvT4Ura4LiRKaM/root:/" + $json.caminho + ":/content" }}'),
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
