/* Coleta FICTÍCIA, só para ver a tela sem VPN e para as provas terem dado
   variado: nomes "Loja fictícia N", e-mails @exemplo.invalid, telefones
   zerados. O "agora" vai para 15/12 14:00 (nove dias de campanha).

     node _ficticio.js   -> dados-ficticios.json

   Gerador com semente fixa: a mesma coleta toda vez. */

const fs = require('fs');
const path = require('path');
const { roda } = require('./_roda_no');

const consultas = roda('montar-consultas.js');
consultas.forEach((c) => { c.json.meta.agora_br = '2026-12-15 14:00'; });
let semente = 7;
const rnd = () => { semente = (semente * 16807) % 2147483647; return semente / 2147483647; };
const WLS = [[4, 'Trucks2you'], [7, 'Marketplace']];
const UFS = ['SP', 'SP', 'SP', 'MG', 'PR', 'RJ', 'SC', 'GO', 'RS', 'BA'];
const lojas = []; const acessos = []; const lances = [];
const pad = (n) => String(n).padStart(2, '0');
for (let i = 1; i <= 420; i++) {
  const id = 900000 + i;
  const w = WLS[Math.floor(Math.pow(rnd(), 1.6) * WLS.length)];
  const novo = rnd() < 0.22;
  const cadDia = novo ? Math.floor(rnd() * 9) : -1;
  const cad = novo ? '2026-12-' + pad(7 + cadDia) + ' ' + pad(8 + Math.floor(rnd() * 10)) + ':' + pad(Math.floor(rnd() * 60))
    : '2025-' + pad(1 + Math.floor(rnd() * 12)) + '-' + pad(1 + Math.floor(rnd() * 28)) + ' 10:00';
  const sit = novo ? (rnd() < 0.7 ? 3 : 1) : 3;
  const temContato = rnd() < 0.93;
  lojas.push([id, 'Loja fictícia ' + i, 'Loja Fictícia ' + i + ' Ltda', '00.000.000/0001-' + pad(i % 100), w[0], w[1], cad, sit,
    UFS[Math.floor(rnd() * UFS.length)], 'Cidade ' + (i % 37), '(11) 0000-0000', rnd() < 0.5 ? '(11) 90000-0000' : null, null,
    temContato ? 'Contato ' + i : null, temContato ? 'contato' + i + '@exemplo.invalid' : null, rnd() < 0.6 ? '(11) 90000-0000' : null,
    temContato ? 1 + Math.floor(rnd() * 3) : null]);
  const ativo = novo ? rnd() < 0.75 : true;
  if (ativo) {
    let dm = 0;
    const freq = rnd();
    for (let d = Math.max(0, cadDia); d <= 8; d++) if (rnd() < freq) dm += Math.pow(2, d);
    if (!dm) dm = Math.pow(2, Math.max(0, cadDia));
    let ult = 0; for (let d = 0; d <= 8; d++) if (Math.floor(dm / Math.pow(2, d)) % 2) ult = d;
    acessos.push([id, dm, '2026-12-' + pad(7 + ult) + ' 16:20']);
    if (rnd() < 0.45) {
      for (let d = 0; d <= 8; d++) {
        if (Math.floor(dm / Math.pow(2, d)) % 2 && rnd() < 0.5) {
          const n = 1 + Math.floor(Math.pow(rnd(), 3) * 25);
          const c = rnd() < 0.12 ? 1 + Math.floor(rnd() * 2) : 0;
          lances.push([id, d, n, Math.min(c, n), c * Math.round(40000 + rnd() * 80000)]);
        }
      }
    }
  }
}
const mcp = (cols, linhas) => ({ json: { structuredContent: { columns: ['total', 'linhas'], rows: [[linhas.length, JSON.stringify(linhas)]] } } });
const d = { consultas: consultas, mcp: [mcp(0, acessos), mcp(0, lances), mcp(0, lojas)] };
fs.writeFileSync(path.resolve(__dirname, 'dados-ficticios.json'), JSON.stringify(d), 'utf8');
console.log('✓ dados-ficticios.json · %d lojas · %d com acesso · %d linhas de lance', lojas.length, acessos.length, lances.length);
