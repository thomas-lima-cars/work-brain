/* Roda os nós do workflow no PC, na mesma ordem do n8n, contra o Omie e o banco de verdade (só leitura).
     node prova-local.js            coleta ao vivo e guarda em ../downloads/n8n-prova.json
     node prova-local.js --guardado usa a coleta guardada
   Saída: ../saida-real/n8n-prova.html (nada é publicado). */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const aqui = __dirname;
const guardado = process.argv.includes('--guardado');
const ARQ = path.join(aqui, '../downloads/n8n-prova.json');
const antes = guardado ? JSON.parse(fs.readFileSync(ARQ, 'utf8')) : null;
const env = {};
fs.readFileSync(path.join(process.env.USERPROFILE, '.omie-api.env'), 'utf8').split(/\r?\n/).forEach((l) => {
  const m = /^\uFEFF?\s*(OMIE_\w+)\s*=\s*["']?(.*?)["']?\s*$/.exec(l); if (m) env[m[1]] = m[2];
});
const saidas = {};
const $ = (n) => {
  if (!saidas[n]) throw new Error('no sem saida: ' + n);
  return { first: (b, r) => { const s = saidas[n]; return s[r === undefined ? s.length - 1 : r][0]; } };
};
const no = (nome, arq, entrada, run) => {
  const f = new Function('$', '$input', '$runIndex', fs.readFileSync(path.join(aqui, arq), 'utf8'));
  const s = f($, { first: () => entrada[0], all: () => entrada }, run || 0);
  (saidas[nome] = saidas[nome] || []).push(s);
  return s;
};
(async () => {
  let x = no('Planejar', 'planejar.js', [{ json: {} }]);
  const brutas = [];
  const t0 = Date.now();
  let bytes = 0;
  for (let i = 0; ; i++) {
    const c = no('Chamada', 'chamada.js', x, i)[0].json;
    let r;
    if (guardado) r = antes.brutas[i];
    else {
      if (c.espera) await new Promise((ok) => setTimeout(ok, c.espera * 1000));
      const h = await fetch('https://app.omie.com.br/api/v1/' + c.servico + '/', { method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ call: c.metodo, param: [c.filtros], app_key: env.OMIE_APP_KEY, app_secret: env.OMIE_APP_SECRET }) });
      r = await h.json();
    }
    bytes += JSON.stringify(r).length;
    brutas.push(r);
    (saidas['Chamar Omie'] = saidas['Chamar Omie'] || []).push([{ json: r }]);
    x = no('Guardar Página', 'guardar-pagina.js', [{ json: r }], i);
    if (x[0].json.fim) break;
  }
  if (!guardado) fs.writeFileSync(ARQ, JSON.stringify({ brutas }));
  console.log('laço:', brutas.length, 'chamadas,', Math.round((Date.now() - t0) / 1000), 's,', (bytes / 1e6).toFixed(1), 'MB');
  const p = no('Preparar Dados', 'preparar-dados.js', x);
  const consulta = guardado ? antes.consulta : JSON.parse(execFileSync('py', ['-3.14', path.join(aqui, 'consulta_placas.py')],
    { input: JSON.stringify(p[0].json.sql), maxBuffer: 1e8 }).toString('utf8'));
  saidas['Consultar Placas'] = [[{ json: { structuredContent: consulta } }]];
  const raiz = path.join(process.env.USERPROFILE, 'AUTOMAKERS INTERMEDIACOES E NEGOCIOS LTDA/N8N - Acompanhamento financeiro/_dados/carteira-comercial.json');
  const cart = guardado ? antes.cart : JSON.parse(fs.readFileSync(raiz, 'utf8').replace(/^\uFEFF/, ''));
  saidas['Ler Carteira'] = [[{ json: cart }]];
  saidas['Ler Modelo'] = [[{ json: { data: fs.readFileSync(path.join(aqui, 'modelo-painel.html'), 'utf8') } }]];
  if (!guardado) fs.writeFileSync(ARQ, JSON.stringify({ brutas, consulta, cart }));
  const m = no('Montar Painel', 'montar-painel.js', [{ json: {} }])[0];
  fs.writeFileSync(path.join(aqui, '../saida-real/n8n-prova.html'), Buffer.from(m.binary.data.data, 'base64'));
  console.log(JSON.stringify(m.json));
})().catch((e) => { console.error('FALHOU:', e.message); process.exit(1); });
