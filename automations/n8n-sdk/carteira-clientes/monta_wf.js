/* Gera os workflows da Carteira de Clientes a partir dos arquivos dos nós.

   node monta_wf.js            → importar.wf.ts e carteira.wf.ts (sem o sal: __SAL__ fica no texto)
   node monta_wf.js --envio    → *.envio.wf.ts com o SAL de ~/.paineis-n8n.env (fora do git; mandar e apagar)

   O código de cada nó Code vai como string JSON (não como template literal), para as barras invertidas das
   expressões regulares chegarem intactas. Não editar os .wf.ts à mão. */
const fs = require('fs');
const path = require('path');
const { no } = require('./nos');
const { CAMPOS } = require('./campos');
const { lerEnv } = require('../portal-paginas/gera-conta');

const IDS = {
  projeto: 'yAo7DiqDfz6XfXyv',
  usuarios: 'yYnCUsiEcGeQf8lX',
  carteira: '4BhRj8bWFZyaPG9N',
  historico: 'xRliizI7yGUqb7N0'
};
const PLANILHA = 'https://automakers.sharepoint.com/sites/N8N/_api/v2.0/shares/u!aHR0cHM6Ly9hdXRvbWFrZXJzLW15LnNoYXJlcG9pbnQuY29tLzp4Oi9nL3BlcnNvbmFsL2Rvbml6ZXRpX2p1bmlvcl9jYXJzMnlvdV9jb21fYnIvSVFBWkktQXJTb2xJUXA3TDdRbFBSOGJCQWMzckFWbWQ0UllBSGFlSnR6ZnNjbHM_ZT11RDBLYXA/driveItem/content';
const CRED_SP = "newCredential('Microsoft SharePoint Conta PowerBI/Automações', 'AOTm9J6pFcF0DS6g')";
const REALM = 'Basic realm="Paineis Cars2You", charset="UTF-8"';

const J = (x) => JSON.stringify(x);
const tabela = (id, nome) => `{ __rl: true, mode: 'id', value: ${J(id)}, cachedResultName: ${J(nome)} }`;

function code(v, nome, pos, jsCode, extra) {
  return `const ${v} = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: ${J(nome)},
    position: ${J(pos)},${extra || ''}
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: ${J(jsCode)} }
  }
});
`;
}

function lerTabela(v, nome, pos, id, rotulo) {
  return `const ${v} = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: ${J(nome)},
    position: ${J(pos)},
    executeOnce: true,
    alwaysOutputData: true,
    parameters: { resource: 'row', operation: 'get', dataTableId: ${tabela(id, rotulo)}, returnAll: true }
  }
});
`;
}

function colunasAuto() {
  return `{ mappingMode: 'autoMapInputData', value: {}, matchingColumns: [], schema: [] }`;
}

function colunas(lista) {
  const valor = lista.map((c) => `${c}: expr(${J('{{ $json.' + c + ' }}')})`).join(', ');
  const schema = lista.map((c) => `{ id: ${J(c)}, displayName: ${J(c)}, required: false, defaultMatch: false, display: true, type: ${J(c === 'versao' ? 'number' : 'string')}, canBeUsedToMatch: true }`).join(',\n          ');
  return `{
        mappingMode: 'defineBelow',
        value: { ${valor} },
        matchingColumns: [],
        schema: [
          ${schema}
        ]
      }`;
}

function seCondicao(v, nome, pos, esquerda, op, direita) {
  const operador = op === 'true'
    ? `{ type: 'boolean', operation: 'true', singleValue: true }`
    : `{ type: 'string', operation: 'equals' }`;
  return `const ${v} = ifElse({
  version: 2.2,
  config: {
    name: ${J(nome)},
    position: ${J(pos)},
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' },
        conditions: [{ leftValue: expr(${J(esquerda)}), operator: ${operador}${op === 'true' ? '' : ', rightValue: ' + J(direita)} }],
        combinator: 'and'
      }
    }
  }
});
`;
}

function responder(v, nome, pos, como, corpo, status, cabecalhos) {
  const cab = (cabecalhos || []).map((c) => `{ name: ${J(c[0])}, value: ${J(c[1])} }`).join(', ');
  const corpoTxt = como === 'firstIncomingItem' ? '' : `responseBody: ${J(corpo)}, `;
  return `const ${v} = node({
  type: 'n8n-nodes-base.respondToWebhook',
  version: 1.5,
  config: {
    name: ${J(nome)},
    position: ${J(pos)},
    parameters: { respondWith: ${J(como)}, ${corpoTxt}options: { responseCode: ${typeof status === 'number' ? status : 'expr(' + J(status) + ')'}, responseHeaders: { entries: [${cab}] }, enableStreaming: false } }
  }
});
`;
}

function webhook(v, nome, pos, metodo, caminho) {
  return `const ${v} = trigger({
  type: 'n8n-nodes-base.webhook',
  version: 2.2,
  config: {
    name: ${J(nome)},
    position: ${J(pos)},
    parameters: { httpMethod: ${J(metodo)}, path: ${J(caminho)}, authentication: 'none', responseMode: 'responseNode', options: {} }
  }
});
`;
}

