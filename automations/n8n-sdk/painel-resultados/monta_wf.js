/* Gera o workflow "Painel de Resultados" servido pelo n8n (22/12), com login por conta como a Carteira de Clientes.

   node _prepara-n8n.js && node monta_wf.js     → painel-resultados.wf.ts (inteiro, sem o sal: __SAL__ fica no texto)
                                                   e painel-resultados.esqueleto.wf.ts (nós Code com marcador, para criar)
   node monta_wf.js --envio                      → também painel-resultados.envio-ops.json: o código de cada nó Code, com o
                                                   SAL de ~/.paineis-n8n.env (fora do git; mandar por update_workflow e apagar)

   Oito cadeias num workflow:
     De hora em hora 9h-18h / Rodar → Montar Consultas → MCP Consultas → Ler Carteira → Cruzar Resultados →
       Guardar Dados → Subir Dados (JSON em Painel de Resultados/_dados/ no SharePoint; o HTML de lá parou)
     GET  paineis/resultados          a tela de login (portal-paginas/tela-login.js), sem dado nenhum
     POST paineis/resultados-abrir    Ler Usuarios → Conferir Acesso → liberado? → Ler Dados Guardados → Ler Status
                                      Manual → Ler Cancelamentos → Peças do Tema → Peças do Navegador → Montar Painel → HTML   (401/403)
     POST paineis/resultados-salvar   Ler Usuarios → Conferir Acesso → liberado? → Ler Linha → Validar Status → gravar? →
                                      Só o Registro → Gravar Status (upsert pelo neg) → Só o Histórico → Inserir
                                      Histórico → JSON                                                     (400/401/403)
                                      (só o pagamento, desde 24/12)
     POST paineis/resultados-cancelar Ler Usuarios → Conferir Acesso → liberado? → Ler Linha → Validar Cancelamento → gravar? →
                                      com anexo? → Separar Anexos → Subir Anexo (SharePoint) → Só o Cancelamento → Gravar
                                      Cancelamento (upsert pelo neg) → histórico → JSON                    (400/401/403)
     POST paineis/resultados-anexo    Ler Usuarios → Conferir Acesso → liberado? → Ler Linha → Achar Anexo → achou? → Baixar
                                      Anexo → o arquivo                                                    (401/403/404)
     POST paineis/resultados-historico  Ler Usuarios → Conferir Acesso → liberado? → Ler Histórico (só o neg pedido) →
                                      Montar Histórico → JSON                                         (401/403)
     POST paineis/resultados-senha    a troca de senha da Carteira (portal-paginas/trocar-senha.js)

   Abrir = 2 execuções (a tela de login e a página), Salvar = 1, Cancelar = 1, Baixar anexo = 1, Histórico = 1, Trocar senha = 1.
   O código de cada nó Code vai como string JSON. Não editar os .wf.ts à mão. */
const fs = require('fs');
const path = require('path');
const { montar } = require('../portal-paginas/no-code');
const { lerEnv } = require('../portal-paginas/gera-conta');
const { telaLogin } = require('../portal-paginas/tela-login');

const ENVIO = process.argv.indexOf('--envio') >= 0;
const IDS = {
  projeto: 'yAo7DiqDfz6XfXyv',
  usuarios: 'yYnCUsiEcGeQf8lX',
  status: 'phFALmnseIBwQxXg',
  historico: '7K3a7RalWfxA2vCP',
  cancelamentos: 'zLJ22GJJwEQ44Yb1' /* Data Table "Resultados Cancelamentos", colunas COLS_CANCEL (criada em 24/12) */
};
const MCP_CRED = "newCredential('MCP Cars2You Readonly - BD SQL', 'Cc8CxzVDwvA3EysZ')";
const CRED_SP = "newCredential('Microsoft SharePoint Conta PowerBI/Automações', 'AOTm9J6pFcF0DS6g')";
const DRIVE = 'b!WIoPIE-Ra0WlwvYnLSod44VOGNL5_GRNoDqrqsWDT53xop-CS7vvT4Ura4LiRKaM';
const SP_BASE = 'https://automakers.sharepoint.com/sites/N8N/_api/v2.0/drives/' + DRIVE + '/root:/';
const CARTEIRA = SP_BASE + 'Radar%20de%20Estoque/_dados/carteira-comercial.json:/content';
const DADOS_URL = SP_BASE + 'Painel%20de%20Resultados/_dados/painel-resultados-dados.json:/content';
const PAGINA = 'resultados';
const MARCA = 'return [{ json: { marcador: true } }];\n';

