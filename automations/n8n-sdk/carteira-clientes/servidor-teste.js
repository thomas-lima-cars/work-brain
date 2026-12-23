/* Servidor de teste da Carteira de Clientes (Partes 4 e 5 do PLANO): imita os três webhooks do workflow com o MESMO
   texto dos nós Code (Conferir Acesso, Montar Dados, Validar Salvar) e uma "tabela" em arquivo fora do git.

   node servidor-teste.js [--porta 5681] [--como <usuario>] [--zerar]
     --como   abre a página direto com essa conta de teste, sem a tela de login e sem o CSP sandbox do n8n (só prévia)
     --zerar  refaz dados/teste-tabela.json a partir de dados/planilha.json (ou de lojas de exemplo)
     --tabela <arquivo>  parte de outra tabela (ex.: dados/simulacao-tabela.json, do simula.js); grava só na cópia de teste

   Contas de teste (só aqui, sal de teste): admin, bianca, vitor, donizeti (troca consultor), leitor (só lê). Senha 1234.
   A troca de senha (POST carteira-senha) grava só na memória: reiniciar o servidor volta tudo para 1234. Com --como, a
   conta injetada entra com 1234; depois de trocar a senha dela, o navegador passa a receber 401, como no n8n. */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { no, rodar } = require('./nos');
const { CAMPOS } = require('./campos');
const { linha } = require('../portal-paginas/gera-conta');
const { telaLogin } = require('../portal-paginas/tela-login');
const { html, MARCADOR } = require('./montar-pagina');

const arg = (n, pad) => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1] : pad; };
const PORTA = Number(arg('--porta', 5681));
const COMO = arg('--como', '');
const SAL = 'sal-de-teste-local';
const PASTA = path.join(__dirname, 'dados');
const TAB = path.join(PASTA, 'teste-tabela.json');
const HIST = path.join(PASTA, 'teste-historico.json');

const usuarios = [
  linha({ usuario: 'admin', nome: 'Admin', senha: '1234', paginas: '*' }, SAL),
  linha({ usuario: 'bianca', nome: 'Bianca', senha: '1234', consultor: 'Bianca' }, SAL),
  linha({ usuario: 'vitor', nome: 'Vitor', senha: '1234', consultor: 'Vitor' }, SAL),
  linha({ usuario: 'donizeti', nome: 'Donizeti', senha: '1234', trocar: 'sim' }, SAL),
  linha({ usuario: 'leitor', nome: 'Leitor', senha: '1234', gravar: 'nao' }, SAL)
];

function tabelaInicial() {
  const arq = path.join(PASTA, 'planilha.json');
  if (fs.existsSync(arq)) {
    const P = JSON.parse(fs.readFileSync(arq, 'utf8'));
    const itens = [];
    P.abas.forEach((a, i) => a.linhas.forEach((l) => itens.push({ json: l, pairedItem: { item: i } })));
    const out = rodar(no('normalizar-carteira'), { 'Ler Todos': P.todos, Abas: P.abas.map((a) => ({ aba: a.aba })), 'Ler Abas': { itens: itens }, 'Ler Existentes': [{}] });
    return out.map((x, i) => { const r = Object.assign({}, x.json); delete r._acao; delete r._resumo; r.id = i + 1; return r; });
  }
  const vazio = () => { const r = {}; CAMPOS.forEach((c) => { r[c.col] = c.col === 'versao' ? 1 : ''; }); return r; };
  const cons = ['Bianca', 'Gabriela', 'Isabella', 'Larissa', 'Patricia', 'Renata', 'Vitor'];
  return Array.from({ length: 120 }, (_, i) => Object.assign(vazio(), {
    id: i + 1, cnpj: String(10000000000000 + i * 7919).slice(0, 14), razao_social: 'Loja Exemplo ' + (i + 1), uf: ['SP', 'PR', 'MG'][i % 3],
    cidade: 'Cidade ' + (i % 9), consultor: cons[i % 7], carteira: i % 7 >= 4 ? 'pesados' : 'leves', temperatura: ['QUENTE', 'MORNO', 'FRIO'][i % 3],
    prioridade: (i % 5) + ' - Faixa', situacao_cliente: ['A trabalhar', 'Em contato', 'Em negociação', ''][i % 4],
    canal: i % 6 === 0 ? 'mensagem' : 'WhatsApp', data_ultimo_contato: i % 4 ? '2026-12-' + ('0' + ((i % 16) + 1)).slice(-2) : '',
    data_proxima_acao: i % 3 ? '2026-12-' + ('0' + ((i % 28) + 1)).slice(-2) : '',
    origem_consultor: i % 5 === 0 ? 'distribuicao' : '', distribuido_em: i % 5 === 0 ? '2026-12-23' : ''
  }));
}
if (!fs.existsSync(PASTA)) fs.mkdirSync(PASTA);
const DE = arg('--tabela', '');
if (process.argv.indexOf('--zerar') >= 0 || DE || !fs.existsSync(TAB)) {
  fs.writeFileSync(TAB, DE ? fs.readFileSync(path.resolve(DE), 'utf8') : JSON.stringify(tabelaInicial()));
  fs.writeFileSync(HIST, '[]');
}
const lerTab = () => JSON.parse(fs.readFileSync(TAB, 'utf8'));
const PAGINA = html();
const COD = {
  conf: (wh) => no('conferir-acesso', { __PAGINA__: 'carteira', __SAL__: SAL, __WEBHOOK__: wh }),
  dados: (s) => no('montar-dados', { __CONFERIR__: 'Conferir Acesso (' + s + ')', __USUARIOS__: 'Ler Usuarios (' + s + ')' }),
  validar: no('validar-salvar'),
  hist: no('montar-historico', { __WEBHOOK__: 'Webhook Histórico' }),
  senha: no('trocar-senha', { __SAL__: SAL, __CONFERIR__: 'Conferir Acesso (Senha)', __USUARIOS__: 'Ler Usuarios (Senha)', __WEBHOOK__: 'Webhook Senha' })
};
const TELA = telaLogin({ titulo: 'Carteira de Clientes', abrir: './carteira-abrir' });
let execucoes = 0;

