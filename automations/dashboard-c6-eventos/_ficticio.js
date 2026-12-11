// DADOS INVENTADOS, so para testar o layout antes da VPN. Nunca publicar.
const fs = require('fs');
let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const dstr = n => new Date(Date.UTC(2000, 0, 1) + n * 864e5).toISOString().slice(0, 10);
const dnum = s => Math.round((Date.UTC(+s.slice(0,4), +s.slice(5,7)-1, +s.slice(8,10)) - Date.UTC(2000,0,1)) / 864e5);
const hoje = '2026-12-10', ini = '2023-12-01';
const esp = JSON.parse(fs.readFileSync(__dirname + '/eventos-especiais.json', 'utf8')).eventos;
const ev = d => esp.some(e => d >= e.ini && d <= e.fim);
const U = [], dias = []; for (let n = dnum(ini); n <= dnum(hoje); n++) dias.push(dstr(n));
const UFS = ['SP','MG','PR','SC','RJ','GO','RS','BA'];
let id = 1;
dias.forEach(d => { const k = Math.floor((ev(d) ? 9 : 2.2) * (0.5 + r())); for (let i = 0; i < k; i++) {
  const t = dnum(d), ac = r() < .6 ? dstr(Math.min(t + Math.floor(r()*40), dnum(hoje))) : '';
  const of = ac && r() < .3 ? dstr(Math.min(dnum(ac) + Math.floor(r()*60), dnum(hoje))) : '';
  const cp = of && r() < .5 ? dstr(Math.min(dnum(of) + Math.floor(r()*30), dnum(hoje))) : '';
  U.push([id++, d, r() < .98 ? 3 : 5, ac, ac, of, of, cp, cp, cp ? 1 + Math.floor(r()*8) : 0, cp ? 40000 * (1 + r()*20) : 0, UFS[Math.floor(r()*8)]]); } });
const mapa = () => ({}); const L = [], O = [], C = [];
dias.forEach(d => { const f = ev(d) ? 2.4 : 1, w = 20 + r()*15;
  L.push([d, Math.round(w*f), Math.round(w*f*3)]); const o = Math.round(w*f*.3*(.5+r())); O.push([d, Math.round(o*.5), o]);
  const c = Math.round(o*.2*(.4+r())); C.push([d, c, c, c * 60000]); });
const mes = (a, i) => { const m = {}; a.forEach(x => m[x[0].slice(0,7)] = Math.max(m[x[0].slice(0,7)]||0, Math.round(x[1]*6))); return Object.entries(m); };
const D = { gerado: hoje, ini, wl: 43, usuarios: U, login_d: L, oferta_d: O, compra_d: C, login_m: mes(L), oferta_m: mes(O), compra_m: mes(C),
  eventos: esp.map((e, i) => ({ id: e.ids[0] || 9000 + i, nome: e.nome + ' (fict.)', ini: e.ini + ' 09:00', fim: e.fim + ' 16:00', status: 0, veic: 80, lances: 200, vendidos: 20, volume: 1.2e6, lojas: 90 })),
  top: null };
const ms = {}; dias.forEach(d => ms[d.slice(0,7)] = 1);
D.ads_m = Object.keys(ms).map(m => { const p = 150 + Math.floor(r()*150); return [m, p, Math.round(p*1.8), Math.round(p*9), Math.round(p*.6)]; });
D.uf_cad = UFS.map((u, i) => [u, 900 - i * 100]); D.uf_cmp = UFS.map((u, i) => [u, 500 - i * 50, (500 - i * 50) * 52000]);
const mk = n => Array.from({ length: 10 }, (_, i) => [i + 1, 'Cliente fict ' + (i + 1), ...n(i)]);
D.top = { hist: mk(i => [300 - i * 20, 9e6 - i * 4e5, '2026-12-01']), ano: mk(i => [120 - i * 8, 4e6 - i * 2e5, '2026-12-02']), acesso: mk(i => [290 - i * 3, 5000]), oferta: mk(i => [1300 - i * 90]) };
D.lojas = {}; for (let i = 1; i <= 10; i++) D.lojas[i] = ['Loja fict ' + i, '00.000.000/0001-0' + (i % 10)];
const buyers = Array.from({ length: 40 }, (_, i) => [i + 1, 'Comprador fict ' + (i + 1), 'Loja fict ' + (i + 1), '00.000.000/0001-' + String(i).padStart(2, '0')]);
const yms = Object.keys(ms), MODS = ['Onix', 'HB20', 'Corolla', 'Hilux', 'Gol'], LAU = ['aprovado', 'aprovado_com_apontamento', 'reprovado', 'sem_registro'], FX = ['Até R$ 25 mil', 'R$ 25-50 mil', 'R$ 50-100 mil', 'R$ 100-200 mil'];
D.rx = { buyers, totals: [], modelo: [], laudo: [], uf: [], faixa: [], partic: [] };
buyers.forEach(b => yms.forEach(m => { if (r() < .35) return; const c = 1 + Math.floor(r()*4);
  D.rx.totals.push([b[0], m, c, c*60000, c*60000, c*65000, c*60000, c*62000]); D.rx.modelo.push([b[0], m, MODS[Math.floor(r()*5)], c]);
  D.rx.laudo.push([b[0], m, LAU[Math.floor(r()*4)], c]); D.rx.uf.push([b[0], m, UFS[Math.floor(r()*8)], c]); D.rx.faixa.push([b[0], m, FX[Math.floor(r()*4)], c]); D.rx.partic.push([b[0], m, c * 3]); }));
fs.writeFileSync(__dirname + '/dados-ficticios.json', JSON.stringify(D));
console.log('ficticio:', U.length, 'clientes');
