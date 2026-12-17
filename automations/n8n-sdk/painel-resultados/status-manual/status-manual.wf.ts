import { workflow, node, trigger, ifElse, expr } from '@n8n/workflow-sdk';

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
    parameters: { resource: 'row', operation: 'get', dataTableId: { __rl: true, mode: 'id', value: '__TABELA_ID__', cachedResultName: 'Status Pagamento Manual' }, returnAll: true }
  }
});

const montarJson = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Montar JSON',
    position: [448, 0],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: `const STATUS = ['Pago', 'Em confirmação', 'Aguardando pagamento', 'Cancelada'];
const txt = (x) => String(x === null || x === undefined ? '' : x).trim();
const status = {};
$('Buscar Status').all().map((i) => i.json).forEach((r) => {
  const pl = txt(r && r.placa).toUpperCase();
  const st = txt(r && r.status);
  if (!pl || STATUS.indexOf(st) < 0) return;
  status[pl] = { st: st, em: txt(r.alterado_em), obs: txt(r.obs), quem: txt(r.quem) };
});
const lido_em = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 16).split('T').join(' ');
return [{ json: { ok: true, lido_em: lido_em, total: Object.keys(status).length, status: status } }];
` }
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
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: `const STATUS = ['Pago', 'Em confirmação', 'Aguardando pagamento', 'Cancelada'];
const VOLTA = 'Voltar ao banco';
const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const DIG = '0123456789';
const txt = (x) => String(x === null || x === undefined ? '' : x).trim();
const so = (s, ok) => s.split('').filter((c) => ok.indexOf(c) >= 0).join('');
const b = $input.first().json.body || {};
const placa = so(txt(b.placa).toUpperCase(), LETRAS + DIG);
const formato = placa.length === 7 && [0, 1, 2].every((i) => LETRAS.indexOf(placa.charAt(i)) >= 0) &&
  DIG.indexOf(placa.charAt(3)) >= 0 && [5, 6].every((i) => DIG.indexOf(placa.charAt(i)) >= 0);
if (!formato) throw new Error('placa fora do formato: ' + txt(b.placa).slice(0, 12));
const status = txt(b.status);
const remover = status === VOLTA;
if (!remover && STATUS.indexOf(status) < 0) throw new Error('status desconhecido: ' + status.slice(0, 40));
const quem = txt(b.quem).slice(0, 60);
if (quem.length < 2) throw new Error('falta o nome de quem alterou');
const obs = txt(b.obs).slice(0, 200);
const alterado_em = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 16).split('T').join(' ');
return [{ json: { placa: placa, status: remover ? '' : status, obs: obs, quem: quem, alterado_em: alterado_em, remover: remover } }];
` }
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
      resource: 'row', operation: 'deleteRows', dataTableId: { __rl: true, mode: 'id', value: '__TABELA_ID__', cachedResultName: 'Status Pagamento Manual' }, matchType: 'allConditions',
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
      resource: 'row', operation: 'upsert', dataTableId: { __rl: true, mode: 'id', value: '__TABELA_ID__', cachedResultName: 'Status Pagamento Manual' }, matchType: 'allConditions',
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
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: `const p = $('Conferir Pedido').first().json;
return [{ json: { ok: true, placa: p.placa, status: p.status, obs: p.obs, quem: p.quem, em: p.alterado_em, removido: p.remover } }];
` }
  }
});

export default workflow('status-pagamento-manual', 'Status de Pagamento Manual (teste)')
  .add(ler)
  .to(buscar)
  .to(montarJson)
  .add(gravar)
  .to(conferir)
  .to(volta.onTrue(apagar.to(resposta)).onFalse(salvar.to(resposta)));