/* o n8n serve tudo com CSP sandbox sem allow-same-origin (medido em 22/12): a página tem origem "null", o navegador não
   anexa o login às chamadas fetch e só o cabeçalho Authorization posto pela página chega aos webhooks */
const SANDBOX = 'sandbox allow-downloads allow-forms allow-modals allow-orientation-lock allow-pointer-lock allow-popups ' +
  'allow-popups-to-escape-sandbox allow-presentation allow-scripts allow-top-navigation-by-user-activation allow-top-navigation-to-custom-protocols';
function responder(res, status, tipo, corpo, extra) {
  const cors = res.req && res.req.headers.origin ? { 'Access-Control-Allow-Origin': res.req.headers.origin } : {};
  res.writeHead(status, Object.assign({ 'Content-Type': tipo, 'Cache-Control': 'no-store', }, COMO ? {} : { 'Content-Security-Policy': SANDBOX }, cors, extra || {}));
  res.end(corpo);
}

function conferir(req, wh) {
  const h = Object.assign({}, req.headers);
  if (!h.authorization && COMO) h.authorization = 'Basic ' + Buffer.from(COMO + ':1234').toString('base64');
  const n = {}; n[wh] = [{ headers: h }];
  return rodar(COD.conf(wh), n, usuarios)[0].json;
}