/* ═══ Importar Carteira ═══ */
function importar(trocas) {
  const COLS = CAMPOS.map((c) => c.col);
  const abas = "const b = $('Baixar Planilha').first().binary;\n" +
    "const nomes = [];\n" +
    "$('Ler Todos').all().forEach((i) => { const c = String(i.json['Consultor Responsavel'] || '').trim(); if (c && nomes.indexOf(c) < 0) nomes.push(c); });\n" +
    "if (nomes.length < 2) throw new Error('Abas: só ' + nomes.length + ' consultor(es) em Todos os Clientes.');\n" +
    "return nomes.sort().map((n) => ({ json: { aba: n }, binary: b }));\n";
  const rel = "const r = $input.first().json._resumo || {};\nreturn [{ json: r }];\n";
  const so = "return $input.all().map((i) => { const r = Object.assign({}, i.json); delete r._acao; delete r._resumo; return { json: r }; });\n";
  return `import { workflow, node, trigger, ifElse, expr, newCredential } from '@n8n/workflow-sdk';

/* Importar Carteira (Parte 3 do PLANO da Carteira de Clientes): lê a planilha de carteiras do SharePoint (a mesma do
   Carteira Comercial), junta a aba "Todos os Clientes" com as abas de cada consultor e grava na Data Table
   "Carteira Clientes". Manual. Rodar de novo é seguro: atualiza pelo CNPJ e não apaga o que foi editado no painel.
   Gerado por carteira-clientes/monta_wf.js. Não editar à mão. */

const rodar = trigger({ type: 'n8n-nodes-base.manualTrigger', version: 1, config: { name: 'Rodar', position: [0, 0] } });

const baixar = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.2,
  config: {
    name: 'Baixar Planilha',
    position: [224, 0],
    parameters: { url: ${J(PLANILHA)}, authentication: 'predefinedCredentialType', nodeCredentialType: 'microsoftSharePointOAuth2Api', options: { response: { response: { responseFormat: 'file' } } } },
    credentials: { microsoftSharePointOAuth2Api: ${CRED_SP} }
  }
});

const lerTodos = node({
  type: 'n8n-nodes-base.extractFromFile',
  version: 1.1,
  config: {
    name: 'Ler Todos',
    position: [448, 0],
    parameters: { operation: 'xlsx', options: { headerRow: true, readAsString: true, sheetName: 'Todos os Clientes' } }
  }
});

${code('abas', 'Abas', [672, 0], abas)}
const lerAbas = node({
  type: 'n8n-nodes-base.extractFromFile',
  version: 1.1,
  config: {
    name: 'Ler Abas',
    position: [896, 0],
    onError: 'continueRegularOutput',
    parameters: { operation: 'xlsx', options: { headerRow: true, rawData: true, sheetName: expr('{{ $json.aba }}') } }
  }
});

${lerTabela('existentes', 'Ler Existentes', [1120, 0], IDS.carteira, 'Carteira Clientes')}
${code('normalizar', 'Normalizar', [1344, 0], no('normalizar-carteira', trocas))}
${code('relatorio', 'Relatório', [1568, -160], rel, '\n    executeOnce: true,')}
${seCondicao('nova', 'Loja nova?', [1568, 64], '{{ $json._acao }}', 'equals', 'inserir')}
${code('soNovas', 'Só colunas (novas)', [1792, -32], so)}
${code('soExistentes', 'Só colunas (existentes)', [1792, 160], so)}
const inserir = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Inserir',
    position: [2016, -32],
    parameters: {
      resource: 'row', operation: 'insert', dataTableId: ${tabela(IDS.carteira, 'Carteira Clientes')},
      columns: ${colunasAuto()},
      options: { optimizeBulk: true }
    }
  }
});

const atualizar = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Atualizar',
    position: [2016, 160],
    parameters: {
      resource: 'row', operation: 'upsert', dataTableId: ${tabela(IDS.carteira, 'Carteira Clientes')}, matchType: 'allConditions',
      filters: { conditions: [{ keyName: 'cnpj', condition: 'eq', keyValue: expr('{{ $json.cnpj }}') }] },
      columns: ${colunasAuto()}
    }
  }
});

export default workflow('importar-carteira', 'Importar Carteira (Carteira de Clientes)')
  .add(rodar)
  .to(baixar)
  .to(lerTodos)
  .to(abas)
  .to(lerAbas)
  .to(existentes)
  .to(normalizar)
  .to(relatorio)
  .add(normalizar)
  .to(nova.onTrue(soNovas.to(inserir)).onFalse(soExistentes.to(atualizar)));
`;
}

/* ═══ Carteira Clientes (página, dados, gravação) — preenchido na Parte 4/5 ═══ */
let carteira = null;
try { carteira = require('./monta_carteira'); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; }

function escrever(envio) {
  const env = lerEnv();
  if (envio && !env.SAL) throw new Error('falta SAL em ~/.paineis-n8n.env');
  const trocas = envio ? { __SAL__: env.SAL } : {};
  const saidas = [['importar', importar(trocas)]];
  if (carteira) saidas.push(['carteira', carteira.montar(trocas, { code, lerTabela, colunas, seCondicao, responder, webhook, tabela, IDS, J, REALM })]);
  saidas.push(['distribuir', require('./monta_distribuir').montar(trocas, { code, lerTabela, tabela, IDS, J })]);
  saidas.forEach(([n, t]) => {
    const arq = path.join(__dirname, n + (envio ? '.envio' : '') + '.wf.ts');
    fs.writeFileSync(arq, t);
    console.log(path.basename(arq), Buffer.byteLength(t), 'bytes');
  });
}

if (require.main === module) escrever(process.argv.indexOf('--envio') >= 0);
module.exports = { IDS, importar, ajudantes: { code, lerTabela, colunas, seCondicao, responder, webhook, tabela, IDS, J, REALM } };
