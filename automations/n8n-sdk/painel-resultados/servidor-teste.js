/* Servidor de teste do Painel de Resultados servido pelo n8n (22/12): imita os webhooks do workflow com o MESMO
   texto dos nós Code de n8n/ (Conferir Acesso, Montar Painel e peças, Validar Status, Validar Senha) e as Data Tables
   em arquivo, fora do git (dados/teste-status.json, teste-cancelamentos.json e teste-historico.json; os anexos em dados/teste-anexos/, no lugar do SharePoint).

   node servidor-teste.js [--porta 5683] [--como <usuario>] [--zerar]
     --como   abre a página direto com essa conta de teste, sem a tela de login e sem o CSP sandbox do n8n (só prévia)
     --zerar  apaga o status manual e o histórico de teste

   Os dados do banco vêm de dados-local.json (coleta_local.py, fora do git) passados pelo Cruzar Resultados, como o JSON
   que a rodada de hora em hora guarda no SharePoint. Contas de teste (sal de teste, senha 1234): admin (*), bianca e
   vitor (carteira e resultados, travados na própria carteira), donizeti (livre, troca o consultor), leitor (só lê) e carteira (só a carteira: 403 aqui). A troca de senha grava só na
   memória. */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { roda } = require('./_roda_no');
const { montar, rodar } = require('../portal-paginas/no-code');
const { linha } = require('../portal-paginas/gera-conta');
const { telaLogin } = require('../portal-paginas/tela-login');

const arg = (n, pad) => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1] : pad; };
const PORTA = Number(arg('--porta', 5683));
const COMO = arg('--como', '');
const SAL = 'sal-de-teste-local';
const PASTA = path.join(__dirname, 'dados');
const TAB = path.join(PASTA, 'teste-status.json');
const CANC = path.join(PASTA, 'teste-cancelamentos.json');
const ANEXOS = path.join(PASTA, 'teste-anexos');
const HIST = path.join(PASTA, 'teste-historico.json');
if (!fs.existsSync(PASTA)) fs.mkdirSync(PASTA);
if (process.argv.indexOf('--zerar') >= 0 || !fs.existsSync(TAB)) { fs.writeFileSync(TAB, '[]'); fs.writeFileSync(HIST, '[]'); fs.writeFileSync(CANC, '[]'); }
if (!fs.existsSync(CANC)) fs.writeFileSync(CANC, '[]');

const usuarios = [
  linha({ usuario: 'admin', nome: 'Admin', senha: '1234', paginas: '*' }, SAL),
  linha({ usuario: 'bianca', nome: 'Bianca', senha: '1234', paginas: 'carteira,resultados', consultor: 'Bianca' }, SAL),
  linha({ usuario: 'vitor', nome: 'Vitor', senha: '1234', paginas: 'carteira,resultados', consultor: 'Vitor' }, SAL),
  linha({ usuario: 'donizeti', nome: 'Donizeti', senha: '1234', paginas: 'carteira,resultados', trocar: 'sim' }, SAL),
  linha({ usuario: 'leitor', nome: 'Leitor', senha: '1234', paginas: 'resultados', gravar: 'nao' }, SAL),
  linha({ usuario: 'carteira', nome: 'Só Carteira', senha: '1234', paginas: 'carteira' }, SAL)
];
const portal = (f, trocas) => montar(path.join(__dirname, '..', 'portal-paginas', f + '.js'), Object.assign({ __SAL__: SAL }, trocas));
const COD = {
  conf: (wh) => portal('conferir-acesso', { __PAGINA__: 'resultados', __WEBHOOK__: wh }),
  senha: portal('trocar-senha', { __CONFERIR__: 'Conferir Acesso (Senha)', __USUARIOS__: 'Ler Usuarios (Senha)', __WEBHOOK__: 'Webhook Senha' })
};
const nosBanco = JSON.parse(fs.readFileSync(path.join(__dirname, 'dados-local.json'), 'utf8'));
const GUARDADOS = roda('n8n/cruzar-resultados.js', nosBanco)[0].json;
const PECAS = { 'Peças do Tema': roda('n8n/pecas-tema.js', {}), 'Peças do Navegador': roda('n8n/pecas-navegador.js', {}) };
const TELA = telaLogin({ titulo: 'Painel de Resultados', abrir: './resultados-abrir' });
let execucoes = 0;