const J = (x) => JSON.stringify(x);
const tabela = (id, nome) => `{ __rl: true, mode: 'id', value: ${J(id)}, cachedResultName: ${J(nome)} }`;
const n8n = (f) => fs.readFileSync(path.join(__dirname, 'n8n', f), 'utf8');
const portal = (f, trocas) => montar(path.join(__dirname, '..', 'portal-paginas', f + '.js'), trocas);

/* o código de cada nó Code, pelo nome do nó (o esqueleto leva o marcador; o envio, o código com o SAL) */
const CODIGO = {};
function code(v, nome, pos, jsCode, extra) {
  CODIGO[nome] = jsCode;
  return `const ${v} = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: ${J(nome)},
    position: ${J(pos)},${extra || ''}
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: ${J('/*__CODIGO__' + nome + '__*/')} }
  }
});
`;
}
function lerTabela(v, nome, pos, id, rotulo, extra) {
  return `const ${v} = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: ${J(nome)},
    position: ${J(pos)},
    executeOnce: true,
    alwaysOutputData: true,${extra || ''}
    parameters: { resource: 'row', operation: 'get', dataTableId: ${tabela(id, rotulo)}, returnAll: true }
  }
});
`;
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
function responder(v, nome, pos, corpo, status, cabecalhos) {
  const cab = (cabecalhos || []).map((c) => `{ name: ${J(c[0])}, value: ${J(c[1])} }`).join(', ');
  return `const ${v} = node({
  type: 'n8n-nodes-base.respondToWebhook',
  version: 1.5,
  config: {
    name: ${J(nome)},
    position: ${J(pos)},
    parameters: { respondWith: 'text', responseBody: ${J(corpo)}, options: { responseCode: ${typeof status === 'number' ? status : 'expr(' + J(status) + ')'}, responseHeaders: { entries: [${cab}] }, enableStreaming: false } }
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
function sharepoint(v, nome, pos, metodo, url, extra, opcoes, executaUma) {
  return `const ${v} = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: ${J(nome)},
    position: ${J(pos)},${executaUma ? '\n    executeOnce: true,' : ''}
    parameters: {
      method: ${J(metodo)},
      url: ${url},
      authentication: 'predefinedCredentialType',
      nodeCredentialType: 'microsoftSharePointOAuth2Api',${extra || ''}
      options: ${opcoes}
    },
    credentials: { microsoftSharePointOAuth2Api: ${CRED_SP} }
  }
});
`;
}
function colunas(lista) {
  const valor = lista.map((c) => `${c}: expr(${J('{{ $json.' + c + ' }}')})`).join(', ');
  const schema = lista.map((c) => `{ id: ${J(c)}, displayName: ${J(c)}, required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true }`).join(',\n          ');
  return `{
        mappingMode: 'defineBelow',
        value: { ${valor} },
        matchingColumns: [],
        schema: [
          ${schema}
        ]
      }`;
}

const COLS_STATUS = ['neg', 'placa', 'comitente', 'pagamento', 'motivo', 'obs', 'quem', 'usuario', 'alterado_em'];
const COLS_HIST = ['neg', 'placa', 'comitente', 'acao', 'pagamento_antes', 'pagamento', 'motivo_antes', 'motivo', 'obs', 'quem', 'usuario', 'em'];
const COLS_CANCEL = ['neg', 'placa', 'veiculo', 'anuncio', 'comitente', 'comprador', 'cnpj', 'consultor', 'valor_venda', 'data_solicitacao',
  'solicitante', 'segmento', 'valor_taxa', 'motivo', 'descricao', 'anexos', 'ativo', 'quem', 'usuario', 'alterado_em'];
const JSON_CAB = [['Content-Type', 'application/json; charset=utf-8'], ['Cache-Control', 'no-store']];
/* Nenhum 401 leva WWW-Authenticate: o login é a tela da própria página (portal-paginas/tela-login.js), não a janela do
   navegador, que guardava a senha no F5 e não a mandava nas chamadas da página (CSP sandbox do n8n). */
const NEGADO_CAB = JSON_CAB;
const negadoJson = '={{ JSON.stringify({ ok: false, status: $json.status, mensagem: $json.mensagem }) }}';
const conferir = (wh) => portal('conferir-acesso', { __PAGINA__: PAGINA, __WEBHOOK__: wh });

function monta() {
  const out = [];
  const add = (t) => out.push(t);

  /* ── de hora em hora: o banco vira o JSON guardado ── */
  add(`const agenda = trigger({
  type: 'n8n-nodes-base.scheduleTrigger',
  version: 1.3,
  config: {
    name: 'De hora em hora, 9h às 18h',
    position: [0, 0],
    parameters: { rule: { interval: [{ field: 'cronExpression', expression: '0 9-18 * * *' }] } }
  }
});
`);
  add(`const rodar = trigger({ type: 'n8n-nodes-base.manualTrigger', version: 1, config: { name: 'Rodar', position: [0, 224] } });
