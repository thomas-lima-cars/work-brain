/* ============================================================================
   Monta a página do Modelo de Deságio (pedido de 03/12/2026).

       node automations/precificacao/desagio/monta-pagina.js

   Entra:  pagina.template.html + dados/modelo.json (modelo.py)
           + design/tokens/tema.css + design/marca/cars2you/*.svg
   Sai:    dados/desagio.html (fora do git: tem id de veículo, valor de venda e VMV)
   ========================================================================== */
const fs = require('fs');
const path = require('path');

const AQUI = __dirname;
const DESIGN = path.resolve(AQUI, '..', '..', '..', 'design');
const ler = p => fs.readFileSync(p, 'utf8');
const M = JSON.parse(ler(path.join(AQUI, 'dados', 'modelo.json')));
const nf = (n, d) => Number(n).toLocaleString('pt-BR', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const mesBr = m => MES[+m.slice(5, 7) - 1] + '/' + m.slice(2, 4);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ── estoque, empacotado em colunas ── */
const EC = ['b', 'neg', 'vid', 'mm', 'ver', 'ano', 'km', 'fipe', 'vmv', 'fim', 'des', 'sug', 'lo', 'hi', 'limpo', 'ef', 'cl', 'just', 'url', 'cat'];
const estoque = M.estoque.map(o => EC.map(k => {
  if (k === 'just') return o.just.map(j => [j[0], Math.round(j[1] * 100) / 100, j[2]]);
  if (k === 'km' || k === 'fipe' || k === 'vmv') return o[k] == null ? null : Math.round(o[k]);
  return o[k] === undefined ? null : o[k];
}));

/* ── domínio da dispersão: 0,5º a 99,5º percentil de venda e sugerido ── */
const vals = [];
M.vendas.forEach(l => { vals.push(l[4]); [7, 8, 9].forEach(i => { if (l[i] != null) vals.push(l[3] * l[i] / 100); }); });
vals.sort((a, b) => a - b);
const q = f => vals[Math.floor(f * (vals.length - 1))];
const dominio = [Math.max(1000, q(0.005) * 0.9), q(0.995) * 1.1];

/* ── textos com os números do modelo ── */
const A = M.avaliacao, c = M.cfg;
const dl = A['disputadas com laudo'], tl = A['todas com laudo'];
const nomeLoss = { squared_error: 'erro quadrático', absolute_error: 'erro absoluto' }[c.loss] || c.loss;
const nomeAlvo = c.alvo === 'logr' ? 'logaritmo de venda ÷ FIPE' : 'deságio';
const blocos = M.blocos.map(b => '<li><b>' + esc(b) + '</b>: ' + esc(M.blocos_conteudo[b].slice(0, 12).join(', ').toLowerCase()) +
  (M.blocos_conteudo[b].length > 12 ? '…' : '') + '</li>').join('');
const metodo =
  '<div class="cartao-topo"><span class="chip" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16v.5"/></svg></span><h2>Como o modelo funciona</h2></div>' +
  '<h3>O que ele prevê</h3><p>O deságio da venda (1 − venda ÷ FIPE) de cada veículo, a partir dos dados do veículo, do anúncio e do laudo cautelar. ' +
  'Valor sugerido = FIPE × (1 − deságio previsto).</p>' +
  '<h3>Com o que aprende</h3><p>' + nf(M.n_treino) + ' vendas <b>disputadas</b> (3 ou mais lojas deram lance) de leves com laudo lido, de ' + mesBr(M.treino_de) + ' a ' + mesBr(M.treino_ate) +
  ', nas duas bases. Com menos disputa a venda para no VMV, e o modelo aprenderia o VMV. VMV, lances e lojas nunca entram como variável.</p>' +
  '<h3>Variáveis</h3><ul><li>Veículo: modelo e versão (codificados pelo deságio médio, com validação cruzada interna), marca, categoria, idade, km, km por ano, valor FIPE, ' +
  (M.dados_do_banco ? 'código FIPE, cor, câmbio, combustível, carroceria, portas.</li><li>Anúncio: vendedor e canal, UF do pátio, duração da oferta, dia e hora do fim, tamanho do evento, publicações anteriores do mesmo carro, dias desde o cadastro, sinais do texto do anúncio.</li>' : 'origem da FIPE.</li>') +
  '<li>Mercado: mediana do deságio das vendas disputadas da base nos 60 dias anteriores.</li>' +
  '<li>Laudo: veredito, 26 sinais (confirmado, descartado, não consta), 26 itens (presente, ausente, danificado, não consta), peças de lataria com dano e citadas boas, vistoriadora.</li></ul>' +
  '<h3>Algoritmo e escolha</h3><p>Gradient boosting de histogramas (scikit-learn), ' + nomeLoss + ' sobre o ' + nomeAlvo + ', ' + c.folhas + ' folhas, ' + c.iter + ' árvores, taxa ' + nf(c.taxa, 2) +
  (c.meia_vida ? ', peso de recência com meia-vida de ' + c.meia_vida + ' meses' : ', sem peso de recência') + '. ' +
  (M.busca.length ? 'Escolhido entre ' + (M.n_busca || 72) + ' combinações pela % de vendas a ±10% em validação no tempo de 2025 (treino até jun → jul–set; até set → out–dez). 2026 não participou da escolha.' : 'Parâmetros padrão (sem busca).') + '</p>' +
  '<h3>Como foi cobrado</h3><p>Re-treino todo mês: cada mês de ' + M.ano + ' previsto por um modelo treinado só com as vendas anteriores ao dia 1º, e o mercado medido até o dia 1º. ' +
  'Erro = (sugerido − vendido) ÷ vendido. Nas disputadas com laudo, ' + nf(dl.modelo.dentro10, 1) + '% ficaram a ±10% (sem o laudo, ' + nf(dl.sem_laudo.dentro10, 1) + '%; mediana do mercado, ' + nf(dl.ingenuo.dentro10, 1) + '%). ' +
  'Em todas as vendas com laudo, ' + nf(tl.modelo.dentro10, 1) + '%. A faixa provável (10% a 90% do erro do cluster, medida em jan–jun) cobriu ' + nf(M.cobertura_faixa, 0) + '% das disputadas de jul em diante (alvo 80%).</p>' +
  '<h3>Conservação</h3><p><b>Efeito do laudo</b> = deságio previsto − deságio previsto para o mesmo carro com os defeitos consertados (veredito aprovado, sinal confirmado como não consta, item ausente ou danificado como presente, lataria sem dano). ' +
  'O que o laudo atesta como bom fica como está. O efeito é repartido entre 9 blocos pelo valor de Shapley (8 permutações, soma exata):</p><ul>' + blocos + '</ul>' +
  '<p><b>Clusters</b>: k-médias sobre os 9 efeitos (em p.p.) de ' + nf(8000) + ' vendas do treino, ' + M.clusters.length + ' grupos (k escolhido pela silhueta, ' + nf(M.silhueta, 2) + '), ordenados pelo efeito médio. ' +
  'O nome vem dos blocos que mais pesam no grupo. Cada carro recebe o cluster mais próximo e a justificativa com os blocos que somam ao menos 0,3 p.p. e os defeitos lidos neles.</p>' +
  '<p class="fraco">O efeito do laudo das vendas de ' + M.ano + ' e do estoque vem do modelo final, que já viu as vendas de ' + M.ano + '. A assertividade não: ela usa o modelo de cada mês.</p>';

const imp_nota = 'Quanto o erro médio (em p.p. do preço) sobe quando o grupo é embaralhado entre os carros, nas vendas disputadas de jul em diante, com o modelo treinado até jun/' +
  String(M.ano || 2026).slice(2) + ' (base: ' + nf(M.importancia_base.erro_medio, 2) + '% de erro médio, ' + nf(M.importancia_base.dentro10, 1) + '% a ±10%). Grupos com efeito abaixo de 0,005 p.p. não aparecem.';

/* ── com e sem os indicadores do veículo (indicadores_veiculo.py), se já rodou ── */
let indicadores = null;
const pIV = path.join(AQUI, 'dados', 'indicadores-veiculo.json');
if (fs.existsSync(pIV)) {
  const IV = JSON.parse(ler(pIV));
  const icDe = (b, a) => IV.ic90.find(x => x.b === b && x.a === a);
  const esc_ = IV.variantes.filter(v => v.grupo === 'escada'), fora = IV.variantes.filter(v => v.grupo === 'um_fora');
  const completo = esc_[esc_.length - 1].variante;
  const linhas = esc_.map((v, i) => { const c = i ? icDe(v.variante, esc_[i - 1].variante) : null;
    return { nome: v.variante, d10: v.disputadas.dentro10, med: v.disputadas.erro_mediano, t10: v.todas.dentro10,
             ganho: c ? c.dentro10_ponto : null, ic: c ? c.dentro10 : null, completo: v.variante === completo }; })
    .concat(fora.map(v => { const c = icDe(completo, v.variante);
      return { nome: v.variante, sep: true, d10: v.disputadas.dentro10, med: v.disputadas.erro_mediano, t10: v.todas.dentro10,
               ganho: -c.dentro10_ponto, ic: [-c.dentro10[1], -c.dentro10[0]] }; }));
  const tot = icDe(completo, esc_[0].variante);
  indicadores = { n_disputadas: IV.n_disputadas, linhas,
    nota: 'Mesmas ' + nf(IV.n_disputadas) + ' vendas disputadas de 2026 com laudo lido, mesmo re-treino mensal e mesmos parâmetros. ' +
      'Nas primeiras linhas, um indicador entra de cada vez, e o ganho é contra a linha de cima. Nas linhas em cinza, o modelo completo perde um indicador, e o ganho negativo é o que ele custa. ' +
      'Juntos, os indicadores do veículo somam ' + (tot.dentro10_ponto >= 0 ? '+' : '−') + nf(Math.abs(tot.dentro10_ponto), 1) + ' p.p. no ±10%. Intervalo de 90% por 500 reamostragens pareadas; "empate" quando o intervalo passa pelo zero. ' +
      'Sem indicador nenhum, o modelo ainda sabe a versão e o valor FIPE, que carregam boa parte da idade: por isso a idade sozinha rende pouco.' };
}

const [ga, gm, gd] = M.gerado.slice(0, 10).split('-');
const DADOS = {
  sub: 'Modelo de deságio a partir do laudo e dos dados do veículo · leves sem moto · Cars2You e Dealers',
  gerado_br: gd + '/' + gm + '/' + ga + ' ' + M.gerado.slice(11, 16), ano: M.ano || 2026,
  treino_ate_br: mesBr(M.treino_ate),
  rodape: 'Modelo: gradient boosting treinado com ' + nf(M.n_treino) + ' vendas disputadas com laudo lido (' + mesBr(M.treino_de) + ' a ' + mesBr(M.treino_ate) + '). ' +
    'Estoque: veículos com a última negociação ativa e a oferta aberta. VMV nunca entra no modelo. Métodos na seção 4.',
  clusters: M.clusters, vendas_cols: M.vendas_cols, vendas: M.vendas, estoque_cols: EC, estoque, dominio,
  importancia: M.importancia, imp_nota, metodo, indicadores
};

const uri = a => 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(DESIGN, 'marca', 'cars2you', a)).toString('base64');
const troca = (txt, de, por) => txt.split(de).join(por);
let html = ler(path.join(AQUI, 'pagina.template.html'));
html = troca(html, '/*__CSS__*/', ler(path.join(DESIGN, 'tokens', 'tema.css')));
html = troca(html, '/*__DADOS__*/{}', JSON.stringify(DADOS).split('<').join('\\u003c'));
html = troca(html, '__LOGO_CURTA_CLARO__', uri('logo-c2y-preto.svg'));
html = troca(html, '__LOGO_CURTA_ESCURO__', uri('logo-c2y-branco.svg'));
html = troca(html, '__LOGO_CLARO__', uri('logo-cars2you-preto.svg'));
html = troca(html, '__LOGO_ESCURO__', uri('logo-cars2you-branco.svg'));
const sobrou = html.match(/__[A-Z_]+__|\/\*__[A-Z_]+__\*\//g);
if (sobrou) { console.error('✗ marcador não substituído: ' + [...new Set(sobrou)].join(', ')); process.exit(1); }
const destino = path.join(AQUI, 'dados', 'desagio.html');
fs.writeFileSync(destino, html, 'utf8');
console.log('✓ desagio.html · %d KB · %d vendas · %d no estoque', Math.round(html.length / 1024), M.vendas.length, M.estoque.length);
