/* Simulação da Distribuir Carteira no PC, só leitura: o MESMO texto dos nós, a cópia da carteira e o banco pela conexão
   direta (VPN). Nada vai ao n8n.

   node simula.js --copia dados/copia-carteira-AAAA-MM-DD.json [--coleta] [--wls 7,4] [--redistribuir] [--manual-sai] [--agora "AAAA-MM-DD HH:MM"]
     --coleta        roda as três consultas (em paralelo) e grava dados/banco-<wls>.json; sem ela, usa o que já foi coletado
     --redistribuir  distribui de novo toda loja com oferta, em vez de manter o consultor atual
   Grava dados/simulacao.json (inserir, atualizar, historico, resumo) e dados/simulacao-tabela.json (a carteira depois). */
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { no, rodar } = require('./nos');

const arg = (n, pad) => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1] : pad; };
const tem = (n) => process.argv.indexOf(n) >= 0;
const D = path.join(__dirname, 'dados');
const WLS = JSON.stringify(arg('--wls', '7,4').split(',').map(Number));
const AGORA = arg('--agora', new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 16).replace('T', ' '));
const copia = JSON.parse(fs.readFileSync(path.resolve(arg('--copia', '')), 'utf8'));
const BANCO = path.join(D, 'banco-' + WLS.replace(/\D+/g, '_') + '.json');
/* consultor e segmento, como na Acesso Paineis (README, 21/12) */
const contas = [['Bianca', 'Leves'], ['Gabriela', 'Leves'], ['Isabella', 'Leves'], ['Larissa', 'Leves'], ['Renata', 'Leves'], ['Patricia', 'Pesados'], ['Vitor', 'Pesados']]
  .map((x) => ({ consultor: x[0], segmento: x[1], ativo: 'sim' }));

const pedidos = rodar(no('montar-consultas-dist', { __WLS__: WLS, __HOJE__: AGORA.slice(0, 10) }), { 'Ler Carteira': copia }, [{}]).map((i) => i.json);
function consulta(p) {
  return new Promise((ok, falha) => {
    const sql = path.join(D, 'q-' + p.queryName + '.sql'), out = path.join(D, 'q-' + p.queryName + '.json'), t0 = Date.now();
    fs.writeFileSync(sql, p.sql);
    const f = spawn('python', [path.join(__dirname, '..', '..', 'bancos', 'consulta.py'), '--base', 'cars2you', '--arquivo', sql, '--json', out]);
    let msg = ''; f.stdout.on('data', (x) => { msg += x; }); f.stderr.on('data', (x) => { msg += x; });
    f.on('close', (c) => {
      if (c) return falha(new Error(p.queryName + ': ' + msg.slice(-600)));
      const r = JSON.parse(fs.readFileSync(out, 'utf8'))[0];
      fs.unlinkSync(sql); fs.unlinkSync(out);
      console.log('  ' + p.queryName + ': ' + r.total + ' linhas, ' + Math.round((r.linhas || '').length / 1024) + ' KB, ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
      ok({ structuredContent: { columns: ['total', 'linhas'], rows: [[r.total, r.linhas]] } });
    });
  });
}

(async () => {
  if (tem('--coleta')) fs.writeFileSync(BANCO, JSON.stringify(await Promise.all(pedidos.map(consulta))));
  const op = '{ redistribuir: ' + tem('--redistribuir') + ', manualFica: ' + !tem('--manual-sai') + ' }';
  const cod = no('distribuir', { __WLS__: WLS }).replace('agoraBr(), aMao ? {} : { maxVoltam: MAX_VOLTAM }', JSON.stringify(AGORA) + ', ' + op);
  const s = rodar(cod, { 'Ler Carteira': copia, 'Ler Contas': contas, 'Montar Consultas': pedidos, 'MCP Distribuição': JSON.parse(fs.readFileSync(BANCO, 'utf8')) }, [{}])[0].json;
  const mud = {}; s.atualizar.forEach((x) => { mud[x.cnpj] = x; });
  const depois = copia.map((r) => Object.assign({}, r, mud[r.cnpj] || {})).concat(s.inserir.map((r, i) => Object.assign({ id: 100000 + i }, r)));
  fs.writeFileSync(path.join(D, 'simulacao.json'), JSON.stringify(s));
  fs.writeFileSync(path.join(D, 'simulacao-tabela.json'), JSON.stringify(depois));
  const cont = (l, f) => l.reduce((o, x) => { const k = f(x); o[k] = (o[k] || 0) + 1; return o; }, {});
  const novas = {}; s.inserir.forEach((r) => { novas[r.cnpj] = 1; });
  console.log(JSON.stringify(s.resumo, null, 1));
  console.log('trocas nas lojas que já estavam:', cont(s.historico.filter((h) => !novas[h.cnpj]), (h) => (h.antes || '(vazio)') + ' → ' + h.depois));
  console.log('novas, por consultor:', cont(s.inserir, (r) => r.consultor));
  console.log('linhas a inserir ' + s.inserir.length + ', a atualizar ' + s.atualizar.length + ', histórico ' + s.historico.length);
  const antes = {}; copia.forEach((r) => { antes[r.cnpj] = r; });
  const faixa = (p) => String(p || '(vazia)').slice(0, 1);
  console.log('prioridade antes → depois:', cont(depois.filter((r) => antes[r.cnpj] && faixa(antes[r.cnpj].prioridade) !== faixa(r.prioridade)), (r) => faixa(antes[r.cnpj].prioridade) + ' → ' + faixa(r.prioridade)));
})().catch((e) => { console.error(e.message); process.exit(1); });
