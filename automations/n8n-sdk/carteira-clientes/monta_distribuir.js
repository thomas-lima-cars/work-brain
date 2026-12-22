/* O workflow "Distribuir Carteira" (distribuição automática, pedido de 21/12/2026), chamado pelo monta_wf.js.

   Todo dia 5h30 (e Rodar, à mão): Ler Carteira → Ler Contas → Montar Consultas → MCP Distribuição (2 consultas) →
   Distribuir → três ramos: Itens Inserir → Inserir (lojas novas, com o Marketing) · Itens Atualizar → Atualizar
   (consultor, origem e rastreio, pelo CNPJ) · Itens Histórico → Inserir Histórico (cada troca de consultor).
   Uma execução por dia. As regras estão no distribuir.js. */
const { no } = require('./nos');

/* dia em que a distribuição liga: só cadastro a partir dele (Thomas, 21/12: "só daqui pra frente"); ligada em 21/12. */
const INICIO_DISTRIBUICAO = '2026-12-21';
const CRON = '30 5 * * *';

function montar(trocas, h) {
  const { code, lerTabela, tabela, IDS, J } = h;
  const out = [];
  const add = (t) => out.push(t);
  add(`const agenda = trigger({
  type: 'n8n-nodes-base.scheduleTrigger',
  version: 1.3,
  config: { name: 'Todo dia 5h30', position: [0, 0], parameters: { rule: { interval: [{ field: 'cronExpression', expression: ${J(CRON)} }] } } }
});
`);
  add(`const rodar = trigger({ type: 'n8n-nodes-base.manualTrigger', version: 1, config: { name: 'Rodar', position: [0, 224] } });
`);
  add(lerTabela('lerCart', 'Ler Carteira', [224, 96], IDS.carteira, 'Carteira Clientes'));
  add(lerTabela('lerContas', 'Ler Contas', [448, 96], IDS.usuarios, 'Acesso Paineis'));
  add(code('consultas', 'Montar Consultas', [672, 96], no('montar-consultas-dist', Object.assign({ __INICIO__: INICIO_DISTRIBUICAO }, trocas)), '\n    executeOnce: true,'));
  add(`const mcp = node({
  type: '@n8n/n8n-nodes-langchain.mcpClient',
  version: 1.1,
  config: {
    name: 'MCP Distribuição',
    position: [896, 96],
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
`);
  add(code('dist', 'Distribuir', [1120, 96], no('distribuir', trocas)));
  const itens = (campo) => 'return ($input.first().json.' + campo + ' || []).map((r) => ({ json: r }));\n';
  add(code('itIns', 'Itens Inserir', [1344, -96], itens('inserir')));
  add(code('itAtu', 'Itens Atualizar', [1344, 96], itens('atualizar')));
  add(code('itHist', 'Itens Histórico', [1344, 288], itens('historico')));
  const auto = `{ mappingMode: 'autoMapInputData', value: {}, matchingColumns: [], schema: [] }`;
  add(`const inserir = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Inserir',
    position: [1568, -96],
    parameters: { resource: 'row', operation: 'insert', dataTableId: ${tabela(IDS.carteira, 'Carteira Clientes')}, columns: ${auto}, options: { optimizeBulk: true } }
  }
});
`);
  add(`const atualizar = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Atualizar',
    position: [1568, 96],
    parameters: {
      resource: 'row', operation: 'update', dataTableId: ${tabela(IDS.carteira, 'Carteira Clientes')}, matchType: 'allConditions',
      filters: { conditions: [{ keyName: 'cnpj', condition: 'eq', keyValue: expr(${J('{{ $json.cnpj }}')}) }] },
      columns: ${auto}
    }
  }
});
`);
  add(`const insHist = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Inserir Histórico',
    position: [1568, 288],
    parameters: { resource: 'row', operation: 'insert', dataTableId: ${tabela(IDS.historico, 'Carteira Historico')}, columns: ${auto}, options: { optimizeBulk: true } }
  }
});
`);
  return `import { workflow, node, trigger, expr, newCredential } from '@n8n/workflow-sdk';

/* Distribuir Carteira (pedido de 21/12/2026): todo dia 5h30, as lojas novas da Cars2You e da Trucks2you entram na
   Carteira Clientes com o consultor Marketing; com oferta, vão para o consultor do segmento com menos lojas; as
   distribuídas sem acesso em 6 meses voltam ao Marketing. Cada troca vai para a Carteira Historico.
   Gerado por carteira-clientes/monta_wf.js (monta_distribuir.js). Não editar à mão. */

${out.join('\n')}
export default workflow('distribuir-carteira', 'Distribuir Carteira')
  .add(agenda).to(lerCart)
  .add(rodar).to(lerCart)
  .add(lerCart).to(lerContas).to(consultas).to(mcp).to(dist)
  .add(dist).to(itIns).to(inserir)
  .add(dist).to(itAtu).to(atualizar)
  .add(dist).to(itHist).to(insHist);
`;
}

module.exports = { montar, INICIO_DISTRIBUICAO, CRON };
