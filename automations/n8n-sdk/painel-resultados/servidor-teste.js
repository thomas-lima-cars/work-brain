/* Servidor de teste do Painel de Resultados servido pelo n8n (22/12): imita os três webhooks do workflow com o MESMO
   texto dos nós Code de n8n/ (Conferir Acesso, Montar Painel e peças, Validar Status, Validar Senha) e as Data Tables
   em arquivo, fora do git (dados/teste-status.json e dados/teste-historico.json).

   node servidor-teste.js [--porta 5683] [--como <usuario>] [--zerar]
     --como   injeta o login dessa conta de teste quando o navegador não manda nenhum (para a prévia no navegador)
     --zerar  apaga o status manual e o histórico de teste

   Os dados do banco vêm de dados-local.json (coleta_local.py, fora do git) passados pelo Cruzar Resultados, como o JSON
   que a rodada de hora em hora guarda no SharePoint. Contas de teste (sal de teste, senha 1234): admin (*), bianca e
   vitor (carteira e resultados), leitor (só lê) e carteira (só a carteira: 403 aqui). A troca de senha grava só na
   memória. */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { roda } = require('./_roda_no');
const { montar, rodar } = require('../portal-paginas/no-code');
const { linha } = require('../portal-paginas/gera-conta');

const arg = (n, pad) => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1] : pad; };
const PORTA = Number(arg('--porta', 5683));
const COMO = arg('--como', '');
const SAL = 'sal-de-teste-local';
const PASTA = path.join(__dirname, 'dados');
const TAB = path.join(PASTA, 'teste-status.json');
const HIST = path.join(PASTA, 'teste-historico.json');
if (!fs.existsSync(PASTA)) fs.mkdirSync(PASTA);
if (process.argv.indexOf('--zerar') >= 0 || !fs.existsSync(TAB)) { fs.writeFileSync(TAB, '[]'); fs.writeFileSync(HIST, '[]'); }

const usuarios = [
  linha({ usuario: 'admin', nome: 'Admin', senha: '1234', paginas: '*' }, SAL),
  linha({ usuario: 'bianca', nome: 'Bianca', senha: '1234', paginas: 'carteira,resultados', consultor: 'Bianca' }, SAL),
  linha({ usuario: 'vitor', nome: 'Vitor', senha: '1234', paginas: 'carteira,resultados', consultor: 'Vitor' }, SAL),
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
let execucoes = 0;

const lerTab = (arq) => JSON.parse(fs.readFileSync(arq, 'utf8'));
function responder(res, status, tipo, corpo, extra) {
  res.writeHead(status, Object.assign({ 'Content-Type': tipo, 'Cache-Control': 'no-store' }, extra || {}));
  res.end(corpo);
}
const REALM = { 'WWW-Authenticate': 'Basic realm="Paineis Cars2You", charset="UTF-8"' };
const JSONT = 'application/json; charset=utf-8';

function conferir(req, wh) {
  const h = Object.assign({}, req.headers);
  if (!h.authorization && COMO) h.authorization = 'Basic ' + Buffer.from(COMO + ':1234').toString('base64');
  const n = {}; n[wh] = [{ headers: h }];
  return rodar(COD.conf(wh), n, usuarios)[0].json;
}

const servidor = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  const rotas = { '/webhook/paineis/resultados': 'Página', '/webhook/paineis/resultados-salvar': 'Salvar', '/webhook/paineis/resultados-senha': 'Senha' };
  const s = rotas[url];
  if (!s) return responder(res, 404, 'text/plain; charset=utf-8', 'não encontrado');
  if ((s !== 'Página') !== (req.method === 'POST')) return responder(res, 405, 'text/plain; charset=utf-8', 'método');
  execucoes++;
  let corpo = '';
  req.on('data', (c) => { corpo += c; });
  req.on('end', () => {
    const eu = conferir(req, 'Webhook ' + s);
    console.log(new Date().toISOString().slice(11, 19), req.method, url, eu.status, eu.usuario || '-', '(execução ' + execucoes + ')');
    if (!eu.liberado) {
      if (s === 'Página') return responder(res, eu.status, 'text/html; charset=utf-8', '<!DOCTYPE html><meta charset="utf-8"><p>' + eu.mensagem + '</p>', REALM);
      return responder(res, eu.status, JSONT, JSON.stringify({ ok: false, status: eu.status, mensagem: eu.mensagem }));
    }
    let body = corpo;
    try { body = JSON.parse(corpo); } catch (e) { /* fica texto, como no n8n */ }
    if (s === 'Página') {
      const nos = Object.assign({ 'Conferir Acesso (Página)': [{ json: eu }], 'Ler Dados Guardados': [{ json: JSON.parse(JSON.stringify(GUARDADOS)) }],
        'Ler Status Manual': lerTab(TAB).map((r) => ({ json: r })) }, PECAS);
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
