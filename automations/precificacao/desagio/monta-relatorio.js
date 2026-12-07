/* ============================================================================
   Monta o relatório Estoque e precificação (pedido de 03/12/2026).

       node automations/precificacao/desagio/monta-relatorio.js

   Entra:  relatorio.template.html + dados/producao.json (producao.py)
           + design/tokens/tema.css + design/marca/cars2you/*.svg
   Sai:    dados/estoque-precificacao.html (fora do git: tem id de veículo, valor de venda e VMV)
   ========================================================================== */
const fs = require('fs');
const path = require('path');

const AQUI = __dirname;
const DESIGN = path.resolve(AQUI, '..', '..', '..', 'design');
const ler = p => fs.readFileSync(p, 'utf8');
const P = JSON.parse(ler(path.join(AQUI, 'dados', 'producao.json')));
const nf = (n, d) => Number(n).toLocaleString('pt-BR', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const mesBr = m => MES[+m.slice(5, 7) - 1] + '/' + m.slice(2, 4);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const dataBr = s => s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) + (s.length > 10 ? ' ' + s.slice(11, 16) : '');

/* ── domínio da dispersão: 0,5º a 99,5º percentil de venda e sugerido ── */
const iV = n => P.vendas_cols.indexOf(n);
const vals = [];
P.vendas.forEach(l => { vals.push(l[iV('venda')]); ['razao_prevista', 'razao_sem_laudo', 'razao_mercado'].forEach(k => { if (l[iV(k)] != null) vals.push(l[iV('fipe')] * l[iV(k)] / 100); }); });
vals.sort((a, b) => a - b);
const q = f => vals[Math.floor(f * (vals.length - 1))];
const dominio = [Math.max(1000, q(0.005) * 0.9), q(0.995) * 1.1];

/* ── textos com os números do modelo ── */
const A = P.avaliacao, c = P.params;
const dl = A['disputadas com laudo'], dp = A['disputadas'], td = A['todas'];
const jan = mesBr(P.janela[0]) + ' a ' + mesBr(P.janela[1]);
const blocos = P.blocos.map(b => '<li><b>' + esc(b) + '</b>: ' + esc(P.blocos_conteudo[b].slice(0, 12).join(', ').toLowerCase()) +
  (P.blocos_conteudo[b].length > 12 ? '…' : '') + '</li>').join('');
const metodo =
  '<div class="cartao-topo"><span class="chip" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16v.5"/></svg></span><h2>Como o modelo funciona</h2></div>' +
  '<h3>O que ele prevê</h3><p>O <b>deságio da venda</b> (1 − venda ÷ FIPE) de cada veículo, a partir dos dados do veículo, do anúncio e do laudo cautelar. ' +
  '<b>Valor sugerido</b> = FIPE × (1 − deságio previsto). É o preço que o carro tende a alcançar numa venda disputada.</p>' +
  '<h3>Com o que aprende</h3><p>' + nf(P.n_treino) + ' vendas <b>disputadas</b> (3 ou mais lojas deram lance) de leves com laudo lido, de ' + mesBr(P.treino_de) + ' a ' + mesBr(P.treino_ate) +
  ', da Cars2You e da Dealers. Com menos disputa a venda para no VMV, e o modelo aprenderia o VMV. <b>VMV, lances e lojas nunca entram como variável</b>: o VMV aparece só para comparação.</p>' +
  '<h3>O que ele olha</h3><ul><li><b>Veículo</b>: modelo e versão (codificados pelo deságio médio, com validação cruzada interna), marca, categoria, idade, km, km por ano, valor e código FIPE, cor, câmbio, combustível, carroceria, portas.</li>' +
  '<li><b>Anúncio</b>: vendedor e canal, UF do pátio, duração da oferta, dia e hora do fim, tamanho do evento, publicações anteriores do mesmo carro, dias desde o cadastro, sinais do texto do anúncio.</li>' +
  '<li><b>Mercado</b>: mediana do deságio das vendas disputadas da base nos 60 dias anteriores.</li>' +
  '<li><b>Laudo</b>: veredito, 26 sinais (confirmado, descartado, não consta), 26 itens (presente, ausente, danificado), peças de lataria com dano, vistoriadora.</li></ul>' +
  '<h3>Algoritmo</h3><p>Gradient boosting de histogramas (scikit-learn), ' + c.folhas + ' folhas, ' + c.iter + ' árvores, taxa ' + nf(c.taxa, 2) +
  ', parâmetros escolhidos entre 72 combinações em validação no tempo só com 2025. Re-treinado a cada atualização com todas as vendas disputadas até a véspera.</p>' +
  '<h3>Como foi cobrado</h3><p>Nas vendas de ' + jan + ', cada mês previsto por um modelo treinado só com as vendas anteriores ao dia 1º, com o mercado medido até o dia 1º: é como o modelo roda de verdade. ' +
  'Erro = (sugerido − vendido) ÷ vendido. Nas disputadas com laudo, <b>' + nf(dl.modelo.dentro10, 1) + '%</b> ficaram a ±10% (sem o laudo, ' + nf(dl.sem_laudo.dentro10, 1) + '%; mediana do mercado, ' + nf(dl.ingenuo.dentro10, 1) + '%). ' +
  'Em todas as disputadas, ' + nf(dp.modelo.dentro10, 1) + '%; em todas as vendas, ' + nf(td.modelo.dentro10, 1) + '%. ' +
  'Nas disputadas com VMV, o VMV do cliente ficou a ±10% em ' + nf(A.vmv.vmv.dentro10, 1) + '% e o modelo em ' + nf(A.vmv.modelo.dentro10, 1) + '%.</p>' +
  '<p><b>Faixa provável</b>: de 10% a 90% do erro observado em cada cluster nos 6 meses anteriores (' + mesBr(P.calibracao[0]) + ' a ' + mesBr(P.calibracao[1]) + '). Nas disputadas de ' + jan + ' ela cobriu ' + nf(P.cobertura_faixa, 0) + '% das vendas (alvo 80%).</p>' +
  '<h3>Conservação</h3><p><b>Efeito do laudo</b> = deságio previsto − deságio previsto para o mesmo carro com os defeitos consertados (veredito aprovado, sinal confirmado como não consta, item ausente ou danificado como presente, lataria sem dano). ' +
  'O que o laudo atesta como bom fica como está. O efeito é repartido entre 9 blocos pelo valor de Shapley (8 permutações, soma exata):</p><ul>' + blocos + '</ul>' +
  '<p><b>Clusters</b>: k-médias sobre os 9 efeitos (em p.p.) de 8.000 vendas do treino, ' + P.clusters.length + ' grupos ordenados pelo efeito médio e nomeados pelos blocos que mais pesam. ' +
  'Os centros ficam fixos por 30 dias (os atuais são de ' + dataBr(P.clusters_gerado) + '), para a letra de um carro não trocar de um dia para o outro. Cada carro recebe o cluster mais próximo e a justificativa com os blocos que somam ao menos 0,3 p.p. e os defeitos lidos neles. ' +
  'Sem laudo lido, o carro vai para o S e recebe o deságio do modelo sem o laudo.</p>' +
  '<h3>Atualização</h3><p>Todo dia, num computador com acesso às duas bases: só as vendas dos últimos 60 dias e o estoque são relidos do banco, só os laudos novos são baixados e lidos, ' +
  'e a previsão de um mês já fechado fica guardada (só o mês corrente volta a ser treinado).</p>';

