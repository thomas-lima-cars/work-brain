/* Monta acompanhamento-financeiro.wf.ts (Workflow SDK) com os nós *.js desta pasta. node build_wf.js */
const fs = require('fs');
const path = require('path');
const DRIVE = 'https://automakers.sharepoint.com/sites/N8N/_api/v2.0/drives/b!WIoPIE-Ra0WlwvYnLSod44VOGNL5_GRNoDqrqsWDT53xop-CS7vvT4Ura4LiRKaM/root:/';
const SP = "{ microsoftSharePointOAuth2Api: newCredential('Microsoft SharePoint Conta PowerBI/Automações', 'AOTm9J6pFcF0DS6g') }";
const cod = (v, nome, arq, x) => `const ${v} = node({ type: 'n8n-nodes-base.code', version: 2, config: { name: '${nome}', position: [${x}, 0],
  parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: ${JSON.stringify(fs.readFileSync(path.join(__dirname, arq), 'utf8').replace(/\r\n/g, '\n'))} } } });
`;
const ler = (v, nome, url, formato, x) => `const ${v} = node({ type: 'n8n-nodes-base.httpRequest', version: 4.5, config: { name: '${nome}', position: [${x}, 0], executeOnce: true,
  parameters: { method: 'GET', url: '${DRIVE}${url}:/content', authentication: 'predefinedCredentialType', nodeCredentialType: 'microsoftSharePointOAuth2Api',
    options: { timeout: 60000, response: { response: { responseFormat: '${formato}' } } } }, credentials: ${SP} } });
`;
const s = `import { workflow, node, trigger, ifElse, newCredential, expr } from '@n8n/workflow-sdk';
const rodar = trigger({ type: 'n8n-nodes-base.manualTrigger', version: 1, config: { name: 'Rodar Agora', position: [0, -100] } });
const agenda = trigger({ type: 'n8n-nodes-base.scheduleTrigger', version: 1.3, config: { name: 'Todo dia 7h', position: [0, 100],
  parameters: { rule: { interval: [{ field: 'cronExpression', expression: '0 7 * * *' }] } } } });
` + cod('planejar', 'Planejar', 'planejar.js', 224) + cod('chamada', 'Chamada', 'chamada.js', 448) +
`const esperar = node({ type: 'n8n-nodes-base.wait', version: 1.1, config: { name: 'Esperar se o Omie pediu', position: [672, 0],
  parameters: { resume: 'timeInterval', amount: expr('{{ $json.espera }}'), unit: 'seconds' } } });
const omie = node({ type: 'n8n-nodes-base.httpRequest', version: 4.5, config: { name: 'Chamar Omie', position: [896, 0],
  parameters: { method: 'POST', url: expr('{{ "https://app.omie.com.br/api/v1/" + $json.servico + "/" }}'),
    authentication: 'genericCredentialType', genericAuthType: 'httpCustomAuth', sendBody: true, contentType: 'json', specifyBody: 'json',
    jsonBody: expr('{{ JSON.stringify({ call: $json.metodo, param: [$json.filtros] }) }}'),
    options: { timeout: 90000, response: { response: { neverError: true, responseFormat: 'json' } } } },
  credentials: { httpCustomAuth: newCredential('Omie Cars2you', 'GGbHRQuF6T8kr0yI') } } });
` + cod('guardar', 'Guardar Página', 'guardar-pagina.js', 1120) +
`const acabou = ifElse({ version: 2.2, config: { name: 'Acabou?', position: [1344, 0], parameters: { conditions: {
  options: { caseSensitive: true, leftValue: '', typeValidation: 'strict' }, combinator: 'and',
  conditions: [{ leftValue: expr('{{ $json.fim }}'), rightValue: true, operator: { type: 'boolean', operation: 'true', singleValue: true } }] } } } });
` + cod('preparar', 'Preparar Dados', 'preparar-dados.js', 1568) +
`const placas = node({ type: '@n8n/n8n-nodes-langchain.mcpClient', version: 1.1, config: { name: 'Consultar Placas', position: [1792, 0],
  parameters: { serverTransport: 'sse', endpointUrl: 'https://mcp-cars2you-readonly.cars2you.com.br/sse', authentication: 'bearerAuth',
    tool: { __rl: true, mode: 'id', value: 'run_query' }, inputMode: 'json',
    jsonInput: expr('{{ JSON.stringify({ sql: $json.sql, database: $json.database }) }}'), options: { timeout: 60000 } },
  credentials: { httpBearerAuth: newCredential('MCP Cars2You Readonly - BD SQL', 'Cc8CxzVDwvA3EysZ') } } });
` + ler('carteira', 'Ler Carteira', 'Acompanhamento%20financeiro/_dados/carteira-comercial.json', 'json', 2016) +
ler('modelo', 'Ler Modelo', 'Acompanhamento%20financeiro/_dados/modelo-painel.html', 'text', 2240) +
cod('montar', 'Montar Painel', 'montar-painel.js', 2464) +
`const subir = node({ type: 'n8n-nodes-base.httpRequest', version: 4.5, config: { name: 'Publicar no SharePoint', position: [2688, 0],
  parameters: { method: 'PUT', url: expr('{{ "${DRIVE}" + $json.caminho + ":/content" }}'),
    authentication: 'predefinedCredentialType', nodeCredentialType: 'microsoftSharePointOAuth2Api', sendBody: true, contentType: 'binaryData',
    inputDataFieldName: 'data', options: { timeout: 180000 } }, credentials: ${SP} } });

export default workflow('acompanhamento-financeiro-omie', 'Acompanhamento Financeiro (Omie)', {
  timezone: 'America/Sao_Paulo', executionOrder: 'v1', saveDataSuccessExecution: 'none', saveManualExecutions: false, executionTimeout: 900, availableInMCP: true })
  .add(rodar).to(planejar).to(chamada).to(esperar).to(omie).to(guardar)
  .to(acabou.onTrue(preparar.to(placas.to(carteira.to(modelo.to(montar.to(subir)))))).onFalse(chamada))
  .add(agenda).to(planejar);
`;
fs.writeFileSync(path.join(__dirname, 'acompanhamento-financeiro.wf.ts'), s);
console.log('wf.ts:', s.length, 'caracteres');
