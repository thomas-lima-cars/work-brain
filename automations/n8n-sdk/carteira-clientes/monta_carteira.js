/* O workflow "Carteira Clientes" (Partes 4 e 5 do PLANO), chamado pelo monta_wf.js. Seis webhooks de endereço fixo,
   cada um com a sua cadeia (o Conferir Acesso lê o cabeçalho pelo nome do webhook, por isso uma cópia por cadeia):

   GET  paineis/carteira-dados   Ler Usuarios → Conferir Acesso → liberado? → Ler Carteira → Montar Dados → JSON
   POST paineis/carteira-salvar  Ler Usuarios → Conferir Acesso → liberado? → Ler Linha → Validar Salvar → gravar? →
                                 Só Mudanças → Gravar (update com trava de versão) → gravou? → Itens Histórico →
                                 Inserir Histórico → JSON da linha nova   (gravou? não → 409)
   GET  paineis/carteira         a tela de login (portal-paginas/tela-login.js), sem dado nenhum
   POST paineis/carteira-abrir   Ler Usuarios → Conferir Acesso → liberado? → Peças da Página → Ler Carteira →
                                 Montar Dados → Montar Página (troca __DADOS__) → HTML        (só se houver a página)

   POST paineis/carteira-senha   Ler Usuarios → Conferir Acesso → liberado? → Validar Senha → trocar? → Só o Hash →
                                 Gravar Senha (update na Acesso Paineis pelo usuário) → trocou? → JSON   (21/12)

   POST paineis/carteira-historico  Ler Usuarios → Conferir Acesso → liberado? → Ler Histórico (só o CNPJ pedido) →
                                 Montar Histórico → JSON da timeline da loja   (23/12)

   Abrir = 2 execuções (a tela de login e a página), Recarregar = 1, Salvar = 1 (D17), Trocar senha = 1, Histórico = 1. */
const fs = require('fs');
const path = require('path');
const { no } = require('./nos');
const { telaLogin } = require('../portal-paginas/tela-login');

const PECA_MAX = 14000; /* caracteres de HTML por nó de peça: cabe com folga nos 56 KB da API e na leitura em partes */
/* começo das peças 2 a 5 no n8n (desde 22/12): ver pecas(). As peças 3 e 4 levam as logos */
const MARCAS = ["important}\n.area{padding-left:52px}\n.topo-acoes{", "d></label><label class=\"s-mostrar\"><input type=\"", "OCAzMDguNzE2IDE3MS4zNDEgMjk3LjU1MyAxODYuODg1IDI4", "lse if (!manter && D.eu.consultor && D.listas.co"];

function pecas(html) {
  const r = [];
  let i = 0;
  while (i < html.length) {
    let fim = Math.min(i + PECA_MAX, html.length);
    /* corta na marca da próxima peça, quando ela está por perto: a peça que não mudou fica igual à que está no n8n */
    const m = MARCAS[r.length] ? html.indexOf(MARCAS[r.length], i + 1) : -1;
    if (m > 0 && m <= i + PECA_MAX + 2000) fim = m;
    /* não cortar um par substituto (emoji) ao meio */
    if (fim < html.length && /[\ud800-\udbff]/.test(html.charAt(fim - 1))) fim--;
    r.push(html.slice(i, fim));
    i = fim;
  }
  return r;
}

function paginaHtml() {
  const arq = path.join(__dirname, 'montar-pagina.js');
  if (!fs.existsSync(arq)) return null;
  return require('./montar-pagina').html();
}