const imp_nota = 'Quanto o erro médio (em p.p. do preço) sobe quando o grupo é embaralhado entre os carros, nas vendas disputadas com laudo de ' + jan + ', com o modelo treinado até ' +
  mesBr(P.importancia_janela.slice(0, 4) + '-' + String(+P.importancia_janela.slice(5, 7) - 1 || 12).padStart(2, '0')) + ' (base: ' + nf(P.importancia_base.erro_medio, 2) + '% de erro médio, ' +
  nf(P.importancia_base.dentro10, 1) + '% a ±10%). Grupos com efeito abaixo de 0,005 p.p. não aparecem.';

const est_nota = 'Publicado: a última negociação está ativa e a oferta já abriu. Futuro: ativa, com a oferta ainda por abrir. Só cadastrado: veículo cadastrado nos últimos 180 dias, sem negociação nenhuma. ' +
  'Deságio previsto pelo modelo re-treinado com todas as vendas disputadas até ' + mesBr(P.treino_ate) + '. Valor sugerido = FIPE × (1 − deságio); embaixo, a faixa provável. ' +
  '"Sem os defeitos" = o deságio previsto para o mesmo carro com os defeitos do laudo consertados; a diferença é o efeito do laudo, repartida entre os blocos em "Por quê". ' +
  'Sem FIPE no anúncio e no veículo, a FIPE vem do mesmo código FIPE e ano-modelo em outros anúncios (marcado "pelo código FIPE"); sem nem isso, o carro fica sem valor sugerido. ' +
  'VMV e maior oferta só para comparação: nunca entram no modelo. Clique no título da coluna para ordenar.';

const DADOS = {
  sub: 'Valor sugerido e conservação pelo laudo · leves sem moto · Cars2You e Dealers',
  gerado_br: dataBr(P.gerado),
  ava_tit: 'Assertividade nas vendas de ' + jan + ' (mês corrente parcial)',
  rodape: 'Modelo de deságio: gradient boosting treinado com ' + nf(P.n_treino) + ' vendas disputadas com laudo lido (' + mesBr(P.treino_de) + ' a ' + mesBr(P.treino_ate) +
    '). Dados do banco de ' + dataBr(P.info.cars2you.dados) + '. VMV nunca entra no modelo. Método na aba Avaliação.',
  clusters: P.clusters, vendas_cols: P.vendas_cols, vendas: P.vendas, estoque_cols: P.estoque_cols, estoque: P.estoque, dominio,
  importancia: P.importancia, imp_nota, metodo, est_nota
};

const uri = a => 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(DESIGN, 'marca', 'cars2you', a)).toString('base64');
const troca = (txt, de, por) => txt.split(de).join(por);
let html = ler(path.join(AQUI, 'relatorio.template.html'));
html = troca(html, '/*__CSS__*/', ler(path.join(DESIGN, 'tokens', 'tema.css')));
html = troca(html, '/*__DADOS__*/{}', JSON.stringify(DADOS).split('<').join('\\u003c'));
html = troca(html, '__LOGO_CURTA_CLARO__', uri('logo-c2y-preto.svg'));
html = troca(html, '__LOGO_CURTA_ESCURO__', uri('logo-c2y-branco.svg'));
html = troca(html, '__LOGO_CLARO__', uri('logo-cars2you-preto.svg'));
html = troca(html, '__LOGO_ESCURO__', uri('logo-cars2you-branco.svg'));
const sobrou = html.match(/__[A-Z_]+__|\/\*__[A-Z_]+__\*\//g);
if (sobrou) { console.error('✗ marcador não substituído: ' + [...new Set(sobrou)].join(', ')); process.exit(1); }
const destino = path.join(AQUI, 'dados', 'estoque-precificacao.html');
fs.writeFileSync(destino, html, 'utf8');
console.log('ok estoque-precificacao.html · %d KB · %d vendas · %d no estoque', Math.round(Buffer.byteLength(html) / 1024), P.vendas.length, P.estoque.length);
