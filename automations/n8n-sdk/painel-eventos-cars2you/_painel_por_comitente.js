/* veículos e vendidos do Mensal por comitente e mês, como o cartão do painel
   (Todos, sem filtro), e só a categoria Pesados — para o valida_fechamentos.py.

     node _painel_por_comitente.js <saida.html> <destino.json>          */
const fs = require('fs');
const html = fs.readFileSync(process.argv[2], 'utf8');
const D = JSON.parse(html.slice(html.lastIndexOf('APP(') + 4, html.lastIndexOf(',{"claro"')));
const ini = html.indexOf('<script>') + 8;
const calculaMes = new Function(html.slice(ini, html.indexOf('function APP(', ini)) + ' return calculaMes;')();
const M = D.mes;
const out = { meses: M.meses, comitentes: M.comitentes, dados: [] };
M.comitentes.forEach((n, c) => ['', 'P'].forEach((cat) => {
  calculaMes(D, { comit: String(c), cat: cat, sit: '' }).meses.forEach((g, m) => {
    if (g.veiculos || g.vendidos) out.dados.push([c, cat, m, g.veiculos, g.vendidos]);
  });
}));
out.total = calculaMes(D, { sit: '' }).meses.map((g) => [g.veiculos, g.vendidos]);
fs.writeFileSync(process.argv[3], JSON.stringify(out));