`);
  add(code('consultas', 'Montar Consultas', [224, 0], n8n('montar-consultas.js')));
  add(`const mcp = node({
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
      jsonInput: expr(${J('{{ JSON.stringify({ sql: $json.sql, database: $json.database }) }}')}),
      options: { timeout: 60000 }
    },
    credentials: { httpBearerAuth: ${MCP_CRED} }
  }
});
`);
  const JSON_60 = "{ timeout: 60000, response: { response: { responseFormat: 'json' } } }";
  add(sharepoint('carteira', 'Ler Carteira', [672, 0], 'GET', J(CARTEIRA), '', JSON_60, true));
  add(code('cruzar', 'Cruzar Resultados', [896, 0], n8n('cruzar-resultados.js')));
  add(code('guardar', 'Guardar Dados', [1120, 0], n8n('guardar-dados.js')));
  add(sharepoint('subirDados', 'Subir Dados', [1344, 0], 'PUT',
    'expr(' + J('{{ ' + J(SP_BASE) + ' + $json.caminho + ' + J(':/content') + ' }}') + ')',
    "\n      sendBody: true,\n      contentType: 'binaryData',\n      inputDataFieldName: 'data',", '{ timeout: 180000 }'));

  /* ── GET paineis/resultados: a tela de login, sem dado · POST paineis/resultados-abrir: a página ── */
  const YP = 560;
  add(webhook('whLogin', 'Webhook Login', [0, YP - 224], 'GET', 'paineis/resultados'));
  add(responder('telaDeLogin', 'Tela de Login', [224, YP - 224], telaLogin({ titulo: 'Painel de Resultados', abrir: './resultados-abrir' }), 200,
    [['Content-Type', 'text/html; charset=utf-8'], ['Cache-Control', 'no-store'], ['X-Frame-Options', 'DENY']]));
  add(webhook('whPag', 'Webhook Página', [0, YP], 'POST', 'paineis/resultados-abrir'));
  add(lerTabela('usuPag', 'Ler Usuarios (Página)', [224, YP], IDS.usuarios, 'Acesso Paineis'));
  add(code('confPag', 'Conferir Acesso (Página)', [448, YP], conferir('Webhook Página')));
  add(seCondicao('libPag', 'Liberado? (Página)', [672, YP], '{{ $json.liberado }}', 'true'));
  add(sharepoint('lerGuardados', 'Ler Dados Guardados', [896, YP - 96], 'GET', J(DADOS_URL), '', JSON_60, true));
  add(lerTabela('statusPag', 'Ler Status Manual', [1120, YP - 96], IDS.status, 'Resultados Status Manual'));
  add(lerTabela('cancelPag', 'Ler Cancelamentos', [1232, YP - 288], IDS.cancelamentos, 'Resultados Cancelamentos'));
  add(code('tema', 'Peças do Tema', [1344, YP - 96], n8n('pecas-tema.js'), '\n    executeOnce: true,'));
  add(code('navegador', 'Peças do Navegador', [1568, YP - 96], n8n('pecas-navegador.js'), '\n    executeOnce: true,'));
  add(code('painel', 'Montar Painel', [1792, YP - 96], n8n('montar-painel.js'), '\n    executeOnce: true,'));
  add(responder('respPag', 'Responder Página', [2016, YP - 96], '={{ $json.html }}', 200,
    [['Content-Type', 'text/html; charset=utf-8'], ['Cache-Control', 'no-store'], ['X-Frame-Options', 'DENY']]));
  add(responder('negPag', 'Negado (Página)', [896, YP + 96], negadoJson, '{{ $json.status }}', NEGADO_CAB));

  /* ── POST paineis/resultados-salvar: o status manual ── */
  const YS = 1000;
  add(webhook('whSalvar', 'Webhook Salvar', [0, YS], 'POST', 'paineis/resultados-salvar'));
  add(lerTabela('usuSalvar', 'Ler Usuarios (Salvar)', [224, YS], IDS.usuarios, 'Acesso Paineis'));
  add(code('confSalvar', 'Conferir Acesso (Salvar)', [448, YS], conferir('Webhook Salvar')));
  add(seCondicao('libSalvar', 'Liberado? (Salvar)', [672, YS], '{{ $json.liberado }}', 'true'));
  add(`const linhaSalvar = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Ler Linha (Salvar)',
    position: [896, ${YS - 96}],
    executeOnce: true,
    alwaysOutputData: true,
    parameters: {
      resource: 'row', operation: 'get', dataTableId: ${tabela(IDS.status, 'Resultados Status Manual')}, matchType: 'allConditions',
      filters: { conditions: [{ keyName: 'neg', condition: 'eq', keyValue: expr(${J("{{ String((($('Webhook Salvar').first().json.body || {}).neg) || '-') }}")}) }] },
      returnAll: true
    }
  }
});
`);
  add(code('validar', 'Validar Status', [1120, YS - 96], n8n('validar-status.js')));
  add(seCondicao('gravarSe', 'Gravar?', [1344, YS - 96], '{{ $json.acao }}', 'equals', 'gravar'));
  add(code('soReg', 'Só o Registro', [1568, YS - 192], "return [{ json: $('Validar Status').first().json.gravar }];\n"));
  add(`const gravarStatus = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Gravar Status',
    position: [1792, ${YS - 192}],
    parameters: {
      resource: 'row', operation: 'upsert', dataTableId: ${tabela(IDS.status, 'Resultados Status Manual')}, matchType: 'allConditions',
      filters: { conditions: [{ keyName: 'neg', condition: 'eq', keyValue: expr(${J('{{ $json.neg }}')}) }] },
      columns: ${colunas(COLS_STATUS)}
    }
  }
});
`);
  add(code('soHist', 'Só o Histórico', [2016, YS - 192], "return [{ json: $('Validar Status').first().json.historico }];\n", '\n    executeOnce: true,'));
  add(`const insHist = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Inserir Histórico',
    position: [2240, ${YS - 192}],
    parameters: {
      resource: 'row', operation: 'insert', dataTableId: ${tabela(IDS.historico, 'Resultados Historico')},
      columns: ${colunas(COLS_HIST)}
    }
  }
});
`);
  add(responder('respSalvo', 'Responder Salvo', [2464, YS - 192], "={{ JSON.stringify($('Validar Status').first().json.resposta) }}", 200, JSON_CAB));
  add(responder('respValidar', 'Responder Validação', [1568, YS], '={{ JSON.stringify($json.resposta) }}', '{{ $json.status }}', JSON_CAB));
  add(responder('negSalvar', 'Negado (Salvar)', [896, YS + 96], negadoJson, '{{ $json.status }}', NEGADO_CAB));

  /* ── POST paineis/resultados-senha: a troca da senha da própria conta (como na Carteira) ── */
  const YT = 1440;
  add(webhook('whSenha', 'Webhook Senha', [0, YT], 'POST', 'paineis/resultados-senha'));
  add(lerTabela('usuSenha', 'Ler Usuarios (Senha)', [224, YT], IDS.usuarios, 'Acesso Paineis'));
  add(code('confSenha', 'Conferir Acesso (Senha)', [448, YT], conferir('Webhook Senha')));
  add(seCondicao('libSenha', 'Liberado? (Senha)', [672, YT], '{{ $json.liberado }}', 'true'));
  add(code('validarSenha', 'Validar Senha', [896, YT - 96], portal('trocar-senha', {
    __CONFERIR__: 'Conferir Acesso (Senha)', __USUARIOS__: 'Ler Usuarios (Senha)', __WEBHOOK__: 'Webhook Senha'
  })));
  add(seCondicao('trocarSe', 'Trocar?', [1120, YT - 96], '{{ $json.acao }}', 'equals', 'gravar'));
  add(code('soHash', 'Só o Hash', [1344, YT - 192], "return [{ json: $('Validar Senha').first().json.gravar }];\n"));
  add(`const gravarSenha = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Gravar Senha',
    position: [1568, ${YT - 192}],
    alwaysOutputData: true,
    parameters: {
      resource: 'row', operation: 'update', dataTableId: ${tabela(IDS.usuarios, 'Acesso Paineis')}, matchType: 'allConditions',
      filters: { conditions: [{ keyName: 'usuario', condition: 'eq', keyValue: expr(${J("{{ $('Validar Senha').first().json.usuario }}")}) }] },
      columns: { mappingMode: 'autoMapInputData', value: {}, matchingColumns: [], schema: [] }
    }
  }
});
`);
  add(seCondicao('trocou', 'Trocou?', [1792, YT - 192], '{{ !!$json.id }}', 'true'));
  add(responder('respSenha', 'Responder Senha', [2016, YT - 288], "={{ JSON.stringify($('Validar Senha').first().json.resposta) }}", 200, JSON_CAB));
  add(responder('respSenhaErro', 'Responder Senha Não Gravada', [2016, YT - 96],
    J({ ok: false, mensagem: 'A senha não foi gravada. Tente de novo; se repetir, avise o admin.' }), 500, JSON_CAB));
  add(responder('respSenhaVal', 'Responder Validação (Senha)', [1344, YT], '={{ JSON.stringify($json.resposta) }}', '{{ $json.status }}', JSON_CAB));
  add(responder('negSenha', 'Negado (Senha)', [896, YT + 96], negadoJson, '{{ $json.status }}', NEGADO_CAB));

  /* ── POST paineis/resultados-historico: as edições manuais de uma negociação (24/12) ── */
  const YH = 1880;
  add(webhook('whHist', 'Webhook Histórico', [0, YH], 'POST', 'paineis/resultados-historico'));
  add(lerTabela('usuHist', 'Ler Usuarios (Histórico)', [224, YH], IDS.usuarios, 'Acesso Paineis'));
  add(code('confHist', 'Conferir Acesso (Histórico)', [448, YH], conferir('Webhook Histórico')));
  add(seCondicao('libHist', 'Liberado? (Histórico)', [672, YH], '{{ $json.liberado }}', 'true'));
  add(`const lerHist = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Ler Histórico',
    position: [896, ${YH - 96}],
    executeOnce: true,
    alwaysOutputData: true,
    parameters: {
      resource: 'row', operation: 'get', dataTableId: ${tabela(IDS.historico, 'Resultados Historico')}, matchType: 'allConditions',
      filters: { conditions: [{ keyName: 'neg', condition: 'eq', keyValue: expr(${J("{{ String((($('Webhook Histórico').first().json.body || {}).neg) || '-') }}")}) }] },
      returnAll: true
    }
  }
});
`);
  add(code('montHist', 'Montar Histórico', [1120, YH - 96], n8n('montar-historico.js')));
  add(responder('respHist', 'Responder Histórico', [1344, YH - 96], '={{ $json.corpo }}', 200, JSON_CAB));
  add(responder('negHist', 'Negado (Histórico)', [896, YH + 96], negadoJson, '{{ $json.status }}', NEGADO_CAB));

  /* ── POST paineis/resultados-cancelar: o cancelamento com os anexos (24/12). O arquivo sobe antes da linha: se o SharePoint
     recusar, nada fica gravado ── */
  const linhaDe = (v, nome, pos, wh) => `const ${v} = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: ${J(nome)},
    position: ${J(pos)},
    executeOnce: true,
    alwaysOutputData: true,
    parameters: {
      resource: 'row', operation: 'get', dataTableId: ${tabela(IDS.cancelamentos, 'Resultados Cancelamentos')}, matchType: 'allConditions',
      filters: { conditions: [{ keyName: 'neg', condition: 'eq', keyValue: expr(${J("{{ String((($('" + wh + "').first().json.body || {}).neg) || '-') }}")}) }] },
      returnAll: true
    }
  }
});
`;
  const urlCaminho = 'expr(' + J('{{ ' + J(SP_BASE) + ' + $json.caminho + ' + J(':/content') + ' }}') + ')';
  const YC = 2320;
  add(webhook('whCanc', 'Webhook Cancelar', [0, YC], 'POST', 'paineis/resultados-cancelar'));
  add(lerTabela('usuCanc', 'Ler Usuarios (Cancelar)', [224, YC], IDS.usuarios, 'Acesso Paineis'));
  add(code('confCanc', 'Conferir Acesso (Cancelar)', [448, YC], conferir('Webhook Cancelar')));
  add(seCondicao('libCanc', 'Liberado? (Cancelar)', [672, YC], '{{ $json.liberado }}', 'true'));
  add(linhaDe('linhaCanc', 'Ler Linha (Cancelar)', [896, YC - 96], 'Webhook Cancelar'));
  add(code('validarCanc', 'Validar Cancelamento', [1120, YC - 96], n8n('validar-cancelamento.js')));
  add(seCondicao('gravarCanc', 'Gravar Cancelamento?', [1344, YC - 96], '{{ $json.acao }}', 'equals', 'gravar'));
  add(seCondicao('temAnexo', 'Com Anexo?', [1568, YC - 192], '{{ $json.arquivos.length > 0 }}', 'true'));
  add(code('separar', 'Separar Anexos', [1792, YC - 288], n8n('separar-anexos.js')));
  add(sharepoint('subirAnexo', 'Subir Anexo', [2016, YC - 288], 'PUT', urlCaminho,
    "\n      sendBody: true,\n      contentType: 'binaryData',\n      inputDataFieldName: 'data',", '{ timeout: 60000 }'));
  add(code('soCanc', 'Só o Cancelamento', [2240, YC - 192], "return [{ json: $('Validar Cancelamento').first().json.gravar }];\n", '\n    executeOnce: true,'));
  add(`const gravarLinhaCanc = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Gravar Cancelamento',
    position: [2464, ${YC - 192}],
    parameters: {
      resource: 'row', operation: 'upsert', dataTableId: ${tabela(IDS.cancelamentos, 'Resultados Cancelamentos')}, matchType: 'allConditions',
      filters: { conditions: [{ keyName: 'neg', condition: 'eq', keyValue: expr(${J('{{ $json.neg }}')}) }] },
      columns: ${colunas(COLS_CANCEL)}
    }
  }
});
`);
  add(code('soHistCanc', 'Só o Histórico (Cancelar)', [2688, YC - 192], "return [{ json: $('Validar Cancelamento').first().json.historico }];\n", '\n    executeOnce: true,'));
  add(`const insHistCanc = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Inserir Histórico (Cancelar)',
    position: [2912, ${YC - 192}],
    parameters: {
      resource: 'row', operation: 'insert', dataTableId: ${tabela(IDS.historico, 'Resultados Historico')},
      columns: ${colunas(COLS_HIST)}
    }
  }
});
`);
  add(responder('respCanc', 'Responder Cancelado', [3136, YC - 192], "={{ JSON.stringify($('Validar Cancelamento').first().json.resposta) }}", 200, JSON_CAB));
  add(responder('respCancVal', 'Responder Validação (Cancelar)', [1568, YC], '={{ JSON.stringify($json.resposta) }}', '{{ $json.status }}', JSON_CAB));
  add(responder('negCanc', 'Negado (Cancelar)', [896, YC + 96], negadoJson, '{{ $json.status }}', NEGADO_CAB));

  /* ── POST paineis/resultados-anexo: baixa um anexo que está na linha da negociação ── */
  const YA = 2760;
  add(webhook('whAnexo', 'Webhook Anexo', [0, YA], 'POST', 'paineis/resultados-anexo'));
  add(lerTabela('usuAnexo', 'Ler Usuarios (Anexo)', [224, YA], IDS.usuarios, 'Acesso Paineis'));
  add(code('confAnexo', 'Conferir Acesso (Anexo)', [448, YA], conferir('Webhook Anexo')));
  add(seCondicao('libAnexo', 'Liberado? (Anexo)', [672, YA], '{{ $json.liberado }}', 'true'));
  add(linhaDe('linhaAnexo', 'Ler Linha (Anexo)', [896, YA - 96], 'Webhook Anexo'));
  add(code('acharAnexo', 'Achar Anexo', [1120, YA - 96], n8n('achar-anexo.js')));
  add(seCondicao('achouAnexo', 'Achou o Anexo?', [1344, YA - 96], '{{ $json.achou }}', 'true'));
  add(sharepoint('baixarAnexo', 'Baixar Anexo', [1568, YA - 192], 'GET', urlCaminho, '',
    "{ timeout: 60000, response: { response: { responseFormat: 'file', outputPropertyName: 'data' } } }", true));
  add(`const respAnexo = node({
  type: 'n8n-nodes-base.respondToWebhook',
  version: 1.5,
  config: {
    name: 'Responder Anexo',
    position: [1792, ${YA - 192}],
    parameters: { respondWith: 'binary', responseDataSource: 'set', inputFieldName: 'data', options: { responseCode: 200, responseHeaders: { entries: [
      { name: 'Content-Type', value: 'application/octet-stream' }, { name: 'Content-Disposition', value: 'attachment' },
      { name: 'X-Content-Type-Options', value: 'nosniff' }, { name: 'Cache-Control', value: 'no-store' }] } } }
  }
});
`);
  add(responder('semAnexo', 'Anexo Não Encontrado', [1568, YA], negadoJson, '{{ $json.status }}', NEGADO_CAB));
  add(responder('negAnexo', 'Negado (Anexo)', [896, YA + 96], negadoJson, '{{ $json.status }}', NEGADO_CAB));

  const liga = `export default workflow('painel-resultados', 'Painel de Resultados')
  .add(agenda).to(consultas).to(mcp).to(carteira).to(cruzar).to(guardar).to(subirDados)
  .add(rodar).to(consultas)
  .add(whLogin).to(telaDeLogin)
  .add(whPag).to(usuPag).to(confPag).to(libPag
    .onTrue(lerGuardados.to(statusPag.to(cancelPag.to(tema.to(navegador.to(painel.to(respPag)))))))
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
    .onFalse(negSenha))
  .add(whHist).to(usuHist).to(confHist).to(libHist.onTrue(lerHist.to(montHist.to(respHist))).onFalse(negHist))
  .add(whCanc).to(usuCanc).to(confCanc).to(libCanc
    .onTrue(linhaCanc.to(validarCanc.to(gravarCanc
      .onTrue(temAnexo
        .onTrue(separar.to(subirAnexo.to(soCanc)))
        .onFalse(soCanc))
      .onFalse(respCancVal))))
    .onFalse(negCanc))
  .add(soCanc).to(gravarLinhaCanc).to(soHistCanc).to(insHistCanc).to(respCanc)
  .add(whAnexo).to(usuAnexo).to(confAnexo).to(libAnexo
    .onTrue(linhaAnexo.to(acharAnexo.to(achouAnexo.onTrue(baixarAnexo.to(respAnexo)).onFalse(semAnexo))))
    .onFalse(negAnexo));`;

  return `import { workflow, node, trigger, ifElse, expr, newCredential } from '@n8n/workflow-sdk';

