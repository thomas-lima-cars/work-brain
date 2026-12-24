/* Falhas de propósito nos nós, com a coleta guardada: todas têm de parar antes de publicar. node prova-falhas.js */
const fs = require('fs');
const path = require('path');
const base = fs.readFileSync(path.join(__dirname, '../downloads/n8n-prova.json'), 'utf8');
const src = (a) => fs.readFileSync(path.join(__dirname, a), 'utf8');
const N = {};
['planejar', 'chamada', 'guardar-pagina', 'preparar-dados', 'montar-painel'].forEach((a) => { N[a] = new Function('$', '$input', '$runIndex', src(a + '.js')); });
const modelo = src('modelo-painel.html');
function roda(estraga) {
  const d = JSON.parse(base); d.modelo = modelo; estraga(d);
  const S = {}; const $ = (n) => ({ first: (b, r) => S[n][r === undefined ? S[n].length - 1 : r][0] });
  const f = (nome, a, e, i) => { const s = N[a]($, { first: () => e[0], all: () => e }, i || 0); (S[nome] = S[nome] || []).push(s); return s; };
  let x = f('Planejar', 'planejar', [{ json: {} }]); let esperas = 0;
  for (let i = 0; ; i++) {
    const c = f('Chamada', 'chamada', x, i)[0].json; if (c.espera) esperas++;
    (S['Chamar Omie'] = S['Chamar Omie'] || []).push([{ json: d.brutas[i] }]);
    x = f('Guardar Página', 'guardar-pagina', [{ json: d.brutas[i] }], i); if (x[0].json.fim) break;
  }
  f('Preparar Dados', 'preparar-dados', x);
  S['Consultar Placas'] = [[{ json: { structuredContent: d.consulta } }]]; S['Ler Carteira'] = [[{ json: d.cart }]]; S['Ler Modelo'] = [[{ json: { data: d.modelo } }]];
  const m = f('Montar Painel', 'montar-painel', [{ json: {} }])[0].json; m.esperas = esperas; return m;
}
const casos = [
  ['tudo certo publica', () => {}, null],
  ['Omie pede 30 s: espera uma vez e segue', (d) => d.brutas.splice(5, 0, { faultstring: 'Aguarde 30 segundos' }), null],
  ['Omie pede para esperar duas vezes', (d) => d.brutas.splice(5, 0, { faultstring: 'Aguarde 30 segundos' }, { faultstring: 'Aguarde 30 segundos' }), /segundos/],
  ['chave recusada', (d) => { d.brutas[0] = { faultstring: 'app_key invalida' }; }, /app_key/],
  ['página de títulos com um a menos', (d) => d.brutas[3].conta_receber_cadastro.pop(), /contagem/],
  ['situação nova no Omie', (d) => { d.brutas[2].conta_receber_cadastro[0].status_titulo = 'NOVA'; }, /Situacao/],
  ['banco fora do ar', (d) => { d.consulta = { isError: true }; }, /placas/],
  ['banco com linha faltando', (d) => { const l = JSON.parse(d.consulta.rows[0][1]); l.pop(); d.consulta.rows[0][1] = JSON.stringify(l); }, /incompleto/],
  ['carteira comercial vazia', (d) => { d.cart = {}; }, /carteira/],
  ['modelo trocado', (d) => { d.modelo = '<html></html>'; }, /modelo/],
];
let ruins = 0;
casos.forEach(([nome, est, esperado]) => {
  let erro = null; let r = null; try { r = roda(est); } catch (e) { erro = e.message; }
  const ok = esperado ? !!erro && esperado.test(erro) : !erro && r.resumo.carteira > 0 && (nome.indexOf('30 s') < 0 || r.esperas === 1);
  ruins += !ok; console.log(ok ? 'OK    ' : 'FALHOU', nome, erro ? '-> ' + erro.slice(0, 90) : '');
});
process.exit(ruins ? 1 : 0);