function montar(trocas, h) {
  const { code, lerTabela, seCondicao, responder, webhook, tabela, IDS, J } = h;
  const JSON_CAB = [['Content-Type', 'application/json; charset=utf-8'], ['Cache-Control', 'no-store']];
  /* Nenhum 401 leva WWW-Authenticate: o login é a tela da própria página (portal-paginas/tela-login.js), não a janela do
     navegador, que guardava a senha no F5 e não a mandava nas chamadas da página (CSP sandbox do n8n). */
  const NEGADO_CAB = JSON_CAB;
  const conferir = (pagWebhook) => no('conferir-acesso', Object.assign({ __PAGINA__: 'carteira', __WEBHOOK__: pagWebhook }, trocas));
  const dados = (sufixo) => no('montar-dados', Object.assign({
    __CONFERIR__: 'Conferir Acesso (' + sufixo + ')', __USUARIOS__: 'Ler Usuarios (' + sufixo + ')'
  }, trocas));
  const negadoJson = '={{ JSON.stringify({ ok: false, status: $json.status, mensagem: $json.mensagem }) }}';
  const out = [];
  const add = (t) => out.push(t);

  /* ── GET carteira-dados ── */
  add(webhook('whDados', 'Webhook Dados', [0, 0], 'GET', 'paineis/carteira-dados'));
  add(lerTabela('usuDados', 'Ler Usuarios (Dados)', [224, 0], IDS.usuarios, 'Acesso Paineis'));
  add(code('confDados', 'Conferir Acesso (Dados)', [448, 0], conferir('Webhook Dados')));
  add(seCondicao('libDados', 'Liberado? (Dados)', [672, 0], '{{ $json.liberado }}', 'true'));
  add(lerTabela('cartDados', 'Ler Carteira (Dados)', [896, -96], IDS.carteira, 'Carteira Clientes'));
  add(code('montDados', 'Montar Dados (Dados)', [1120, -96], dados('Dados')));
  add(responder('respDados', 'Responder Dados', [1344, -96], 'text', '={{ $json.corpo }}', 200, JSON_CAB));
  add(responder('negDados', 'Negado (Dados)', [896, 96], 'text', negadoJson, '{{ $json.status }}', NEGADO_CAB));

  /* ── POST carteira-salvar ── */
  const Y = 480;
  add(webhook('whSalvar', 'Webhook Salvar', [0, Y], 'POST', 'paineis/carteira-salvar'));
  add(lerTabela('usuSalvar', 'Ler Usuarios (Salvar)', [224, Y], IDS.usuarios, 'Acesso Paineis'));
  add(code('confSalvar', 'Conferir Acesso (Salvar)', [448, Y], conferir('Webhook Salvar')));
  add(seCondicao('libSalvar', 'Liberado? (Salvar)', [672, Y], '{{ $json.liberado }}', 'true'));
  add(`const linhaSalvar = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Ler Linha (Salvar)',
    position: [896, ${Y - 96}],
    executeOnce: true,
    alwaysOutputData: true,
    parameters: {
      resource: 'row', operation: 'get', dataTableId: ${tabela(IDS.carteira, 'Carteira Clientes')}, matchType: 'allConditions',
      filters: { conditions: [{ keyName: 'cnpj', condition: 'eq', keyValue: expr(${J("{{ String((($('Webhook Salvar').first().json.body || {}).cnpj) || '-') }}")}) }] },
      returnAll: true
    }
  }
});
`);
  add(code('validar', 'Validar Salvar', [1120, Y - 96], no('validar-salvar', trocas)));
  add(seCondicao('gravarSe', 'Gravar?', [1344, Y - 96], '{{ $json.acao }}', 'equals', 'gravar'));
  add(code('soMud', 'Só Mudanças', [1568, Y - 192], "return [{ json: $('Validar Salvar').first().json.gravar }];\n"));
  add(`const gravar = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Gravar',
    position: [1792, ${Y - 192}],
    alwaysOutputData: true,
    parameters: {
      resource: 'row', operation: 'update', dataTableId: ${tabela(IDS.carteira, 'Carteira Clientes')}, matchType: 'allConditions',
      filters: { conditions: [
        { keyName: 'cnpj', condition: 'eq', keyValue: expr(${J("{{ $('Validar Salvar').first().json.cnpj }}")}) },
        { keyName: 'versao', condition: 'eq', keyValue: expr(${J("{{ $('Validar Salvar').first().json.versao_lida }}")}) }
      ] },
      columns: { mappingMode: 'autoMapInputData', value: {}, matchingColumns: [], schema: [] }
    }
  }
});
`);
  add(seCondicao('gravou', 'Gravou?', [2016, Y - 192], '{{ !!$json.id }}', 'true'));
  add(code('itensHist', 'Itens Histórico', [2240, Y - 288], "return $('Validar Salvar').first().json.historico.map((h) => ({ json: h }));\n"));
  add(`const insHist = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Inserir Histórico',
    position: [2464, ${Y - 288}],
    parameters: {
      resource: 'row', operation: 'insert', dataTableId: ${tabela(IDS.historico, 'Carteira Historico')},
      columns: { mappingMode: 'autoMapInputData', value: {}, matchingColumns: [], schema: [] },
      options: { optimizeBulk: true }
    }
  }
});
`);
  add(responder('respSalvo', 'Responder Salvo', [2688, Y - 288], 'text', "={{ JSON.stringify($('Validar Salvar').first().json.resposta) }}", 200, JSON_CAB));
  add(responder('respConflito', 'Responder Conflito', [2240, Y - 96], 'text',
    JSON.stringify({ ok: false, mensagem: 'Esta loja acabou de ser alterada por outra pessoa. Recarregue e salve de novo.' }), 409, JSON_CAB));
  add(responder('respValidar', 'Responder Validação', [1568, Y], 'text', '={{ JSON.stringify($json.resposta) }}', '{{ $json.status }}', JSON_CAB));
  add(responder('negSalvar', 'Negado (Salvar)', [896, Y + 96], 'text', negadoJson, '{{ $json.status }}', NEGADO_CAB));

  /* ── POST carteira-senha (troca da senha da própria conta, 21/12) ── */
  const YS = 1440;
  add(webhook('whSenha', 'Webhook Senha', [0, YS], 'POST', 'paineis/carteira-senha'));
  add(lerTabela('usuSenha', 'Ler Usuarios (Senha)', [224, YS], IDS.usuarios, 'Acesso Paineis'));
  add(code('confSenha', 'Conferir Acesso (Senha)', [448, YS], conferir('Webhook Senha')));
  add(seCondicao('libSenha', 'Liberado? (Senha)', [672, YS], '{{ $json.liberado }}', 'true'));
  add(code('validarSenha', 'Validar Senha', [896, YS - 96], no('trocar-senha', Object.assign({
    __CONFERIR__: 'Conferir Acesso (Senha)', __USUARIOS__: 'Ler Usuarios (Senha)', __WEBHOOK__: 'Webhook Senha'
  }, trocas))));
  add(seCondicao('trocarSe', 'Trocar?', [1120, YS - 96], '{{ $json.acao }}', 'equals', 'gravar'));
  add(code('soHash', 'Só o Hash', [1344, YS - 192], "return [{ json: $('Validar Senha').first().json.gravar }];\n"));
  add(`const gravarSenha = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Gravar Senha',
    position: [1568, ${YS - 192}],
    alwaysOutputData: true,
    parameters: {
      resource: 'row', operation: 'update', dataTableId: ${tabela(IDS.usuarios, 'Acesso Paineis')}, matchType: 'allConditions',
      filters: { conditions: [{ keyName: 'usuario', condition: 'eq', keyValue: expr(${J("{{ $('Validar Senha').first().json.usuario }}")}) }] },
      columns: { mappingMode: 'autoMapInputData', value: {}, matchingColumns: [], schema: [] }
    }
  }
});
`);
  add(seCondicao('trocou', 'Trocou?', [1792, YS - 192], '{{ !!$json.id }}', 'true'));
  add(responder('respSenha', 'Responder Senha', [2016, YS - 288], 'text', "={{ JSON.stringify($('Validar Senha').first().json.resposta) }}", 200, JSON_CAB));
  add(responder('respSenhaErro', 'Responder Senha Não Gravada', [2016, YS - 96], 'text',
    JSON.stringify({ ok: false, mensagem: 'A senha não foi gravada. Tente de novo; se repetir, avise o admin.' }), 500, JSON_CAB));
  add(responder('respSenhaVal', 'Responder Validação (Senha)', [1344, YS], 'text', '={{ JSON.stringify($json.resposta) }}', '{{ $json.status }}', JSON_CAB));
  add(responder('negSenha', 'Negado (Senha)', [896, YS + 96], 'text', negadoJson, '{{ $json.status }}', NEGADO_CAB));

  /* ── POST carteira-historico (a timeline de uma loja, 23/12) ── */
  const YH = 1920;
  add(webhook('whHist', 'Webhook Histórico', [0, YH], 'POST', 'paineis/carteira-historico'));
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
      resource: 'row', operation: 'get', dataTableId: ${tabela(IDS.historico, 'Carteira Historico')}, matchType: 'allConditions',
      filters: { conditions: [{ keyName: 'cnpj', condition: 'eq', keyValue: expr(${J("{{ String((($('Webhook Histórico').first().json.body || {}).cnpj) || '-') }}")}) }] },
      returnAll: true
    }
  }
});
`);
  add(code('montHist', 'Montar Histórico', [1120, YH - 96], no('montar-historico', Object.assign({ __WEBHOOK__: 'Webhook Histórico' }, trocas))));
  add(responder('respHist', 'Responder Histórico', [1344, YH - 96], 'text', '={{ $json.corpo }}', 200, JSON_CAB));
  add(responder('negHist', 'Negado (Histórico)', [896, YH + 96], 'text', negadoJson, '{{ $json.status }}', NEGADO_CAB));

  let liga = `export default workflow('carteira-clientes', 'Carteira Clientes')
  .add(whDados).to(usuDados).to(confDados).to(libDados.onTrue(cartDados.to(montDados.to(respDados))).onFalse(negDados))
  .add(whSalvar).to(usuSalvar).to(confSalvar).to(libSalvar
    .onTrue(linhaSalvar.to(validar.to(gravarSe
      .onTrue(soMud.to(gravar.to(gravou.onTrue(itensHist.to(insHist.to(respSalvo))).onFalse(respConflito))))
      .onFalse(respValidar))))
    .onFalse(negSalvar))
  .add(whSenha).to(usuSenha).to(confSenha).to(libSenha
    .onTrue(validarSenha.to(trocarSe
      .onTrue(soHash.to(gravarSenha.to(trocou.onTrue(respSenha).onFalse(respSenhaErro))))
      .onFalse(respSenhaVal)))
    .onFalse(negSenha))
  .add(whHist).to(usuHist).to(confHist).to(libHist.onTrue(lerHist.to(montHist.to(respHist))).onFalse(negHist))`;

  /* ── GET carteira: a tela de login, sem dado · POST carteira-abrir: a página ── */
  const html = paginaHtml();
  if (html) {
    const P = pecas(html);
    const YP = 1040;
    add(webhook('whLogin', 'Webhook Login', [0, YP - 224], 'GET', 'paineis/carteira'));
    add(responder('telaDeLogin', 'Tela de Login', [224, YP - 224], 'text', telaLogin({ titulo: 'Carteira de Clientes', abrir: './carteira-abrir' }), 200,
      [['Content-Type', 'text/html; charset=utf-8'], ['Cache-Control', 'no-store'], ['X-Frame-Options', 'DENY']]));
    add(webhook('whPag', 'Webhook Página', [0, YP], 'POST', 'paineis/carteira-abrir'));
    add(lerTabela('usuPag', 'Ler Usuarios (Página)', [224, YP], IDS.usuarios, 'Acesso Paineis'));
    add(code('confPag', 'Conferir Acesso (Página)', [448, YP], conferir('Webhook Página')));
    add(seCondicao('libPag', 'Liberado? (Página)', [672, YP], '{{ $json.liberado }}', 'true'));
    const nomes = P.map((p, i) => 'Peça da Página ' + (i + 1));
    P.forEach((p, i) => add(code('peca' + i, nomes[i], [896 + i * 224, YP - 96], 'return [{ json: { p: ' + J(p) + ' } }];\n', '\n    executeOnce: true,')));
    const x = 896 + P.length * 224;
    add(lerTabela('cartPag', 'Ler Carteira (Página)', [x, YP - 96], IDS.carteira, 'Carteira Clientes'));
    add(code('montDadosPag', 'Montar Dados (Página)', [x + 224, YP - 96], dados('Página')));
    const juntar = '/* junta as peças do HTML e troca __DADOS__ pelo JSON do Montar Dados (Parte 5 do PLANO) */\n' +
      'const html = ' + J(nomes) + '.map((n) => $(n).first().json.p).join(\'\');\n' +
      'const i = html.indexOf(\'__DADOS__\');\n' +
      'if (i < 0) throw new Error(\'Montar Página: marcador __DADOS__ não encontrado.\');\n' +
      'return [{ json: { html: html.slice(0, i) + $input.first().json.corpo + html.slice(i + 9) } }];\n';
    add(code('montPag', 'Montar Página', [x + 448, YP - 96], juntar));
    add(responder('respPag', 'Responder Página', [x + 672, YP - 96], 'text', '={{ $json.html }}', 200,
      [['Content-Type', 'text/html; charset=utf-8'], ['Cache-Control', 'no-store'], ['X-Frame-Options', 'DENY']]));
    add(responder('negPag', 'Negado (Página)', [896, YP + 96], 'text', negadoJson, '{{ $json.status }}', NEGADO_CAB));
    const cadeia = P.map((p, i) => 'peca' + i).concat(['cartPag', 'montDadosPag', 'montPag', 'respPag']);
    let corpo = cadeia[cadeia.length - 1];
    for (let i = cadeia.length - 2; i >= 0; i--) corpo = cadeia[i] + '.to(' + corpo + ')';
    liga += `
  .add(whLogin).to(telaDeLogin)
  .add(whPag).to(usuPag).to(confPag).to(libPag.onTrue(${corpo}).onFalse(negPag))`;
  }

  return `import { workflow, node, trigger, ifElse, expr } from '@n8n/workflow-sdk';

/* Carteira Clientes (Partes 4 e 5 do PLANO da Carteira de Clientes): a página da carteira servida pelo n8n, com login
   por conta (Data Table Acesso Paineis), leitura da Data Table Carteira Clientes e gravação com histórico.
   Gerado por carteira-clientes/monta_wf.js (monta_carteira.js). Não editar à mão. */

${out.join('\n')}
${liga};
`;
}

module.exports = { montar, pecas };
