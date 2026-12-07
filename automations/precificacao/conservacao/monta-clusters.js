/* ============================================================================
   Monta a página dos Clusters de Conservação a partir de UMA fonte.

       node automations/precificacao/conservacao/monta-clusters.js

   Entra:  clusters.template.html + dados/clusters.json (clusters.py)
           + design/tokens/tema.css + design/marca/cars2you/*.svg
   Sai:    dados/clusters-conservacao.html (autossuficiente; fora do git: tem id
           de veículo e valor de venda)
   ========================================================================== */
const fs = require('fs');
const path = require('path');

const AQUI = __dirname;
const DESIGN = path.resolve(AQUI, '..', '..', '..', 'design');
const ler = p => fs.readFileSync(p, 'utf8');
const R = JSON.parse(ler(path.join(AQUI, 'dados', 'clusters.json')));
const ARQ_CA = path.join(AQUI, 'dados', 'cascata.json');
const CA = fs.existsSync(ARQ_CA) ? JSON.parse(ler(ARQ_CA)) : null;   // cascata.py (pedido de 03/12)
const ARQ_SEP = path.join(AQUI, 'dados', 'cascata-separado.json');
const SEP = fs.existsSync(ARQ_SEP) ? JSON.parse(ler(ARQ_SEP)) : null;   // diagnóstico: nível 0 ajustado sem o laudo
const ARQ_TB = path.join(AQUI, 'dados', 'cascata-tabela.json');
const TBJ = fs.existsSync(ARQ_TB) ? JSON.parse(ler(ARQ_TB)) : null;   // cascata_tabela.py (03/12 à noite)
const ARQ_SP = path.join(AQUI, 'dados', 'cascata-sem-parada.json');
const SP = fs.existsSync(ARQ_SP) ? JSON.parse(ler(ARQ_SP)).comparacao : null;   // diagnóstico: todas as etapas
const nf = (n, d) => Number(n).toLocaleString('pt-BR', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });
const pp = x => (x >= 0 ? '+' : '−') + nf(Math.abs(x), 1) + ' p.p.';
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const mesBr = m => MES[+m.slice(5, 7) - 1] + '/' + m.slice(2, 4);

/* ── sinais: dicionário, para a linha do veículo levar só o índice ── */
const SIN = [], SIN_I = {};
const sinIdx = (rot, grupo) => { const k = rot + '|' + grupo; if (!(k in SIN_I)) { SIN_I[k] = SIN.length; SIN.push([rot, grupo]); } return SIN_I[k]; };

const COLS = ['t', 'b', 'neg', 'vid', 'ev', 'fim', 'mm', 'ano', 'km', 'sit', 'c', 'ix', 'mot', 'lojas', 'fipe', 'd', 'pr',
  'venda', 'dr', 'vmv', 'of', 'pos', 'pos_of', 'delta', 'cas', 'dm', 'tab'];
const v = R.veiculos.map(o => COLS.map(k => {
  if (k === 't') return o.t === 'estoque' ? 1 : 0;
  if (k === 'b') return o.b === 'dealers' ? 1 : 0;
  if (k === 'mot') return (o.mot || []).map(m => [sinIdx(m[0], m[2]), m[1]]);
  if (k === 'km') return o.km == null ? null : Math.round(o.km);
  if (k === 'fipe') return o.fipe == null ? null : Math.round(o.fipe);
  if (k === 'venda' || k === 'vmv' || k === 'of') return o[k] == null ? null : Math.round(o[k]);
  if (k === 'cas') return CA ? CA.veiculos[o.b + '|' + o.neg] || null : null;   // [classe, soma, d0, d cascata, d aditivo, estados]
  if (k === 'tab') {   // [classe, soma, d0, d sugerido, estados num texto: um dígito por etapa]
    const x = TBJ ? TBJ.veiculos[o.b + '|' + o.neg] : null;
    return x ? [x[0], x[1], x[2], x[3], x[4].join('')] : null;
  }
  return o[k] === undefined ? null : o[k];
}));