/* Painel de Resultados (22/12): a rodada de hora em hora guarda os dados do banco num JSON no SharePoint; a página é
   servida pelo n8n com login por conta (Data Table Acesso Paineis), o pagamento manual e o cancelamento em duas Data
   Tables, com histórico, e a troca de senha. Gerado por painel-resultados/monta_wf.js. Não editar à mão. */

${out.join('\n')}
${liga}
`;
}

const esqueleto = monta();
const comCodigo = (sal) => {
  let t = esqueleto;
  Object.keys(CODIGO).forEach((nome) => {
    const marca = J('/*__CODIGO__' + nome + '__*/');
    if (t.split(marca).length !== 2) throw new Error('marcador do nó ' + nome + ' ausente ou repetido');
    t = t.split(marca).join(J(sal ? CODIGO[nome].split('__SAL__').join(sal) : CODIGO[nome]));
  });
  return t;
};
const inteiro = comCodigo('');
fs.writeFileSync(path.join(__dirname, 'painel-resultados.wf.ts'), inteiro);
let esq = esqueleto;
Object.keys(CODIGO).forEach((nome) => { esq = esq.split(J('/*__CODIGO__' + nome + '__*/')).join(J(MARCA)); });
fs.writeFileSync(path.join(__dirname, 'painel-resultados.esqueleto.wf.ts'), esq);
console.log('painel-resultados.wf.ts', inteiro.length, 'bytes ·', Object.keys(CODIGO).length, 'nós Code · esqueleto', esq.length, 'bytes');
if (ENVIO) {
  const sal = lerEnv().SAL;
  if (!sal) throw new Error('sem SAL em ~/.paineis-n8n.env');
  if (Object.keys(IDS).some((k) => IDS[k].indexOf('__') === 0)) throw new Error('faltam os ids das Data Tables novas');
  const ops = Object.keys(CODIGO).map((nome) => ({ type: 'updateNodeParameters', nodeName: nome,
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: CODIGO[nome].split('__SAL__').join(sal) } }));
  fs.writeFileSync(path.join(__dirname, 'painel-resultados.envio-ops.json'), JSON.stringify(ops));
  console.log('painel-resultados.envio-ops.json', ops.length, 'nós (com o SAL: mandar e apagar)');
}

module.exports = { CODIGO, IDS, COLS_STATUS, COLS_HIST, COLS_CANCEL, PAGINA };
