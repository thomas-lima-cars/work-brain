/* Servidor de TESTE do status manual, só no PC: imita o workflow do n8n sem o n8n.

     node monta_local.js teste                 -> saida-teste-status.html apontando para cá
     node status-manual/servidor-teste.js      -> http://localhost:8778/  (o painel)
                                                  http://localhost:8778/webhook/status-pagamento  (GET e POST)

   Roda os MESMOS nós Code do workflow (conferir-pedido.js, montar-json.js, resposta.js) e guarda as
   linhas da "Data Table" em status-manual/teste-dados.json (fora do git), que o monta_local.js também
   lê como o nó Ler Status Manual. Imita o n8n no que importa ao painel: chave errada responde 200
   {"message":"Webhook call received"} sem rodar nada; erro num nó responde 500; CORS aberto (*). */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { roda } = require('../_roda_no');
const { TESTE } = require('./teste-config');

const ARQ = path.join(__dirname, 'teste-dados.json');
const PAINEL = path.join(__dirname, '..', 'saida-teste-status.html');
const PAINEL_REAL = path.join(__dirname, '..', 'saida-real-status.html'); /* /real: o painel apontando para o n8n de verdade */
const linhas = () => (fs.existsSync(ARQ) ? JSON.parse(fs.readFileSync(ARQ, 'utf8')) : []);
const grava = (ls) => fs.writeFileSync(ARQ, JSON.stringify(ls, null, 1));
const item = (o) => ({ json: o });

function responde(res, codigo, obj) {
  res.writeHead(codigo, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' });
  res.end(JSON.stringify(obj));
}

http.createServer((req, res) => {
  const [rota, qs] = req.url.split('?');
  const q = new URLSearchParams(qs || '');
  if ((rota === '/' || rota === '/real') && req.method === 'GET') {
    const arq = rota === '/real' ? PAINEL_REAL : PAINEL;
    if (!fs.existsSync(arq)) { res.writeHead(404); return res.end('rode antes: node monta_local.js ' + (rota === '/real' ? 'real' : 'teste')); }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(fs.readFileSync(arq));
  }
  if (rota !== '/webhook/status-pagamento') { res.writeHead(404); return res.end('nada aqui'); }

  if (req.method === 'GET') {
    if (q.get('k') !== TESTE.leitura) return responde(res, 200, { message: 'Webhook call received' });
    const buscar = linhas().map(item);
    const nos = { 'Buscar Status': buscar.length ? buscar : [item({})] };
    try { return responde(res, 200, roda('status-manual/montar-json.js', nos)[0].json); } catch (e) {
      console.log('✗ GET', e.message); return responde(res, 500, { message: 'Error in workflow' });
    }
  }
  if (req.method === 'POST') {
    let corpo = '';
    req.on('data', (c) => { corpo += c; });
    req.on('end', () => {
      const body = Object.fromEntries(new URLSearchParams(corpo));
      if (body.chave !== TESTE.edicao) { console.log('· POST com chave errada'); return responde(res, 200, { message: 'Webhook call received' }); }
      try {
        const p = roda('status-manual/conferir-pedido.js', {}, [item({ body: body, headers: req.headers, query: {} })])[0].json;
        const ls = linhas().filter((l) => l.placa !== p.placa);
        if (!p.remover) ls.push({ placa: p.placa, status: p.status, obs: p.obs, quem: p.quem, alterado_em: p.alterado_em });
        grava(ls);
        const r = roda('status-manual/resposta.js', { 'Conferir Pedido': [item(p)] })[0].json;
        console.log('✓ POST', JSON.stringify(r));
        return responde(res, 200, r);
      } catch (e) {
        console.log('✗ POST', e.message); return responde(res, 500, { message: 'Error in workflow' });
      }
    });
    return;
  }
  res.writeHead(405); res.end();
}).listen(TESTE.porta, () => console.log('teste do status manual em http://localhost:' + TESTE.porta + '/'));