/* ── por que cada classe existe: a definição (fixa, sai do corte) + o que o dado mostra ── */
const DEF = {
  A: 'Nada no laudo que puxe o preço para baixo, ou só um sinal leve.',
  B: 'Ressalvas que, somadas, custam de 1 a 3 p.p. de deságio.',
  C: 'Desgaste espalhado por várias peças: de 3 a 6 p.p.',
  D: 'Dano que pesa sozinho, em geral o laudo reprovado: de 6 a 10 p.p.',
  E: 'Reprovado e com muitos sinais juntos: 10 p.p. ou mais.'
};
R.classes.forEach(c => {
  const top = c.sinais.slice(0, 3).map(s => s.sinal.toLowerCase() + ' (' + nf(s.pct, 0) + '%)');
  const perfil = Object.entries(c.perfis)[0];
  c.porque = DEF[c.classe] + ' ' + (c.classe === 'A'
    ? nf(c.perfis['Sem ressalva'] || 0, 0) + '% dos laudos não têm sinal nenhum que pese' + (top.length ? '; no resto, ' + top.join(', ') : '') + '.'
    : 'Mais comum: ' + top.join(', ') + '. Mediana de ' + nf(c.sinais_medianos, 0) + ' sinal(is) por laudo; o que mais pesa costuma ser ' + perfil[0].toLowerCase() + ' (' + nf(perfil[1], 0) + '%).');
});

const T = R.treino, VAL = R.validacao;
const mesAntes = m => { let [a, b] = m.split('-').map(Number); b -= 1; if (!b) { b = 12; a -= 1; } return a + '-' + String(b).padStart(2, '0'); };
VAL.ultimo_treino = mesAntes(VAL.meses_teste[0]);
const nEntra = R.efeitos.filter(e => e.entra).length;
const cont = (t, f) => R.veiculos.filter(o => o.t === t && f(o)).length;

