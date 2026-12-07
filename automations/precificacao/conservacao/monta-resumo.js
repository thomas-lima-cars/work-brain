/* ============================================================================
   Monta a página RESUMIDA dos Clusters de Conservação (pedido de 03/12 à noite):
   só a descrição dos clusters e o valor sugerido × valor da venda, com a
   dispersão carro a carro (faixa de ±10%) e botão para trocar o modelo.

       node automations/precificacao/conservacao/monta-resumo.js

   Entra:  resumo.template.html + dados/clusters.json (clusters.py)
           + dados/cascata-tabela.json (cascata_tabela.py: previsto de cada modelo
             em cada venda do ano, com o ajuste até dezembro do ano anterior)
           + design/tokens/tema.css + design/marca/cars2you/*.svg
   Sai:    dados/clusters-resumo.html (fora do git: tem valor de venda)
   ========================================================================== */
const fs = require('fs');
const path = require('path');

const AQUI = __dirname;
const DESIGN = path.resolve(AQUI, '..', '..', '..', 'design');
const ler = p => fs.readFileSync(p, 'utf8');
const R = JSON.parse(ler(path.join(AQUI, 'dados', 'clusters.json')));
const TB = JSON.parse(ler(path.join(AQUI, 'dados', 'cascata-tabela.json')));
const nf = (n, d) => Number(n).toLocaleString('pt-BR', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const mesBr = m => MES[+m.slice(5, 7) - 1] + '/' + m.slice(2, 4);
const FAIXA = 0.10;   // venda dentro de ±10% do sugerido (pedido de 03/12)

const NOMES = { nivel0: 'Sem laudo (nível 0)', aditivo: 'Aditivo', aditivo_d: 'Aditivo + descartado',
  cascata: 'Cascata gulosa', tabela: 'Cascata da tabela', tabela_veredito: 'Tabela + veredito' };
const PA = TB.previsto_ano, MODS = PA.modelos.map(m => [m, NOMES[m] || m]);
const ORDEM_BOTAO = ['tabela_veredito', 'tabela', 'cascata', 'aditivo', 'aditivo_d', 'nivel0'];
const idx = ORDEM_BOTAO.map(m => PA.modelos.indexOf(m)).filter(i => i >= 0);

/* ── vendas: cruza o previsto (cascata_tabela.py) com o veículo (clusters.py) ── */
const VEI = {};
R.veiculos.forEach(o => { if (o.t === 'venda') VEI[o.b + '|' + o.neg] = o; });
const v = [];
let semVei = 0;
Object.entries(PA.vendas).forEach(([k, p]) => {
  const o = VEI[k];
  if (!o || !o.fipe || !o.venda || o.c === 'S') { semVei++; return; }
  v.push([o.b === 'dealers' ? 1 : 0, o.lojas, o.c, Math.round(o.fipe), Math.round(o.venda), o.mm, o.fim].concat(idx.map(i => p[i])));
});

/* ── domínio do gráfico: do 0,5º ao 99,5º percentil de venda e sugerido, em todos os modelos ── */
const vals = [];
v.forEach(l => { vals.push(l[4]); l.slice(7).forEach(d => vals.push(l[3] * (1 - d / 100))); });
vals.sort((a, b) => a - b);
const q = f => vals[Math.floor(f * (vals.length - 1))];
const dominio = [Math.max(1000, q(0.005) * 0.9), q(0.995) * 1.1];

/* ── clusters: definição + o que o dado mostra (o mesmo texto da página completa) ── */
const DEF = {
  A: 'Nada no laudo que puxe o preço para baixo, ou só um sinal leve.',
  B: 'Ressalvas que, somadas, custam de 1 a 3 p.p. de deságio.',
  C: 'Desgaste espalhado por várias peças: de 3 a 6 p.p.',
  D: 'Dano que pesa sozinho, em geral o laudo reprovado: de 6 a 10 p.p.',
  E: 'Reprovado e com muitos sinais juntos: 10 p.p. ou mais.'
};
const classes = R.classes.map(c => {
  const top = c.sinais.slice(0, 3).map(s => s.sinal.toLowerCase() + ' (' + nf(s.pct, 0) + '%)');
  const perfil = Object.entries(c.perfis)[0];
  const porque = DEF[c.classe] + ' ' + (c.classe === 'A'
    ? nf(c.perfis['Sem ressalva'] || 0, 0) + '% dos laudos não têm sinal nenhum que pese.'
    : 'Mais comum: ' + top.join(', ') + '. O que mais pesa costuma ser ' + perfil[0].toLowerCase() + ' (' + nf(perfil[1], 0) + '%).');
  return { classe: c.classe, nome: c.nome, de: c.de, ate: c.ate, pct: c.pct, media: c.media, d: c.d, porque,
           sinais: c.sinais.slice(0, 3).map(s => [s.sinal, s.efeito]) };
});

const t = TB.teste, aj = TB.ajuste_comparacao;
const [ga, gm, gd] = TB.gerado.slice(0, 10).split('-');
const mesAntes = m => { let [a, b] = m.split('-').map(Number); b -= 1; if (!b) { b = 12; a -= 1; } return a + '-' + String(b).padStart(2, '0'); };
const DADOS = {
  sub: 'Clusters do laudo e valor sugerido × valor da venda · leves sem moto · Cars2You e Dealers',
  gerado_br: gd + '/' + gm + '/' + ga + ' ' + TB.gerado.slice(11, 16),
  rodape: 'Valor sugerido = FIPE × (1 − deságio previsto pelo modelo). Cada modelo foi ajustado só com as vendas disputadas até ' + mesBr(mesAntes(aj.ate + '-01')) +
    ' (' + nf(aj.n) + ') e cobrado nas vendas de ' + mesBr(t.meses[0]) + ' a ' + mesBr(t.meses[1]) + ' com laudo lido e venda entre 20% e 120% da FIPE (' + nf(v.length) + '); o nível de cada base e mês é a mediana do resíduo do mês. ' +
    'Classes pelo índice aditivo. Métodos completos na página Clusters de Conservação.',
  ano: t.meses[0].slice(0, 4), faixa: FAIXA, dominio,
  modelos: idx.map(i => MODS[i]), padrao: 'tabela_veredito',
  classes, v
};

const uri = a => 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(DESIGN, 'marca', 'cars2you', a)).toString('base64');
const troca = (txt, de, por) => txt.split(de).join(por);
let html = ler(path.join(AQUI, 'resumo.template.html'));
html = troca(html, '/*__CSS__*/', ler(path.join(DESIGN, 'tokens', 'tema.css')));
html = troca(html, '/*__DADOS__*/{}', JSON.stringify(DADOS).split('<').join('\\u003c'));
html = troca(html, '__LOGO_CURTA_CLARO__', uri('logo-c2y-preto.svg'));
html = troca(html, '__LOGO_CURTA_ESCURO__', uri('logo-c2y-branco.svg'));
html = troca(html, '__LOGO_CLARO__', uri('logo-cars2you-preto.svg'));
html = troca(html, '__LOGO_ESCURO__', uri('logo-cars2you-branco.svg'));
const sobrou = html.match(/__[A-Z_]+__|\/\*__[A-Z_]+__\*\//g);
if (sobrou) { console.error('✗ marcador não substituído: ' + [...new Set(sobrou)].join(', ')); process.exit(1); }
const destino = path.join(AQUI, 'dados', 'clusters-resumo.html');
fs.writeFileSync(destino, html, 'utf8');
console.log('✓ clusters-resumo.html · %d KB · %d vendas (%d sem veículo ou classe)', Math.round(html.length / 1024), v.length, semVei);