const servidor = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  const rotas = { '/webhook/paineis/carteira': 'Login', '/webhook/paineis/carteira-abrir': 'Página', '/webhook/paineis/carteira-dados': 'Dados', '/webhook/paineis/carteira-salvar': 'Salvar', '/webhook/paineis/carteira-senha': 'Senha', '/webhook/paineis/carteira-historico': 'Histórico' };
  /* com --como, a página abre direto, sem a tela de login (prévia) */
  const s = rotas[url] === 'Login' && COMO ? 'Página' : rotas[url];
  if (!s) return responder(res, 404, 'text/plain; charset=utf-8', 'não encontrado');
  if (req.method === 'OPTIONS') { /* a consulta prévia do navegador, que o n8n responde sozinho (não é execução) */
    res.writeHead(204, { 'Access-Control-Allow-Origin': req.headers.origin || '*', 'Access-Control-Allow-Methods': 'OPTIONS, GET, POST',
      'Access-Control-Allow-Headers': req.headers['access-control-request-headers'] || '', 'Access-Control-Max-Age': '300' });
    return res.end();
  }
  if ((s === 'Salvar' || s === 'Senha' || s === 'Histórico' || rotas[url] === 'Página') !== (req.method === 'POST')) return responder(res, 405, 'text/plain; charset=utf-8', 'método');
  execucoes++;
  if (s === 'Login') {
    console.log(new Date().toISOString().slice(11, 19), req.method, url, 'tela de login', '(execução ' + execucoes + ')');
    return responder(res, 200, 'text/html; charset=utf-8', TELA);
  }
  let corpo = '';
  req.on('data', (c) => { corpo += c; });
  req.on('end', () => {
    const eu = conferir(req, 'Webhook ' + s);
    console.log(new Date().toISOString().slice(11, 19), req.method, url, eu.status, eu.usuario || '-', '(execução ' + execucoes + ')');
    if (!eu.liberado) {
      return responder(res, eu.status, 'application/json; charset=utf-8', JSON.stringify({ ok: false, status: eu.status, mensagem: eu.mensagem }));
    }
    const nos = {}; nos['Conferir Acesso (' + s + ')'] = [eu]; nos['Ler Usuarios (' + s + ')'] = usuarios;
    if (s === 'Senha') {
      let b = corpo;
      try { b = JSON.parse(corpo); } catch (e) { /* fica texto, como no n8n */ }
      nos['Webhook Senha'] = [{ body: b, headers: req.headers }];
      const v = rodar(COD.senha, nos, [eu])[0].json;
      if (v.acao !== 'gravar') return responder(res, v.status, 'application/json; charset=utf-8', JSON.stringify(v.resposta));
      /* Gravar Senha: update na tabela de contas (aqui, na memória: volta a 1234 quando o servidor reinicia) */
      const u = usuarios.find((x) => x.usuario === v.usuario);
      if (!u) return responder(res, 500, 'application/json; charset=utf-8', JSON.stringify({ ok: false, mensagem: 'A senha não foi gravada.' }));
      Object.assign(u, v.gravar);
      return responder(res, 200, 'application/json; charset=utf-8', JSON.stringify(v.resposta));
    }
    if (s === 'Histórico') {
      let b = {};
      try { b = JSON.parse(corpo); } catch (e) { /* sem cnpj: lista vazia */ }
      const linhas = JSON.parse(fs.readFileSync(HIST, 'utf8')).map((h, i) => Object.assign({ id: i + 1 }, h)).filter((h) => h.cnpj === String(b.cnpj || '-'));
      return responder(res, 200, 'application/json; charset=utf-8', rodar(COD.hist, { 'Webhook Histórico': [{ body: b }] }, linhas.length ? linhas : [{}])[0].json.corpo);
    }
    if (s !== 'Salvar') {
      const d = rodar(COD.dados(s), nos, lerTab())[0].json.corpo;
      if (s === 'Dados') return responder(res, 200, 'application/json; charset=utf-8', d);
      const i = PAGINA.indexOf(MARCADOR);
      return responder(res, 200, 'text/html; charset=utf-8', PAGINA.slice(0, i) + d + PAGINA.slice(i + MARCADOR.length));
    }
    let body = corpo;
    try { body = JSON.parse(corpo); } catch (e) { /* fica texto, como no n8n */ }
    nos['Webhook Salvar'] = [{ body: body, headers: req.headers }];
    const tab = lerTab();
    const cnpj = String((body && body.cnpj) || '-');
    const achou = tab.filter((r) => r.cnpj === cnpj);
    const v = rodar(COD.validar, nos, achou.length ? achou : [{}])[0].json;
    if (v.acao !== 'gravar') return responder(res, v.status, 'application/json; charset=utf-8', JSON.stringify(v.resposta));
    /* Gravar: update com trava de versão, como o nó do n8n */
    const alvo = tab.find((r) => r.cnpj === v.cnpj && Number(r.versao) === Number(v.versao_lida));
    if (!alvo) return responder(res, 409, 'application/json; charset=utf-8', JSON.stringify({ ok: false, mensagem: 'Esta loja acabou de ser alterada por outra pessoa. Recarregue e salve de novo.' }));
    Object.assign(alvo, v.gravar);
    fs.writeFileSync(TAB, JSON.stringify(tab));
    const hist = JSON.parse(fs.readFileSync(HIST, 'utf8')).concat(v.historico);
    fs.writeFileSync(HIST, JSON.stringify(hist));
    return responder(res, 200, 'application/json; charset=utf-8', JSON.stringify(v.resposta));
  });
});
servidor.listen(PORTA, '127.0.0.1', () => {
  console.log('Carteira de teste em http://localhost:' + PORTA + '/webhook/paineis/carteira' + (COMO ? ' (entrando como ' + COMO + ')' : ''));
});