/* ── cascata × índice aditivo: o que a página mostra e a recomendação, a partir dos números ── */
let CASC = null;
if (CA) {
  const cp = CA.comparacao, a = cp.atual, c = cp.cascata, ic = cp.ic90_dif;
  const f2 = x => (x < 0 ? '−' : '') + nf(Math.abs(x), 2);
  // quem ganha cada medida: o intervalo de 90% da diferença (cascata − aditivo) fora do zero
  const vence = (k, menor) => { const [lo, hi] = ic[k]; return lo <= 0 && hi >= 0 ? 'empate' : (menor ? hi < 0 : lo > 0) ? 'cascata' : 'aditivo'; };
  const W = { erro: vence('erro_media', true), sep: vence('separacao', false), inv: vence('inversoes', true), cal: vence('calibracao', null) };
  const ganha = W.erro !== 'empate' ? W.erro : 'cascata';   // empate no erro favorece a cascata (regra de 03/12)
  const mt = cp.meses_teste, nEt = CA.etapas.length;
  const nomeE = e => e.etapa.replace('Item: ', '').toLowerCase();
  const est = (nome, st) => { const e = CA.etapas.find(x => x.etapa === nome); const z = e && e.estados.find(y => y.estado === st); return z ? pp(z.inc) : null; };
  const n0 = cp.curva_teste[0].erro_media;
  const SEPc = SEP ? SEP.comparacao : null;
  const ad = cp.aditivo_d || null, IC = cp.ic90 || {};
  const ivDA = IC['aditivo_d-atual'], ivCD = IC['cascata-aditivo_d'];
  const empD = ivCD && ivCD.erro_media[0] <= 0 && ivCD.erro_media[1] >= 0;
  const nD = ad ? (cp.efeitos_d || []).filter(e => e.entra).length : 0;
  const topD = ad ? (cp.efeitos_d || []).filter(e => e.entra).slice(0, 4).map(e => (k => k.slice(2).replace('Item: ', '').replace(/^Sem (\w)/, (m, c) => c.toUpperCase()).replace(/ (acionado|não|trincado|quebrado|ruim|remarcado|para trocar|com massa|\(qualquer).*$/, ''))(e.chave).toLowerCase() + ' ' + pp(e.efeito)).join(', ') : '';
  const ganhos = Object.entries({ 'separa melhor as classes': W.sep, 'tem menos inversões': W.inv }).filter(x => x[1] === 'cascata').map(x => x[0]);
  const rec = [
    ganha === 'cascata'
      ? 'Fica a cascata' + (W.erro === 'empate' ? ': empata com o aditivo no erro' : ': erra menos que o aditivo') + (ganhos.length ? ', ' + ganhos.join(' e ') : '') + (ad && empD ? ' tanto quanto o aditivo com o estado descartado' : '') + ', e se explica em ' + nEt + ' etapas que qualquer pessoa confere no laudo.'
      : 'Fica o índice aditivo (o atual): erra menos que a cascata, fora do ruído.',
    'Erro do deságio previsto no teste (' + mesBr(mt[0]) + ' a ' + mesBr(mt[mt.length - 1]) + ', ' + nf(cp.n_teste) + ' vendas disputadas que nenhum dos dois viu): aditivo ' + f2(a.erro_media) + ' p.p., cascata ' + f2(c.erro_media) +
      ' p.p. Diferença de ' + f2(ic.erro_media[0]) + ' a ' + f2(ic.erro_media[1]) + ' p.p. em 90% das reamostragens' + (W.erro === 'empate' ? ': empate.' : '.') + ' Sem nada do laudo o erro é ' + f2(n0) + ' p.p.: o laudo vale ' + f2(n0 - a.erro_media) + ' p.p. no aditivo e ' + f2(n0 - c.erro_media) + ' na cascata.',
    'Classes: a classe E fica ' + pp(c.sobra.E != null ? c.sobra.E : c.separacao) + ' acima da A na cascata e ' + pp(a.separacao) + ' no aditivo (diferença de ' + f2(ic.separacao[0]) + ' a ' + f2(ic.separacao[1]) + ' p.p.). Parte disso é que a E da cascata é mais estreita: ' + nf(cp.classes_teste.cascata.E || 0) + ' vendas no teste, contra ' + nf(cp.classes_teste.atual.E || 0) + ' no aditivo. ' +
      'Inversões de A a E: ' + a.inversoes + ' e ' + c.inversoes + '. Calibração: ' + nf(a.calibracao, 0) + '% e ' + nf(c.calibracao, 0) + '% das vendas na faixa p25–p75 da própria classe (o certo é perto de 50%).',
    'O nível 0 decide o resultado. Ele é ajustado junto com os sinais do laudo e aplicado sem eles. Ajustado sem o laudo (o desenho inicial), idade e km levavam parte do efeito do estado (carro velho tende a ter laudo pior)' +
      (SEPc ? ': só ' + SEP.etapas.length + ' etapas passavam, e a cascata errava ' + f2(SEPc.cascata.erro_media) + ' p.p., de ' + f2(SEPc.ic90_dif.erro_media[0]) + ' a ' + f2(SEPc.ic90_dif.erro_media[1]) + ' a mais que o aditivo.' : '.'),
    'Parar cedo é o certo: depois de ' + CA.etapas.map(nomeE).join(', ') + ', nenhum detrator sozinho baixa o erro em ' + f2(CA.ganho_min) + ' p.p. em 3 das 4 janelas.' +
      (SP ? ' Com todos os ' + CA.treino.candidatos + ' detratores, sem parada, o erro no teste vai a ' + f2(SP.cascata.erro_media) + ' p.p.' : ''),
    ad ? 'Teste do estado DESCARTADO no aditivo (03/12): com ' + nD + ' descartados de efeito negativo estável (' + topD + '…), o aditivo erra ' + f2(ad.erro_media) + ' p.p. (de ' + f2(ivDA.erro_media[0]) + ' a ' + f2(ivDA.erro_media[1]) + ' contra o aditivo: ' + (ivDA.erro_media[0] <= 0 && ivDA.erro_media[1] >= 0 ? 'empate' : 'fora do ruído') + ') e põe a classe E ' + pp(ad.separacao) + ' acima da A, contra ' + pp(a.separacao) + ' sem eles (' + f2(ivDA.separacao[0]) + ' a ' + f2(ivDA.separacao[1]) + ' p.p. a mais). Contra a cascata: ' + (empD ? 'empate no erro' : 'diferença no erro') + ' e ' + (ivCD.separacao[0] <= 0 && ivCD.separacao[1] >= 0 ? 'empate' : 'diferença') + ' na separação (' + f2(ivCD.separacao[0]) + ' a ' + f2(ivCD.separacao[1]) + '). É o descartado, não a forma em cascata, que separa melhor as classes; entre os dois que o usam, a cascata faz o mesmo com 3 etapas em vez de ' + (nD + R.efeitos.filter(e => e.entra).length) + ' sinais.'
       : 'O que a cascata ensina e o aditivo não usa: o laudo que afirma que a peça está boa baixa o deságio. O aditivo só soma problema.'
  ];
  CASC = {
    etapas: CA.etapas, passos: CA.passos, comp: cp, nao_consta: CA.nao_consta, k: CA.k, ganho_min: CA.ganho_min,
    janelas: CA.treino.janelas, janelas_min: CA.treino.janelas_min, candidatos: CA.treino.candidatos, rec, ganha, W
  };
}

/* ── cascata na ordem da tabela × modelos anteriores, nas vendas do ano ── */
let TAB = null;
if (TBJ) {
  const f2 = x => (x < 0 ? '−' : '') + nf(Math.abs(x), 2);
  const M = TBJ.medidas, I = TBJ.ic;
  const iv = (c, p) => I[c][p].erro_media, ivt = (c, p) => f2(iv(c, p)[0]) + ' a ' + f2(iv(c, p)[1]);
  const lado = (c, p, b, a) => { const [lo, hi] = iv(c, p); return lo <= 0 && hi >= 0 ? 'empate' : hi < 0 ? b + ' erra menos' : a + ' erra menos'; };
  const t = M.todas, cv = TBJ.curva, n0 = t.nivel0.erro_media;
  const anoT = TBJ.teste.meses[0].slice(0, 4);
  const rec = [
    'Só na ordem da tabela (' + TBJ.ordem.length + ' etapas, sem o veredito), a cascata erra mais que o aditivo nas vendas de ' + anoT + ': ' + f2(t.tabela.erro_media) + ' contra ' + f2(t.aditivo.erro_media) + ' p.p. (diferença de ' + ivt('todas', 'tabela-aditivo') + ' p.p.). A tabela mede cada detrator sozinho; na cascata, as primeiras etapas levam junto o efeito do veredito, que não está nela, e as seguintes quase não somam: o erro sai de ' + f2(cv[0].erro_media) + ' para ' + f2(cv[cv.length - 1].erro_media) + ' p.p. ao longo das ' + TBJ.ordem.length + ' etapas.',
    'Com o veredito do laudo como primeira etapa e a ordem da tabela depois, ela empata com o aditivo (' + f2(t.tabela_veredito.erro_media) + ' contra ' + f2(t.aditivo.erro_media) + ' p.p., diferença de ' + ivt('todas', 'tabela_veredito-aditivo') + ': ' + lado('todas', 'tabela_veredito-aditivo', 'a tabela + veredito', 'o aditivo') + ') e erra menos que a cascata gulosa de 3 etapas (' + ivt('todas', 'tabela_veredito-cascata') + ') e que o aditivo + descartado (' + ivt('todas', 'tabela_veredito-aditivo_d') + '). É dela que sai o deságio sugerido da seção 2.',
    'Por tipo de venda: nas disputadas (' + nf(TBJ.teste.disputadas) + '), tabela + veredito − aditivo dá ' + ivt('disputadas', 'tabela_veredito-aditivo') + ' p.p. (' + lado('disputadas', 'tabela_veredito-aditivo', 'a tabela + veredito', 'o aditivo') + '); nas de até 2 lojas (' + nf(TBJ.teste.n - TBJ.teste.disputadas) + '), ' + ivt('nao_disputadas', 'tabela_veredito-aditivo') + ' (' + lado('nao_disputadas', 'tabela_veredito-aditivo', 'a tabela + veredito', 'o aditivo') + ').',
    'A cascata gulosa (veredito, lataria, lanternas), que empatava com o aditivo no teste de set a nov/26, fica atrás dele em ' + anoT + ' inteiro com o ajuste até ' + mesBr(mesAntes(TBJ.ajuste_comparacao.ate + '-01')) + ': ' + ivt('todas', 'cascata-aditivo') + ' p.p.',
    'O laudo inteiro vale pouco no erro: sem ele (nível 0) o erro é ' + f2(n0) + ' p.p.; o melhor modelo baixa para ' + f2(Math.min(t.aditivo.erro_media, t.tabela_veredito.erro_media)) + '. Erro de até 5 p.p. em ' + nf(t.tabela_veredito.ate5, 0) + '% das vendas, contra ' + nf(t.nivel0.ate5, 0) + '% sem o laudo.'
  ];
  TAB = {
    ano: anoT, tag: 'sugerido: tabela + veredito', rec, medidas: M, ic: I, teste: TBJ.teste,
    ajuste_ate: mesAntes(TBJ.ajuste_comparacao.ate + '-01'), ajuste_n: TBJ.ajuste_comparacao.n,
    curva: TBJ.curva, curva_veredito: TBJ.curva_veredito, sugerido: TBJ.sugerido,
    etapas: TBJ.etapas, ordem: TBJ.ordem, fora: TBJ.fora, k: TBJ.k
  };
}

const [ga, gm, gd] = R.gerado.slice(0, 10).split('-');
const DADOS = {
  sub: 'Estado do laudo × deságio esperado · leves sem moto · Cars2You e Dealers',
  gerado_br: gd + '/' + gm + '/' + ga + ' ' + R.gerado.slice(11, 16),
  rodape: 'Cars2You (cars2you_production) e Dealers (wl_dlc_prd), conexão direta somente leitura; laudos cautelares em PDF lidos pelo texto (pdftotext) ou por OCR. Treino: ' + nf(T.n) + ' vendas disputadas de ' + mesBr(T.meses[0]) + ' a ' + mesBr(T.meses[1]) + '.',
  ano: R.ano, cols: COLS, sinais: SIN, v, cascata: CASC, tabela: TAB,
  classes: R.classes, efeitos: R.efeitos, faixas: R.faixas, validacao: VAL,
  faixas_desde: T.faixas_desde, faixas_ate: T.meses[1],
  metodo: [
    ['Quem entra', [
      'Leves sem moto: saem Motocicleta, Caminhão, Ônibus, Reboque, Semirreboque, Máquina e Equipamentos. "Não informada" fica (é de leves).',
      'Treino: vendas disputadas (3 ou mais lojas distintas deram lance) de ' + mesBr(T.meses[0]) + ' a ' + mesBr(T.meses[1]) + ', com laudo lido e venda entre 20% e 120% da FIPE: ' + nf(T.n) + ' vendas (' + Object.entries(T.por_base).map(p => p[0] + ' ' + nf(p[1])).join(', ') + '). Só a disputa entra porque, com menos lojas, o preço para no VMV e a régua aprenderia o VMV em vez do estado do carro.',
      'Vendas de ' + R.ano + ': todo veículo cuja última negociação está vendida, aguardando pagamento ou aguardando confirmação, com fim da oferta de 01/01 até a coleta, disputada ou não (' + nf(cont('venda', () => true)) + ').',
      'Estoque: veículo cuja última negociação está Ativa (status 1) com a oferta ainda aberta no momento da coleta (' + nf(cont('estoque', () => true)) + ').'
    ]],
    ['Como o laudo vira índice', [
      'Cada laudo é lido por dois dicionários de frases (peça + estado na mesma cláusula): sinais como longarina avariada, assoalho com dano, motor que não liga, chassi remarcado, pneus para trocar; quantas peças de lataria têm dano; e 26 itens em presente, ausente ou danificado. Junto, o veredito que a vistoriadora gravou no banco (aprovado, aprovado com apontamento, reprovado).',
      'Uma regressão (ridge) mede quanto cada sinal sobe o deságio com idade, km, modelo, mês e base, vistoriadora e laudo lido por OCR como controles. Assim o efeito de "reprovado" não carrega o fato de carros reprovados serem mais velhos.',
      'Reamostragem (40 vezes): só entra no índice o sinal cujo efeito ficou acima de zero em pelo menos 95% das vezes. Entraram ' + nEntra + ' de ' + R.efeitos.length + '. Sinal com efeito negativo ou instável não conta, nem para baixo.',
      'Índice = soma dos efeitos dos sinais presentes no laudo, em p.p. de deságio. Classe pelo corte: A abaixo de 1, B de 1 a 3, C de 3 a 6, D de 6 a 10, E 10 ou mais.'
    ]],
    ['A faixa de cada classe', [
      'Faixa = deságio de metade das vendas disputadas (do 25º ao 75º percentil) na mesma base, classe, idade e km, de ' + mesBr(T.faixas_desde) + ' a ' + mesBr(T.meses[1]) + '. Com menos de 30 vendas na célula, vale a classe na mesma idade; depois, a classe na base.',
      'A faixa vem das vendas, não do índice: o índice ordena bem, mas na validação prometeu um pouco mais do que a venda entregou.',
      'Preço esperado = FIPE × (1 − deságio). FIPE do anúncio; sem ela, a do cadastro do veículo.',
      'As vendas disputadas de ' + R.ano + ' fazem parte das vendas que desenham a faixa. Por isso, nelas, cerca de metade cai na faixa por construção; o que diz algo é a diferença entre classes, entre bases e entre vendas disputadas e não disputadas.'
    ]],
    ['A cascata (pedido de 03/12)', [
      'Nível 0 = deságio do carro sem nada do laudo: idade, km, modelo, mês e base, vistoriadora, leitura (PDF ou OCR) e origem da FIPE. Esses controles são ajustados junto com os sinais do laudo e aplicados sem eles; assim idade e km não levam junto o efeito do estado. No treino, cada venda é prevista por um ajuste que não a viu (5 partes).',
      'Cada etapa é um detrator com estados: confirmado (o laudo afirma o problema), descartado (o laudo afirma que a peça está boa) e não consta (o laudo não fala dela); o veredito e a lataria têm mais estados. O incremento de cada estado é a média do que sobrou depois do nível anterior, encolhida para zero: soma ÷ (vendas + ' + (CA ? CA.k : 30) + '). Nível seguinte = nível anterior + incremento.',
      'A ordem é a mesma para todos e sai da medição: a cada passo entra o detrator que mais baixa o erro médio em 4 janelas de 3 meses antes do teste, desde que baixe em pelo menos 3 delas; para quando o ganho médio fica abaixo de ' + (CA ? nf(CA.ganho_min, 2) : '0,01') + ' p.p. No desenho inicial (uma janela só e corte de 0,05 p.p.) só o veredito passava, e do 3º passo em diante o ganho já estava no ruído.',
      'Classe da cascata = soma dos incrementos pelo mesmo corte (A abaixo de 1 p.p. … E 10 ou mais); soma negativa também é A.',
      'Descartado é lido por um terceiro dicionário (estados_laudo.py): a cláusula cita a peça e traz um valor de "ok" sem palavra de dano. Na pergunta de problema ("sinistro?") vale "não"; na positiva ("veículo liga?") vale "sim". Ressalva ("esta vistoria não verifica alagamento") e gravação de chassi e vidro não contam. Auditado por vistoriadora em 03/12.',
      'Comparação nos 3 últimos meses, que não entram em escolha nenhuma. Mês que o ajuste não viu não tem patamar: o de cada base e mês é a mediana do resíduo do próprio mês, medida para cada modelo (desloca todos igual). Intervalo de 90% por 500 reamostragens das vendas do teste.'
    ]],
    ['A cascata na ordem da tabela (03/12 à noite)', [
      'Ordem fixa, sem escolha pelo erro: a amplitude "defeito − descartado, sem não consta" de cada detrator, medida dentro do mesmo modelo com a idade à parte (mesmo_modelo.py), da maior para a menor. Entram os detratores com amplitude acima de zero no intervalo de 90% e 20+ vendas de cada lado; nos itens, ausente e danificado somam.',
      'Cada etapa é medida sobre o deságio já atualizado pela anterior: o incremento de cada estado (defeito, descartado, não consta) é a média do resíduo que sobrou, encolhida. Uma segunda versão põe o veredito do laudo na frente.',
      'Assertividade nas vendas do ano: todos os modelos (nível 0, aditivo, aditivo + descartado, cascata gulosa e as duas da tabela) ajustados só com as vendas disputadas até dezembro do ano anterior e cobrados em todas as vendas do ano com laudo lido, disputadas ou não.',
      'O deságio sugerido da seção 2 sai da versão com o veredito na frente, ajustada com todas as vendas disputadas. A ordem da tabela foi medida com as vendas de todos os anos, inclusive o do teste: a escolha da ordem viu o teste, os incrementos não.'
    ]],
    ['O que a régua não diz', [
      'O laudo é o da vistoria cautelar: o que não está escrito nele (mecânica fina, histórico de manutenção, opcionais) não entra.',
      'Os dicionários leem frases, não layout. Tabela com rótulo numa linha e valor na de baixo pode escapar; laudo lido por OCR tem mais desses buracos. Classe A pode esconder um laudo mal lido.',
      'Modelo e versão não estão na faixa (só no cálculo do efeito de cada sinal): dois carros da mesma classe, idade e km têm a mesma faixa mesmo que um modelo deprecie mais.',
      'Veículo sem laudo lido não recebe classe e aparece como Sem leitura.'
    ]]
  ],
  glossario: [
    ['Deságio', '1 − (valor ÷ FIPE). 30% de deságio = vendido a 70% da FIPE.'],
    ['Venda disputada', 'Venda em que 3 ou mais lojas distintas deram lance.'],
    ['Sinal', 'Algo que o laudo diz sobre o estado do carro: uma peça com dano, um item ausente, o veredito da vistoriadora.'],
    ['Efeito', 'Quanto o deságio sobe, em pontos percentuais, quando o sinal aparece, com idade, km, modelo, mês, base, vistoriadora e os outros sinais iguais.'],
    ['Índice de conservação', 'Soma dos efeitos dos sinais presentes no laudo. 0 = nada que pese.'],
    ['Classe (cluster)', 'Faixa do índice: A abaixo de 1 p.p., B de 1 a 3, C de 3 a 6, D de 6 a 10, E 10 ou mais.'],
    ['Sem leitura', 'Veículo sem laudo, com laudo que não é PDF, ou escaneado ainda sem OCR. Fica sem classe.'],
    ['Faixa de deságio', 'Do 25º ao 75º percentil do deságio das vendas disputadas da mesma base, classe, idade e km nos últimos 12 meses fechados.'],
    ['Deságio sugerido', 'O deságio que a cascata (veredito do laudo + ordem da tabela de detratores) prevê para o carro: nível 0 pelo carro (idade, km, modelo, mês, base, vistoriadora) mais o que cada estado do laudo soma ou tira. Sem laudo lido, o deságio médio da célula base × idade × km. A faixa da classe fica embaixo, como detalhe.'],
    ['Preço sugerido', 'FIPE × (1 − deságio sugerido). Embaixo, a faixa em R$ (FIPE × (1 − p75) a FIPE × (1 − p25) da classe).'],
    ['Venda − sugerido', 'Valor da venda (ou VMV, no estoque) menos o preço sugerido.'],
    ['Na faixa', 'Valor (venda, VMV ou oferta) entre os dois extremos do preço esperado. Abaixo e acima: fora deles. Muito abaixo e muito acima: além do 10º e do 90º percentil. Valor fora de 20% a 120% da FIPE não é comparado (é FIPE ou valor errado no cadastro).'],
    ['VMV', 'Valor mínimo de venda que o comitente informa. Na Dealers, VMV acima de 2× a FIPE é marcador (999.000), não valor, e fica de fora.'],
    ['Maior oferta', 'O maior lance não apagado da negociação ativa.'],
    ['Cascata', 'Modelo em etapas: parte do deságio do carro sem laudo e soma, um detrator por vez, quanto cada estado do laudo acrescenta (ou tira) ao que as etapas anteriores já explicaram.'],
    ['Confirmado, descartado, não consta', 'Os três estados de um detrator: o laudo afirma o problema, afirma que a peça está boa, ou não fala dela.'],
    ['Erro do deságio previsto', 'Diferença, em p.p., entre o deságio da venda e o que o modelo previa para aquele carro, sem sinal (média e mediana).'],
    ['Validação fora do tempo', 'O índice é ajustado sem os 3 últimos meses e cobrado neles: a ordem das classes tem de aparecer em vendas que ele não viu.']
  ]
};

const uri = a => 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(DESIGN, 'marca', 'cars2you', a)).toString('base64');
const troca = (txt, de, por) => txt.split(de).join(por);
let html = ler(path.join(AQUI, 'clusters.template.html'));
html = troca(html, '/*__CSS__*/', ler(path.join(DESIGN, 'tokens', 'tema.css')));
html = troca(html, '/*__DADOS__*/{}', JSON.stringify(DADOS).split('<').join('\\u003c'));
html = troca(html, '__LOGO_CURTA_CLARO__', uri('logo-c2y-preto.svg'));
html = troca(html, '__LOGO_CURTA_ESCURO__', uri('logo-c2y-branco.svg'));
html = troca(html, '__LOGO_CLARO__', uri('logo-cars2you-preto.svg'));
html = troca(html, '__LOGO_ESCURO__', uri('logo-cars2you-branco.svg'));
const sobrou = html.match(/__[A-Z_]+__|\/\*__[A-Z_]+__\*\//g);
if (sobrou) { console.error('✗ marcador não substituído: ' + [...new Set(sobrou)].join(', ')); process.exit(1); }
const destino = path.join(AQUI, 'dados', 'clusters-conservacao.html');
fs.writeFileSync(destino, html, 'utf8');
console.log('✓ clusters-conservacao.html · %d KB · %d veículos', Math.round(html.length / 1024), R.veiculos.length);