const lerTab = (arq) => JSON.parse(fs.readFileSync(arq, 'utf8'));
/* o n8n serve tudo com CSP sandbox sem allow-same-origin (medido em 22/12): a página tem origem "null", o navegador não
   anexa o login às chamadas fetch e só o cabeçalho Authorization posto pela página chega aos webhooks */
const SANDBOX = 'sandbox allow-downloads allow-forms allow-modals allow-orientation-lock allow-pointer-lock allow-popups ' +
  'allow-popups-to-escape-sandbox allow-presentation allow-scripts allow-top-navigation-by-user-activation allow-top-navigation-to-custom-protocols';
function responder(res, status, tipo, corpo, extra) {
  const cors = res.req && res.req.headers.origin ? { 'Access-Control-Allow-Origin': res.req.headers.origin } : {};
  res.writeHead(status, Object.assign({ 'Content-Type': tipo, 'Cache-Control': 'no-store', }, COMO ? {} : { 'Content-Security-Policy': SANDBOX }, cors, extra || {}));
  res.end(corpo);
}
const JSONT = 'application/json; charset=utf-8';

function conferir(req, wh) {
  const h = Object.assign({}, req.headers);
  if (!h.authorization && COMO) h.authorization = 'Basic ' + Buffer.from(COMO + ':1234').toString('base64');
  const n = {}; n[wh] = [{ headers: h }];
  return rodar(COD.conf(wh), n, usuarios)[0].json;
}

