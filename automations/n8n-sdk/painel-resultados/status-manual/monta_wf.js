/* Gera status-manual.wf.ts (o workflow do webhook) a partir dos nós Code desta pasta.

     node status-manual/monta_wf.js              -> status-manual.wf.ts com __LEITURA__, __EDICAO__ e __TABELA_ID__
     node status-manual/monta_wf.js --envio      -> status-manual.envio.wf.ts (fora do git) com os valores de
                                                    ~/.status-pagamento-n8n.env (LEITURA=, EDICAO=, TABELA_ID=)

   O .wf.ts do repo nunca leva chave. O de envio é o que vai ao n8n e se apaga depois. */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { enxuga } = require('../_enxuga');

const aqui = __dirname;
const ler = (f) => fs.readFileSync(path.join(aqui, f), 'utf8').split(String.fromCharCode(13, 10)).join(String.fromCharCode(10));
const codigo = (f) => {
  const t = enxuga(ler(f));
  [[String.fromCharCode(92), 'barra invertida'], [String.fromCharCode(96), 'crase'], ['$' + '{', '${']].forEach((p) => {
    if (t.indexOf(p[0]) >= 0) throw new Error(f + ' tem ' + p[1] + ': quebraria o literal do .wf.ts');
  });
  return t;
};

const TABELA = "{ __rl: true, mode: 'id', value: '__TABELA_ID__', cachedResultName: 'Status Pagamento Manual' }";
const wf = `import { workflow, node, trigger, ifElse, expr } from '@n8n/workflow-sdk';

/* Status de Pagamento Manual (16/12, teste): o status de pagamento lançado à mão no Painel de Resultados,
   por placa, numa Data Table do n8n ("Status Pagamento Manual"). O painel lê pelo GET e grava pelo POST.

   - GET  /webhook/status-pagamento?k=<leitura>   -> { ok, lido_em, total, status: { PLACA: { st, em, obs, quem } } }
   - POST /webhook/status-pagamento  (form-urlencoded: chave, placa, status, obs, quem)
          -> { ok, placa, status, obs, quem, em, removido }. status "Voltar ao banco" apaga a linha.
   - Sem a chave certa o n8n responde 200 {"message":"Webhook call received"} e não cria execução.
   - Gerado por status-manual/monta_wf.js. Não editar à mão. */

const ler = trigger({
  type: 'n8n-nodes-base.webhook',
  version: 2.2,
  config: {
    name: 'Ler Status (GET)',
    position: [0, 0],
    parameters: {
      httpMethod: 'GET',
      path: 'status-pagamento',
      authentication: 'none',
      responseMode: 'lastNode',
      responseData: 'firstEntryJson',
      options: { allowedOrigins: '*', onlyRunIf: "={{ $json.query.k === '__LEITURA__' }}" }
    }
  }
});

const buscar = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Buscar Status',
    position: [224, 0],
    alwaysOutputData: true,
    parameters: { resource: 'row', operation: 'get', dataTableId: ${TABELA}, returnAll: true }
  }
});

const montarJson = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Montar JSON',
    position: [448, 0],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: \`${codigo('montar-json.js')}\` }
  }
});

const gravar = trigger({
  type: 'n8n-nodes-base.webhook',
  version: 2.2,
  config: {
    name: 'Gravar Status (POST)',
    position: [0, 320],
    parameters: {
      httpMethod: 'POST',
      path: 'status-pagamento',
      authentication: 'none',
      responseMode: 'lastNode',
      responseData: 'firstEntryJson',
      options: { allowedOrigins: '*', onlyRunIf: "={{ $json.body.chave === '__EDICAO__' }}" }
    }
  }
});

const conferir = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Conferir Pedido',
    position: [224, 320],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: \`${codigo('conferir-pedido.js')}\` }
  }
});

const volta = ifElse({
  version: 2.2,
  config: {
    name: 'Voltar ao banco?',
    position: [448, 320],
    parameters: {
      conditions: {
        combinator: 'and',
        options: { caseSensitive: true, leftValue: '', typeValidation: 'strict', version: 2 },
        conditions: [{ leftValue: expr('{{ $json.remover }}'), rightValue: true, operator: { type: 'boolean', operation: 'true', singleValue: true } }]
      }
    }
  }
});

const apagar = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Apagar Status',
    position: [672, 224],
    alwaysOutputData: true,
    parameters: {
      resource: 'row', operation: 'deleteRows', dataTableId: ${TABELA}, matchType: 'allConditions',
      filters: { conditions: [{ keyName: 'placa', condition: 'eq', keyValue: expr('{{ $json.placa }}') }] }
    }
  }
});

const salvar = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Salvar Status',
    position: [672, 416],
    parameters: {
      resource: 'row', operation: 'upsert', dataTableId: ${TABELA}, matchType: 'allConditions',
      filters: { conditions: [{ keyName: 'placa', condition: 'eq', keyValue: expr('{{ $json.placa }}') }] },
      columns: {
        mappingMode: 'defineBelow',
        value: {
          placa: expr('{{ $json.placa }}'), status: expr('{{ $json.status }}'), obs: expr('{{ $json.obs }}'),
          quem: expr('{{ $json.quem }}'), alterado_em: expr('{{ $json.alterado_em }}')
        },
        matchingColumns: [],
        schema: [
          { id: 'placa', displayName: 'placa', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: 'status', displayName: 'status', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: 'obs', displayName: 'obs', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: 'quem', displayName: 'quem', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: 'alterado_em', displayName: 'alterado_em', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true }
        ]
      }
    }
  }
});

const resposta = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Resposta',
    position: [896, 320],
    executeOnce: true,
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: \`${codigo('resposta.js')}\` }
  }
});

export default workflow('status-pagamento-manual', 'Status de Pagamento Manual (teste)')
  .add(ler)
  .to(buscar)
  .to(montarJson)
  .add(gravar)
  .to(conferir)
  .to(volta.onTrue(apagar.to(resposta)).onFalse(salvar.to(resposta)));
`;

const envio = process.argv[2] === '--envio';
let saida = wf;
if (envio) {
  const env = fs.readFileSync(path.join(os.homedir(), '.status-pagamento-n8n.env'), 'utf8');
  const v = {};
  env.split(String.fromCharCode(10)).forEach((l) => { const i = l.indexOf('='); if (i > 0) v[l.slice(0, i).trim()] = l.slice(i + 1).trim(); });
  ['LEITURA', 'EDICAO', 'TABELA_ID'].forEach((k) => {
    if (!v[k]) throw new Error('falta ' + k + ' em ~/.status-pagamento-n8n.env');
    saida = saida.split('__' + k + '__').join(v[k]);
  });
}
const nome = envio ? 'status-manual.envio.wf.ts' : 'status-manual.wf.ts';
fs.writeFileSync(path.join(aqui, nome), saida, 'utf8');
console.log('✓ status-manual/' + nome + ' · ' + Math.round(Buffer.byteLength(saida) / 1024) + ' KB');