const servidor = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  const rotas = { '/webhook/paineis/resultados': 'Login', '/webhook/paineis/resultados-abrir': 'Página', '/webhook/paineis/resultados-salvar': 'Salvar', '/webhook/paineis/resultados-senha': 'Senha', '/webhook/paineis/resultados-historico': 'Histórico',
    '/webhook/paineis/resultados-cancelar': 'Cancelar', '/webhook/paineis/resultados-anexo': 'Anexo' };
  /* com --como, a página abre direto, sem a tela de login (prévia) */
  const s = rotas[url] === 'Login' && COMO ? 'Página' : rotas[url];
  if (!s) return responder(res, 404, 'text/plain; charset=utf-8', 'não encontrado');
  if (req.method === 'OPTIONS') { /* a consulta prévia do navegador, que o n8n responde sozinho (não é execução) */
    res.writeHead(204, { 'Access-Control-Allow-Origin': req.headers.origin || '*', 'Access-Control-Allow-Methods': 'OPTIONS, GET, POST',
      'Access-Control-Allow-Headers': req.headers['access-control-request-headers'] || '', 'Access-Control-Max-Age': '300' });
    return res.end();
  }
  if ((rotas[url] !== 'Login') !== (req.method === 'POST')) return responder(res, 405, 'text/plain; charset=utf-8', 'método');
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
      return responder(res, eu.status, JSONT, JSON.stringify({ ok: false, status: eu.status, mensagem: eu.mensagem }));
    }
    let body = corpo;
    try { body = JSON.parse(corpo); } catch (e) { /* fica texto, como no n8n */ }
    if (s === 'Página') {
      const nos = Object.assign({ 'Conferir Acesso (Página)': [{ json: eu }], 'Ler Dados Guardados': [{ json: JSON.parse(JSON.stringify(GUARDADOS)) }],
        'Ler Status Manual': lerTab(TAB).map((r) => ({ json: r })), 'Ler Cancelamentos': lerTab(CANC).map((r) => ({ json: r })) }, PECAS);
      const r = roda('n8n/montar-painel.js', nos)[0].json;
      return responder(res, 200, 'text/html; charset=utf-8', r.html, { 'X-Frame-Options': 'DENY' });
    }
    if (s === 'Senha') {
      const v = rodar(COD.senha, { 'Conferir Acesso (Senha)': [eu], 'Ler Usuarios (Senha)': usuarios, 'Webhook Senha': [{ body: body, headers: req.headers }] }, [eu])[0].json;
      if (v.acao !== 'gravar') return responder(res, v.status, JSONT, JSON.stringify(v.resposta));
      const u = usuarios.find((x) => x.usuario === v.usuario);
      if (!u) return responder(res, 500, JSONT, JSON.stringify({ ok: false, mensagem: 'A senha não foi gravada.' }));
      Object.assign(u, v.gravar);
      return responder(res, 200, JSONT, JSON.stringify(v.resposta));
    }
    if (s === 'Histórico') {
      const doNeg = lerTab(HIST).map((r, i) => Object.assign({ id: i + 1 }, r)).filter((r) => r.neg === String((body && body.neg) || '-'));
      return responder(res, 200, JSONT, roda('n8n/montar-historico.js', { 'Webhook Histórico': [{ json: { body: body } }] },
        (doNeg.length ? doNeg : [{}]).map((r) => ({ json: r })))[0].json.corpo);
    }
    if (s === 'Cancelar' || s === 'Anexo') {
      const tc = lerTab(CANC); const doNeg = tc.filter((r) => r.neg === String((body && body.neg) || '-'));
      const entrada = (doNeg.length ? doNeg : [{}]).map((r) => ({ json: r }));
      const noDisco = (caminho) => path.join(ANEXOS, caminho.split('/').slice(-2).map(decodeURIComponent).join('_'));
      if (s === 'Anexo') {
        const a = roda('n8n/achar-anexo.js', { 'Webhook Anexo': [{ json: { body: body } }] }, entrada)[0].json;
        if (!a.achou) return responder(res, a.status, JSONT, JSON.stringify({ ok: false, mensagem: a.mensagem }));
        return responder(res, 200, 'application/octet-stream', fs.readFileSync(noDisco(a.caminho)), { 'Content-Disposition': 'attachment' });
      }
      const nosC = { 'Conferir Acesso (Cancelar)': [{ json: eu }], 'Webhook Cancelar': [{ json: { body: body } }] };
      const vc = roda('n8n/validar-cancelamento.js', nosC, entrada)[0].json;
      if (vc.acao !== 'gravar') return responder(res, vc.status, JSONT, JSON.stringify(vc.resposta));
      if (vc.arquivos.length) {
        if (!fs.existsSync(ANEXOS)) fs.mkdirSync(ANEXOS);
        roda('n8n/separar-anexos.js', { 'Validar Cancelamento': [{ json: vc }] }).forEach((i) => fs.writeFileSync(noDisco(i.json.caminho), Buffer.from(i.binary.data.data, 'base64')));
      }
      const linhaC = tc.find((r) => r.neg === vc.gravar.neg);
      if (linhaC) Object.assign(linhaC, vc.gravar); else tc.push(Object.assign({ id: tc.length + 1 }, vc.gravar));
      fs.writeFileSync(CANC, JSON.stringify(tc, null, 1));
      fs.writeFileSync(HIST, JSON.stringify(lerTab(HIST).concat([vc.historico]), null, 1));
      return responder(res, 200, JSONT, JSON.stringify(vc.resposta));
    }
    /* Salvar: Ler Linha (pelo neg) → Validar Status → upsert → histórico */
    const tab = lerTab(TAB);
    const neg = String((body && body.neg) || '-');
    const achou = tab.filter((r) => r.neg === neg);
    const v = roda('n8n/validar-status.js', { 'Conferir Acesso (Salvar)': [{ json: eu }], 'Webhook Salvar': [{ json: { body: body, headers: req.headers } }] },
      (achou.length ? achou : [{}]).map((r) => ({ json: r })))[0].json;
    if (v.acao !== 'gravar') return responder(res, v.status, JSONT, JSON.stringify(v.resposta));
    const alvo = tab.find((r) => r.neg === v.gravar.neg);
    if (alvo) Object.assign(alvo, v.gravar); else tab.push(Object.assign({ id: tab.length + 1 }, v.gravar));
    fs.writeFileSync(TAB, JSON.stringify(tab, null, 1));
    fs.writeFileSync(HIST, JSON.stringify(lerTab(HIST).concat([v.historico]), null, 1));
    return responder(res, 200, JSONT, JSON.stringify(v.resposta));
  });
});
servidor.listen(PORTA, '127.0.0.1', () => {
  console.log('Painel de Resultados de teste em http://localhost:' + PORTA + '/webhook/paineis/resultados' + (COMO ? ' (entrando como ' + COMO + ')' : ''));
});
