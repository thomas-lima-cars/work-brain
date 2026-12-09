/* ════════
   NÓ "Montar HTML" — aderência loja x veículo, com filtro cruzado

   ─── ELEGIBILIDADE (a regra que define o universo) ────────
   Um par (veículo, loja) só existe se UMA condição valer:

     MESMO WHITELABEL — a loja compradora precisa pertencer a um dos
                        whitelabels que o EVENTO do veículo alveja. Um
                        evento pode alvejar vários (`event_whitelabels`),
                        então a comparação é loja.whitelabel_id ∈ conjunto
                        do evento, não uma igualdade simples.

   Fora disso não há aderência — nem baixa, nem zero: o par não existe.

   ⚠️ ATÉ 2026-09-11 A UF TAMBÉM ERA PORTA, e deixou de ser. Carro de São
   Paulo nunca aparecia para loja de Minas; agora aparece, com o componente
   de UF pesando contra. A UF do veículo continua saindo do PÁTIO
   (`shop_stocks`), não do endereço da loja vendedora — 68% divergem entre
   as duas (sonda 50068) —, só que agora ela informa em vez de excluir.

   Consequência medida: o universo de pares cresceu 5,3x e o ranking de
   cada veículo ficou longo, o que é a razão de existir o TETO_LOJAS.
   Comparar o número de correspondências com o de um relatório anterior a
   essa data não faz sentido.

   ─── A FÓRMULA ────────
   OITO componentes. Cada um tem uma ADERÊNCIA (0..1) e um PESO (0..1).

     preço, idade, km, deságio:
                        aderência = 1 / (1 + |valor − média| / desvio)
                        peso      = 1 / (1 + desvio / média)     ← CV

       Loja de faixa apertada é previsível, então acertar o número dela
       vale muito. Loja que compra de tudo tem CV alto e o peso cai
       sozinho, porque o indicador não informa.

     modelo, categoria, laudo, UF:
                        aderência = 1 se bate com o item mais ofertado
                        peso      = o % de ofertas da loja naquele item

       ⚠️ A UF entrou aqui em 2026-09-11 e ANTES ERA UMA PORTA: par entre
       UFs diferentes simplesmente não existia. Agora é preferência com
       peso proporcional — loja que compra 90% na própria praça prioriza
       forte, loja que compra 0% fica indiferente. Como o universo de pares
       cresceu 5,3x, existe um corte por veículo (ver TETO_LOJAS).

   score = Σ(peso × aderência) / Σ(peso), de 0 a 100.

   `CONFIANCA_MIN` é adição minha, não estava no pedido: multiplica o
   score por min(1, veículos / 5) para loja de histórico minúsculo não
   liderar por sorte. Ponha 1 para desligar.

   Volume de ofertas NÃO entra no score — está na tela como leitura.
   ════════ */

const CONFIANCA_MIN = 5;

/* CORRESPONDENCIA MINIMA. DESLIGADA em 2026-09-18 a pedido do Thomas.
   Par com score abaixo disto nao existiria em lugar nenhum do relatorio.

   Foi 50 entre 10 e 18/09. Desligar mexe menos do que o nome sugere, e
   medir antes evitou a surpresa: no run 50406 o minimo zerava apenas 10
   veiculos dos 1.221, e os pares iam de 33.503 para no maximo 36.409
   (+8,7%). Quem corta de verdade e o TETO_LOJAS abaixo -- 110.006 pares
   por run. Se um dia o pedido for "ver mais loja por veiculo", a alavanca
   e o teto, nao este numero.

   O piso agora e do usuario: a barra deslizante do extrato nasce em 70%.
   Em troca, a cauda dos veiculos com poucas lojas boas passa a exibir par
   de score baixo -- e isso e intencional desde a decisao de 18/09.

   Se voltar a valer: o corte e sobre o SCORE, nao sobre a aderencia bruta
   -- score = aderencia x confianca, e e o numero que ordena as tabelas.
   Cortar pela aderencia deixaria passar loja com um carro so de historico
   e aderencia 100, que e justamente o caso que a confianca segura. */
const CORRESP_MIN = 0;

/* QUAIS PARES SAEM NO ARQUIVO (2026-10-22, troca do teto fixo de 30).

   Ate 22/10 cada veiculo publicava as 30 lojas de maior score, e so. Existe
   corte porque a UF deixou de ser porta (11/09): cada veiculo passou a
   disputar com todas as lojas do canal, e sem corte sao ~900 mil pares e
   ~90 MB de HTML, que trava o navegador.

   O teto fixo errava nos dois sentidos, medido no run 50406 (11/09): em 84%
   dos veiculos que batiam nele a 30a loja ja estava ABAIXO de 70% -- ou
   seja, publicava par que ninguem ve por padrao --, e em 154 veiculos
   deixava de fora loja com 70% ou mais, que e a que o usuario procura.

   Regra nova, por veiculo:
     PUBLICA  todos os pares com score >= PISO_PUBLICACAO (70, o padrao da
              barra deslizante do extrato) ...
     NO MINIMO as MIN_POR_VEICULO melhores, mesmo abaixo do piso -- e o que
              o relatorio ja mostrava antes. Sem isso o veiculo cuja melhor
              loja tem 65% viraria "sem correspondencia" e baixar a barra
              nao revelaria nada.
     NO MAXIMO TETO_LOJAS: trava de seguranca, nao criterio. Medido no run
              50406 o maior veiculo tinha 110 pares >= 70 (p99 = 86), entao
              150 nao corta nada hoje; se cortar, o aviso do topo diz quanto.

   Tamanho esperado (97 bytes/par medidos no run 50406): ~37 mil pares e
   ~5,2 MB, contra 33,5 mil e 4,8 MB do teto fixo. Pior caso do teto de
   seguranca: ~1.000 veiculos x 150 = 150 mil pares, ~15 MB.

   TETO_LOJAS = 0 desliga a trava (nao faca: ver acima). MIN_POR_VEICULO = 0
   publica so o que passa do piso. */
const PISO_PUBLICACAO = 70;
const MIN_POR_VEICULO = 30;
const TETO_LOJAS = 150;

/* A regra mora numa funcao pura, delimitada pelos marcadores, para o
   prova-local executar o trecho sozinho. `passaram` chega ORDENADO por score
   decrescente, com `s` em decimos (score x 10). */
/* SELECAO:INICIO */
function selecionaPares(passaram, piso, minimo, teto) {
  let acima = 0;
  while (acima < passaram.length && passaram[acima].s >= piso * 10) acima++;
  let n = Math.max(acima, minimo);
  if (teto > 0 && n > teto) n = teto;
  return {
    fica: passaram.slice(0, n),
    acima_do_piso: acima,
    /* pares com score >= piso que a trava de seguranca derrubou: deveria ser 0 */
    cortados_pelo_teto: Math.max(0, acima - n)
  };
}
/* SELECAO:FIM */

/* o mesmo corte de outlier que a fase 2 aplica no desagio das lojas. O
   desagio do VEICULO e calculado aqui (valor e fipe ja estao na base, pedir
   ao banco custaria 26 chamadas por nada), entao o corte precisa ser o
   mesmo dos dois lados -- senao a aderencia compara coisas de escalas
   diferentes. */
const DESAGIO_MIN = -100;
const DESAGIO_MAX = 95;

/* os seis estados do laudo. `ausente` NAO e um valor do banco: e a ausencia
   de linha em vehicle_precautionary_reports, e vale como categoria propria
   porque "nao tem laudo" e diferente de "tem laudo que nao diz nada"
   (`nao_informado`, 78% da base). */
const LAUDO_AUSENTE = 'ausente';
const LAUDO_CHAVES = ['aprovado', 'apontamento', 'reprovado', 'nao_informado',
                      'vazio', LAUDO_AUSENTE];
const LAUDO_NOME = {
  aprovado: 'Aprovado',
  apontamento: 'Aprovado com apontamento',
  reprovado: 'Reprovado',
  nao_informado: 'Não informado',
  vazio: 'Laudo sem situação',
  ausente: 'Sem laudo'
};
/* o banco escreve `aprovado_com_apontamento`; a coluna pivotada da fase 2
   chama `laudo_apontamento`. Um de-para explicito evita que a diferenca de
   nome vire aderencia zero em silencio. */
function laudoChave(x) {
  const v = String(x == null ? '' : x).trim();
  if (!v) return null;
  if (v === 'aprovado_com_apontamento') return 'apontamento';
  if (LAUDO_CHAVES.indexOf(v) >= 0) return v;
  return 'vazio';
}

/* farol de oferta: vermelho sem oferta, amarelo com oferta e VMV nao
   atingido, verde quando alguma oferta chegou no VMV.
   `vmv` pode vir NULL -- nem toda negociacao tem valor minimo declarado
   (q_veiculos, NULLIF em min_sale_price). Sem VMV nao da pra afirmar
   "atingido": fica amarelo, e a dica diz que o VMV nao foi informado, em
   vez de sugerir um numero que nao existe. Mesma regra do link sem pedaco
   e do canal ambiguo -- quando nao da pra decidir, declara-se. */
const FAROL_NOME = { vermelho: 'Sem oferta', amarelo: 'Com oferta — VMV não atingido',
                     verde: 'VMV atingido' };
function faroDe(qtOfertas, ofertaMax, vmv) {
  if (!qtOfertas) return 'vermelho';
  if (vmv !== null && ofertaMax !== null && ofertaMax >= vmv) return 'verde';
  return 'amarelo';
}

const pedidos = $('Montar Fase 2').all().map((i) => i.json);
const outs = $('MCP Fase 2').all();
const META = pedidos.length ? pedidos[0].meta : {};

function erroTexto(e) {
  if (!e) return null;
  if (typeof e === 'string') return e.slice(0, 300);
  if (Array.isArray(e)) return e.map(erroTexto).join(' | ').slice(0, 300);
  if (e.message) return String(e.message).slice(0, 300);
  if (e.error) return erroTexto(e.error);
  try { return JSON.stringify(e).slice(0, 300); } catch (x) { return String(e).slice(0, 300); }
}

/* ── ingestão ──────── */
const dados = {};
const diag = {};
for (let i = 0; i < pedidos.length; i++) {
  const nome = pedidos[i].queryName;
  if (!dados[nome]) dados[nome] = [];
  if (!diag[nome]) diag[nome] = { queryName: nome, chamadas: 0, linhas: 0, vazias: 0, truncadas: 0, erro: null };
  diag[nome].chamadas++;
  const o = outs[i] ? outs[i].json : null;
  const sc = o ? (o.structuredContent || o) : null;
  const err = o ? (o.error || (sc && sc.error)) : null;
  if (err && !diag[nome].erro) diag[nome].erro = erroTexto(err);
  if (sc && sc.truncated) diag[nome].truncadas++;
  const cols = (sc && sc.columns) || [];
  const rows = (sc && sc.rows) || [];
  if (!rows.length) { diag[nome].vazias++; continue; }
  diag[nome].linhas += rows.length;
  for (let r = 0; r < rows.length; r++) {
    const obj = {};
    for (let c = 0; c < cols.length; c++) obj[cols[c]] = rows[r][c];
    dados[nome].push(obj);
  }
}
const diagnostico = Object.keys(diag).map((k) => {
  const d = diag[k];
  d.veredito = d.erro ? 'ERRO'
    : (d.truncadas ? 'RESPOSTA CORTADA — página maior que o teto do MCP'
      : (d.linhas === 0 ? 'ZERO LINHAS' : 'ok'));
  return d;
});

const num = (v) => (v === null || v === undefined || v === '' ? null : Number(v));
function indexa(arr, chave) {
  const m = {};
  for (let i = 0; i < arr.length; i++) m[String(arr[i][chave])] = arr[i];
  return m;
}
function primeiraPorLoja(arr) {
  const m = {};
  for (let i = 0; i < arr.length; i++) {
    const k = String(arr[i].shop_id);
    if (!m[k]) m[k] = arr[i];
  }
  return m;
}

/* ── mapa evento -> whitelabels que ele alveja ──────── */
const eventoWl = {};
const wlNome = {};
(META.evento_wl || []).forEach((r) => {
  const e = String(r.evento_id);
  if (!eventoWl[e]) eventoWl[e] = {};
  eventoWl[e][String(r.whitelabel_id)] = 1;
  if (r.whitelabel) wlNome[String(r.whitelabel_id)] = r.whitelabel;
});

/* ── mapa evento -> grupos de cliente que ele alveja ────────
   Segunda trava, alem do canal. `tem` marca que o evento lista algum grupo;
   `ativos` sao os que dao acesso. Evento com grupo mas nenhum ativo nao tem
   comprador; evento sem grupo nenhum nao tem a trava. */
const eventoGr = {};
(META.evento_grupo || []).forEach((r) => {
  const e = String(r.evento_id);
  if (!eventoGr[e]) eventoGr[e] = { ativos: {} };
  if (Number(r.ativo) === 1) eventoGr[e].ativos[String(r.grupo_id)] = 1;
});

/* ── grupos de cada loja (herdados dos usuarios) ────────
   Vem a lista INTEIRA, ativos e inativos: quem decide se o grupo da acesso
   e o `ativos` do evento, acima.
   GROUP_CONCAT corta em silencio no group_concat_max_len (1024 por padrao).
   Lista que chega perto disso pode ter perdido grupo no fim: conta e avisa. */
const GRUPOS_TETO = 1000;
const lojaGr = {};
let gruposTalvezCortados = 0;
(dados.q_loja_grupos || []).forEach((r) => {
  const txt = String(r.grupos || '');
  if (txt.length >= GRUPOS_TETO) gruposTalvezCortados++;
  const m = {};
  txt.split(',').forEach((g) => { if (g.trim()) m[g.trim()] = 1; });
  lojaGr[String(r.shop_id)] = m;
});
function compartilhaGrupo(daLoja, doEvento) {
  for (const g in doEvento) if (daLoja[g]) return true;
  return false;
}

/* ── as sete faixas de recencia ────────
   Regra do Thomas (2026-09-11), com "ofertou" no lugar de "comprou". Em
   cascata: a primeira que bate ganha, entao a ORDEM e a regra.

   A faixa 2 usa a janela do proprio relatorio em vez de "180 dias". Medido
   na sonda 50347: com INTERVAL 180 DAY contra uma base de 6 meses de
   calendario (184 dias), 16 lojas cairam em Prata/Recuperacao so pelos 4
   dias de diferenca -- artefato de unidade, nao segmento real.

   🚨 Nesta base o cluster e DEGENERADO e isso nao e defeito da regra: a base
   *e* "lojas que ofertaram nos ultimos 6 meses", entao nenhuma pode cair em
   "nunca ofertou" e 98,8% fica em Diamante ou Ouro. Medido antes de
   implementar; entra assim por decisao do Thomas. Os sete so tem para onde
   variar sobre o universo inteiro de lojas.

   ⚠️ "Nunca acessou" e uma promessa que o dado NAO sustenta: `access_logs`
   comeca em 2025-08-31. O que existe e "nao acessou nos ultimos 12 meses", e
   o glossario diz isso com todas as letras. Ja "nunca ofertou" e verificavel
   de verdade -- `offers` alcanca 2020-06-24. */
const CLUSTERS = {
  1: { nome: 'Cliente Diamante', desc: 'Top — ofertou nos últimos 30 dias' },
  2: { nome: 'Cliente Ouro', desc: 'Ativo recente — ofertou na janela de 6 meses' },
  3: { nome: 'Cliente Prata', desc: 'Risco de churn — já ofertou e acessou nos últimos 90 dias' },
  4: { nome: 'Cliente Recuperação', desc: 'Ex-ofertante — já ofertou mas não acessou nos últimos 90 dias' },
  5: { nome: 'Lead Quente', desc: 'Engajado sem oferta — acessou nos últimos 90 dias, nunca ofertou' },
  6: { nome: 'Lead Morno', desc: 'Inativo — não acessou nos últimos 90 dias e nunca ofertou' },
  7: { nome: 'Lead Frio', desc: 'Nunca engajado — sem acesso registrado e nunca ofertou' }
};

/* O banco grava data de evento em hora de Brasilia mas responde NOW() em
   UTC (ver dominios.md). META.agora_br ja e o relogio de Brasilia calculado
   no no, entao comparar contra ele mantem os dois lados no mesmo fuso. */
function instante(x) {
  if (!x) return null;
  const t = Date.parse(String(x).indexOf('T') > 0 ? String(x)
    : String(x).split(' ').join('T') + 'Z');
  return isNaN(t) ? null : t;
}
const AGORA_MS = instante(META.agora_br) || Date.now();
const INI_MS = instante(META.data_ini);
const DIA = 86400000;

function clusterDe(ultOferta, ultAcesso) {
  const o = instante(ultOferta);
  const a = instante(ultAcesso);
  if (o !== null && o >= AGORA_MS - 30 * DIA) return 1;
  if (o !== null && INI_MS !== null && o >= INI_MS) return 2;
  if (o !== null && a !== null && a >= AGORA_MS - 90 * DIA) return 3;
  if (o !== null) return 4;
  if (a !== null && a >= AGORA_MS - 90 * DIA) return 5;
  if (a !== null) return 6;
  return 7;
}

/* ── perfil das lojas ──────── */
/* Otimizacao de 2026-09-23: q_contato e q_cluster se fundiram em q_lojas
   (mesma base, mesma pagina -- eram tres consultas identicas na clausula).
   Essa fusao rodou limpa no run 53385 (27 paginas, sem erro), entao ficou.
   Contato e cluster leem direto da linha de `s` (o proprio q_lojas), mais
   abaixo -- nao ha mais iCt/iCl separados. */
const iOf = indexa(dados.q_ofertas || [], 'shop_id');
const iPe = indexa(dados.q_perfil || [], 'shop_id');
const iUl = indexa(dados.q_uf_laudo || [], 'shop_id');

/* Os seis baldes de laudo tem que somar as ofertas da loja. Nao somando, a
   juncao com vehicle_precautionary_reports duplicou ofertas (veiculo com
   mais de um laudo) -- fan-out silencioso, a familia de erro que ja mordeu
   duas vezes aqui. Conta-se para declarar na tela, nao para arredondar. */
let laudoDesencontro = 0;
(dados.q_uf_laudo || []).forEach((r) => {
  const soma = num(r.laudo_ausente) + num(r.laudo_aprovado) + num(r.laudo_apontamento) +
    num(r.laudo_reprovado) + num(r.laudo_nao_informado) + num(r.laudo_vazio);
  if (soma !== num(r.ofertas_base)) laudoDesencontro++;
});
const iMo = primeiraPorLoja(dados.q_modelo || []);
const iCa = primeiraPorLoja(dados.q_categoria || []);

function pesoNum(media, desvio) {
  if (!media || media <= 0) return 0;
  if (desvio === null || desvio === undefined || desvio < 0) return 0;
  return 1 / (1 + (desvio / media));
}

/* ══ CARTEIRA COMERCIAL: quem responde por cada loja ═════════════════════
   A planilha de carteiras vive fora do banco — e mantida pela area
   comercial — entao ela viaja pra dentro deste no como literal, do mesmo
   jeito que o tema e os logos. Gera com:

       python  automations/n8n-sdk/rel-veiculos/gera-carteiras.py <planilha>
       node    automations/n8n-sdk/rel-veiculos/_aplica-carteiras.js

   🔴 Nao edite o bloco entre CARTEIRAS:INICIO e CARTEIRAS:FIM a mao.

   ── A CHAVE E O CNPJ, E O NOME E SO O SEGUNDO RECURSO ──────────────────
   `shops.cnpj` casa exato e nao discute. O nome casa 65,2% (medido em
   2026-09-21 com a normNome abaixo, contra as 715 lojas do run 50406) e erra dos dois lados:
   "R2 AUTOMOVEIS CONCEITO" no banco contra "R2 AUTOMOVEIS CONCEITO
   COMERCIO E SERVICOS LT" na planilha, e 26 nomes normalizados que
   apontam pra DOIS consultores diferentes.

   Por isso o nome so vale quando e inequivoco: nome que na planilha leva a
   mais de um consultor nao entra no mapa. Atribuir a loja ao consultor
   errado e pior que deixar como "Nao Distribuido" — a mesma regra do link
   do anuncio, que nao entra quando falta um pedaco. */

/* NORMNOME:INICIO — o `_aplica-carteiras.js` le esta funcao daqui e usa ELA
   para normalizar as chaves do mapa. Uma implementacao so, nos dois lados. */
function normNome(s) {
  var t = String(s === null || s === undefined ? '' : s).toUpperCase();
  var de = 'AAAAAAACEEEEIIIINOOOOOOUUUUY';
  var pa = 'ÀÁÂÃÄÅĀÇÈÉÊËÌÍÎÏÑÒÓÔÕÖØÙÚÛÜÝ';
  var fora = '';
  for (var i = 0; i < t.length; i++) {
    var p = pa.indexOf(t.charAt(i));
    fora += p >= 0 ? de.charAt(p) : t.charAt(i);
  }
  /* classes negadas em vez de \s e \D: este arquivo e transcrito a mao pro
     n8n como string JSON, e barra invertida e onde o projeto mais erra —
     ha ate um teto de 4 nele, conferido pelo prova-local. */
  fora = fora.replace(/[^A-Z0-9]+/g, ' ');
  /* sufixo societario e ruido de razao social: some dos dois lados ou de
     nenhum. `LT` esta na lista porque a planilha corta a razao social em
     45 caracteres e "LTDA" chega pela metade. */
  fora = ' ' + fora + ' ';
  var lixo = ['LTDA', 'LTD', 'LT', 'ME', 'EPP', 'EIRELI', 'SA', 'S A', 'CIA'];
  for (var j = 0; j < lixo.length; j++) {
    fora = fora.split(' ' + lixo[j] + ' ').join(' ');
  }
  return fora.replace(/[ ]+/g, ' ').trim();
}
/* NORMNOME:FIM */

/* CARTEIRAS:INICIO */
const CARTEIRAS = {"gerado_em":"2026-09-21","origem":"carteiras-cars2you-2026-09.xlsx","consultores":["Bianca","Gabriela","Isabella","Larissa","Patricia","Renata","Rodrigo Azevedo"],"cnpj":{"64625111000176":1,"60511206000108":4,"49646108000145":1,"37201171000199":3,"11170197000123":6,"15402024000144":3,"39893731000149":3,"41817822000147":3,"43110356000190":3,"48730744000198":2,"53161802000140":3,"54068098000148":3,"54627404000139":1,"57400663000110":3,"59917981000189":1,"60257541000121":1,"62831275000124":3,"62996824000110":0,"63976879000121":3,"64954006000180":1,"65613933000108":1,"67198134000130":1,"44095218000142":1,"44849345000190":2,"51060244000109":1,"61847438000102":2,"54231242000115":0,"22799552000144":3,"51866837000159":2,"41801381000195":5,"50980269000150":0,"50989269000150":1,"25346656000191":4,"03315740000105":5,"19908606000158":6,"12796021000144":5,"07751239000142":5,"49539400000169":5,"45860800000110":3,"52271799000154":5,"31306830000175":4,"54590449000186":4,"56387775000116":1,"67596337000184":3,"59892388000125":3,"07367765000103":5,"12829954000190":5,"39341744000105":1,"06207059000131":6,"39726044000139":3,"39900011000163":5,"07430585000129":2,"13765686000153":3,"30551602000106":3,"46083352000159":5,"65043400000120":0,"10680672000149":5,"28403639000137":1,"67226384000136":5,"20972342000180":6,"32909242000199":1,"26319260000118":0,"49339733000144":3,"47981462000109":0,"06246317000199":4,"03513476000114":2,"48251274000180":5,"11117331000122":0,"49273119000127":5,"33254746000180":2,"38597780000171":2,"43997780000107":3,"52177688000183":2,"15114883000138":4,"46640241000104":3,"05663874000142":3,"27768307000193":5,"65415990000174":2,"14356204000174":0,"00212499000109":6,"63300831000107":4,"08398523000140":1,"11331218000145":5,"28103451000173":1,"47457388000118":4,"66592265000134":2,"42346327000160":3,"58521648000193":3,"41052166000139":2,"24659290000148":1,"55052832000143":0,"42633672000184":5,"22792856000180":4,"32899392000169":2,"33978444000155":0,"12474977000120":4,"09519267000164":2,"54750777000100":5,"34515917000140":0,"28317889000154":3,"29304021000182":5,"47253098000152":2,"22217877000171":3,"62962468000114":5,"49279315000109":2,"54222498000166":3,"10617344000106":6,"41875618000182":5,"17295927000107":3,"25289114000124":5,"27784878000111":2,"26655306000170":0,"18073051000109":0,"28372017000199":1,"31307455000188":0,"18139562000186":2,"05856279000123":4,"52433235000170":3,"39313083000104":1,"52722932000141":0,"54366266000181":2,"60059699000197":3,"13233654000107":0,"17337534000100":0,"50679806000126":5,"50147967000179":3,"09328950000203":6,"24603899000103":2,"41029801000167":4,"46853967000117":2,"61470406000122":3,"31281129000149":5,"66189340000110":1,"49945461000126":2,"65019166000103":3,"30379946000171":3,"53666377000140":2,"27129488000108":3,"01856266000101":0,"07704945000133":4,"50198588000108":6,"08777173000122":1,"32015899000102":3,"08911602000102":5,"45056079000100":3,"20837116000197":2,"06279925000108":4,"28479980000176":0,"44917878000161":0,"39473687000118":3,"45670073000129":5,"52655995000122":3,"00348629000127":4,"61187651000127":1,"42176631000106":3,"54314575000108":2,"07736296000152":5,"54949331000100":2,"77307650000109":3,"29054935000132":0,"07548650000115":1,"08492413000142":3,"61127110000103":2,"17895893000183":5,"06328026000140":3,"55292222000117":3,"21839595000143":5,"31240086000153":5,"54361649000167":2,"42416563000105":0,"63585984000130":0,"59981666000110":3,"13364034000107":3,"24264758000103":1,"37295224000188":2,"72624521000120":0,"59274605000113":5,"03017677000120":5,"31264770000175":0,"59109165000149":0,"59711204000183":4,"09075819000192":6,"63471339000196":0,"32936020000165":2,"54343119000196":2,"08102475000109":3,"35148770000160":0,"64608665000165":2,"18450909000107":3,"23567358000104":2,"39416801000178":0,"54705334000190":2,"11026211000110":0,"22007073000148":2,"08630847000161":3,"49584579000176":3,"45961733000120":6,"39361958000143":2,"26830368000170":2,"15601210000102":2,"73909400000198":6,"10782171000173":2,"53572005000155":4,"48765000000109":1,"53698715000126":2,"56195170000123":5,"10863639000154":5,"36188862000137":2,"39903938000157":5,"25217178000110":2,"29321034000160":0,"27611849000158":3,"09258386000100":2,"48017204000161":5,"52519945000118":6,"11331590000151":2,"57622291000177":1,"26093359000144":3,"00485803000183":1,"08952900000140":1,"36349531000131":5,"00251951000133":6,"60331887000122":0,"46699090000151":0,"61775744000172":4,"33332986000156":2,"27951009000134":2,"32897366000100":0,"49939915000156":3,"48745018000149":2,"01971883000140":5,"22652439000131":0,"35602926000131":5,"21217863000195":5,"04718231000196":5,"45656566000104":3,"93085975000140":3,"26764380000124":1,"51026580000127":3,"58424123000130":2,"08688333000167":3,"41778785000105":2,"09345932000140":3,"41465571000189":5,"32620862000103":1,"34125947000140":3,"30879210000162":0,"04743359000100":0,"33981917000173":4,"03694474000179":4,"32604994000141":5,"38729702000183":3,"17861624000104":1,"40402685000117":3,"39471430000127":3,"05222145000150":3,"48236195000108":1,"38180917000198":5,"49479883000153":1,"12393494000109":4,"14070670000199":2,"41355118000110":2,"56990063000197":4,"20809171000173":3,"19716247000137":6,"47980835000119":1,"49148647000154":4,"33923717000164":0,"46299099000175":4,"38831777000170":0,"47275305000170":0,"74255282000104":5,"07467634000106":4,"26226585000156":0,"14128875000188":3,"07258889000150":5,"31143905000144":0,"45162814000160":1,"07673889000117":1,"43119748000110":1,"27629445000191":1,"44661896000125":3,"76484161000160":0,"09405419000106":2,"39609613000166":1,"30442424000177":4,"29011761000120":1,"52671675000166":2,"11857886000100":1,"51694998000102":2,"50275462000190":2,"62760422000112":2,"38213850000140":2,"32956727000133":0,"06787901000151":1,"53119296000120":0,"14492646000148":5,"10640121000151":4,"07203512000102":2,"68024194000107":1,"14886801000100":0,"19949949000160":0,"05161145000198":3,"10812341000115":1,"08474688000153":0,"39617934000102":5,"29191524000199":4,"32617649000132":1,"54363511000105":5,"45322753000151":5,"19726565000189":4,"57237841000134":3,"20955769000170":1,"02161243000137":2,"59982303000108":1,"46861244000160":5,"05742397000100":5,"37822377000136":2,"02692394000111":3,"38071431000111":1,"54979503000180":3,"27594369000126":3,"49644724000167":2,"15791280000170":3,"13384687000158":5,"29918837000104":5,"52621543000120":5,"51903504000152":1,"48583742000113":0,"80786775000173":1,"67630524000137":3,"57770717000130":5,"14019901000130":5,"49106009000170":3,"53403114000149":2,"47170415000177":0,"54130581000105":1,"29116534000160":2,"64478184000182":1,"38470162000166":1,"44324145000113":0,"26932017000170":0,"52368551000106":0,"39844926000107":2,"04542610000178":5,"45291151000184":0,"51922942000168":5,"33157368000117":5,"49593051000163":3,"37740675000187":1,"35818302000156":5,"15472271000117":2,"45432447000178":1,"83262923000220":5,"83262923000491":6,"55836914000189":0,"58884123000112":0,"39595406000108":5,"32800735000196":0,"12942420000176":3,"65147598000191":0,"42957729000109":6,"20142097000265":6,"34800430000100":6,"64673836000130":1,"44318406000192":1,"06207307000144":1,"42311398000127":0,"42143901000182":2,"36481676000191":2,"19277732000151":1,"12331616000124":5,"54283813000165":0,"34061517000102":4,"44821035000167":3,"00620835000144":3,"17648039000112":5,"29631504000191":3,"17819486000197":4,"41974332000154":5,"62946945000158":1,"11270649000149":2,"45087358000131":4,"37893441000170":3,"58963216000132":3,"00256796000148":5,"39886407000101":3,"62667439000120":1,"04023869000102":4,"21461093000121":0,"37821235000154":0,"41945735000175":6,"53552207000135":5,"09222996000154":2,"48587549000150":2,"08383759000102":2,"55846361000145":4,"96820261000127":1,"34263178000147":1,"41138056000194":1,"65253807000181":3,"46565519000118":3,"11264336000188":2,"08745552000130":6,"54128263000100":5,"59585928000128":5,"39857353000148":5,"06250473000123":0,"20104304000106":2,"07054824000193":0,"59748859000126":1,"46511467000105":2,"62679172000190":5,"74159971000115":2,"04106448000145":2,"14530122000102":3,"10415513000117":6,"03698442000141":2,"15124760000188":1,"48262169000146":1,"31932149000132":1,"51845319000310":1,"39905934000108":3,"11812942000190":2,"05144438000167":0,"04544958000102":4,"39708688000102":5,"08106297000186":0,"09312007000113":5,"37198354000100":0,"13295887000134":3,"61912988000150":1,"54767830000178":2,"51680591000126":0,"05531088000191":3,"34188674000183":1,"31280008000182":1,"11517866000190":6,"41019726000153":0,"13400324000169":2,"47130622000106":1,"52306951000197":3,"54209525000160":1,"60574098000112":0,"04691717000188":0,"48251287000159":3,"06199934000180":0,"35503348000186":0,"49644668000160":3,"34197753000150":2,"06153315000155":1,"97547099000188":6,"45196413000121":2,"51065301000134":4,"42691004000103":1,"25310091000192":4,"49247624000105":1,"34308586000178":4,"24014051000130":0,"36886906000100":1,"04102928000138":3,"66536735000142":1,"62876913000123":4,"17058576000102":6,"61225352000130":2,"64437761000198":3,"24591230000130":5,"57066218000166":2,"07914587000193":3,"34792417000156":3,"34714823000109":6,"06127362000124":5,"61582175000149":1,"13001793000105":2,"14360175000114":2,"20168550000121":2,"43214687000170":5,"52422378000187":5,"02291359000190":2,"43853611000195":1,"36177448000122":2,"58748690000141":4,"41912667000148":4,"15047447000193":1,"61903687000160":2,"34629019000113":2,"50717202000127":0,"42842670000103":5,"57424024000195":5,"68065018000105":1,"52577008000119":3,"21893409000154":2,"40401633000126":1,"44225862000198":0,"48915629000198":5,"50363897000196":1,"44746283000190":2,"63496938000164":2,"53769060000130":5,"19296153000156":3,"53699482000186":3,"07328515000164":2,"08184538000105":4,"20498088000120":3,"11517037000108":5,"33636677000170":6,"47264090000191":4,"30709049000189":5,"52203192000137":2,"05086147000160":2,"02212918000120":6,"23278809000185":3,"58544068000111":1,"36015804000101":3,"41229637000131":2,"59588724000140":3,"47787234000194":0,"17187458000102":1,"13738306000191":1,"23727437000127":2,"00095229000157":1,"19139236000131":4,"31263400000113":2,"03049120000171":2,"54467377000184":2,"40283177000167":1,"31889714000126":3,"36778375000124":1,"10524960000104":6,"03057588000108":4,"43002362000124":2,"11012122000114":0,"00262372000196":1,"60067010000176":5,"41831142000188":1,"03621547000364":0,"39906105000140":4,"39267516000132":3,"80251499000149":2,"61319076000179":4,"46596071000108":3,"01680956000144":5,"25140925000169":2,"58306068000183":3,"79433918000184":1,"05624778000195":1,"25168487000147":0,"19690641000143":0,"48247144000173":5,"03094076000111":3,"49489385000191":2,"07366758000197":5,"47429219000174":0,"07511038000178":2,"22655855000193":2,"38285823000183":0,"10313142000162":1,"47682909000130":3,"14791262000126":2,"17712285000196":5,"65676014000175":0,"59633122000168":0,"31229179000187":3,"56915094000183":1,"14946960000153":3,"55100013000124":1,"64535183000122":1,"12836831000187":5,"02913365000132":0,"02913365000213":0,"51536163000124":1,"31507441000108":0,"23738056000143":2,"51708900000129":2,"15522470000192":3,"04850539000190":3,"54864406000141":1,"32839965000169":6,"37728522000114":2,"26285571000103":3,"68459638000129":1,"39488229000152":2,"56077335000162":4,"13248518000190":5,"53190030000174":5,"62470753000118":0,"52893389000145":3,"42308529000117":5,"47653620000193":1,"37588551000128":2,"60161173000113":2,"84938430000220":6,"25168622000154":3,"45969861000110":1,"04238150000199":6,"59304620000167":2,"56072183000105":1,"17833209000139":6,"18966111000112":0,"46636898000190":0,"15654093000145":3,"51320920000128":1,"20444262000152":3,"49883412000106":4,"10500834000110":3,"65522955000154":5,"36237318000138":2,"49055156000169":1,"07699541000107":5,"38249605000193":5,"55980356000120":0,"76356427000199":1,"01656038000180":0,"60701190000104":0,"07756690000152":2,"09245165000106":0,"59568573000169":2,"13124713000109":3,"23478611000145":1,"07483129000147":5,"48018974000129":5,"46534864000194":0,"32492493000110":1,"39983969000165":0,"33676522000167":1,"27024291000104":4,"19044404000105":0,"10776485000163":1,"72850126000166":4,"55855957000101":5,"33618734000198":0,"15145402000151":1,"00748869000119":3,"52797342000188":5,"13303400000118":3,"59221345000118":5,"09183515000149":3,"15739649000104":3,"29664833000139":1,"48196215000156":3,"37837065000104":4,"15749516000100":5,"14420642000154":6,"60054250000136":3,"29082506000179":6,"16759722000164":4,"40836212000128":2,"35589454000124":0,"38294081000152":0,"48484309000120":0,"57537868000142":5,"32910561000114":4,"42043008000185":5,"31486313000125":5,"16757978000132":3,"55631464000198":2,"43401542000189":4,"36050348000130":0,"46529717000126":2,"23982403000189":5,"40694566000185":6,"16973199000174":0,"23954635000123":1,"45580381000163":3,"24718861000178":4,"07290191000112":5,"35646540000121":5,"01966739000115":4,"22870477000160":4,"36246263000122":3,"00851410000146":5,"26354083000100":4,"44047156000101":0,"04128287000190":2,"05045128000195":1,"14675913000112":3,"41464070000188":2,"66188236000101":0,"08933976000129":3,"54176617000191":1,"00000602773865":0,"45556218000165":2,"17536682000154":6,"17141023000119":0,"58876744000154":3,"53784176000148":2,"19550747000141":5,"29017115000170":4,"32911571000174":1,"26069584000145":4,"03255096000127":2,"51603129000125":5,"65483097000186":0,"17268769000198":4,"12451775000162":3,"20635037000101":0,"38336115000124":1,"43557519000188":0,"43767051000156":2,"15838676000126":2,"16800253000180":2,"05471879000416":0,"05471879000173":0,"05471879000254":5,"15444617000173":4,"36740390000183":0,"13393309000130":2,"30254014000100":3,"68574170000113":3,"23009857000178":2,"57919613000144":1,"03868038000179":2,"00827783000181":5,"53988800000129":1,"42210608000190":0,"10812876000196":5,"04852872000139":5,"07096768000150":5,"39653823000151":0,"19366683000123":0,"63931526000105":1,"37994660000145":5,"10966296000153":0,"06002016000110":5,"12106695000170":2,"42405342000131":3,"36432456000178":1,"20502847000181":0,"14749549000198":5,"22506197000178":1,"37526654000163":2,"17576287000103":3,"46782562000135":1,"43185124000100":2,"64592964000159":3,"59475704000163":3,"45206062000192":4,"52386382000137":2,"11345142000107":5,"45008852000163":2,"61653854000161":1,"26454149000304":3,"63715410000139":1,"43804147000147":3,"33209217000165":6,"49906462000161":3,"62155751000134":2,"09097235000118":3,"22423419000199":2,"43509182000133":5,"62917206000138":2,"64204686000115":1,"05872183000159":0,"37331355000173":0,"45220744000150":0,"40076059000188":4,"39478095000199":2,"00389481001060":5,"28972331000102":3,"57356630000110":0,"07033758000197":3,"03866873000170":4,"62126069000113":5,"18386253000100":3,"04913040000185":1,"05983624000190":1,"60336714000105":1,"04632041000151":4,"31282209000119":3,"44938536000128":2,"25046643000105":5,"56282095000138":0,"23073171000146":2,"48154757000166":5,"10630712000148":4,"47831039000114":5,"16813972000135":3,"23260475000112":2,"41101818000188":2,"18986881000127":2,"37848370000193":1,"24805356000160":2,"49591356000136":1,"20721317000124":2,"43456363000149":1,"40442690000153":0,"61023083000129":4,"30006185000102":3,"63832846000108":1,"24427412000170":1,"23815778000154":3,"59267721000105":3,"33518036000110":6,"11221471000146":5,"48648217000139":4,"58816728000176":2,"45780113000195":4,"65628160000125":4,"24512728000160":5,"30102721000173":0,"07272007000101":3,"08902682000130":1,"17911206000176":2,"37829801000174":0,"26429418000102":5,"32992683000105":3,"14620216000164":6,"22848869000123":3,"58014191000120":1,"61424783000125":2,"82096140000170":0,"02186407000180":6,"03703339000223":5,"50486225000178":5,"19396102000104":0,"19741547000176":0,"02718697000166":0,"38320709000147":3,"18909247000190":3,"36680110000199":5,"71336754000165":5,"17039840000160":5,"33962492000155":0,"62229942000101":1,"17769204000194":1,"17209294000169":2,"05285222000111":2,"29013670000124":3,"04453788000142":5,"61354773000160":1,"59253208000165":1,"03744872000152":0,"38218295000140":5,"34662720000134":5,"40298830000161":1,"76818038000138":0,"35807764000178":4,"40001559000150":1,"24896785000190":0,"47604794000166":1,"50676737000105":5,"40481352000120":1,"53165106000535":6,"55629449000105":0,"62242194000199":5,"10287479000142":0,"30904036000160":1,"37787221000161":1,"30886864000113":2,"82445564000100":0,"48975567000100":3,"53174761000126":1,"42971118000107":0,"26296199000130":0,"63632361000170":0,"12422714000177":4,"03645526000117":0,"94901576000173":5,"07659631000166":0,"25102356000167":3,"50650541000133":2,"43633397000161":2,"30499203000135":0,"40462697000137":1,"37378477000115":3,"19389111000160":1,"43328945000140":5,"63310191000108":5,"42492293000111":3,"08513395000138":6,"26400389000156":6,"31921319000183":1,"67084553000140":4,"32617849000103":1,"44874240000190":1,"26319120000140":0,"68562102000134":0,"29659478000100":0,"23122350000126":3,"29436956000112":2,"19268827000109":3,"17474713000190":1,"57067427000124":5,"26571189000166":1,"08008897000101":1,"48759459000108":0,"54592073000149":5,"05024583000104":6,"53987917000198":1,"30340362000192":1,"35045156000173":4,"45709834000109":5,"61249456000184":0,"27984112000180":0,"48876133000152":5,"18564446000104":1,"39631061000192":5,"34789637000120":2,"27146370000198":5,"28130998000168":3,"28209299000108":3,"08871526000159":3,"48525603000133":2,"51446113000156":3,"06064829000134":0,"05743482000193":3,"20037675000112":4,"28696222000100":2,"45625263000124":5,"26312580000146":4,"39881968000100":1,"25073595000136":2,"37994256000171":5,"12122927000183":1,"51490781000180":5,"40726817000166":2,"67780303000145":3,"47893810000188":3,"03301669000101":1,"48760509000169":2,"38153688000112":1,"19091096000179":5,"08693883000174":1,"36341112000153":0,"03107022000143":0,"23873542000174":2,"15121317000153":3,"14637062000113":5,"57323983000114":2,"27184856000110":4,"65597296000115":4,"14440611000165":2,"20009016000172":3,"65332441000136":3,"13181780000165":2,"12522119000103":4,"28225657000176":2,"29526851000154":2,"08601973000198":2,"35667705000141":2,"28011938000126":5,"48641534000123":6,"24466710000170":0,"07235637000106":3,"46286615000127":1,"52213182000182":4,"10445684000199":0,"07267614000183":2,"11840303000139":6,"11398214000184":2,"55333282000130":5,"42742923000169":2,"07180002000159":1,"04496053000104":6,"42293707000183":1,"60529002000102":1,"35392378000162":0,"18256526000100":3,"41509362000190":5,"13183995000115":5,"35294723000125":0,"42519091000116":5,"17027413000162":5,"45409623000150":5,"09275136000189":5,"04736612000106":2,"32703212000121":0,"24896001000477":0,"04675147000132":0,"63708328000187":4,"03277094000139":3,"46931403000155":0,"46685521000120":0,"18621432000185":0,"51694361000116":0,"34350715000196":5,"68348987000173":1,"62886657000155":1,"27477979000140":5,"57251017000139":5,"54473731000183":5,"58522974000115":5,"57527117000145":2,"68364111000110":2,"39941225000188":1,"49883475000162":3,"07681845000139":2,"37157573000133":2,"09622342000118":1,"48533529000105":3,"51119643000190":1,"25178859000116":3,"40383501000119":0,"65118065000181":1,"42206249000106":0,"42026415000184":4,"20685524000170":5,"74285594000160":6,"01378741000173":3,"04948474000110":3,"54245408000152":3,"31250891000168":2,"21105692000102":2,"08753267000161":0,"07054332000106":6,"52067802000112":2,"09182721000134":3,"21411348000141":0,"52591100000133":1,"40679321000189":2,"12799850000180":4,"30931520000189":2,"50677144000155":1,"19354230000187":4,"19091996000116":5,"34200790000170":0,"14051021000140":4,"15636643000101":4,"45499641000170":1,"63110622000192":5,"01264440000119":1,"22774307000182":5,"33402055000187":3,"54091125000101":1,"59042955000154":2,"04849699000110":0,"15397496000156":2,"67730164000145":1,"18759667000138":0,"50269320000381":1,"18144571000165":4,"67109857000115":0,"10418348000157":6,"35288889000139":4,"21100226000134":6,"40143295000170":5,"26156685000153":2,"49977124000110":2,"20161638000111":4,"66331842000134":1,"33916864000107":1,"51820104000183":3,"08850577000102":0,"12520761000153":0,"38050128000132":5,"07778397000196":0,"48715772000136":4,"57435799000166":1,"63826743000135":3,"46299091000109":6,"19749869000161":2,"53279248000108":3,"37803570000120":0,"62086467000153":4,"29618319000167":4,"61128698000110":1,"05490441000132":5,"52285588000170":6,"53641347000180":4,"50424279000109":1,"45414089000170":1,"58053520000142":5,"32925878000124":3,"09625553000104":6,"57590706000178":0,"45946061000184":3,"33474573000106":4,"54901378000195":5,"54477661000131":1,"51631990000105":5,"57957168000107":3,"32739308000140":0,"28409960000129":0,"28655261000169":0,"06206022000199":2,"08917933000150":2,"30008877000190":0,"31993997000151":2,"33674978000198":3,"42901105000161":2,"50033533000148":3,"35801987000128":0,"46746564000179":2,"47009186000103":0,"08178292000169":4,"39928045000166":2,"37548082000113":0,"44169920000103":3,"49890068000182":1,"46299068000114":5,"43876489000172":5,"29403453000140":3,"49831056000187":5,"49894476000102":1,"09474962000157":4,"29827282000187":5,"19443518000128":2,"37780965000154":2,"07880696000137":6,"54727743000197":5,"23352354000109":2,"15167902000194":6,"43647953000159":5,"10626167000116":4,"47314436000119":0,"53559974000176":5,"51909065000195":1,"46961459000152":2,"49848876000181":1,"29348746000172":3,"39283528000150":3,"08829424000175":0,"59803234000110":1,"49498713000116":0,"41313321000123":1,"67707072000144":1,"59569333000189":1,"59909617000177":1,"07570802000186":5,"53088015000110":4,"63725348000166":1,"54430450000143":2,"17298092000130":6,"79913802000142":5,"25226592000195":1,"65127271000158":1,"09091830000146":2,"27596275000196":1,"37750091000192":2,"67682979000104":1,"33208667000133":1,"30217842000160":2,"21875054000170":4,"50886585000167":2,"56103891000166":5,"08772288000124":3,"43014923000105":0,"65360997000165":2,"39945502000120":2,"13426763000140":5,"63220136000127":4,"01715073000122":2,"37665975000149":6,"54669400000113":1,"44984595000132":4,"49803888000190":3,"37762905000109":6,"32196427000101":1,"37771918000144":1,"21170267000105":1,"42477401000187":5,"12345678000195":0,"06255485000140":0,"61428350000148":2,"09134505000113":5,"52697870000165":5,"33583847000103":0,"39911638000110":0,"18288637000190":4,"48009509000121":6,"35383297000104":2,"42652284000140":3,"22616496000165":2,"21754294000117":5,"36009042000130":5,"07894687000103":4,"11713571000190":0,"56879235000150":5,"11736732000160":3,"04410728000142":4,"21972671000194":0,"42085732000171":1,"26571189000165":1,"42381040000170":6,"45704557000141":5,"46031915000165":5,"10499109000179":3,"07771943000167":2,"30228614000196":0,"62777327000121":3,"68310681000128":3,"15264186000163":1,"25225687000194":1,"24693363000118":0,"35673119000100":2,"05149710000100":1,"58224522000157":1,"42026814000145":1,"21797639000110":1,"11242406000105":3,"13372105000113":0,"65360977000165":1,"37491824000111":2,"03474143000123":3,"66807060000129":3,"48930205000100":1,"50223347000171":2,"08263853000128":5,"42258653000115":4,"54921580000189":6,"52622062000139":0,"38419252000122":0,"53539181000195":0,"43870893000139":4,"20751059000129":5,"04424443000160":6,"01372124000160":5,"18415766000100":3,"01746129000106":6,"36187366000169":6,"19708255000131":2,"17284351000174":1,"53002261000107":2,"54864795000105":5,"03636981000156":4,"09056200000130":6,"33765127000150":1,"63536350000197":1,"30582149000197":3,"63741513000173":3,"03005130000105":0,"09612553000170":5,"15659446000108":4,"11625731000149":4,"35828419000110":2,"63445883000163":3,"14038133000161":4,"33228128000166":2,"61991205000170":3,"14771009000100":4,"05760989000155":4,"30790584000107":3,"12621459000191":3,"04113944000126":5,"22575952000176":5,"32652348000150":3,"07035217000186":4,"23065362000166":1,"53945003000164":1,"01272628000109":0,"27270306000114":3,"37013181000109":1,"64896997000192":1,"08716130000137":2,"48951531000196":5,"24745100000105":1,"59645367000105":3,"50766126000140":2,"27889829000143":4,"46769701000190":0,"07807114000197":5,"40632347000171":5,"51815969000151":1,"33473461000130":0,"22110040000129":5,"30310835000109":4,"18979244000123":2,"27993432000105":4,"56915637000162":2,"17599590000113":3,"29671190000150":5,"17852474000164":5,"37232038000108":2,"25326380000180":1,"21050205000151":3,"10867002000136":4,"09064308000175":0,"40117484000178":3,"32661185000171":0,"27636348000126":0,"54121733000103":3,"65939760000104":3,"21427330000138":5,"11884974000100":0,"53594210000111":0,"14417297000108":3,"27515375000140":5,"34376334000186":0,"29944189000152":6,"42299993000194":5,"59654950000182":2,"30880027000187":2,"40910174000106":0,"56072886000133":3,"50411335000170":1,"50651935000106":2,"21877993000154":5,"68857085000405":6,"13795870000146":4,"37738645000136":3,"95562419000143":1,"45011828000183":1,"58388140000169":5,"09174901000174":2,"52284109000100":5,"24679329000199":1,"35581401000167":1,"08283083000185":4,"11210375000100":1,"08306603000128":3,"03777642000190":0,"01643145000173":0,"08953073000100":4,"18760189000186":4,"46241810000130":2,"26810728000172":0,"04221091000146":4,"49547375000165":6,"12275916000133":4,"23187231000151":3,"14099635000100":4,"34696155000126":4,"35503521000146":4,"04924314000131":0,"54607095000135":6,"35187610000120":6,"62600432000190":6,"36110901000183":4,"38351809000130":6,"45823684000160":1,"38110692000101":2,"59034117000139":5,"08062322000177":0,"30465987000180":5,"08225191000100":4,"06111528000114":4,"41002027000109":6,"05902461000173":0,"29413357000183":2,"36732023000138":6,"45456313000197":3,"67297300000155":3,"11556972000183":0,"30302621000190":4,"24118517000148":3,"37356117000112":0,"27110814000135":2,"63032487000104":5,"61808955000164":1,"27479241000111":1,"37147833000190":0,"29657559000170":5,"43621395000152":1,"62518121000187":4,"23795353000120":2,"51861431000183":6,"63776971000148":3,"51127246000160":5,"07748051000145":3,"67029633000101":3,"00946902000115":1,"60898041000179":0,"71304349000165":4,"17190264000158":6,"65864345000139":1,"30430377000141":1,"63199605000173":2,"33053574000187":1,"05992256000146":0,"65989318000192":2,"09350243000124":2,"51595979000129":0,"46378216000196":5,"37228711000128":2,"53594844000174":1,"54938246000138":0,"47194276000111":1,"03322445000186":3,"23774765000184":3,"53293450000186":2,"27539693000141":3,"02475297000177":6,"37780519000140":1,"21943781000128":3,"55804580000161":1,"35042158000109":2,"33626844000100":3,"10590122000139":0,"16538034000174":3,"28683454000123":0,"44056183000132":0,"59145830000150":4,"55769009000153":1,"27695757000101":1,"16569138000146":3,"51978984000110":3,"29845754000124":4,"37718031000192":3,"31204252000166":5,"36886099000118":3,"61847413000109":2,"54291112000178":3,"52791347000101":4,"35054989000109":4,"34948706000100":5,"59509391000117":0,"49906921000107":5,"29797881000103":2,"41108632000150":3,"20231243000148":5,"22054007000129":3,"17555481000102":6,"36122650000157":3,"61338108000183":2,"39361006000120":2,"25434164000158":1,"58229625000100":1,"52648427000102":2,"30769892000150":5,"73332744000187":6,"64732115000153":1,"07503282000199":6,"46908895000168":4,"06114192000143":0,"12968878000102":4,"44481202000178":2,"44942317000112":0,"36229470000179":1,"12900846000167":4,"50506941000170":1,"50307835000167":2,"25215488000103":3,"40613624000107":2,"03857486000177":5,"50249115000192":1,"68292580000171":5,"38309090000170":2,"08041365000176":1,"63814876000191":1,"32772263000105":0,"47737888000103":3,"06047358000156":0,"19438510000173":0,"43982478000177":5,"21376098000237":0,"10906757000100":0},"nome":{"SEM RAZAO SOCIAL CADASTRADA":1,"21 COMERCIO DE VEICULOS":1,"2J COMERCIO DE VEICULOS":3,"2JAPAO CAMINHOES E CARRETAS":6,"33 AUTOMOVEIS COMERCIO DE VEICULOS":3,"39 893 731 NATALIENE SIEBRA SILVA":3,"41 817 822 WEDSON NEVES DA SILVA":3,"43 110 356 0001 90":3,"467 MULTIMARCAS":2,"53 161 802 MARCIO NICOLAU":3,"54 068 098 LAIS GOMES SEIXAS":3,"54 627 404 FERNANDO AUGUSTO DOS SANTOS FARIA":1,"57 400 663 SORAIA MANIRA SLEIMAN RANGEL":3,"59 917 981 ARTUR CEZAR SOUSA COSTA":1,"60 257 541 ANDRE GILVAN FERNANDES FILHO":1,"62 831 275 WILSON CICCA NETO":3,"62 996 824 INOVA SIMPLES I S":0,"63 976 879 SILVIO JUNIOR COSTICHE NICOLAU":3,"64 954 006 STEFANNE CAROLINY MULLER DA SILVA CORTES":1,"65 613 933 KAMILA FERNANDES DA SILVA":1,"67 198 134 ATHILA GOUVEIA MELO":1,"A M TRANSPORTES":1,"A S VEICULOS":2,"A C EMPREENDIMENTOS":1,"A FERREIRA DE PAULA":2,"A G RODRIGUES COMERCIAL":0,"A J MARTINS COMERCIO DE AUTOMOVEIS":3,"A L V MULTIMARCAS":2,"A NESPOLI COMERCIO DE VEICULOS E PECAS":5,"A GRANEL TRANSPORTES":4,"A C ZEPSON COMERCIO DE VEICULOS":5,"A T A TRANSPORTES":6,"A M S MOTORS COMERCIO DE VEICULOS":5,"A S OLAWUNI AUTOMOVEIS":5,"A2 COMERCIO DE AUTOS":5,"AA 22 VEICULOS":3,"AAGV SERVICOS":5,"ABOLICAO CAMINHOES":4,"AC CAMINHOES":4,"ACAR":1,"ACBN INOVA SIMPLES I S":3,"ACEDO VEICULOS":3,"ACELERIZ MOTOS COMERCIO DE MOTOS":5,"ADEL VEICULOS":5,"AEK VEICULOS":1,"AEROTRAFIC TRANSPORTES LOGISTICA E ARMAZENS GERAIS":6,"AF MOTORS INTERMEDIACAO DE VEICULOS E CAMIONETAS":3,"AG SEMINOVOS":5,"AGCAR MULTIMARCAS":2,"AGILE DISTRIBUIDORA DE MATERIAIS DESCARTAVEIS S M":3,"AGILIZA ALUGUEL DE VEICULOS":3,"AGILLI VEICULOS INTERMEDIACOES RASTREAME":5,"AGS MOTOCAR":0,"AGUAS COMERCIO E CONSIGNACAO DE VEICULOS L":5,"AL MOTORS":1,"ALA RUBRA":5,"ALBERICO CAMINHOES":6,"ALBERTO BENTO DA SILVA":1,"ALEREPASSE AUTOMOTIVO SOCIEDADE UNIPESSOAL":0,"ALEX DE MELLO FERREIRA":4,"ALEX GALDINO":2,"ALEXANDER DOS SANTOS":5,"ALEXANDRE E GUSTAVO VEICULOS":0,"ALEXANDRE JAWORSKI DE SOUZA":5,"ALEXANDRE VIEIRA CONSULTORIA E GESTAO EMPRESA":2,"ALEXSANDER ROMAN PIRES LOCACAO E PRESTACAO":2,"ALFA MULTIMARCAS COMERCIO DE VEICULOS":3,"ALFA VEICULOS":2,"ALFAMULTMARCAS":4,"ALIANCA MOTORS COMERCIO DE VEICULOS":3,"ALL CAR VEICULOS":3,"ALLMA JEEP":5,"ALLYSON GUIMARAES BUENO":2,"ALPINA COMERCIO DE VEICULOS NOVOS E USADOS":0,"ALTHOFF VEICULOS":6,"AM TRADE TRAVEL":4,"AMARAL MOTOS":1,"AMARAL TRANSPORTES":4,"AMDL VEICULOS":2,"AMERICA MOTORS":3,"AMF COMERCIO DE AUTOMOVEIS":2,"AMIL CAR VEICULOS":1,"AMORIM COMERCIO DE VEICULOS":0,"AMP MOTORS COMERCIO DE VEICULOS":5,"AMR CAMINHOES":4,"ANA CAROLINE SILVA":2,"ANA CLAUDIA SILVERIO":0,"ANA JULIA TRANSPORTES":4,"ANA LARISSA BIJUTERIAS":2,"ANA PAULA GONCALVES DE PAULA":5,"ANDERSON DA S ALBUQUERQUE":0,"ANDERSON S LIMA MARKETING DIGITAL":3,"ANDRADE E ROCHA VEICULOS":5,"ANDRE":2,"ANDRE AUTOMOVEIS":3,"ANDRE DE SOUZA CARVALHO":5,"ANDRE LUIZ SILVA":2,"ANGELO INTERMEDIACOES E NEGOCIOS":3,"ANHANGUERA CAMINHOES":6,"ANTONIO BRAGA BICALHO":5,"ANTONIO DE ASSUNCAO REIS":3,"ANTONIO JOSE CHITTERO":5,"ANTONIO MARCOS CORTEZ":2,"ANTONIO PEREIRA LEITE JUNIOR":0,"ANTUNES MULTIMARCAS":0,"ANTONIO ELANO DE LIMA SOUSA AUTO FACIL":1,"APROVEWEB AUTO":0,"AQUI VEICULOS":2,"AREIAO COMERCIO DE AREIA":4,"ARENA NEGOCIOS":3,"ARIANE MARIA CERQUEIRA":1,"ARIZONA COMERCIO DE VEICULOS NOVOS E USADOS":0,"ARLINDOSCAR":2,"ARS MOTORS":3,"ATLAS VEICULOS":0,"AUGUIVEIRA MARKETING":0,"AUTENTICA MULTIMARCAS":5,"AUTO BLESS VEICULOS":3,"AUTO BOM MULTIMARCAS":6,"AUTO BOOS":2,"AUTO BRUNO TRUCKS":4,"AUTO CAR":2,"AUTO CAR SEMINOVOS E MOBILIDADE":3,"AUTO ELEVEN MULTIMARCAS":5,"AUTO FLASH PRIME":1,"AUTO FORT MULTIMARCAS":2,"AUTO HUB INTERMEDIACOES DE NEGOCIOS":3,"AUTO JOTA VEICULOS":3,"AUTO LINK SISTEMAS":2,"AUTO M VEICULOS":3,"AUTO MECANICA PONTUAL":0,"AUTO MINAS":4,"AUTO MINAS CAMINHOES E IMPLEMENTOS RODOVIARIO":6,"AUTO NACIONAL":1,"AUTO NORTE COMERCIO DE AUTOMOVEIS":3,"AUTO PARREIRAS":5,"AUTO PLAY MOTORS COMERCIO DE VEICULOS":3,"AUTO PLAY VEICULOS":2,"AUTO POSTO NICOLODI":4,"AUTO PRIME MULTIMARCAS VARGINHA":0,"AUTO RED MARCAS COMERCIO DE VEICULOS":0,"AUTO REPASSE":3,"AUTO REPASSE GOIANO":5,"AUTO REPASSE MOSSORO":3,"AUTO SOCORRO MANTIQUEIRA":4,"AUTO62 MOTORS":1,"AUTOCAR":3,"AUTOCELLIS COMERCIO E LOCACAO DE VEICULOS":2,"AUTOCLICK COMERCIO DE VEICULOS":5,"AUTODRIGO":2,"AUTOFOZ VEICULOS":3,"AUTOLIDER VEICULOS":0,"AUTOMARCAS":1,"AUTOMOBILI AUTOMOVEIS MULTIMARCAS":3,"AUTOMOVE VEICULOS":2,"AUTOPLUS SC DISTRIBUIDORA":5,"AUTOREBOCK":3,"AUTOSHOW COMERCIO DE VEICULOS MULTIMARCAS":3,"AUTOSIMPLES":5,"AVALIAR E VENDER TECNOLOGIA E SERVICOS VEICUL":5,"AVENIDA VEICULOS":2,"AZ MOTORS COMERCIO DE VEICULOS":0,"B R FERRACIN DOMINGUES VEICULOS":0,"B22 MULTIMARCAS":3,"BALANKAR":3,"BALBISAN COMERCIO E REPRESENTACOES":1,"BALDEZ SOLUCOES EMPRESARIAIS":2,"BALI BRASILIA AUTOMOVEIS":0,"BANCO GM":5,"BANCO J SAFRA":5,"BANCO TOYOTA DO BRASIL":0,"BANCO VOLKSWAGEN":0,"BARATAO DAS TINTAS":4,"BARBACENA CONTAINER":6,"BARBARA LUIZE ARAUJO E SILVA":0,"BARUC AUTOCAR":2,"BARUK CAR VEICULOS":2,"BAU MORGADO":3,"BAUMANN REPASSES PREMIUM":0,"BBM CAR":2,"BD AUTOMOVEIS":3,"BD MULTICAR":2,"BECAR MULTIMARCAS":0,"BELLA MOTORS":2,"BENILTON SOUZA DOS SANTOS":0,"BERKE MOTORS":2,"BERNADINO MADEIRAS":3,"BEST CAR":3,"BEST INFORMATICA":6,"BETHEL IMPORTS":2,"BETIM CAR SEMINOVOS":2,"BIESK MULTIMARCAS":2,"BIG LAR":6,"BIGCAR":2,"BILU":4,"BIM TRANSPORTES":1,"BLV AUTOMOVEIS":2,"BLX MULTIMARCAS":5,"BM BRASIL VEICULOS":5,"BMB":2,"BMC MULTIMARCAS":5,"BNORDESTE TRANSPORTES":2,"BOA FAMA DA CONSTRUCAO":0,"BOLA COMERCIO VAREJISTA DE VEICULOS USADOS":3,"BOLOGNA SILVA MULTIMARCAS":2,"BORBA VEICULOS":5,"BORGES VEICULOS":6,"BORTOLOCI BORTOLOCI":2,"BOSS AUTO REPASSE":1,"BR MULTIMARCAS COMERCIO DE VEICULOS E PECAS":3,"BR CAR COMERCIO DE VEICULOS":1,"BRASCAR VEICULOS BERNARDO COMERCIO DE VEICULOS":1,"BRASIL 500 COMERCIO DE VEICULOS":5,"BRAVO CAMINHOES E ONIBUS":6,"BRAZCAR RV MULTIMARCAS":0,"BRIAN CLASS CAR CADASTRO BM CLASS CAR":0,"BRICK CAR":4,"BRUNO BIASI MELO":2,"BRUNO LUIZ DE FREITAS":2,"BRUNO TEBET":0,"BW VEICULOS":3,"C A GONCALVES VEICULOS":2,"C A S LOCACAO E SERVICO":5,"C RODRIGUES DE SOUSA":0,"C A PINHEIRO SERVICOS ADMINISTRATIVOS":5,"C H PANCAN VEICULOS":5,"CABRAL MULTIMARCAS COMERCIO DE AUTOMOVEIS":5,"CADMAN CAR COMERCIO E SERVICOS DE VEICULOS":3,"CAIO AUTOMOVEIS":3,"CAIXETA VEICULOS":1,"CAMARGO MOTORS COMERCIO DE VEICULOS CNPJ":3,"CANAA VEICULOS":2,"CANELLO TRANSPORTES COMERCIO DE VEICULOS":3,"CANTARELLI VEICULOS":2,"CAPITAL VEICULOS":3,"CAR FENIX MULTIMARCAS COMERCIO DE VEICULOS":5,"CAR MAIS VEICULOS":1,"CAR SHOP":3,"CAR SHOP AUTOMOVEIS E COMERCIO":0,"CARBEL PARIS VEICULOS":0,"CARGA PESADA":4,"CARGUS CAMINHOES":4,"CARLOS ALEXANDRE ZEPSON SEMINOVOS":5,"CARLOS DANIEL NUNES":3,"CARLOS JACOBI":1,"CARPIX AUTOMOVEIS":3,"CARRITZ VEICULOS":3,"CARRO NA MAO SEMI NOVOS":3,"CARROS COM":1,"CARS2YOU INTERMEDIACOES E NEGOCIOS":5,"CARVAK MULTIMARCAS":1,"CARVALHAL TRANSP":4,"CARVALHO AUTOMOVEIS":2,"CARVALHO CONSTRUCAO E VEICULOS":2,"CARVEL":4,"CASAGRANDE VEICULOS":3,"CAT TRUCKS":6,"CATER COMERCIO DE VEICULOS":1,"CATIRA MULT VEICULOS":4,"CC DOS SANTOS COMERCIO DE AUTOMOVEIS E CAM":0,"CCM CONSULTORIA":4,"CDS INTERMEDIACOES":0,"CEBER COMERCIO E LOCACAO DE VEICULOS":0,"CECATO HAMADA VEICULOS":5,"CELI APARECIDA DO NASCIMENTO THIAGO":4,"CELIO DA SILVA OLIVEIRA":0,"CELIO HORACIO VEICULOS":3,"CENTER MOTOS":5,"CENTRAL MAIS MULTIMARCAS":0,"CG VEICULOS":1,"CHARLES WAGNO BERGAMI VEICULOS":1,"CHAVES MOTOS CHAVES COMERCIO DE VEICULOS":1,"CHEDE VEICULOS":1,"CHICAR S VEICULOS":3,"DE AUTOMOVEIS SLAVIERO":0,"CIMADON INFORMATICA":2,"CJ TRANSPORTES E MATERIAIS DE CONSTRUCA":1,"CL TRANSPORTES":4,"CLASSIVEL PREMIUM":1,"CLAUDIO FERREIRA DE CARVALHO":2,"CLEDE JUNIOR P GOMES TRANSPORTES":1,"CLEVERTON VARGAS":2,"CLIMA CAR":2,"CNF LOCADORA":2,"COLOMBO VEICULOS":2,"COMARELLA FLORES COMERCIO DE VEICULOS":0,"COMERCIAL DE VEICULOS DILCEU LEONARDO":1,"COMERCIO DE VEICULOS KING":0,"COMMANDER MULTIMARCAS":5,"COMOVEL COMERCIAL MONTEALTENSE DE VEICULOS":4,"COMPANNY CAR":2,"COMPRAS CAR INOVA SIMPLES I S":1,"CONCEPT CAR":0,"CONEXAO VEICULOS JUIZ DE FORA":0,"CONFIDENCE":3,"CONQUISTA CAR":1,"CONQUISTACAR VEICULOS":0,"CONSIGA CAR AUTOMOVEIS":5,"CONSTRUTORA GUTIERREZ":4,"CONTI COMERCIO DE VEICULOS":1,"CONTI E GONCALVES COMERCIO DE VEICULOS":5,"CPD VEICULOS":5,"CRISTIANE CONTIERI ALBERTI":4,"CRISTIANO AUTOMOVEIS":3,"CROSS CAR PECAS NOVAS E USADAS":1,"CROTI TERRAPLENAGEM":2,"CRP CLEBIM VEICULOS":1,"CRW COMERCIO DE VEICULOS USADOS":5,"CSN COMERCIO DE MATERIAL HOSPITALAR E LOCACAO":5,"CTR CARDOSO VEICULOS":2,"CURINGA VEICULOS":3,"D SANTOS VIEIRA REPRESETANCOES":1,"D B VEICULOS":3,"D I MOTORS COMERCIO DE VEICULOS":3,"DABLIUKA MOTORS":2,"DACAR MULTIMARCAS":3,"DACAR VEICULOS RIO PRETO":5,"DALAVA LURAGO CNPJ":5,"DANIEL DA SILVA FERREIRA":5,"DANIEL VEICULOS":1,"DANIELE LEMOS DE FARIAS":0,"DANTAS MULTIMARCAS":1,"DAYANE FERNANDES NOBRE INOVA SIMPLES I S":3,"DAYANE RODRIGUES LARROYED":5,"DAYMON COMERCIO DE VEICULOS":5,"DC MULTIMARCAS":3,"DCAR SEMINOVOS":2,"DDS COMERCIO DE VEICULOS":0,"DE LIMA AUTOMOVEIS":1,"DEIVYS CAR":2,"DEPAULA SERVICE":1,"DEPAULA VEICULOS":1,"DESTAK MOTORS":0,"DETILIO MOTORS":0,"DETROIT MOTORS":0,"DIAMANTE VEICULOS":2,"DIAMANTINA VEICULOS":5,"DIAS AUTOMOVEIS":0,"DIAS MULTIMARCAS":5,"DICARRO":5,"DIEBE DIEBE CONSULTORIA INTERMEDIACAO":3,"DIEGO DE OLIVEIRA VEICULOS SLU":1,"DIEGO FERREIRA":5,"DIEL CONSTRUCOES E COMERCIO":2,"DIGAO TINTAS":1,"DIMAS COMERCIO DE AUTOMOVEIS":5,"DIMASAUTO BR101":6,"DINAMICA AUTOMOVEIS E PROMOTORA":0,"DINO AUTOMOVEIS":0,"DISPOSTO LOCACAO DE VEICULOS":5,"DISUVEL DISTRIBUIDORA DE VEICULOS":0,"DIVERSOS VEICULOS":3,"DIVINO ACAI E LANCHES CADASTRO DIVINO ACAI":0,"DIVINO DA ROCA":6,"DIVISA":6,"DJ CAMINHOES E TRANSPORTES":6,"DLV DISTRIBUIDORA DE VEICULOS":1,"DO VELHO AO NOVO VEICULOS":1,"DOMVEL":1,"DORAL WIRELESS":0,"DOUGLAS AP F TAVARES":2,"DOUGLAS ARAUJO GOMES":2,"DRIFFT CAR MULTIMARCAS":1,"DROGARIA J L BARNABES":5,"DRUMOND MOTORS":0,"DRZ MOTORS":4,"DS6 MULTIMARCAS":3,"DTATOS MULTIMARCAS":3,"DUALL VEICULOS":5,"DUNORTE DISTRIBUIDORA DE VEICULOS":3,"DUTRA CAMINHOES INTERMEDIACOES DE NEGOCIOS":4,"DEBORA CRISTINA DA COSTA CAMPOS":5,"D PAULA LOCACOES":1,"E S ARIAS E":2,"E P CAMINHOES IMPLEMENTOS":4,"EA MOTORS":3,"ECO DESMONTE AUTO PARTS E RECICLAGEM":3,"ED GRUP COMERCIO DE INFORMATICA E TRANSPORTE":5,"EDGAR VEICULOS":3,"EDIMILSON MARTINS CUNHA":1,"EDIVAN AUTOMOVEIS":4,"EDSON JOSE PAULINO":0,"EDSON TADEU RODRIGUES CARDOSO":0,"EDUARDO CAMINHOES":6,"EDUARDO DIAS FERREIRA":5,"EDUARDO RENATO GOMES":2,"EDUARDO SCHULZ DUARTE VEICULOS":2,"EFRAIM BACCARO":2,"EL BRIT":4,"ELADIO AUTOMOVEIS":1,"ELADIO SEMINOVOS":1,"ELCIO INTERMEDIACAO DE VEICULOS":1,"ELEMENTAR VEICULOS":3,"ELITE AUTO CENTER":3,"ELITE CAR":2,"ELITE VEICULOS":6,"ELLO LOCADORA DE VEICULOS E EQUIPAMENTOS":5,"EMILIA ALVES LINHARES DA COSTA":5,"EMPORIUM VEICULOS E LOCACOES":5,"ENDRIO VEICULOS":0,"ENERGYTECH":2,"ENZO COMERCIO DE VEICULOS SEMINOVOS":0,"EPO ASSESSORIA":1,"EPPICA AUTOS":2,"ERNESTO NOGUES BICHET":5,"ERVAL MERCEZ DA SILVA":2,"ESPLACAR VEICULOS":2,"ESTACIONAMENTO AVENIDA":3,"ESTRADA REAL VEICULOS":6,"ETESA COMERCIO E TECNOLOGIA":2,"EUROPA VEICULOS":1,"EVB CONSULTORIA E SOLUCOES":1,"EXPLOSAO BATIDOS":1,"EXPOLOG PARKING E RENTAL":1,"EXPORCARROS ABB":3,"EXTENSAO SANAUTO":2,"F J COMERCIO DE VEICULOS":0,"F BIANI UTILITARIOS":4,"F DE S BALBY JUNIOR COMERCIO E SERVICOS":5,"F W COMERCIO DE VEICULOS":0,"F C FACANALI VEICULOS":5,"F1 COMERCIO DE VEICULOS":0,"FABIANO VEICULOS DE BARRETOS":3,"FABIO":1,"FABIO PALERMO VEICULOS":2,"FABIO SOLA DE ALMEIDA BLISS CAR PREMIUM":0,"FABRICIO ZIMMERMANN":3,"FADEL MULTIMARCAS":1,"FARIA MOTORS":1,"FASI":6,"FAST MULTIMARCAS COMERCIO DE VEICULOS":0,"FASTMETAL":2,"FB2M":1,"FCAR MULTIMARCAS":3,"FDR SERVICOS":1,"FECS NEGOCIOS":0,"FEIERTAG COMERCIO DE VEICULOS":0,"FELIPE MARTINS TAVARES 04284743147":3,"FENICE MULTIMARCAS COMERCIO DE VEICULOS":0,"FERNANDA WOLGA SILVA":0,"FERNANDES MULTIMARCAS":3,"FERNANDO ZANUTTO":2,"FERNIC MOVEIS COM E SERVICOS":1,"FERREIRA AUTOMOVEIS":6,"FF MULTIMARCAS":2,"FF VEICULOS":4,"FG COMERCIO DE VEICULOS":1,"FHC":4,"FINANCE CAR INTERMEDIACOES E GESORA DE VENDAS 49 247 624 0001 05":1,"FLAMAR":4,"FLAVIO ALESSANDRO NASCIMENTO MAIA HOLANDA":0,"FLCP COMERCIO DE VEICULOS":1,"FLINSTON CAR AUTOMOVEIS":3,"FLUXO CARS":1,"FMATTEI":4,"FMOTORS":6,"FMP SOLUCOES EMPRESARIAIS":2,"FN COMERCIO E INTERMEDIACAO":3,"FOFAO MULTI MARCAS":5,"FOFAO SEMINOVOS":2,"FOLLE AUTOMOVEIS":3,"FORT AUTOMOVEIS":3,"FORT CAMINHOES":6,"FOX CAR VEICULOS":5,"FOX SP":1,"FOX VEICULOS GUAXUPE":2,"FR DA S MOREIRA VEICULOS":2,"FRADERA VEICULOS":2,"FRAICAR COMERCIO DE VEICULOS":5,"FRANCISCO FABIANO DO NASCIMENTO PEREIRA":5,"FRANCISCO JOSE DE MEDEIROS JUNIOR":2,"FRANDANI ADMINISTRADORA":1,"FRANKAR MULTIMARCAS":2,"FUSCO KOPSCH":4,"G EQUIPAMENTOS":4,"G S LIMA MOTORS E TRANSPORTES":1,"G CAR":2,"G BASILICHI MEYTRE":2,"G4 ARTCAR":0,"GABEN ADMINISTRADORA DE BENS":5,"GABRIEL FONSECA SANTOS":5,"GABRIEL MENDONCA PINTO DA MOTA":1,"GABRIEL THEYLOR M SILVA":3,"GALIA VEICULOS":2,"GALVAO COMERCIO DE VEICULOS":1,"GARAGE 313":0,"GARAGE D CAR":5,"GARAGE MOTORS":1,"GARAGE MULTIMARCAS":2,"GARAGE ONE":2,"GARAGE895":5,"GARAGECAR VEICULOS":3,"GARAGEM UP REPASSE":3,"GARAJAO":2,"GARCIQ VEICULOS":5,"GAUCHINHO MULTIMARCAS":6,"GAUCHINHO UTILITARIOS MULTIMARCAS":4,"GB VEICULOS":5,"GBM COMERCIO DE VEICULOS":2,"GEBARA VEICULOS":2,"GEDA AUTOMOVEIS":6,"GEFERSON HIGIENIZACOES":3,"GELCAR":1,"GENESIS AUTOMOVEIS":3,"GENOVACAR COMERCIO DE VEICULOS":2,"GERMAN PASS INTERMEDIACAO":3,"GERSON RODRIGUES DE PAULA":0,"GESSYCA LANY DA SILVEIRA VITAL":1,"GESTAUTO BRASIL":1,"GIACOMOTORS":2,"GIL COMERCIO DE VEICULOS":1,"GILMAR SILVA MACHADO JUNIOR TRANSPORTES":4,"GILMAR VEICULOS":2,"GL MULTIMARCAS RJ":2,"GLAUKO SAMUEL WOSNIAK MAGALHAES BIONI":1,"GLOBAL MOTORS":3,"GLOBAL MULTIMARCAS":1,"GLOBO TRANSPORTES E LOCACOES":6,"GM CAMINHOES":4,"GNB":2,"GOBBE COMERCIO DE VEICULOS":0,"GODIVEL":1,"GODS INTERMEDIACOES E LOCACOES":5,"GOLD MOTORS":1,"GOLDEN MOTORS VEICULOS":0,"GOLDS BRASIL":4,"GOMES ADOLFO COMERCIO DE VEICULOS":3,"GONCALVES VEICULOS":2,"GOTRUCK":4,"GP MULTIMARCAS":3,"GRANVEL GRANVILLE VEICULOS":5,"GRASEL VEICULOS":2,"GRLOJAVEICULOS SCS":3,"GRUPO FOCUS":1,"GRUPO LUZITEX":1,"GRUPO POLERA":0,"GT COMERCIO E INTERMEDIACAO VEICULOS":0,"GT LUB VENDAS E SERVICOS":5,"GUIA VEICULOS":3,"GUILHERME ALEXANDRE DE LIMA":2,"GUILHERME LOBO COMERCIO DE VEICULOS":5,"GUILHERME PEREIRA VITERI":0,"GUINCHOS VALENTE":2,"GUIRADO E FUSTAINI REPRESENTACAO COMERCIAL":2,"GUIVER CAR VEICULOS":0,"GUSE AUTOMOVEIS":1,"GUSTAVO DA SILVA RIOS":3,"GUSTAVO TANGANELI SAVO":2,"GUTIERREZ E SANTOS":5,"GUTOS CAR":0,"GX AUTOCAR":0,"H R COMERCIO DE VEICULOS":3,"H3 MOTORS":1,"H77 VEICULOS":3,"HABIBI LOCADORA DE VEICULOS":1,"HAE MOTORS":1,"HAVAN BRASIL SEMINOVOS":5,"HAYASA COM E SERV DE AUTOMOTORES":0,"HAYASA COMERCIO E SERVICOS DE AUTOMOTORES":0,"HCAR PECAS E VEICULOS":1,"HELFEN MOTORS":0,"HELITCAR ESTETICA AUTOMOTIVA":2,"HELLO CACAMBAS":2,"HENRIQUE MOTOS":3,"HERMINIO COMERCIO E LOCACAO DE VEICULOS":3,"HG IMOVEIS E VEICULOS":1,"HINDI AUTOMOVEIS E CAMINHOES":6,"HLE SILOS E REPRESENTACOES AGRICOLAS":2,"HM VEICULOS":3,"HOFF MOTORS":1,"HOLANDA VEICULOS":2,"HOLDING INCORPORADORA LOCADORA E PARTICIPACOES HINDI":4,"HOSS MULTIMARCAS COMERCIO DE VEICULOS":5,"HR CONCEPT CAR":5,"HRX MULTIMARCAS":0,"HUGO LEONARDO MELO CORDEIRO":3,"HURACAM MOTORS":5,"HV MOTORS":1,"HYGOR BRUNO SILVA":2,"I CAR":2,"ICAVEL":6,"IDUS COMERCIO DE VEICULOS":3,"IFISCAR AUTOMOVEIS":1,"IGA PARTICIPACOES":6,"IGOR DE SOUSA ROCHA ALVES":2,"IGOR MOTORS":1,"IMAGINE ASSESSORIA E CONSULTORIA":6,"IMPERIA":0,"IMPERIO INTERMEDIACAO":0,"INAMAR MULTIMARCAS COMERCIO DE VEICULOS":3,"INFINITY CONTROLE DE ACESSO":1,"INOVA EMPREENDIMENTOS E PARTICIPACOES":3,"INOVARCAMINHOES":4,"INTEGRACAO AUTO CENTER":3,"INTER MONZA AUTOMOVEIS":5,"INTERATIVA VEICULOS":2,"INTERMEDIAR SOLUCOES AUTOMOTIVAS":1,"INVICTA":5,"INVICTUS AUTOMOVEIS":5,"IR COMERCIO DE VEICULOS":0,"ISIDORO AUTOMOVEIS":1,"ITAIMBE AUTOMOVEIS":0,"ITAU UNIBANCO":0,"ITAVEL MULTIMARCAS":2,"IVAN CHOMA":0,"IZAIAS MAGIEZI MEI":2,"IZAUTO AUTOMOVEIS":3,"IZIQUIEL MACIEL":1,"J ABRANTES COM E AGENCIA DE VEICULOS":5,"J J COMERCIO DE VEICULOS":5,"J L ANDRADE JUNIOR VEICULOS":0,"J L DA ROCHA VEICULOS":1,"J L FIGUEREDO COELHO":0,"J M COMERCIO E LOCACAO DE VEICULOS":1,"J N CAMINHOES":4,"J RAMON ALVES PADILHA":0,"J S M CONSTRUCOES":1,"J P":4,"J CAR VEICULOS":5,"J A DE SOUZA COMERCIO DE VEICULOS":0,"J L M MAQUINAS E EQUIPAMENTOS":1,"J O ALVARENGA VEICULOS":3,"J ORSO":5,"J A MULTIMARCAS":3,"J B Z MOTORS COMERCIO DE VEICULOS":5,"J P COMERCIO DE VEICULOS DE VOTORANTIM":3,"JACARE MOTORS":3,"JACKSON":1,"JARAGUA SOLUCOES":3,"JAU GUINHOS":4,"JAZZ":5,"JC ADMINISTRACAO DE BENS PROPRIOS":6,"JCL TRANSPORTES":4,"JEAN CARLOS PASQUALI":2,"JEAN LUCIO FELIPE DOS REIS":0,"JEAN MOTORS":0,"JEAN VEICULOS":0,"JEFERSON BORAKA":5,"JEFFERSON TRANSPORTES":4,"JEFTE TOLLE GOMES":5,"JET BALBEK VEICULOS":5,"JETA ELEVADORES":3,"JG MOTORS":2,"JH CAMINHOES":4,"JHONATAN DOS SANTOS REVENDA DE VEICULOS":0,"JHONNY VEICULOS":2,"JI FROTAS":5,"JK VEICULOS":6,"JM VEICULOS":0,"JMARQUES REPASSE":1,"JN VEICULOS":3,"JNETO TRANSPORTES E PNEUS":4,"JOAO CARLOS PANTALEAO VEICULOS":5,"JOAO FRANCISCO AUTO VEICULOS":5,"JOAO GUILHERME VEICULOS":4,"JOAO NUMERO 01 DO CHASSI":4,"JOAO PEREIRA DE SIQUEIRA NETO 07264549666":3,"JOAO RAIMUNDO DA SILVA MIRANDA":5,"JOCA VEICULOS":4,"JOHN VEICULOS":0,"JOILSON DE JESUS SANTOS":2,"JOM AUTO SOCORRO":1,"JORJAO AUTOMOVEIS":3,"JOSE ADILSON MOURA VILELA":2,"JOSE CARLOS SILVA DA TRINDADE CALHAS":0,"JOSE CICERO BEZERRA":3,"JOSE DUARTE":1,"JOSE FRANCISCO DE SOUZA":0,"JOSE ROBERTO CESNIK":2,"JOTACAR":6,"JPA COMERCIO DE VEICULOS":0,"JR CONSULTORIA AUTOMOTIVA":3,"JR GALESKI COMERCIO DE VEICULOS":2,"JR SAN COMERCIO DE AUTOMOVEIS":5,"JRM CAMINHOES":4,"JRSM SERVICOS":1,"JSIM VEICULOS":4,"JULE COMERCIO DE AUTOMOVEIS":2,"JULIANA APARECIDA COSTA SARAIVA AUTOMOVEIS":5,"JUNIOR AUTOMOVEIS":0,"K F ASSESSORIA":4,"K PAULINO TRANSPORTES":3,"KAIZEN MULTIMARCAS":0,"KAMFORYOU NEGOCIOS E SERVICOS":1,"KANTAM SUL VEICULOS":0,"KARANGOS MULTIMARCAS":2,"KARRAO MULTIMARCAS":2,"KARRO MULTIMARCAS":2,"KAUMARC COMERCIO DE CAMINHOES":4,"KAVAK TECNOLOGIA E COMERCIO DE VEICULOS":0,"KD AUTOMOVEIS":2,"KICK COMERCIO E LOCACOES":3,"KN MOTORS COMERCIO DE VEICULOS INOVA SIMPLES I S":3,"KRM VEICULOS":2,"KS":1,"KUKA VEICULOS":2,"KURUMA VEICULOS":5,"KZ":1,"L B DO PRADO REPRESENTACAO":0,"L C M SILVA VEICULOS":5,"L J COMERCIO DE VEICULOS":5,"L P SANTANA":5,"L W R GUTIERREZ":0,"L C AUTOMOVEIS":0,"L T ZUN INTERMEDIACOES":1,"L M DE OLIVEIRA MULTIMARCAS":5,"L A MOTORS COMERCIO E INTERMEDIACAO DE VEI":0,"L C ASSESSORIA":5,"L D M COMERCIO DE VEICULOS":2,"L R COMEX IMPORTACAO E EXPORTACAO":3,"LA SENA":1,"LACERDA VEICULOS":0,"LAGE E SCARABELI COMERCIO DE VEICULOS":5,"LAM BOUTIQUE":1,"LATINA LOCACOES E SERVICOS":2,"LAUREN AUTOMOVEIS":3,"LAVSTAR LAVANDERIA E CONFECCAO":1,"LAYLA TEM DE TUDO":2,"LB DANTAS COMERCIO DE VEICULOS":3,"LC":3,"LEANDRO ANTUNES TRANSPORTES":4,"LEANDRO AUGUSTO GONCALVES DE PAULA":2,"LEANDRO DOS SANTOS FAVORETTO NF MOTORS":5,"LEANDRO GOMES DE ALMEIDA":2,"LEANDRO OLIVEIRA FRANCISCO":1,"LEAUTO MILANO FIAT":3,"LEGATUM HOLDING":1,"LELAUTO AUTOMOVEIS COMERCIO DE VEICULOS":3,"LEMAC":6,"LEMOS AUTOMOVEIS":3,"LENZI CAR":2,"LEO CAR MULTIMARCAS":3,"LEONARDO CRUZ DA SILVA":2,"LEONARDO DE MESQUITA GOMES":5,"LEONARDO MAGALHAES CARNEIRO":2,"LF2 MOTORS":1,"LIFE CAR":0,"LIKE MOTORS COMERCIO DE VEICULOS":0,"LL CARROS MULTIMARCAS VEICULOS":0,"LM CAMINHOES":4,"LM DE OLIVEIRA":2,"LM TRANSPORTES INTERESTADUAIS SERVICOS":5,"LM VEICULOS":3,"LMP VEICULOS AUTOMOTORES":0,"LOBCAR":3,"LOCADORA TRIANGULO":4,"LOCAMEGA LOCADORA DE VEICULOS":5,"LOGAN MULTIMODAL TRANSPORTES E SERVICOS":3,"LOGICAR COMERCIO DE VEICULOS":1,"LONGHINI E BRAGA":1,"LOOSER SERVICOS TRANSPORTE E LOCACOES":1,"LORD":4,"LORDCAR MULTIMARCAS":3,"LOUBACH VEICULOS":2,"LSOUZA EMPREENDIMENTOS":5,"COMERCIO DE AUTOMOVEIS":0,"LTCAR":2,"LUANA CEZIMBRA DA SILVA":5,"LUCAS":4,"LUCAS DE OLIVEIRA PIRES":5,"LUCAS DOS SANTOS CUNHA":3,"LUCAS MEIRELLES DA SILVA":2,"LUCAS PERUSSI SUYAMA":2,"LUCCAR AUTOCENTER":2,"LUCI CAR COMERCIO DE AUTOMOVEIS":1,"LUCIANO BARBIN":2,"LUCIANO SANCHES":1,"LUCIANO SILVANO FERNANDES":2,"LUCIANO VITORIO CODOGNO ASSESSORIA":1,"LUNGATTO VEICULOS":0,"LUPE COMERCIO DE VEICULOS PESADOS":4,"LUX CAR":3,"LV VEICULOS":1,"M B GOMES":1,"M F AUTO CAR":3,"M M COMERCIO":3,"M M TRANSPORTE E LOGISTICA":6,"M A G REVENDA DE VEICULOS LOCACAO E SERVICOS":5,"M M CAMINHOES E CARRETAS":4,"M MOURA VEICULOS":2,"M V EMPREENDIMENTOS":4,"M Z VEICULOS":4,"M A DE GODOY VEICULOS":5,"M C DUARTE MAGALHAES AUTOMOVEIS":0,"M M CORREIA COMERCIO":3,"M1MOTOS":1,"M36 COMERCIO DE VEICULOS":2,"M3E COMERCIO E LOCADORA DE VEICULOS":0,"MA DELLA COMERCIO DE AUTOMOVEIS":5,"MACEDO CAR SE":3,"MACHADO VEICULOS":6,"MACORA":3,"MADALE GELATO ARTESANAL":1,"MAESTRI MOTORS":2,"MAGALHA VEICULOS":0,"MAGGI CAMINHOES":6,"MAGGI MOTORS":5,"MAGI VEICULOS":5,"MAGNO E OLIVEIRA VEICULOS":0,"MAICON PERIN CEDRAN VEICULOS":0,"MALABAR COMERCIAL DE VEICULOS":0,"MANIA CAR":3,"MARANATA VEICULOS":3,"MARANATHA MOTORS COMERCIO DE VEICULOS":5,"MARCELO ALEXANDRE DOS REIS":5,"MARCELO NOGUES BICHET":5,"MARCELO VEICULOS":0,"MARCIO ANTONIO NUNES JUNIOR":1,"MARCIO DA SILVA RENHA":1,"MARCIO FURTADO DA SILVA":2,"MARCIO MOTOS":2,"MARCIO PAVAO":3,"MARCO A DE LIMA TRANSPORTES":5,"MARCOS ANDRE ALMEIDA AGUIAR":1,"MARCOS ANDRE L NUNES":0,"MARCOS CIGLIONI JUNIOR AUTOMOVEIS":5,"MARCOS VINICIUS FERREIRA AZEVEDO":5,"MARECHAL MOTORS":1,"MARFISO COMERCIO DE AUTOMOVEIS":0,"MARGON BLACK":4,"MARIA DA CONCEICAO QUEIROZ ALMEIDA":1,"MARIA DE LOURDES MOREIRA DE MELO":0,"MARILENA DO AMARAL":1,"MARIO CELIO CARDOSO VEICULOS":5,"MARIO TONHIM SAMBLAS SM INTERMEDIACOES":1,"MARKA":6,"MARQUES TEIXEIRA VEICULOS":0,"MARTINS LOCACOES E SERVICOS":5,"MARTINS VEICULOS":0,"MARVI INVESTIMENTOS":1,"MASETTI AUTOMOVEIS VEICULOS":1,"MASTER AUTO":2,"MASTER CARS2YOU":0,"MATHEUS CASSIMIRO MONTE FARIA":3,"MATHEUS MORAIS OLIVEIRA":1,"MATHEUS NASCIMENTO MENDES SOLUCOES EM ENGENHARIA":0,"MATUTO VEICULOS":0,"MAULONI CAMINHOES":0,"MAULONI VEICULOS":4,"MAX REPRESENTACOES":0,"MAXTRI SUL LOCACAO DE VEICULOS":5,"MAXXI VEL MULTIMARCAS COMERCIO VAREJISTA":0,"MAZINHO COMERCIO DE VEICULOS":3,"MC VEICULOS":2,"MCAR ATACADO E VAREJO DE VEICULOS":2,"MD MOTOS":0,"MEGA CARROS MULTIMARCAS":1,"MEGA STORE AUTOS E NEGOCIOS COMERCIO DE VE":3,"MEGA VEICULOS":1,"MEGHA VEICULOS":5,"MEGHA VEICULOS SERVICOS TERCEIRIZADOS":5,"MEIA PRAIA REPASSES":3,"MENEGHIM ENCOMENDAS EXPRESS":6,"MENEZES COMERCIO DE VEICULOS":6,"MERCAUTO VEICULOS":1,"MF CAMINHOES":4,"MF VEICULOS":1,"MFC VEICULOS":1,"MG IMPORTS":0,"MIALLI VEICULOS":0,"MIL MOTOS":0,"MINAS GERAIS AUTOMOVEIS":3,"MIX VEICULOS BARRETOS":2,"MIXCAR COMERCIO E LOCACAO DE VEICULOS EIRE":3,"MK SUPRITECH SUPRITECH SUPRIMENTOS TECNICOS":1,"ML AUTOS":5,"MM LOCACOES VEICULARES":1,"MMV MULTIMARCAS VEICULOS":1,"MOISES SANTA ROSA":0,"MOKI MOTORS":5,"MONACO DIESEL":6,"MONTAN VEICULOS":1,"MONTINI VEICULOS MONTINI E HUBAIDE COMERCIO DE VEICULOS":1,"MONTK VEICULOS":4,"MOOVE VEICULOS":5,"MOOVING MOTORS COMERCIO DE VEICULOS":0,"MOVCAR COMERCIO":0,"MOZART COMERCIO DE VEICULOS":5,"MPC EMPREENDIMENTOS":1,"MQUATTRO VEICULOS":5,"MR WOOD":2,"MRC COMERCIO DE VEICULOS":5,"MS PECAS E LOCACAO DE AUTOMOVEIS":3,"MS SEMINOVOS COMERCIO DE VEICULOS":3,"MULT CAR VEICULOS":3,"MULTICAR COMERCIO DE VEICULOS":0,"MUNDIAL AUTOMOVEIS":3,"MUNDIAL COUROS":4,"MUNDIAL VEICULOS":2,"MUNDIM VEICULOS":5,"MUNDO DOS CAMINHOES":4,"MV VEICULOS":1,"MW COMERCIO DE VEICULOS":2,"MW MOTORS":5,"MZ":1,"NAVES VEICULOS":5,"NAZARIO AUTO CAR 2":2,"NBX MULTIMARCAS E SERVICOS":3,"NEGOCIOS COM E INTERMEDIACAO":3,"NEI MOTOS NEI VEICULOS":1,"NELIO LOPES VEICULOS":2,"NERES SERVICOS TERCEIRIZADOS":1,"NETO VEICULOS BURITAMA":5,"NEW CAR VEICULOS":1,"NEW CONCEPT":0,"NICAM COMERCIO DE CAMINHOES E CARRETAS":0,"NICK COMERCIO DE VEICULOS":2,"NICK MULTIMARCAS VEICULOS":3,"NIL COMERCIO DE VEICULOS":5,"NILMAR ROCHA":2,"NILSON CAMINHOES":4,"NILSON TUR":4,"NILTON FABIO DE SOUZA":2,"NISA MULTIMARCAS":3,"NKA ENGENHARIA":3,"NO RISK":2,"NOBRE CARGO TRANSPORTES":4,"NOGUEIRA E REIS COMERCIO DE VEICULOS":2,"NOLLA FERAAZ":2,"NORDESTE VEICULOS":2,"NORONHA CAR VEICULOS":2,"NORONHA COMERCIO DE VEICULOS":5,"NOSSO POSTO":6,"NOTA 10 MULTIMARCAS":0,"NOVA ALIANCA VEICULOS":3,"NOVA HD LOCADORA DE VEICULOS":1,"NOVA JK VEICULOS":4,"NOVA PILAR AUTOMOVEIS":0,"NOVO MILENIUM COMERCIO DE LIVROS":2,"NOVO MUNDO CAMS E EQUIP RODOVIARIOS":6,"NR GUINDASTES NORDESTE":2,"NSA AUTOMOVEIS":5,"NUNES SANTANA COMERCIO DE AUTOMOVEIS":2,"O F I C A R":1,"OESTE EXPRESSO":6,"OFERTA COMERCIO E LOCACOES":1,"OFERTA EMPREENDIMENTOS":1,"OFICINA NACIONAL SERVICOS E MANUTENCAO":0,"OHARA NAGATA VEICULOS E TRANSPORTE":3,"OI VEICULOS":5,"OLIVEIRA VITULLI VEICULOS":5,"OLIVEIRA COMERCIO DE VEICULOS":0,"OLIVEIRA E CASTRO":5,"OLIVEIRA E GONCALVES":5,"OLIVEIRAS CAR AUTOMOVEIS":5,"OLIVER VEICULOS":5,"OMEGA VEICULOS":2,"ONE VEICULOS":0,"ONTAKE VEICULOS":0,"OPEN VEICULOS":0,"ORA PESADOS":4,"OSVALDO VEICULOS":3,"OTICA MAIS VISAO":0,"OTIMA LOCACOES E SERVICOS":0,"OURO VERDE REVENDA":0,"OUTLET DO CARRO ITAJUBA":0,"OUTLET NETCARROS":5,"OVERALL MOTORS":1,"P L CONSTRUCOES E SERVICOS":1,"PALERMO VEICULOS":5,"PALMAS REPASSES":5,"PAPAPIZZA LANCHES E ROTISSERIE":5,"PARCERIA NETCARROS":5,"PARIS VEICULOS":2,"PASCHOALS":2,"PASKE IMPORTS MULTIMARCAS":1,"PASSOS VEICULOS":3,"PAULO AUTOMOVEIS":2,"PAULO PRUDENCIO ALENCAR AUTOMOVEIS":2,"PAULO ROGERIO LIMIERI AUTOMOVEIS":1,"PAULO VICTOR CARDOSO PEREIRA":3,"PAYCOIN":1,"PB HOTEL E LOCADORA":3,"PECCI COMERCIO DE VEICULOS":0,"PEDRINHOMOTORS":1,"PEDRO HENRIQUE ARAUJO DA SILVA":0,"PEREGRINO CAMINHOES":4,"PEROLA COMERCIO DE VEICULOS":5,"PETERNELLI CAMINHOES":6,"PHD AUTOMOVEIS":3,"PIRACICABA VEICULOS":3,"PIRACICABA VEICULOS UNIDADE RIBAS DO RIO PARDO MS":3,"PLANETA VEICULOS":2,"PLATINA MULTIMARCAS":2,"POINT DO AUTOMOVEL COMERCIO":0,"POLO NORTE TRANSPORTES":6,"PONTO CERTO VEICULOS":2,"PONTO DA CESTA":3,"PONTO NORTE MULTIMARCAS COMERCIO DE VEICULOS":0,"PONTUAL SEMINOVOS":1,"PORANGABA VEICULOS":2,"PORFIRIO CAMIINHOES":4,"PORTAL VEICULOS":2,"PORTAL VEICULOS SEMINOVOS":1,"PORTO CAMINHOES":4,"PORTO SEGURO LOCADORA DE VEICULO":5,"PORTO SEGURO VEICULOS":0,"POSSOLI MULTIMARCAS":4,"POSTO SIMON":4,"PRADO FERRAZ COMERCIO DE VEICULOS":1,"PRAINHA MOTORS":5,"PRAVIDA":1,"PREMIER CAR COMERCIO DE VEICULOS":5,"PREMIUM COMERCIO DE VEICULOS":3,"PREMIUM PNEUS":1,"PREMIUM REPASSE":2,"PRESENCE VEICULOS COMERCIO DE VEICULOS":0,"PRESIDENTE VEICULOS":2,"PRESTIGE CAR":1,"PRIME":0,"PRIME AUTOS":1,"PRIME CAMINHOES":4,"PRIME CAR":0,"PRIME LOCADORA DE VEICULOS":6,"PRIME SEMI NOVOS VEICULOS":2,"PRIME TRUCK S CAMINHOES E PRESTACAO DE SERVICO":2,"PRIMOS CAMINHOES":4,"PRIMOS CAR MULTIMARCAS":1,"PRINCE MOTORS":1,"PRISCILA MARIA FERREIRA MOURA":3,"PROCAR ARAXA COMERCIO DE VEICULOS":0,"PROENCA COMERCIO DE VEICULOS":0,"PROMOSEG ADMINISTRADORA E CORRETORA DE SEGURO":5,"PROSPERECAR":0,"PROSPERECAR SERVICOS TERCEIRIZADOS":4,"PRS COMERCIO DE VEICULOS":1,"PRUDENCIO VEICULOS":3,"PURO AUTOS":6,"PUZIA E MATOS COMERCIO DE VEICULOS":2,"PVEICULOS":3,"QMV COMERCIO ELETRONICO":0,"QUARTA PARADA CAMINHOES":4,"QUARTO EIXO CAMINHOES":4,"QUEIROZ VEICULOS":1,"QUEST MULTIMARCAS":5,"QUINTAL DOS CAMINHOES":6,"R M CAMINHOES":4,"R DE J SILVA VEICULOS":1,"R E M VEICULOS":1,"R GARAGE MULTIMARCAS":5,"R M CAR":3,"R N AUTOMOVEIS":6,"R R NEGOCIOS SERVICOS":0,"R R VEICULOS":3,"R 29 VEICULOS":4,"R D GIUBILATO":5,"R DE OLIVEIRA FILHO":1,"R FERNANDES INTERMEDIACOES REPRESENTACOES":5,"R R REPASSE E COMERCIO DE VEICULOS":3,"R2 AUTOMOVEIS CONCEITO COMERCIO E SERVICOS":0,"R2M MULTIMARCAS":0,"RAC VEICULOS":0,"RADAR COMERCIO DE VEICULOS":2,"RADAR VEICULOS":2,"RAFAEL DE ALCANTARA LIMA":0,"RAFAEL JOSE LOURENCON AUTOMOVEIS":2,"RAFAEL LUCAS LEAO TR REPASSE":3,"RAFAEL PINHEIRO":2,"RAFAH EMPORIO DA CARNE":2,"RAFINHAS SERVICOS":0,"RAMOS GAS":4,"RAMOS MULTIMARCAS":2,"RAUL LOURENCO TERCEIRO":0,"RAVI CAR":3,"RBMOTORS E INVESTIMENTOS":1,"RBP VEICULOS":5,"RC LOCACAO DE VEICULOS":5,"RD AUTOS":3,"RD COMERCIO DE VEICULOS":5,"RE9 NEGOCIOS":1,"REAL CAMINHOES":4,"REALIZA SEMINOVOS":5,"REALIZA VEICULOS":2,"REATTI VEICULOS":2,"REBOCKS COMERCIO DE CAMINHOES E CARRETAS":6,"REBRAUT":5,"RECICLAZ":2,"RED CAR VEICULOS":6,"REDE REPASSE COMERCIO DE AUTOMOVEIS":5,"REDE SAO MARCOS":4,"REGINALDO VEICULOS":0,"REI DO GOLE":5,"REI DOS AUTOMOVEIS REI CAR":1,"REINALDO GUIMARAES":2,"REIS":1,"REISECAR COMERCIO DE VEICULOS E PECAS":3,"RELVA VEICULOS":3,"REMO TOMASI NETO":0,"RENALDY":1,"RENAN RENT A CAR":0,"RENAN VEICULOS":1,"RENATO ANDERSON FRAZAO":1,"RENATO DORNELES FILHO":1,"RENOVO AUTO":1,"RENTAL COMERCIO DE VEICULOS":5,"RENTALTRUCK":4,"REPASSAMAIS":1,"REPASSE CARROS SR INOVA SIMPLES":2,"REPASSE ITAU":6,"REPECON VEICULOS":5,"RESERV A CAR":1,"RESERV A CAR REVENDA":1,"RESTAURANTE E PETISCARIA BELOTTI":2,"REURY AFONSO DE BARROS":1,"REVITA":2,"RF GROUP":1,"RF REPASSE DE VEICULOS":1,"RH MOTORS":2,"RIBEIRO CAMINHOES":4,"RIBERLOC VEICULOS":2,"RICARDO AUGUSTO FLORENCIO SILVA":5,"RICARDO BRANDAO VEICULOS":3,"RICARDO GONCALVES ROSA":0,"RICARDO LOPES":2,"RIO AZUL COMERCIO DE VEICULOS":2,"RIO DOCE COMERCIO DE VEICULOS":5,"RIO PRETO CAMINHOES":4,"RIOPRECAR COM DE VEICULOS":2,"RIVASUL CAMINHOES":6,"RJ MULTIMARCAS":1,"RK COMERCO DE VEICULOS AUTOMOTIVOS E NAUTICOS":4,"RL 46 MOTORS":3,"RM REPASSES":6,"RM VEICULOS":1,"RM VEICULOS E NEGOCIOS":1,"RML VEICULOS":1,"RN MOTORS":5,"ROBERIO JOSE DOS SANTOS":0,"ROBERTO CAMINHOES":0,"ROCAR VEICULOS":2,"ROCHA VEICULOS":5,"ROCK N CAR COMERCIO DE VEICULOS":5,"RODACAR COMERCIO DE VEICULOS":0,"RODERA TRANSPORTES":0,"RODO GAINO TRANSPORTES":4,"RODOBRIZA":6,"RODOLFO BOVOLENTA ADORNO":2,"RODRIGO ALMEIDA DOS REIS":3,"RODRIGO AUTOMOVEIS":2,"RODRIGO MANDRO":5,"RODRIGO MULTIMARCAS":5,"RODRIGUES CAMINHOES":4,"ROGERIO AUGUSTO SARDINH":0,"ROGERIO LIANDRO VEIGA DE OLIVEIRA":5,"ROGERIO MULTIMARCAS":3,"RONDON CAMINHOES":4,"RONILDO GERVAZIO MOREIRA":0,"ROOGER DOS SANTOS BARCELOS":1,"ROSSO":1,"ROTA 101":6,"ROTA 66 BH":5,"ROTA 86 COMERCIO DE VEICULOS":5,"ROTACAR IPATINGA":3,"ROTTA 8":2,"RR MULTIMARCAS COMERCIO DE VEICULOS":0,"RS REPASSE DE VEICULOS":3,"RTL COMERCIO E NEGOCIOS":3,"RUBENS APARECIDO DE SOUZA JUNIOR":1,"RUBENS FARIA MACHADO JUNIOR":1,"RUI DE NORONHA":0,"RVCARS VEICULOS":2,"RX COMERCIO DE VEICULOS":1,"RX VEICULOS":1,"RZ MOTORS COMERCIO DE VEICULOS":1,"RZERO":1,"S D TRANSPORTES E LOCACAO DE MAQUINAS":3,"S S COMERCIO DE VEICULOS":0,"SABRINA MATOS SILVA MAIA":1,"SAGA MOTORS":2,"SAMAMBAIA AUTOMOVEIS":3,"SAMUEL SANTOS MORAES":3,"SANAUTO":1,"SANCARS":2,"SANDRO GUEDES MAIA COMERCIO DE VEICULOS":5,"SANJOANENSE CAMINHOES":4,"SANTA EMILIA CAMINHOES E ONIBUS":6,"SANTACAR COMERCIO DE VEICULOS":0,"SANTANA VICENTE COMERCIO DE VEICULOS":0,"SANTI AUTOMOVEIS":0,"SANTIAGO":4,"SANTIAGO COMERCIO DE VEICULOS":5,"SAO CRISTOVAO CAMINHOES":6,"SAO PEDRO VEICULOS":5,"SARTORI VEICULOS":3,"SB VEICULOS":6,"SC AUTO MULTIMARCAS":6,"SC AVALIACOES E APOIO ADMINISTRATIVO":2,"SCM SANTANA COMERCIO E SERVICOS":1,"SCX MOTORS":2,"SELLECT REPASSE":5,"SENADOR VECULOS":4,"SETELIK FILHOS":6,"SEVEN CAR":1,"SEVEN CARS LOCACAO DE VEICULOS":1,"SEVERO SUSPENSAO":3,"SGL MOTORS":3,"SHOGUN VEICULOS":0,"SICCS CARS":5,"SIGA BEM CAMINHOES":4,"SIGMA CAMINHOES":4,"SILTEX ARTIGOS":2,"SILVA COMERCIO DE VEICULOS":3,"SILVERTHAL TRANSPORTES DE CARGAS E LOGISTICA":4,"SILVESTRE VEICULOS":2,"SILVIA APARECIDA MARTINS DA SILVA":3,"SIMAR JOSE DE FARIA 04533057683":4,"SIQUEIRA CAMINHOES":4,"SIQUEIRA E SILVA CENTRO AUTOMOTIVO":3,"SIX COMERCIAL DE MODA":3,"SKINA VEICULOS":5,"SOAR COMERCIO DE VEICULOS":5,"SORDI MULTIMARCAS":3,"SOUZA CAMINHOES":4,"SOUZA VEICULOS":1,"SOUZAUTOS":0,"SOVEL":3,"SP AUTOS":1,"SP FROTAS RENT A CAR":1,"SPEED RD MOTORS":2,"SR AGILIDADE CONSULTORIA":5,"SRV AUTOMARCAS":1,"STAR MOTORS":3,"STAR VEICULOS":2,"STEN TRANSPORTES":4,"STILLO AUTOMOVEIS":0,"STILLO LOCADORA DE VEICULOS":5,"STRATA MOTORS":5,"SUDESTE VEICULOS":1,"SULLATO SEMINOVOS VEICULOS":0,"SULLATO CHERY":5,"SUNDFELD VEICULOS":4,"SUPER AUTO MULTIMARCAS":2,"SO IVECO EURO":4,"T CAR AUTO REPASSE":2,"T DA S T N RODRIGUES":3,"T MENEZES JESUS VEICULOS":5,"T P MARTINS CONSULTORIA":5,"T S R 7 MILHAS MULTIMARCAS":2,"TADEULOGISTICS":1,"TAINA DE ANDRADES LAMEIRAO":3,"TALISMA VEICULOS":4,"TALITA RODRIGUES DOMINGOS":0,"TAMBORE MOTORS":3,"TAMIRIS SOUSA VIEIRA":0,"TCV TRANSPORTE ROD DE CARGAS":0,"TECH EDUCATION HUB":3,"TEIXEIRA AUTOMOVEIS":3,"TESTE ASSINATURA":5,"TESTE CARS2YOU":0,"TESTE CARS2YOU V5":0,"TESTE CONCESSIONARIA A":3,"TESTE CONCESSIONARIA C":5,"TESTE CONCESSIONARIA D":0,"TETI CAR":6,"TH":5,"TH AUTOREPASSE":2,"THAMIRIS CARVALHO DE CAMPOS LOPES":2,"THE KINGDOM OF GOD MOTORS":0,"THIAGO VEICULOS":3,"TI TECH SOLUCOES EM TECNOLOGIA":1,"TIAGO CARNIEL":2,"TIAGO VALENTE VEICULOS":5,"TIETE VEICULOS":6,"TIM COMERCIO DE CARRETAS":4,"TONELLO VEICULOS":3,"TONINHO REPRESENTACOES":1,"TONY TRANSPORTES":1,"TOP DRIVE SERVICOS DE VEICULOS AUTOMOTORES":5,"TOP USADAO AUTO PECAS":2,"TOP VEICULOS":5,"TOPCAR":1,"TORRES VIANA SORVETE ARTESANAL":1,"TORTATO E TORTATO TRANSPORTES":4,"TOTAL ALUGUEL DE VEICULOS":1,"TOTALFLEX COMERCIO DE VEICULOS":3,"TOTO AUTOMOVEIS":0,"TOYOPABRA VEICULOS E PECAS":0,"TR IALURY":4,"TR NEGRELLI":4,"TRACTZ VEICULOS":2,"TRADICAO AUTOS":0,"TRANS PONTUAL":4,"TRANSPORTADORA ANGATUBA":6,"TRANSPORTADORA CAFELANDIA":4,"TRANSPORTES LV DACAMPO":3,"TREVISAN COMERCIO E LOGISTICA":4,"TROCA FROTA":4,"TROPICAL SALINEIRA":4,"TROPICAL VEICULOS":0,"TRUCK COMERCIO E TRANSPORTE DE CAMINHOES":6,"TRUCK SERVICE":6,"TRUCKECIA":6,"TRUCKS":4,"TRUKAO CAMINHOES":6,"TSM VEICULOS":1,"TUANE SILVA DE FREITAS":2,"TUCA VEICULOS":5,"TUTTO VEICULOS":0,"UDI FAST CAR VEICULOS E CONSTRUCOES":5,"UNIAO CAMINHOES":4,"UNIAO VEICULOS DO EDEN":4,"URV MECANICA E ACESSORIOS AUTOMOTIVOS":6,"V M LOCADORA":0,"V C PASCOALATO":2,"V F CANTOLINI":6,"V MAIS COMERCIO DE VEICULOS":3,"V HADAN LEITE ANHOLETO AUTOMOVEIS":3,"V R BRASIL CONSTRUCAO E CONSERVACAO":0,"V8 AUTOMOVEIS":4,"V8 GARAGE":3,"VALDENE APARECIDA PEREIRA DA SILVA":0,"VALDIR DOS SANTOS":2,"VALDIR DOS SANTOS JUNIOR":5,"VALEN COMERCIO DE VEICULOS":1,"VALENTINA VEICULOS":1,"VALGLEISON ANDRADE DOS SANTOS":0,"VALVERDE DISTRIBUIDORA DE VEICULOS":5,"VANESSA FERNANDES MACEDO":1,"VANLEX COMERCIO DE VEICULOS E TRANSPORTES":4,"VARELA REPASSE DE VEICULOS":2,"VASCONCELOS TRANSPORTES":6,"VCAR COMPANY":3,"VEICULOS ALIANCA":5,"VEICULOS AVENIDA DE BARROSO":3,"VEICULOS BATIDOS SUPREMO":3,"VEICULOS GIOVANELI":1,"VELOZ RENT CAR COMERCIO DE VEICULOS":0,"VEMIG AUTOMOVEIS":4,"VENDRAMINI TRANSPORTES":6,"VENTURINI CAMINHOES":1,"VERBO VEICULOS VERBO ADMINISTRADORA":1,"VERONEZI MOTORS":2,"VERSIANI ALUGUEL DE CARROS":1,"VIA BELLA AUTOMARCAS":0,"VIC REPASSES":2,"VIDEIRA REPASSES COMERCIO DE VEICULOS":2,"VIDEIRA REPRESENTACAO E DISTRIBUICAO":0,"VIEIRA INTERMEDIACOES NEGOCIOS":5,"VIEIRA VEICULOS FRUTAL":2,"VIGUI MOTORS":1,"VILAGE AUTOMOVEIS":0,"VILANOVA E MACEDO SEMINOVOS":1,"VIMARA AUTOMOVEIS":3,"VINEX VISTORIA VEICULAR":3,"VINICAR VEICULOS":2,"VIP 8 VEICULOS":3,"VIP BUS":6,"VIP CAR":1,"VIP CAR FREGUESIA":3,"VIPCAR VEICULOS E REPASSE RPSS VEICULOS":1,"VIRTUS MULTIMARCAS":2,"VISION COMERCIO DE VEICULOS":3,"VISION VEICULOS":0,"VISAO MULTIMARCAS":3,"VITERI COMERCIO DE VEICULOS":0,"VITORIA SPILLERE DOS SANTOS":0,"VITORIA VEICULOS":4,"VITORIOSO VEICULOS":1,"VK AUTOMOVEIS":1,"VL SUL MULTIMARCAS":3,"VM AUTOMOVEIS":3,"VM TRANSPORTES":4,"VMAR MULTIMARCAS":3,"VNS LOCACOES":5,"VOLTTERLI":3,"VRB":2,"VREPASSES COMERCIO":3,"VS AMARO VEICULOS":4,"VS TRANSPORTES":4,"W A PEREIRA":5,"W G MOTORS":0,"W G VEICULOS E DISTRIBUIDORA DE PNEUS":5,"W L MULTIMARCAS":2,"WA BOX":3,"WA ELETRO":5,"WAGNER ZAMPIERI SILVA INTERMEDICAO DE NEGOCIOS":3,"WAGUINEY TURISMO":6,"WASHINGTON LUIS BOTELHO SOUZA 56327528520":3,"WASHINGTON LUIS GOMES":2,"WB COMERCIO DE AUTOMOVEIS":2,"WB VEICULOS":1,"WC VEICULOS":1,"WEB CAR":2,"WELLINGTON PALACIO DA SILVA":5,"WEMACASE MATERIAIS DE CONSTRUCAO":6,"WENDELL VEICULOS":1,"WEPAL AUTOMOVEIS":6,"WEST TRUCK GERSON":4,"WGY COMERCIO DE VEICULOS":0,"WILLIAM MATERIAIS PARA CONSTRUCAO":4,"WILLIAN DOS SANTOS MARTINS COMERCIO LOCACAO E":2,"WINTER VEICULOS":0,"WL COMERCIO DE VEICULOS":1,"WLSP LOG":4,"WN VEICULOS":1,"WOLNEY RODRIGUES GOMES FILHO":2,"WPJ INVESTIMENTOS":3,"WS VEICULOS AUTOMOTORES E SERVICOS":2,"WW PADUA VEICULOS E PECAS":5,"X CAR VEICULOS":1,"XAVIER AUTOMOVEIS COMERCIO DE VEICULOS":5,"XAVIER INTERMEDIACOES":2,"XMOTORS MULTIMARCAS XMOTORS MULTIMARCAS":1,"YAGO RICARDO SANTOS ARAUJO":1,"YAHWEH VEICULOS":0,"ZAPCAR COMERCIO DE VEICULOS":0,"ZCAR VEICULOS":5,"ZS AUTOS FILIAL":0,"ZUPT CAR":0}};
/* CARTEIRAS:FIM */

const SEM_CARTEIRA = 'Não Distribuído';

/* ══ A CARTEIRA AO VIVO, E POR QUE O LITERAL CONTINUA AQUI ═══════════════
   Desde 21/09 a planilha e lida a cada run pelos nos `Baixar Carteira` e
   `Ler Carteira`. Ela muda toda semana, e o literal embutido envelhecia em
   silencio: consultor que trocou de carteira seguia respondendo pela loja
   antiga, e a tela mostrava o nome errado com a mesma confianca do certo.

   O literal NAO saiu. Ele e a reserva, e a escolha entre os dois e
   declarada em `resumo.carteira.origem`, que aparece no glossario da
   pagina. As duas situacoes abaixo dariam telas identicas se a origem nao
   fosse publicada, e elas nao sao a mesma coisa:

     - "estas 44 lojas nao estao na planilha"  (dado)
     - "a planilha nao respondeu e estou com a de 4 dias atras"  (defeito)

   ── O QUE FAZ A LEITURA SER RECUSADA ───────────────────────────────────
   Recusar e cair na reserva, nunca publicar carteira pela metade:

     1. o no nao existe, nao rodou, ou devolveu item de erro (403, arquivo
        movido, credencial revogada);
     2. faltam as colunas `CNPJ` ou `Consultor Responsavel` -- planilha
        reorganizada;
     3. sobrou linha sem consultor -- edicao pela metade;
     4. vieram MENOS CNPJ do que o literal ja tem. Esta e a guarda contra
        truncamento, que e o modo de falha mais perigoso: a planilha abre,
        as colunas estao certas, e simplesmente sumiu gente. Carteira
        truncada e pior que carteira velha, porque a velha pelo menos esta
        inteira.

   O numero 4 tem um efeito colateral aceito de propósito: se a carteira
   ENCOLHER de verdade -- comercial cortou clientes --, a leitura passa a
   ser recusada ate alguem regenerar o literal. Prefiro esse incomodo a
   aceitar silenciosamente uma planilha pela metade. */

/* ══ A CARTEIRA VEM PRONTA, DE OUTRO WORKFLOW ═══════════════════════════
   Desde 21/09 quem captura e trata a planilha e o workflow
   `Carteira Comercial` (ksZI8cqSbexqLOre), que roda todo dia as 6h e
   publica `Radar de Estoque/_dados/carteira-comercial.json`.

   Aqui so se LE esse arquivo. Nao ha xlsx, nao ha aba, nao ha normalizacao
   de nome nem regra de ambiguidade -- tudo isso mora la, onde falha sem
   derrubar relatorio nenhum.

   ── POR QUE O LITERAL CONTINUA EMBUTIDO ────────────────────────────────
   Ele e a reserva. Se o arquivo nao vier, o relatorio sai com a carteira
   do dia da injecao e DIZ isso. Sem essa distincao publicada, duas coisas
   muito diferentes dariam a mesma tela:

     - "estas 44 lojas nao estao na carteira"     (dado)
     - "o arquivo nao respondeu, estou com a velha"  (defeito)

   ── A IDADE E O NOVO MODO DE FALHA SILENCIOSO ──────────────────────────
   Com a captura separada, o arquivo pode ficar parado parecendo saudavel:
   se o agendador morrer, o JSON continua la, valido, envelhecendo. Entao
   a idade e calculada e publicada, e acima de VELHA_DIAS ela entra na
   origem em letras gordas. NAO recusa -- carteira de dez dias ainda e
   melhor que nenhuma. Mas tem que estar escrito. */

const VELHA_DIAS = 7;
/* o fuso em que o produtor escreve `gerado_em` — so serve pro caminho de
   reserva, quando o arquivo e anterior ao `gerado_em_utc` */
const FUSO_CARTEIRA_MIN = -180;

function carteiraViva() {
  var bruto;
  try {
    var itens = $('Baixar Carteira').all();
    bruto = itens && itens.length ? itens[0].json : null;
  } catch (e) {
    return { erro: 'o nó Baixar Carteira não existe ou não rodou' };
  }
  if (!bruto) return { erro: 'o Baixar Carteira não devolveu nada' };

  /* o item de erro do HTTP chega como {error: ...}: dizer o texto dele aqui
     poupa abrir a execucao pra descobrir que foi 403 ou 404. */
  if (bruto.error !== undefined) {
    var msg = bruto.error;
    if (msg && typeof msg === 'object') msg = msg.message || JSON.stringify(msg);
    return { erro: 'o arquivo da carteira não veio: ' + String(msg).slice(0, 160) };
  }

  /* forma minima. O `Carteira Comercial` ja se recusa a publicar mapa ruim,
     entao aqui nao se revalida a planilha -- se revalidasse, as duas regras
     poderiam divergir e a discordancia seria invisivel. Confere-se so que
     isto E um mapa, e nao outra coisa que apareceu naquele caminho. */
  if (!bruto.consultores || !bruto.consultores.length || !bruto.cnpj) {
    return { erro: 'o arquivo não tem forma de carteira (consultores/cnpj ausentes)' };
  }
  var qt = Object.keys(bruto.cnpj).length;
  if (!qt) return { erro: 'a carteira veio sem nenhum CNPJ' };

  /* idade, em dias, contada do INSTANTE e nao do texto bonito.

     `gerado_em` e hora de Brasilia sem fuso declarado, e `Date.parse` le
     string assim como hora LOCAL de quem le. Como o n8n roda em UTC, a
     carteira parecia 3 horas mais nova do que e -- medido em 21/09, com
     uma de 12 dias sendo contada como 11. Por isso o produtor publica
     `gerado_em_utc`, e e ele que vale aqui.

     O caminho antigo fica como reserva, com o desconto do fuso aplicado a
     mao: arquivo publicado antes desta correcao ainda precisa render
     idade, e render a idade CERTA. */
  var idade = null;
  var t = NaN;
  if (bruto.gerado_em_utc) {
    t = Date.parse(String(bruto.gerado_em_utc));
  } else if (bruto.gerado_em) {
    t = Date.parse(String(bruto.gerado_em).replace(' ', 'T'));
    if (!isNaN(t)) t = t - FUSO_CARTEIRA_MIN * 60000;
  }
  if (!isNaN(t)) idade = Math.floor((Date.now() - t) / 86400000);

  return {
    mapa: {
      gerado_em: bruto.gerado_em || null,
      origem: 'carteira-comercial.json (' + qt + ' CNPJ' +
        (idade === null ? '' : ', ' + idade + ' dia(s)') + ')',
      consultores: bruto.consultores,
      cnpj: bruto.cnpj,
      nome: bruto.nome || {}
    },
    idade: idade
  };
}

const CART_TENTATIVA = carteiraViva();
const CARTEIRA = CART_TENTATIVA.mapa || CARTEIRAS;
const CARTEIRA_VELHA = CART_TENTATIVA.idade !== null &&
  CART_TENTATIVA.idade !== undefined && CART_TENTATIVA.idade > VELHA_DIAS;
const CARTEIRA_ORIGEM = CART_TENTATIVA.mapa
  ? CART_TENTATIVA.mapa.origem + (CARTEIRA_VELHA
      ? ' — ATENÇÃO: parada há ' + CART_TENTATIVA.idade + ' dias, o agendador pode ter morrido'
      : '')
  : (CARTEIRAS.origem || 'literal embutido') + ' [reserva: ' + CART_TENTATIVA.erro + ']';

/* conta por onde cada loja casou — sem isso, a diferenca entre "a planilha
   nao tem essa loja" e "o `Montar Fase 2` nao foi transcrito e nao veio
   CNPJ nenhum" fica invisivel, e as duas dao a mesma tela. */
const carteiraVia = { cnpj: 0, nome: 0, nenhum: 0, sem_cnpj_no_banco: 0 };

function responsavelDe(cnpjBruto, nomeLoja) {
  const cnpj = String(cnpjBruto || '').replace(/[^0-9]/g, '');
  if (!cnpj) carteiraVia.sem_cnpj_no_banco++;
  if (cnpj && CARTEIRA.cnpj[cnpj] !== undefined) {
    carteiraVia.cnpj++;
    return { nome: CARTEIRA.consultores[CARTEIRA.cnpj[cnpj]], via: 'cnpj' };
  }
  const n = normNome(nomeLoja);
  if (n && CARTEIRA.nome[n] !== undefined) {
    carteiraVia.nome++;
    return { nome: CARTEIRA.consultores[CARTEIRA.nome[n]], via: 'nome' };
  }
  carteiraVia.nenhum++;
  return { nome: SEM_CARTEIRA, via: null };
}

const lojasTodas = (dados.q_lojas || []).map((s) => {
  const k = String(s.shop_id);
  const of = iOf[k] || {};
  const pe = iPe[k] || {};
  const mo = iMo[k] || {};
  const ca = iCa[k] || {};
  const qtOfertas = num(of.qt_ofertas);
  /* compras: ofertas vencedoras em venda, marcadas na propria q_ofertas */
  const qtCompras = num(of.qt_compras) || 0;
  const vlCompras = num(of.vl_compras) || 0;
  const pct = (n) => (qtOfertas && n ? Number(n) / qtOfertas : 0);
  const precoMedio = num(pe.preco_medio);
  const precoDesvio = num(pe.preco_desvio);
  const idadeMedia = num(pe.idade_media);
  const idadeDesvio = num(pe.idade_desvio);
  const kmMedio = num(pe.km_medio);
  const kmDesvio = num(pe.km_desvio);
  const qtVeiculos = num(pe.qt_veiculos);

  /* os cinco campos de 11/09. Contato e cluster nao tem indice proprio
     desde 23/09 -- vem direto de `s`, a linha de q_lojas (que os absorveu
     de q_contato/q_cluster). */
  const ul = iUl[k] || {};
  const base = num(ul.ofertas_base);
  const fatia = (n) => (base ? Math.round((num(n) / base) * 1000) / 10 : null);
  const cid = clusterDe(s.ult_oferta, s.ult_acesso);

  /* moda de laudo da loja: o balde com mais ofertas, e o peso e a fatia
     dele. Mesma forma de modelo e categoria -- loja que concentra 70% das
     ofertas em carro aprovado faz o indicador pesar; loja que compra de
     tudo tem peso baixo e o indicador deixa de mandar. */
  let laudoModa = null;
  let laudoN = 0;
  if (base) {
    const balde = {
      aprovado: num(ul.laudo_aprovado), apontamento: num(ul.laudo_apontamento),
      reprovado: num(ul.laudo_reprovado), nao_informado: num(ul.laudo_nao_informado),
      vazio: num(ul.laudo_vazio), ausente: num(ul.laudo_ausente)
    };
    /* empate desempatado pela ORDEM de LAUDO_CHAVES, que e fixa -- assim a
       mesma loja da o mesmo resultado entre dois runs. Mesmo motivo do
       MIN(item_id) na moda de modelo. */
    for (let i = 0; i < LAUDO_CHAVES.length; i++) {
      const k = LAUDO_CHAVES[i];
      if ((balde[k] || 0) > laudoN) { laudoN = balde[k]; laudoModa = k; }
    }
  }

  const resp = responsavelDe(s.cnpj, s.loja);

  return {
    loja_id: num(s.shop_id), loja: s.loja,
    /* o CNPJ e chave de cruzamento, nao dado de tela: ele nao vai pro array
       publicado la embaixo. O HTML sobe pro SharePoint e nao precisa dele. */
    responsavel: resp.nome,
    responsavel_via: resp.via,
    whitelabel_id: num(s.whitelabel_id),
    whitelabel: s.whitelabel || ('whitelabel #' + s.whitelabel_id),
    /* uso interno da trava: nao entra no array publicado (lista explicita) */
    grupos: lojaGr[k] || {},
    uf: s.uf || 'Não identificada',
    qt_ofertas: qtOfertas, qt_veiculos: qtVeiculos,
    qt_compras: qtCompras, vl_compras: vlCompras,
    preco_medio: precoMedio, preco_desvio: precoDesvio,
    idade_media: idadeMedia, idade_desvio: idadeDesvio,
    km_medio: kmMedio, km_desvio: kmDesvio,
    modelo_id: num(mo.item_id), modelo: mo.nome || null, pct_modelo: pct(mo.n),
    categoria_id: num(ca.item_id), categoria: ca.nome || null, pct_categoria: pct(ca.n),
    p_preco: pesoNum(precoMedio, precoDesvio),
    p_idade: pesoNum(idadeMedia, idadeDesvio),
    p_km: pesoNum(kmMedio, kmDesvio),
    confianca: Math.min(1, (qtVeiculos || 0) / CONFIANCA_MIN),
    amostra_baixa: (qtVeiculos || 0) < CONFIANCA_MIN,

    /* 1. desagio medio contra a FIPE do anuncio, ja com o corte de outlier
       aplicado no SQL. `desagio_n` diz sobre quantos veiculos a media foi
       feita -- media de 3 carros e media de 300 nao valem a mesma coisa. */
    desagio: num(pe.desagio_medio),
    desagio_desvio: num(pe.desagio_desvio),
    desagio_n: num(pe.desagio_n),
    /* peso do desagio: o mesmo inverso do CV de preco, idade e km. Loja que
       compra sempre 30% abaixo da FIPE e previsivel; loja erratica tem CV
       alto e o peso cai sozinho. */
    p_desagio: pesoNum(num(pe.desagio_medio), num(pe.desagio_desvio)),
    /* laudo como indicador qualitativo, igual a modelo e categoria */
    laudo_moda: laudoModa,
    laudo_moda_nome: laudoModa ? LAUDO_NOME[laudoModa] : null,
    pct_laudo: base ? (laudoN / base) : 0,
    /* peso da UF: a fatia de ofertas que a loja faz dentro do proprio
       estado. Loja que compra 90% na praca prioriza forte; loja que compra
       20% e quase indiferente a UF. */
    p_uf: base ? (num(ul.ofertas_mesma_uf) / base) : 0,
    /* 2. quanto a loja oferta dentro da propria praca */
    pct_mesma_uf: fatia(ul.ofertas_mesma_uf),
    /* 3. laudo: seis categorias, e `ausente` nao e `nao_informado` */
    laudo: base ? {
      ausente: fatia(ul.laudo_ausente),
      aprovado: fatia(ul.laudo_aprovado),
      apontamento: fatia(ul.laudo_apontamento),
      reprovado: fatia(ul.laudo_reprovado),
      nao_informado: fatia(ul.laudo_nao_informado),
      vazio: fatia(ul.laudo_vazio)
    } : null,
    /* 4. contato. PII: isto sai no HTML e o HTML sobe pro SharePoint. */
    email: s.email || null,
    qt_emails: num(s.qt_emails),
    tel_comercial: s.tel_comercial || null,
    whatsapp: s.whatsapp || null,
    tel_privativo: s.tel_privativo || null,
    /* 5. faixa de recencia, id e nome resolvidos aqui para a tela so exibir */
    cluster: cid,
    cluster_nome: CLUSTERS[cid].nome,
    ult_oferta: s.ult_oferta || null,
    ult_acesso: s.ult_acesso || null
  };
}).filter((l) => l.qt_veiculos);

/* ── veículos ──────── */
const STATUS_NOME = {
  1: 'Ativo', 2: 'Aguardando Pagamento', 3: 'Aguardando Confirmacao de Pagamento',
  7: 'Vendido', 8: 'Suspenso', 9: 'Em Analise Comprador', 10: 'Cancelado',
  11: 'Sem Ofertas', 13: 'Em Analise Vendedor', 14: 'Vendedor Rejeitou',
  15: 'Comprador Rejeitou', 18: 'Venda Cancelada'
};

/* a chave e o VEICULO, nao a negociacao: o mesmo carro reaparece em
   eventos diferentes e o SQL ja colapsa por MAX(an.id). Refazer aqui e
   barato e transforma uma regressao silenciosa em falha visivel. */
const vistos = {};
let dupVeic = 0;
const ANO = new Date().getFullYear();
const veiculos = [];

/* desagio do veiculo, com o MESMO corte que a fase 2 aplica no das lojas.
   Fora da faixa devolve null em vez de um numero absurdo: o dado cru chega
   a -1.586%, e um par comparado contra isso produziria aderencia sem
   sentido em vez de nenhuma. */
function desagioDe(valor, fipe) {
  if (valor === null || fipe === null || !fipe || fipe <= 0) return null;
  const d = 100 * (1 - (valor / fipe));
  if (d < DESAGIO_MIN || d > DESAGIO_MAX) return null;
  return Math.round(d * 100) / 100;
}

/* ── o dominio segue o canal do evento (pedido de 2026-09-22) ────────
   O C6 tem vitrine propria: o mesmo anuncio que o Marketplace serve em
   cars2you.com.br, o canal C6 serve em compraveiculos.cars2you.com.br. O
   caminho e identico nos dois -- muda so o host.

   Por ID, nao por nome, pela mesma razao do recorte de canais: renomear um
   whitelabel no banco quebraria um teste por nome em silencio. */
const WL_C6 = [43, 48];
const HOST_PADRAO = 'https://cars2you.com.br';
const HOST_C6 = 'https://compraveiculos.cars2you.com.br';

/* quantos veiculos cairam no caso ambiguo abaixo. Zero em todas as 17
   execucoes que existem em disco (medido em 2026-09-22): nenhum evento da
   janela alveja C6 e um canal nao-C6 ao mesmo tempo. Se um dia alvejar, o
   relatorio DECLARA em vez de escolher calado. */
let linkAmbiguo = 0;

/* {host}/anuncio/veiculo/{marca}/{modelo}/{versao}/{uuid}
   Padrao da reuniao de 25/08, conferido contra os exemplos do Gui. Tudo
   minusculo, encodeURIComponent por trecho (espaco vira %20, nao hifen),
   uuid sem hifens.

   Faltando UM pedaco, devolve null e o relatorio nao mostra botao. Melhor
   sem botao que botao que cai em lugar nenhum. */
function linkAnuncio(marca, modelo, versao, uuid, wls) {
  const t = (x) => String(x == null ? '' : x).trim();
  const partes = [t(marca), t(modelo), t(versao)];
  const id = t(uuid).split('-').join('');
  if (!id || partes.some((p) => !p)) return null;
  return hostDoAnuncio(wls) + '/anuncio/veiculo/' +
    partes.map((p) => encodeURIComponent(p.toLowerCase())).join('/') +
    '/' + id;
}

/* O evento pode alvejar VARIOS canais (`event_whitelabels`), entao "este
   veiculo e do C6" so e verdade quando TODOS os canais dele sao C6.

   Alvejando C6 e outro canal ao mesmo tempo, o anuncio existe nas duas
   vitrines e nao ha resposta unica: fica no host padrao, que atende o
   publico maior, e o caso e contado pra virar aviso na tela. Mesma regra do
   link sem pedaco e do nome de consultor ambiguo -- quando nao da pra
   decidir, nao se inventa. */
function hostDoAnuncio(wls) {
  const w = wls || [];
  if (!w.length) return HOST_PADRAO;
  const ehC6 = (x) => WL_C6.indexOf(Number(x)) >= 0;
  if (w.every(ehC6)) return HOST_C6;
  if (w.some(ehC6)) linkAmbiguo++;
  return HOST_PADRAO;
}

(dados.q_veiculos || []).forEach((r) => {
  const k = String(r.vehicle_id);
  if (vistos[k]) { dupVeic++; return; }
  vistos[k] = 1;
  const my = num(r.model_year);
  const evid = num(r.evento_id);
  const wls = Object.keys(eventoWl[String(evid)] || {}).map(Number);
  veiculos.push({
    versao: r.versao || null,
    /* `wls` entra no link porque o host depende do canal do evento. Ele e
       calculado logo acima, na linha do `const wls` -- se alguem mover uma
       das duas, a outra quebra alto (ReferenceError), nao em silencio. */
    link: linkAnuncio(r.marca, r.modelo, r.versao, r.anuncio_uuid, wls),
    neg_id: num(r.neg_id), vehicle_id: num(r.vehicle_id),
    evento_id: evid, evento: r.evento, fim_evento: r.fim_evento,
    valor: num(r.valor), fipe: num(r.fipe),
    model_id: num(r.model_id), modelo: r.modelo,
    category_id: num(r.category_id), categoria: r.categoria,
    marca: r.marca, model_year: my, idade: my ? ANO - my : null, km: num(r.km),
    /* desagio DO VEICULO: quanto o valor esta abaixo da FIPE do anuncio.
       Calculado aqui porque `valor` e `fipe` ja vieram na q_veiculos --
       pedir ao banco custaria 26 chamadas por um numero que ja se tem.
       Mesmo corte de outlier das lojas: as duas pontas tem que estar na
       mesma escala pra aderencia significar alguma coisa. */
    desagio: desagioDe(num(r.valor), num(r.fipe)),
    /* laudo: NULL no banco vira 'ausente', que e categoria propria. Ver o
       comentario em LAUDO_CHAVES. */
    laudo: laudoChave(r.laudo) || LAUDO_AUSENTE,
    laudo_nome: LAUDO_NOME[laudoChave(r.laudo) || LAUDO_AUSENTE],
    loja_id: num(r.loja_id), loja_vendedora: r.loja_vendedora, uf: r.uf,
    wls: wls,
    wl_nomes: wls.map((w) => wlNome[String(w)] || ('#' + w)).join(', '),
    /* string x string: os dois lados sao 'YYYY-MM-DD HH:MM' em hora de
       Brasilia, entao a ordem lexicografica e a ordem cronologica */
    encerrado: !!(META.agora_br && r.fim_evento && r.fim_evento < META.agora_br),
    neg_status: num(r.neg_status),
    status_nome: STATUS_NOME[num(r.neg_status)] || ('status ' + r.neg_status),
    /* sobra = passou pelo evento e nao foi vendido nem esta em negociacao.
       Status 1 e o unico que significa "ainda em disputa". */
    sobra: num(r.neg_status) !== null && num(r.neg_status) !== 1,
    vmv: num(r.vmv), qt_ofertas: num(r.qt_ofertas) || 0, oferta_max: num(r.oferta_max),
    farol: faroDe(num(r.qt_ofertas) || 0, num(r.oferta_max), num(r.vmv))
  });
});

/* ── aderência, só entre pares elegíveis ──────── */
function adNum(valor, media, desvio) {
  if (valor === null || media === null || !media) return null;
  if (desvio && desvio > 0) return 1 / (1 + (Math.abs(valor - media) / desvio));
  return 1 / (1 + (Math.abs(valor - media) / media));
}
function pontua(v, l) {
  const comps = [];
  const aP = adNum(v.valor, l.preco_medio, l.preco_desvio);
  if (aP !== null && l.p_preco > 0) comps.push({ k: 'preco', a: aP, p: l.p_preco });
  const aI = adNum(v.idade, l.idade_media, l.idade_desvio);
  if (aI !== null && l.p_idade > 0) comps.push({ k: 'idade', a: aI, p: l.p_idade });
  const aK = adNum(v.km, l.km_medio, l.km_desvio);
  if (aK !== null && l.p_km > 0) comps.push({ k: 'km', a: aK, p: l.p_km });
  if (l.pct_modelo > 0 && v.model_id !== null) {
    comps.push({ k: 'modelo', a: (v.model_id === l.modelo_id ? 1 : 0), p: l.pct_modelo });
  }
  if (l.pct_categoria > 0 && v.category_id !== null) {
    comps.push({ k: 'categoria', a: (v.category_id === l.categoria_id ? 1 : 0), p: l.pct_categoria });
  }
  /* desagio: QUANTITATIVO, mesma forma de preco, idade e km */
  const aD = adNum(v.desagio, l.desagio, l.desagio_desvio);
  if (aD !== null && l.p_desagio > 0) comps.push({ k: 'desagio', a: aD, p: l.p_desagio });
  /* laudo: QUALITATIVO, mesma forma de modelo e categoria */
  if (l.pct_laudo > 0 && l.laudo_moda) {
    comps.push({ k: 'laudo', a: (v.laudo === l.laudo_moda ? 1 : 0), p: l.pct_laudo });
  }
  /* UF: QUALITATIVO. Ate 2026-09-11 era uma PORTA -- par entre UFs
     diferentes simplesmente nao existia. Agora e preferencia, com peso
     igual a fatia de ofertas que a loja faz na propria praca: quem compra
     90% dentro do estado prioriza forte, quem compra 20% e quase
     indiferente. */
  if (l.p_uf > 0) {
    comps.push({ k: 'uf', a: (v.uf === l.uf ? 1 : 0), p: l.p_uf });
  }
  if (!comps.length) return null;
  let somaP = 0, somaPA = 0;
  for (let i = 0; i < comps.length; i++) { somaP += comps[i].p; somaPA += comps[i].p * comps[i].a; }
  if (somaP <= 0) return null;
  const det = {};
  for (let i = 0; i < comps.length; i++) det[comps[i].k] = Math.round(comps[i].a * 100);
  /* CATEGORIA E PORTA DE ADERENCIA (pedido do Thomas, 2026-11-25): se o
     componente de categoria vale 0 -- o veiculo nao e da categoria que a loja
     mais oferta --, a aderencia do par inteiro e 0, e o score tambem. O par
     continua existindo (a decomposicao mostra o porque); so nao pontua.
     Sem componente de categoria (loja sem moda, veiculo sem categoria) a
     regra nao se aplica: falta de dado nao vira zero. */
  if (det.categoria === 0) return { score: 0, det: det };
  return { score: (somaPA / somaP) * l.confianca * 100, det: det };
}

/* Indice de lojas por WHITELABEL, nao mais por UF.
   A UF deixou de ser porta em 2026-09-11 (virou indicador com peso), entao
   o que ainda restringe o universo e so o canal do evento. Sem indice
   nenhum seriam 1.256 x 1.299 comparacoes; com ele, 670 mil. */
const porWl = {};
lojasTodas.forEach((l, i) => {
  const k = String(l.whitelabel_id);
  if (!porWl[k]) porWl[k] = [];
  porWl[k].push(i);
});

/* Canais que tem PELO MENOS UMA loja no universo inteiro, nao so entre as
   publicadas. Evento que alveja unicamente canal de pessoa fisica --
   colaborador, associado, clube -- nao tem loja compradora possivel, e o
   veiculo dele nunca vai ter par. Isso e categoria, nao falta de
   aderencia, e a tela tem que dizer a diferenca. */
const wlComLoja = {};
lojasTodas.forEach((l) => { wlComLoja[String(l.whitelabel_id)] = 1; });

let descartados = 0;       /* pares que existiam mas nao chegaram a CORRESP_MIN */
let cortadosPeloGrupo = 0; /* pares do canal barrados pela trava de grupo */
const pares = [];          /* flat: [vi, li, score*10, det...] */
const detPares = [];       /* decomposição, mesmo índice do par */
const usadas = {};
let cortadosPeloTeto = 0;  /* score >= piso e a trava de seguranca derrubou: deveria ser 0 */
let foraDoPiso = 0;        /* abaixo do piso e alem do minimo por veiculo: nao publicados, por desenho */
veiculos.forEach((v, vi) => {
  /* candidatos = lojas do CANAL do evento. A UF nao exclui mais ninguem. */
  const vistosL = {};
  const cands = [];
  v.wls.forEach((w) => {
    (porWl[String(w)] || []).forEach((i) => {
      if (!vistosL[i]) { vistosL[i] = 1; cands.push(i); }
    });
  });
  let eleg = 0;
  const eg = eventoGr[String(v.evento_id)];
  /* junta TODOS os que passam do corte, ordena, e so entao aplica o teto.
     Cortar durante a varredura guardaria os primeiros, nao os melhores. */
  const passaram = [];
  for (let i = 0; i < cands.length; i++) {
    const l = lojasTodas[cands[i]];
    /* trava de grupo: a loja precisa estar em algum grupo ATIVO do evento */
    if (eg && !compartilhaGrupo(l.grupos, eg.ativos)) { cortadosPeloGrupo++; continue; }
    /* passou na regra de elegibilidade. Contar AQUI, antes do corte, e o
       que permite distinguir "nao ha loja pra este carro" de "havia loja e
       o corte cortou" -- duas causas que pedem decisoes opostas. */
    eleg++;
    const r = pontua(v, l);
    if (!r || !(r.score >= CORRESP_MIN)) { if (r) descartados++; continue; }
    passaram.push({ i: cands[i], s: Math.round(r.score * 10), d: r.det });
  }
  passaram.sort((a, b) => b.s - a.s);
  const sel = selecionaPares(passaram, PISO_PUBLICACAO, MIN_POR_VEICULO, TETO_LOJAS);
  const fica = sel.fica;
  cortadosPeloTeto += sel.cortados_pelo_teto;
  foraDoPiso += passaram.length - fica.length - sel.cortados_pelo_teto;
  for (let i = 0; i < fica.length; i++) {
    pares.push(vi, fica[i].i, fica[i].s);
    detPares.push(fica[i].d);
    usadas[fica[i].i] = 1;
  }
  v.candidatos = fica.length;
  v.acima_do_corte = passaram.length;   /* antes do teto */
  v.elegiveis = eleg;
  /* o canal inteiro nao tem loja: o par era impossivel desde o inicio */
  v.canal_sem_loja = !!(v.wls.length && !v.wls.some((w) => wlComLoja[String(w)]));
  /* o canal tinha loja, mas nenhuma esta num grupo do evento: tambem par
     impossivel por construcao, com causa diferente */
  v.grupo_sem_loja = !!(eg && cands.length && !eleg);
});

/* só publica as lojas que participam de pelo menos um par */
const mapaLoja = {};
const lojas = [];
Object.keys(usadas).map(Number).sort((a, b) => a - b).forEach((idx) => {
  mapaLoja[idx] = lojas.length;
  const l = lojasTodas[idx];
  lojas.push({
    loja_id: l.loja_id, loja: l.loja, uf: l.uf,
    responsavel: l.responsavel, responsavel_via: l.responsavel_via,
    whitelabel: l.whitelabel, whitelabel_id: l.whitelabel_id,
    qt_ofertas: l.qt_ofertas, qt_veiculos: l.qt_veiculos,
    qt_compras: l.qt_compras, vl_compras: Math.round(l.vl_compras),
    preco_medio: l.preco_medio, preco_desvio: l.preco_desvio,
    idade_media: l.idade_media, idade_desvio: l.idade_desvio,
    km_medio: l.km_medio, km_desvio: l.km_desvio,
    p_preco: Math.round(l.p_preco * 1000) / 1000,
    p_idade: Math.round(l.p_idade * 1000) / 1000,
    p_km: Math.round(l.p_km * 1000) / 1000,
    confianca: Math.round(l.confianca * 100) / 100,
    modelo: l.modelo, categoria: l.categoria,
    pct_modelo: Math.round(l.pct_modelo * 1000) / 10,
    pct_categoria: Math.round(l.pct_categoria * 1000) / 10,
    amostra_baixa: l.amostra_baixa,
    desagio: l.desagio, desagio_n: l.desagio_n,
    /* os pesos e as modas dos indicadores novos TEM que ser publicados:
       a pontuacao usa `lojasTodas`, mas a tela e o prova-local so enxergam
       este array. Esqueci na primeira versao e o efeito foi silencioso --
       score certo, campo `undefined` na tela. E a mesma familia do "cada no
       reconstroi o proprio META". */
    desagio_desvio: l.desagio_desvio, p_desagio: l.p_desagio,
    laudo_moda: l.laudo_moda, laudo_moda_nome: l.laudo_moda_nome,
    pct_laudo: Math.round(l.pct_laudo * 1000) / 10,
    p_uf: Math.round(l.p_uf * 1000) / 1000,
    pct_mesma_uf: l.pct_mesma_uf,
    laudo: l.laudo,
    email: l.email, qt_emails: l.qt_emails,
    tel_comercial: l.tel_comercial, whatsapp: l.whatsapp,
    tel_privativo: l.tel_privativo,
    cluster: l.cluster, cluster_nome: l.cluster_nome,
    ult_oferta: l.ult_oferta, ult_acesso: l.ult_acesso
  });
});
/* reindexa os pares para o array publicado */
for (let i = 1; i < pares.length; i += 3) pares[i] = mapaLoja[pares[i]];

/* melhor score de cada lado, pra ordenação inicial */
const melhorV = new Array(veiculos.length).fill(0);
const melhorL = new Array(lojas.length).fill(0);
const nParesL = new Array(lojas.length).fill(0);
for (let i = 0; i < pares.length; i += 3) {
  const vi = pares[i], li = pares[i + 1], s = pares[i + 2] / 10;
  if (s > melhorV[vi]) melhorV[vi] = s;
  if (s > melhorL[li]) melhorL[li] = s;
  nParesL[li]++;
}
veiculos.forEach((v, i) => { v.melhor = v.candidatos ? melhorV[i] : null; });
lojas.forEach((l, i) => { l.melhor = melhorL[i]; l.pares = nParesL[i]; });

/* ── completude ──────── */
const falhas = [];
if (META.esperado_veiculos && veiculos.length !== META.esperado_veiculos) {
  falhas.push('coletei ' + veiculos.length + ' veículos mas a fase 1 contou ' +
    META.esperado_veiculos + ': faltam ' + (META.esperado_veiculos - veiculos.length));
}
if (META.esperado_lojas && lojasTodas.length !== META.esperado_lojas) {
  falhas.push('perfil montado para ' + lojasTodas.length + ' lojas mas a fase 1 contou ' + META.esperado_lojas);
}
const semValor = veiculos.filter((v) => !v.valor).length;
if (semValor) falhas.push(semValor + ' veículo(s) sem value_actual: ficam sem o componente de preço');
if (dupVeic) {
  falhas.push(dupVeic + ' veículo(s) vieram mais de uma vez do banco e foram descartados: ' +
    'a query deveria trazer só a última negociação de cada um');
}
/* Nao e defeito de dado: e uma pergunta que o dado passou a fazer e que a
   regra do host nao responde. Ver `hostDoAnuncio`. */
if (linkAmbiguo) {
  falhas.push(linkAmbiguo + ' veículo(s) em evento que alveja C6 E outro canal ao mesmo tempo: ' +
    'o link ficou no domínio padrão, porque o anúncio existe nas duas vitrines');
}
/* ── os canais do recorte sao mesmo os que eu penso? ────────
   O recorte e por ID, e id errado nao da erro de SQL: a base so vem menor,
   com um canal faltando, e parece plausivel. A fase 1 perguntou o nome de
   cada id ao banco; aqui se confere contra o nome esperado. */
const wlEsperado = META.wl_esperado || {};
const wlBanco = {};
(META.wl_nomes_banco || []).forEach((r) => {
  wlBanco[String(r.whitelabel_id)] = r.whitelabel;
});
const wlIds = Object.keys(wlEsperado);
if (wlIds.length) {
  const sumiram = wlIds.filter((id) => !wlBanco[id]);
  if (sumiram.length) {
    falhas.push('whitelabel(s) que o recorte pede mas o banco não tem: ' +
      sumiram.map((id) => id + ' (esperado "' + wlEsperado[id] + '")').join(', ') +
      ' — o canal sumiu da base inteira sem dar erro de SQL.');
  }
  const trocados = wlIds.filter((id) => wlBanco[id] && wlBanco[id] !== wlEsperado[id]);
  if (trocados.length) {
    falhas.push('whitelabel(s) com nome diferente do esperado: ' +
      trocados.map((id) => id + ' e "' + wlBanco[id] + '", não "' + wlEsperado[id] + '"').join('; ') +
      ' — confira se o id ainda aponta pro canal certo.');
  }
}

/* 🔴 REVERTIDO em 2026-09-23: q_moda (a fusao) estourou o prazo do MCP nas
   27 paginas no run 53385 -- ver montar-fase2.js. Voltou a ser duas
   consultas, e esta conferencia volta a olhar as duas separadas.
   As duas consultas de moda podem passar do numero de lojas (empate no
   topo rende mais de uma linha por loja), entao elas NAO dao pra conferir
   por contagem de linha -- so por LOJA DISTINTA. Sem isto, truncamento
   nelas tira o componente de modelo/categoria de algumas lojas e o score
   sai menor sem ninguem notar. */
const mLoj = META.moda_lojas || {};
[['q_modelo', 'lojas_modelo', 'modelo'], ['q_categoria', 'lojas_categoria', 'categoria']]
  .forEach((par) => {
    const esperado = Number(mLoj[par[1]]);
    if (!Number.isFinite(esperado)) return;
    const vistas = {};
    (dados[par[0]] || []).forEach((r) => { vistas[String(r.shop_id)] = 1; });
    const n = Object.keys(vistas).length;
    if (n < esperado) {
      falhas.push('a moda de ' + par[2] + ' cobriu ' + n + ' lojas de ' + esperado +
        ': faltam ' + (esperado - n) + ' — provável truncamento da consulta, e as ' +
        'lojas que faltam perdem esse componente do score em silencio.');
    }
  });

/* cobertura dos grupos por loja: loja que falta aqui fica sem grupo e perde
   todo evento com trava, sem erro -- so some das tabelas. */
const lojasGrupoEsperado = Number(META.esperado_lojas_grupo);
const lojasGrupoVistas = Object.keys(lojaGr).length;
if (Number.isFinite(lojasGrupoEsperado) && lojasGrupoVistas < lojasGrupoEsperado) {
  falhas.push('os grupos de cliente vieram para ' + lojasGrupoVistas + ' lojas de ' +
    lojasGrupoEsperado + ': faltam ' + (lojasGrupoEsperado - lojasGrupoVistas) +
    ' — essas lojas ficam fora de todo evento com trava de grupo.');
}
if (gruposTalvezCortados) {
  falhas.push(gruposTalvezCortados + ' loja(s) com lista de grupos no limite do banco ' +
    '(' + GRUPOS_TETO + ' caracteres): algum grupo pode ter ficado fora da lista.');
}

const semWl = veiculos.filter((v) => !v.wls.length).length;
if (semWl) falhas.push(semWl + ' veículo(s) em evento sem whitelabel declarado: ficam sem nenhuma loja elegível');
/* os seis baldes de laudo tem que somar as ofertas da loja; nao somando, a
   juncao duplicou ofertas (veiculo com mais de um laudo). Declarar, nao
   arredondar -- fan-out silencioso ja mordeu duas vezes neste projeto. */
if (laudoDesencontro) {
  falhas.push(laudoDesencontro + ' loja(s) em que os status de laudo não somam o total de ofertas: ' +
    'algum veículo tem mais de um laudo e as ofertas dele foram contadas em duplicata');
}
/* Tres populacoes, tres causas, tres decisoes diferentes. Declarar as tres
   como uma frase so fez o run 50106 parecer ter 23% de buraco, quando 9,6%
   era impossivel por construcao e so 8,8% responde ao limiar. */
const semCanal = veiculos.filter((v) => v.canal_sem_loja).length;
const semGrupo = veiculos.filter((v) => v.grupo_sem_loja).length;
const semNaUf = veiculos.filter((v) => !v.canal_sem_loja && !v.grupo_sem_loja && !v.elegiveis).length;
const cortadosPeloMin = veiculos.filter((v) => v.elegiveis && !v.candidatos).length;
const semPar = veiculos.filter((v) => !v.candidatos).length;
if (semCanal) {
  falhas.push(semCanal + ' veículo(s) em evento cujo canal NÃO TEM loja alguma ' +
    '(canal de pessoa física: colaborador, associado, clube). Par impossível por ' +
    'construção — não é falta de aderência, é categoria.');
}
if (semGrupo) {
  falhas.push(semGrupo + ' veículo(s) com loja no canal do evento, mas nenhuma nos grupos de ' +
    'cliente que o evento alveja. Par impossível pela regra de acesso, não por aderência.');
}
if (semNaUf) {
  /* Ate 2026-09-11 isto dizia "sem loja do canal na UF do patio". A UF
     deixou de ser porta, entao a unica forma de ficar sem elegivel agora e
     o canal nao ter loja alguma -- que ja tem KPI proprio. Se este numero
     aparecer, e sinal de outra coisa. */
  falhas.push(semNaUf + ' veículo(s) com canal povoado mas nenhuma loja elegível: ' +
    'a UF não exclui mais, então isto não deveria acontecer — investigar.');
}
/* Par cortado pelo TETO e par que passou de tudo e ficou de fora mesmo
   assim. Declarar, sempre: descarte silencioso e o defeito que este
   relatorio persegue desde o inicio. */
if (cortadosPeloTeto) {
  falhas.push(cortadosPeloTeto.toLocaleString('pt-BR') + ' par(es) com score de ' +
    PISO_PUBLICACAO + '% ou mais ficaram fora do teto de segurança de ' + TETO_LOJAS +
    ' lojas por veículo — são os de menor score entre os bons de cada carro.');
}
if (cortadosPeloMin) {
  falhas.push(cortadosPeloMin + ' veículo(s) TINHAM loja elegível, mas nenhuma ' +
    'passou da correspondência mínima de ' + CORRESP_MIN + '% — são estes, e só ' +
    'estes, que mudariam se o corte baixasse.');
}
/* Com o minimo em 0 a frase acima nunca sai, e o silencio enganaria: o
   teto continua cortando. Entao declara que o piso agora e do leitor. */
if (!CORRESP_MIN) {
  falhas.push('Sem correspondência mínima nesta coleta: todo par elegível entra, ' +
    'até score baixo. O piso é a barra deslizante do extrato, que nasce em 70%.');
}

const DADOS = {
  gerado_em: new Date().toISOString(),
  meta: {
    meses_historico: META.meses_historico, data_ini: META.data_ini,
    agora_br: META.agora_br, janela_ini: META.janela_ini, janela_fim: META.janela_fim,
    /* o glossario imprime o corte do desagio, e a regeneracao local le
       META de DADOS.meta -- que e um SUBCONJUNTO curado, nao o META
       inteiro. Campo esquecido aqui chega `undefined` no texto do
       glossario, em silencio. Ja aconteceu duas vezes neste projeto. */
    desagio_min: META.desagio_min, desagio_max: META.desagio_max,
    esperado_veiculos: META.esperado_veiculos, esperado_lojas: META.esperado_lojas,
    cobertura_valor: META.cobertura_valor
  },
  parametros: {
    confianca_min: CONFIANCA_MIN,
    corresp_min: CORRESP_MIN,
    whitelabels: META.whitelabels || [],
    wl_esperado: wlEsperado,
    pares_descartados: descartados,
    status_ok: META.status_ok || [],
    status_nome: STATUS_NOME,
    /* O catalogo das sete categorias de cliente, publicado pelo mesmo motivo
       do STATUS_NOME: dele saem a tabela do glossario E a dica do icone, e a
       secao de render so enxerga DADOS. Sem publicar, uma das duas listas
       viraria copia escrita a mao -- e copia de catalogo envelhece calada,
       que e a falha que este projeto ja pagou tres vezes. */
    clusters: CLUSTERS,
    /* mesmo motivo do status_nome e do clusters: o rotulo de cada cor do
       farol sai daqui pro glossario E pro title da bolinha -- uma fonte,
       nao duas listas escritas a mao que podem divergir. */
    farol_nome: FAROL_NOME
  },
  por_status: (META.por_status || []).map((r) => ({
    status: num(r.status), nome: STATUS_NOME[num(r.status)] || ('status ' + r.status),
    veiculos: num(r.veiculos), no_relatorio: (META.status_ok || []).indexOf(num(r.status)) >= 0
  })),
  resumo: {
    veiculos: veiculos.length,
    lojas_elegiveis: lojas.length,
    lojas_no_universo: lojasTodas.length,
    pares: pares.length / 3,
    eventos: (META.eventos || []).length,
    encerrados: veiculos.filter((v) => v.encerrado).length,
    sobra: veiculos.filter((v) => v.sobra).length,
    sem_par: semPar,
    sem_canal: semCanal,
    sem_grupo: semGrupo,
    cortados_pelo_grupo: cortadosPeloGrupo,
    sem_loja_na_uf: semNaUf,
    cortados_pelo_min: cortadosPeloMin,
    cortados_pelo_teto: cortadosPeloTeto,
    teto_lojas: TETO_LOJAS,
    piso_publicacao: PISO_PUBLICACAO,
    min_por_veiculo: MIN_POR_VEICULO,
    fora_do_piso: foraDoPiso,
    media_candidatos: veiculos.length
      ? Math.round(veiculos.reduce((s, v) => s + v.candidatos, 0) / veiculos.length) : 0,
    /* carteira: por onde cada loja casou. Numero que nao aparece na tela nao
       e conferido, e a falha aqui e muda -- sem CNPJ vindo do SQL a coluna
       inteira cai em "Nao Distribuido" e o filtro parece so estar vazio. */
    carteira: {
      /* o rotulo viaja nos DADOS, e nao como const do modulo, porque o bloco
         RENDER e reexecutado sozinho pelo regenerador — com escopo de
         DADOS, META, CONFIANCA_MIN e DADOS_JSON, e mais nada. Citar a const
         la dentro quebra a regeneracao na hora; mesma pegadinha do
         TETO_LOJAS, documentada no glossario. */
      sem_dono: SEM_CARTEIRA,
      gerado_em: CARTEIRA.gerado_em,
      origem: CARTEIRA_ORIGEM,
      ao_vivo: !!CART_TENTATIVA.mapa,
      consultores: CARTEIRA.consultores.length,
      /* contado sobre as lojas PUBLICADAS, nao sobre `lojasTodas`: e esse o
         universo que o filtro enxerga. `carteiraVia` mede o outro, maior. */
      idade_dias: CART_TENTATIVA.idade === undefined ? null : CART_TENTATIVA.idade,
      velha: !!CARTEIRA_VELHA,
      por_cnpj: lojas.filter((l) => l.responsavel_via === 'cnpj').length,
      por_nome: lojas.filter((l) => l.responsavel_via === 'nome').length,
      nao_distribuidas: lojas.filter((l) => !l.responsavel_via).length,
      lojas_sem_cnpj_no_banco: carteiraVia.sem_cnpj_no_banco
    }
  },
  falhas: falhas,
  diagnostico: diagnostico,
  eventos: META.eventos || [],
  veiculos: veiculos,
  lojas: lojas,
  pares: pares,
  det: detPares
};

const problemas = diagnostico.filter((d) => d.veredito !== 'ok').length + falhas.length;
const DADOS_JSON = JSON.stringify(DADOS).split('</').join('<\\/');

/* ==== RENDER:INICIO ==== (daqui pra baixo tudo depende so de DADOS,
   entao monta_html_de_dados.js reusa este trecho pra regerar o HTML sem
   rodar o workflow de novo. Mexeu so na tela? roda o script local.) */

/* O rotulo da loja sem carteira, relido dos DADOS pela mesma razao que a
   frase do recorte mora aqui: o `monta_html_de_dados.js` reexecuta este
   bloco sozinho, e a const `SEMDONO` la de cima nao existe no escopo
   dele. O fallback e o mesmo texto, para o caso de um JSON antigo, anterior
   ao filtro de responsavel, ser regerado. */
const SEMDONO = (DADOS.resumo && DADOS.resumo.carteira && DADOS.resumo.carteira.sem_dono) ||
  'Não Distribuído';

/* A frase do cabecalho muda de forma conforme o recorte, porque os tres
   modos sao mesmo diferentes -- e no modo lista as datas simplesmente nao
   valem, entao anunciar uma janela seria mentira.

   Ela mora DENTRO do bloco RENDER de proposito: o cabecalho e o glossario
   a usam, e fora daqui o monta_html_de_dados.js nao a enxerga e estoura. */
function descreveRecorte() {
  const ids = META.eventos_ids || [];
  if (ids.length) {
    return ids.length + ' evento(s) escolhido(s) a dedo (o recorte é a lista de ids, não a data)';
  }
  const de = META.janela_ini || '?';
  if (!META.janela_fim) {
    return 'Eventos encerrados a partir de <b>' + de +
      '</b> (hora de Brasília), mais os que ainda não encerraram';
  }
  return 'Eventos que encerram entre <b>' + de + '</b> e <b>' +
    META.janela_fim + '</b> (hora de Brasília)';
}

/* ══════════════════════════════════════════════════════════════════════
   VISUAL — o modelo de painel do brain, e nao um tema so deste relatorio
   ----------------------------------------------------------------------
   Ate 18/09 este relatorio tinha paleta e componentes proprios: fundo
   #f4f6f9, cartao de raio 3px, topo azul solido, cinco KPIs numa faixa
   unica. Funcionava, e estava SOZINHO: cada relatorio novo reinventava o
   mesmo cartao, e contraste corrigido num nao chegava no outro.

   Agora a folha vem de `design/tokens/tema.css`, a mesma dos modelos em
   `design/modelos/`. Este no roda DENTRO do n8n e nao pode ler arquivo do
   disco, entao a folha e injetada aqui por:

       node automations/n8n-sdk/rel-veiculos/_aplica-modelo.js

   🔴 NAO EDITE O BLOCO TEMA A MAO. Mexa em `design/tokens/tema.css` e rode
   o injetor. `_prova-modelo.js` confere que esta copia bate com a fonte —
   copia que so um humano atualiza vira copia desatualizada.
   ══════════════════════════════════════════════════════════════════════ */
const TEMA = [
/* TEMA:INICIO */
  ':root{--marca-azul:       #1523A0;--marca-azul-claro: #487DEA;--marca-cinza:      #E4E6E6;',
  '--marca-vinho:      #6F4047;--marca-vermelho:   #7F1112;--d-verde:          #0E7C55;',
  '--d-verde-vivo:     #35C08A;--d-vermelho-vivo:  #EF5B60;--r-g: 22px;--r-m: 14px;--r-p: 11px;',
  '--gap: 16px;--topo-h: 68px;',
  '--fonte: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto,"Helvetica Neue", Arial, "Noto Sans", sans-serif;',
  '}:root,[data-tema="claro"]{color-scheme: light;--fundo:          #D8E1E9;',
  '--fundo-veu:      radial-gradient(420px 300px at 0% -14%,rgba(255,255,255,.72), transparent 70%),radial-gradient(1200px 900px at 100% 100%,rgba(128,155,178,.50), transparent 66%);',
  '--superficie:     #FAFCFD;--superficie-2:   #EDF1F5;--borda:          #E3E9EE;',
  '--borda-forte:    #C9D4DD;--texto:          #3A4552;--texto-2:        #55626F;',
  '--texto-3:        #6F7D89;--acento:         #3A4552;',
  '--acento-cheio:   var(--marca-azul-claro);--acento-veu:     rgba(58,69,82,.07);',
  '--positivo:       #0C6E4B;--negativo:       var(--marca-vermelho);',
  '--atencao:        var(--marca-vinho);--grade:          rgba(23,33,43,.06);',
  '--sombra:         0 1px 1px  rgba(23,33,43,.03),0 6px 16px rgba(23,33,43,.05),0 18px 44px rgba(23,33,43,.07),inset 0 1px 0 rgba(255,255,255,.85);',
  '--cartao-borda:   1px solid rgba(255,255,255,.72);',
  '--cartao-fundo:   linear-gradient(155deg, rgba(255,255,255,.82) 0%,rgba(255,255,255,.95) 58%);',
  '--cartao-blur:    blur(18px) saturate(115%);',
  '--brilho:         radial-gradient(420px 260px at 0% 0%,rgba(86,112,138,.13), transparent 72%);',
  '}[data-tema="escuro"]{color-scheme: dark;--fundo:          #0B0D12;',
  '--fundo-veu:      radial-gradient(900px 500px at 8% -8%,rgba(72,125,234,.20), transparent 62%),radial-gradient(800px 500px at 96% 4%,rgba(111,64,71,.16), transparent 60%);',
  '--superficie:     #12151D;--superficie-2:   #171B25;--borda:          rgba(255,255,255,.09);',
  '--borda-forte:    rgba(255,255,255,.16);--texto:          #EDEFF5;--texto-2:        #A4ABBF;',
  '--texto-3:        #6E7589;--acento:         var(--marca-azul-claro);',
  '--acento-cheio:   var(--marca-azul-claro);--acento-veu:     rgba(72,125,234,.18);',
  '--positivo:       var(--d-verde-vivo);--negativo:       var(--d-vermelho-vivo);',
  '--atencao:        #C98A92;--grade:          rgba(255,255,255,.07);',
  '--sombra:         0 1px 1px rgba(0,0,0,.4), 0 16px 40px rgba(0,0,0,.45);',
  '--cartao-borda:   1px solid rgba(255,255,255,.08);',
  '--cartao-fundo:   linear-gradient(158deg, rgba(255,255,255,.075),rgba(255,255,255,.025));',
  '--cartao-blur:    blur(16px) saturate(140%);',
  '--brilho:         radial-gradient(420px 180px at 0% 0%,rgba(72,125,234,.16), transparent 70%);',
  '}*,*::before,*::after{ box-sizing:border-box }html{ -webkit-text-size-adjust:100% }body{',
  'margin:0;font-family:var(--fonte);font-size:14px;line-height:1.45;color:var(--texto);',
  'background-color:var(--fundo);background-image:var(--fundo-veu);background-attachment:fixed;',
  'background-repeat:no-repeat;-webkit-font-smoothing:antialiased;}h1,h2,h3{ margin:0;',
  ' font-weight:650; letter-spacing:-.01em }p{ margin:0 }.num{',
  ' font-variant-numeric:tabular-nums; font-feature-settings:"tnum" 1 }.topo{position:sticky;',
  ' top:0; z-index:30;background:transparent;backdrop-filter:var(--cartao-blur);',
  '-webkit-backdrop-filter:var(--cartao-blur);}.topo-in{max-width:1680px; margin:0 auto;',
  'min-height:var(--topo-h);padding:10px 20px;display:grid; grid-template-columns:1fr auto 1fr;',
  'align-items:center; gap:16px;}.marca{ justify-self:start; min-width:0; display:block;',
  ' line-height:0 }.logo{ height:26px; width:auto; display:block; flex:none }.logo-curta{',
  ' display:none }.topo-tit{ text-align:center; min-width:0 }.topo-tit h1{ font-size:22px;',
  ' letter-spacing:-.01em }.topo-tit .sub{ font-size:12.5px; color:var(--texto-2);',
  ' margin-top:1px }.topo-acoes{ display:flex; align-items:center; justify-content:flex-end;',
  'gap:8px; flex-wrap:wrap; justify-self:end }:root:not([data-tema="escuro"]) .ctrl{',
  'background:rgba(255,255,255,.55);border-color:rgba(255,255,255,.7);',
  'box-shadow:inset 0 1px 2px rgba(23,33,43,.06),0 1px 0 rgba(255,255,255,.9);}',
  ':root:not([data-tema="escuro"]) .chip{background:var(--acento);color:#FFFFFF;}',
  ':root:not([data-tema="escuro"]) .g4 .cartao{',
  'box-shadow:0 1px 1px rgba(23,33,43,.03),0 4px 12px rgba(23,33,43,.05),inset 0 1px 0 rgba(255,255,255,.85);',
  '}.ctrl{font:inherit; font-size:13px; color:var(--texto);background:var(--superficie-2);',
  'border:1px solid var(--borda);border-radius:var(--r-p);padding:7px 11px;cursor:pointer;',
  'transition:border-color .15s, background .15s;}.ctrl:hover{',
  ' border-color:var(--borda-forte) }.ctrl:focus-visible{ outline:2px solid var(--acento);',
  ' outline-offset:1px }select.ctrl{ padding-right:26px }.ctrl.so-icone{ padding:7px;',
  ' display:inline-flex; align-items:center }.ctrl.so-icone svg{ width:16px; height:16px;',
  ' display:block; stroke:currentColor;fill:none; stroke-width:1.9; stroke-linecap:round;',
  'stroke-linejoin:round }.area{max-width:1680px; margin:0 auto;padding:var(--gap) 20px 48px;',
  'display:flex; flex-direction:column; gap:var(--gap);}.g4{ display:grid; gap:var(--gap);',
  ' grid-template-columns:repeat(4,1fr) }.g2{ display:grid; gap:var(--gap);',
  ' grid-template-columns:2fr 1fr }@media (max-width:1100px){.g4{',
  ' grid-template-columns:repeat(2,1fr) }.g2{ grid-template-columns:1fr }}',
  '@media (max-width:620px){.g4{ grid-template-columns:1fr }.area{ padding:12px 12px 40px }',
  '.topo-in{ padding:10px 12px; grid-template-columns:auto 1fr auto; gap:8px }.logo-extensa{',
  ' display:none }.logo-curta{ display:block; height:22px }.topo-tit h1{ font-size:16px }}',
  '.cartao{position:relative;background:var(--cartao-fundo);border:var(--cartao-borda);',
  'border-radius:var(--r-g);box-shadow:var(--sombra);backdrop-filter:var(--cartao-blur);',
  '-webkit-backdrop-filter:var(--cartao-blur);padding:18px;overflow:hidden;}.cartao::before{',
  'content:""; position:absolute; inset:0;background:var(--brilho);pointer-events:none;}',
  '.cartao > *{ position:relative }.cartao-topo{display:flex; align-items:center; gap:10px;',
  'margin-bottom:14px;}.cartao-topo h2{ font-size:14.5px; font-weight:650 }.cartao-topo .dir{',
  ' margin-left:auto; display:flex; gap:6px; align-items:center }.chip{flex:none; width:34px;',
  ' height:34px; border-radius:50%;display:grid; place-items:center;',
  'background:var(--acento-veu);color:var(--acento);}.chip svg{ width:17px; height:17px;',
  ' stroke:currentColor; fill:none;stroke-width:1.9; stroke-linecap:round;',
  ' stroke-linejoin:round }.g4 .cartao{ padding:13px 14px }.g4 .cartao-topo{ margin-bottom:6px;',
  ' gap:8px }.g4 .chip{ width:26px; height:26px }.g4 .chip svg{ width:14px; height:14px }',
  '.kpi-rot{ font-size:12.5px; color:var(--texto-2); font-weight:500 }.kpi-val{font-size:23px;',
  ' line-height:1.15; font-weight:700; letter-spacing:-.015em;margin:4px 0 2px;}.kpi-delta{',
  ' font-size:11.5px; font-weight:600; display:inline-flex; gap:4px;align-items:center }.sobe{',
  ' color:var(--positivo) } .desce{ color:var(--negativo) }.neutro{ color:var(--texto-3) }',
  '.kpi-pe{display:flex; gap:16px;margin-top:9px; padding-top:8px;',
  'border-top:1px solid var(--borda);}.kpi-pe div{ min-width:0 }.kpi-pe dt{ font-size:11px;',
  ' color:var(--texto-3); white-space:nowrap;overflow:hidden; text-overflow:ellipsis }',
  '.kpi-pe dd{ margin:1px 0 0; font-size:13.5px; font-weight:650 }.graf{ width:100%;',
  ' height:auto; display:block; overflow:visible }.graf .eixo{ font-size:10.5px;',
  ' fill:var(--texto-3) }.graf .linha-grade{ stroke:var(--grade); stroke-width:1 }.graf .serie{',
  ' fill:none; stroke:var(--acento-cheio); stroke-width:2.25;stroke-linecap:round;',
  ' stroke-linejoin:round }.graf .area-serie{ fill:url(#veu-serie); stroke:none }.graf .ponto{',
  ' fill:var(--acento-cheio) }.graf .rotulo{ font-size:11px; font-weight:650;',
  ' fill:var(--texto);font-variant-numeric:tabular-nums }.rank{ list-style:none; margin:0;',
  ' padding:0; display:flex;flex-direction:column; gap:11px }.rank li{ display:grid;',
  ' grid-template-columns:22px 1fr auto; gap:10px;align-items:center }.rank .pos{',
  ' font-size:12px; color:var(--texto-3); text-align:right }.rank .nome{ display:block;',
  ' font-size:13px; overflow:hidden;text-overflow:ellipsis; white-space:nowrap }.rank .barra{',
  ' display:block; height:5px; border-radius:3px;background:var(--acento-veu); margin-top:5px;',
  ' overflow:hidden }.rank .barra i{ display:block; height:100%; border-radius:3px;',
  'background:var(--acento-cheio) }.rank .val{ font-size:13px; font-weight:650 }.rolo{',
  ' overflow-x:auto; margin:0 -18px -18px; padding:0 18px 18px }table{ width:100%;',
  ' border-collapse:collapse; font-size:13px }thead th{position:sticky; top:0;',
  'background:var(--superficie-2);color:var(--texto-2); font-weight:600; font-size:12px;',
  'text-align:center; white-space:nowrap;padding:9px 10px;border-bottom:1px solid var(--borda);',
  '}tbody td{ padding:9px 10px; text-align:center;border-bottom:1px solid var(--borda) }',
  'tbody td:first-child, thead th:first-child{ text-align:left }tbody tr:last-child td{',
  ' border-bottom:none }tbody tr:hover td{ background:var(--acento-veu) }.tag{',
  'display:inline-block; font-size:11.5px; font-weight:600;padding:2px 8px;',
  ' border-radius:999px;background:var(--acento-veu); color:var(--acento);}.tag.ok{',
  ' background:color-mix(in srgb, var(--positivo) 16%, transparent);color:var(--positivo) }',
  '.tag.ruim{ background:color-mix(in srgb, var(--negativo) 16%, transparent);',
  'color:var(--negativo) }.tag.atencao{',
  ' background:color-mix(in srgb, var(--atencao) 18%, transparent);color:var(--atencao) }',
  '.rodape{ color:var(--texto-3); font-size:12px; padding:4px 2px 0 }.rodape a{',
  ' color:var(--acento) }.gloss{ padding:0 }.gloss > summary{cursor:pointer; padding:18px;',
  ' margin:0;list-style:none;border-radius:var(--r-g);}',
  '.gloss > summary::-webkit-details-marker{ display:none }.gloss > summary:focus-visible{',
  ' outline:2px solid var(--acento); outline-offset:-2px }.gloss .seta{ color:var(--texto-3);',
  ' font-size:11px; transition:transform .15s }.gloss[open] > summary{',
  ' border-radius:var(--r-g) var(--r-g) 0 0 }.gloss[open] .seta{ transform:rotate(180deg) }',
  '.gloss dl{margin:0; padding:0 18px 18px;display:grid; grid-template-columns:auto 1fr;',
  ' gap:9px 18px;font-size:12.5px;}.gloss dt{ font-weight:650; white-space:nowrap }.gloss dd{',
  ' margin:0; color:var(--texto-2) }@media (max-width:620px){.gloss dl{',
  ' grid-template-columns:1fr; gap:2px 0 }.gloss dt{ white-space:normal; margin-top:8px }',
  '.gloss dt:first-child{ margin-top:0 }}@media print{body{ background:#fff; color:#000 }.topo{',
  ' position:static }.topo-acoes{ display:none }.cartao{ box-shadow:none;',
  ' border:1px solid #ccc; backdrop-filter:none;break-inside:avoid }.cartao::before{',
  ' display:none }}@media (prefers-reduced-motion:reduce){*{ transition:none !important;',
  ' animation:none !important }}'
/* TEMA:FIM */
].join('');

/* ══════════════════════════════════════════════════════════════════════
   A PONTE
   ----------------------------------------------------------------------
   Este relatorio usa 24 nomes de classe proprios (.pg, .card, .card-h,
   .kpi, .wrap, .xk, .gl...) em centenas de lugares, dentro do APP e do
   esqueleto. Renomear tudo seria mexer em 86 KB de gerador para nao mudar
   nada na tela — e cada ponto esquecido viraria um elemento sem estilo.

   Entao a ponte faz o contrario: mantem os nomes e troca o que eles
   SIGNIFICAM. Os tokens antigos viram apelido dos novos, e o tema escuro
   passa a funcionar de graca em tudo que ja usava var(--ac) e companhia.
   ══════════════════════════════════════════════════════════════════════ */
const PONTE = [
  /* 1. tokens antigos -> tokens do modelo. `var()` dentro de custom property
        resolve na HORA DO USO, entao o apelido acompanha a troca de tema. */
  ':root{--bg:var(--fundo);--card:var(--superficie);--line:var(--borda);',
  '--line2:var(--borda);--tx:var(--texto);--dim:var(--texto-3);',
  '--ac:var(--acento);--mar:var(--acento);--gr:var(--positivo);',
  '--or:var(--atencao);--rd:var(--negativo);--pu:#7C5CD6;--tl:#0E7F97}',
  /* --pu e --tl rotulam CLUSTER: sao categorias, nao estado. Precisam de
     matiz propria, e a versao clara some no fundo escuro. */
  '[data-tema=escuro]{--pu:#A78BFA;--tl:#22D3EE}',

  /* tabela densa pede corpo menor que o do modelo (14px) */
  'body{font-size:13px}',

  /* 2. topo: era barra azul solida; no modelo e superficie, e fica fixa */
  /* GRADE de tres colunas, e nao flex (21/09), porque o titulo agora e
     CENTRALIZADO. Com flex o centro depende da largura da logo e do que
     houver na direita — bastaria o icone de atencao aparecer pro titulo
     escorregar alguns pixels. `1fr auto 1fr` prende o meio no centro do
     topo, tenha o lado que tiver o que tiver.
     Um `display` aqui e OBRIGATORIO de qualquer jeito: sem ele `.esq` e
     `.dir` voltam a ser span inline e a logo cai numa linha, o titulo
     noutra — ja aconteceu. */
  '.topo{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;',
  'gap:16px;position:sticky;top:0;z-index:30;padding:10px 20px 10px 52px;',
  /* SEM FUNDO E SEM BORDA (22/09), como no tema: o fundo da pagina passa por
     ele inteiro. Estas duas linhas existiam aqui e REPUNHAM o que o tema
     tinha tirado — a PONTE vem depois do TEMA e ganha no empate, entao
     apagar so la nao bastava. A barra continuava branca e nada acusava.
     O blur FICA: o topo e sticky, e sem ele o titulo passaria por cima de
     texto nitido rolando por baixo. */
  'background:transparent;color:var(--texto);',
  'backdrop-filter:var(--cartao-blur);-webkit-backdrop-filter:var(--cartao-blur)}',
  '.topo .esq{display:flex;align-items:center;gap:12px;min-width:0;justify-self:start}',
  '.topo .meio{text-align:center;min-width:0}',
  '.topo .dir{display:flex;align-items:center;gap:8px;justify-self:end}',
  '.topo .logo{height:26px;width:auto;flex:none;display:block}',
  /* a curta nasce escondida: a extensa e o padrao, na web. As duas ficam
     dentro do `.esq`, que ja e o filho unico da coluna da esquerda. */
  '.topo .logo-curta{display:none}',
  /* 22px e o tamanho de titulo de painel do modelo do brain
     (design/tokens/tema.css, `.topo-tit h1`) desde 21/09. Era 17px, que e
     tamanho de rotulo: o nome do painel e a primeira coisa que se le e
     precisa ganhar da faixa de KPIs logo abaixo. */
  '.topo b{font-size:22px;font-weight:650;letter-spacing:-.01em;color:var(--texto)}',
  '.topo .dim{font-size:12.5px;color:var(--texto-3)}',
  /* so o icone: quadrado, e o nome vem do aria-label */
  '#btn_tema{background:var(--superficie-2);color:var(--texto);',
  'border:1px solid var(--borda);border-radius:var(--r-p);padding:7px;height:auto;',
  'display:inline-flex;align-items:center}',
  '#btn_tema svg{width:16px;height:16px;display:block;stroke:currentColor;',
  'fill:none;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}',
  '#btn_tema:hover{background:var(--superficie-2);color:var(--texto);',
  'border-color:var(--borda-forte)}',
  /* ── ICONE DE ATENCAO ──────────────────────────────────────────────
     Os pontos de atencao eram um cartao vermelho de largura inteira, entre
     os KPIs e as tabelas. O problema nunca foi o aviso: era ele cobrar a
     primeira dobra TODO DIA pra dizer, quase sempre, a mesma coisa sobre
     teto e corte. Virou icone — nasce escondido, aparece so quando ha algo,
     traz a contagem no canto, e conta o resto na dica. */
  '.ico-aviso{display:none;align-items:center;justify-content:center;',
  'position:relative;width:32px;height:32px;border:1px solid var(--borda);',
  'border-radius:var(--r-p);background:var(--superficie-2);',
  'color:var(--atencao);cursor:pointer}',
  '.ico-aviso:hover,.ico-aviso:focus-visible{border-color:var(--atencao)}',
  '.ico-aviso svg{width:17px;height:17px;display:block;stroke:currentColor;',
  'fill:none;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}',
  '.ico-aviso .pt{position:absolute;top:-6px;right:-6px;min-width:16px;',
  'height:16px;padding:0 3px;border-radius:8px;background:var(--atencao);',
  'color:var(--superficie);font:700 10px/16px inherit;font-style:normal;',
  'text-align:center}',

  /* ── GAVETA DE FILTROS ─────────────────────────────────────────────
     Aba fixa na lateral esquerda, painel que desliza por cima. A aba fica
     no meio da altura, que e onde a mao ja esta; no topo ela brigaria com
     o cabecalho fixo. */
  '.aba{position:fixed;left:0;top:50%;transform:translateY(-50%);z-index:41;',
  'display:flex;flex-direction:column;align-items:center;gap:6px;',
  'padding:14px 7px;border-radius:0 var(--r-m) var(--r-m) 0;',
  'border:var(--cartao-borda);border-left:0;background:var(--superficie);',
  'color:var(--texto);box-shadow:var(--sombra);cursor:pointer}',
  '.aba:hover{color:var(--acento);border-color:var(--borda-forte)}',
  '.aba svg{width:17px;height:17px;stroke:currentColor;fill:none;stroke-width:1.9;',
  'stroke-linecap:round}',
  '.aba span{writing-mode:vertical-rl;font-size:11.5px;font-weight:600;',
  'letter-spacing:.06em;text-transform:uppercase}',
  '.gaveta{position:fixed;left:0;top:0;bottom:0;z-index:42;width:min(430px,92vw);',
  'overflow:auto;padding:14px;transform:translateX(-102%);',
  'transition:transform .18s ease;background:var(--fundo)}',
  '.gaveta.aberta{transform:none}',
  '.gaveta .card{margin-bottom:0}',
  '.gaveta .filtros{grid-template-columns:1fr}',
  '.veu{position:fixed;inset:0;z-index:41;background:rgba(4,6,12,.45)}',
  '.fechar{margin-left:auto;background:none;border:0;padding:0 4px;',
  'font-size:20px;line-height:1;color:var(--texto-3);cursor:pointer}',
  '.fechar:hover{color:var(--texto)}',
  /* a pagina abre espaco pra aba nao cobrir conteudo */
  '.pg{padding-left:52px}',
  '@media(max-width:620px){.pg{padding-left:20px}',
  /* no telefone as tres colunas viram `auto 1fr auto`: com `1fr auto 1fr`
     as duas laterais reservam largura igual e o titulo, que e o maior dos
     tres, e quem espreme. */
  '.topo{padding-left:20px;grid-template-columns:auto 1fr auto;gap:8px}',
  /* a marca extensa SAI e entra a curta (22/09). Encolher nao bastava: a
     18px de altura a extensa ainda ocupava 100px de uma barra de 360, e o
     titulo quebrava em duas linhas. A curta, na mesma altura, ocupa 39 — e
     por isso pode ser mais alta, 22px, e ainda assim caber melhor. */
  '.topo .logo-extensa{display:none}',
  '.topo .logo-curta{display:block;height:22px}',
  '.topo b{font-size:16px}',
  '.aba{top:auto;bottom:16px;transform:none;flex-direction:row;',
  'border-radius:0 var(--r-m) var(--r-m) 0}',
  '.aba span{writing-mode:horizontal-tb}}',
  '@media (prefers-reduced-motion:reduce){.gaveta{transition:none}}',

  /* 3. pagina, cartao e titulo de secao */
  '.pg{max-width:1680px;margin:0 auto;padding:16px 20px 48px}',
  '.tit{display:flex;align-items:center;justify-content:space-between;',
  'margin-bottom:16px;flex-wrap:wrap;gap:8px}',
  '.tit h1{margin:0;font-size:15px;font-weight:650;text-transform:uppercase;',
  'letter-spacing:.5px;border-left:3px solid var(--acento);padding-left:10px;color:var(--texto)}',
  '.tit .via{font-size:12px;color:var(--texto-3)}',
  '.card{position:relative;overflow:hidden;background:var(--cartao-fundo);',
  'border:var(--cartao-borda);border-radius:var(--r-g);box-shadow:var(--sombra);',
  'margin-bottom:16px;',
  'backdrop-filter:var(--cartao-blur);-webkit-backdrop-filter:var(--cartao-blur)}',
  /* a luz azul no canto superior esquerdo. `--brilho` e `none` no tema claro
     e um degrade radial no escuro — e ela que da profundidade ao vidro. O
     `> *` sobe o conteudo acima da luz, senao o texto fica por baixo. */
  '.card::before,.kpi::before{content:"";position:absolute;inset:0;',
  'background:var(--brilho);pointer-events:none}',
  '.card>*,.kpi>*{position:relative}',
  /* chip + titulo a esquerda, contagem empurrada pra direita. Era
     `space-between`, que separava o chip do proprio titulo. */
  '.card-h{padding:14px 18px;border-bottom:1px solid var(--borda);',
  'font-size:14.5px;font-weight:650;text-transform:none;letter-spacing:-.01em;',
  'color:var(--texto);display:flex;align-items:center;gap:10px}',
  '.card-h .chip{flex:none}',
  '.card-h .n{margin-left:auto;font-weight:500;color:var(--texto-3);',
  'font-size:12px;letter-spacing:0}',
  '.card-h .exp{margin-left:10px;padding:4px 10px;font-size:12px;font-weight:500;white-space:nowrap}',
  '.card-h .n+.exp{margin-left:12px}',
  '.card-b{padding:18px}',

  /* 4. KPI — cartoes soltos, e MENORES.
        Decisao de 18/09: o numero grande chama o olho primeiro e e o dado
        menos interessante da pagina. Quem explica e a tabela. */
  '.kpis{display:grid;gap:14px;grid-template-columns:repeat(5,1fr);',
  'background:none;border:0;border-radius:0;margin-bottom:16px}',
  '@media(max-width:1250px){.kpis{grid-template-columns:repeat(3,1fr)}}',
  '@media(max-width:700px){.kpis{grid-template-columns:repeat(2,1fr)}}',
  '.kpi{position:relative;overflow:hidden;display:flex;align-items:center;',
  'gap:10px;min-width:0;',
  'background:var(--cartao-fundo);border:var(--cartao-borda);',
  'border-radius:var(--r-g);box-shadow:var(--sombra);padding:13px 14px;',
  'backdrop-filter:var(--cartao-blur);-webkit-backdrop-filter:var(--cartao-blur)}',
  '.kpi .ring{width:30px;height:30px;flex:0 0 30px;border:0;border-radius:50%;',
  'background:var(--acento-veu);display:flex;align-items:center;justify-content:center}',
  '.ic{width:16px;height:16px}',
  '.kpi .tx{min-width:0}',
  '.kpi .lb{font-size:11.5px;font-weight:500;color:var(--texto-2);',
  'text-transform:none;letter-spacing:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
  '.kpi .vl{font-size:22px;font-weight:700;letter-spacing:-.015em;color:var(--texto);',
  'line-height:1.15;white-space:nowrap}',

  /* 5. controles */
  /* Era `flex-wrap` com largura intrinseca: cada select nascia do tamanho do
     texto mais longo da lista, entao "Evento" ficava gigante, "UF" minusculo,
     e a linha quebrava em lugar diferente a cada coleta. Grade de colunas
     iguais resolve — o alinhamento deixa de depender do conteudo. */
  '.filtros{display:grid;gap:12px 14px;align-items:end;',
  'grid-template-columns:repeat(auto-fit,minmax(200px,1fr))}',
  '.fg{display:flex;flex-direction:column;gap:4px;min-width:0}',
  '.fg select,.fg input,.fg button{width:100%}',
  '.fg label{font-size:11px;font-weight:600;color:var(--texto-3);',
  'text-transform:none;letter-spacing:0}',
  'select,input,button{background:var(--superficie-2);color:var(--texto);',
  'border:1px solid var(--borda);border-radius:var(--r-p);padding:7px 11px;',
  'font:inherit;font-size:13px;height:auto}',
  'button{cursor:pointer}',
  'button:hover{border-color:var(--borda-forte);color:var(--texto)}',
  'select:focus,input:focus,button:focus-visible{outline:2px solid var(--acento);',
  'outline-offset:1px;border-color:var(--borda-forte)}',
  /* ── seleção de veículos e texto pro lojista ─────────────────────── */
  '.barra-corte{display:flex;align-items:center;gap:12px;flex-wrap:wrap;',
  'padding-bottom:0}',
  '.barra-corte label{font-size:11px;font-weight:600;color:var(--texto-3)}',
  '.barra-corte input[type=range]{flex:1 1 200px;max-width:340px;accent-color:var(--acento-cheio);',
  'padding:0;border:0;background:none;height:auto}',
  '.barra-corte output{font-size:14px;font-weight:700;color:var(--texto);',
  'min-width:46px;font-variant-numeric:tabular-nums}',
  '#btn_msg{margin-left:auto}',
  'th.sel,td.sel{width:34px;text-align:center;padding-left:12px;padding-right:0}',
  'td.sel input,th.sel input{width:15px;height:15px;accent-color:var(--acento-cheio);',
  'cursor:pointer;padding:0;border:0;background:none;height:auto}',
  '#saida_msg textarea{width:100%;margin-top:6px;font-family:ui-monospace,SFMono-Regular,',
  'Consolas,monospace;font-size:12px;line-height:1.5;resize:vertical;',
  'background:var(--superficie-2);color:var(--texto);border:1px solid var(--borda);',
  'border-radius:var(--r-p);padding:10px}',
  '.msg_acoes{display:flex;align-items:center;gap:10px;margin-top:8px}',
  '.nota{margin-top:12px;padding-top:12px;border-top:1px solid var(--borda);',
  'font-size:12px;color:var(--texto-2);line-height:1.6}',

  /* 6. tabela.
        O alinhamento NAO segue o modelo, de proposito: o modelo centraliza
        porque tem 6 colunas curtas; aqui sao nove, quase todas numero. Numero
        se compara pela direita. O `thead th` do tema tem especificidade 2, e
        por isso a regra daqui precisa dela tambem — com `th` puro o tema
        vencia e a tabela inteira ia pro centro. */
  'table{border-collapse:collapse;width:100%;font-size:12.5px}',
  'thead th,tbody td{padding:9px 10px;border-bottom:1px solid var(--borda);',
  'text-align:right;white-space:nowrap}',
  /* o tema alinha a primeira coluna a esquerda; aqui a primeira e Aderencia,
     que e numero */
  'thead th:first-child,tbody td:first-child{text-align:right}',
  'thead th.tx,tbody td.tx{text-align:left}',
  'thead th{background:var(--superficie-2);position:sticky;top:0;z-index:1;',
  'font-weight:600;color:var(--texto-2);font-size:11.5px;',
  'text-transform:none;letter-spacing:0}',
  'tbody tr{cursor:pointer}',
  'tbody tr:hover td{background:var(--acento-veu)}',
  /* Invertido em 23/09: dado virou o nivel 1 (primeira linha do par) e
     ctxr o nivel 2. Border e padding trocam de dono junto -- e a borda
     que separa um par do proximo tem que ficar na linha de BAIXO, seja
     qual for; a propagacao de hover/selecao so alcanca o irmao SEGUINTE
     em CSS puro, entao o sentido virou dado->ctxr. */
  'tr.sel td,tr.sel+tr.ctxr td{background:var(--acento-veu)}',
  'tr.dado td{border-bottom:0;padding:9px 10px 1px}',
  'tr.dado:hover td,tr.dado:hover+tr.ctxr td{background:var(--acento-veu)}',
  'tr.ctxr td{padding-top:2px;padding-bottom:9px;font-size:11.5px;color:var(--texto-3)}',
  'tr.ctxr{border-bottom:1px solid var(--borda)}',
  'tr.ctxr .uf{color:var(--texto);font-weight:600;letter-spacing:.3px}',
  '.wrap{overflow:auto;max-height:62vh}',
  '.vazio{padding:26px 18px;color:var(--texto-3);text-align:center}',
  'td.nm{max-width:250px;overflow:hidden;text-overflow:ellipsis}',

  /* 7. o resto dos componentes proprios */
  'a.lk{color:var(--acento);text-decoration:none;border-bottom:1px dotted currentColor}',
  'a.lk:hover{border-bottom-style:solid}',
  '.grid{display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:start}',
  /* sem min-width:0 a tabela larga empurra a coluna vizinha e a PAGINA ganha
     rolagem horizontal; com ele quem rola e a tabela, dentro do cartao */
  '.grid>*{min-width:0}',
  '@media(max-width:1200px){.grid{grid-template-columns:1fr}}',
  '.xg{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:14px}',
  '.xk{flex:1 1 170px;background:var(--superficie-2);border:1px solid var(--borda);',
  'border-left:3px solid var(--acento);border-radius:var(--r-m);padding:9px 12px}',
  /* `>` e nao descendente, e isso e uma correcao (21/09): a regra antiga
     pegava QUALQUER span dentro do bloco, inclusive os `.dim` que rotulam
     cada telefone do contato. O efeito era o contato sair empilhado, um
     dado por linha, quando ele e uma lista horizontal:

         contato@loja.exemplo
         (1 de 2)
         (71) 9xxxx-xxxx
         WhatsApp

     O `>` limita o bloco ao rotulo do cartao, que e filho direto. */
  '.xk>span{display:block;color:var(--texto-3);font-size:11px;',
  'text-transform:none;letter-spacing:0}',
  '.xk b{display:block;font-size:16px;font-weight:650;margin-top:2px}',
  '.xk i{display:block;color:var(--texto-3);font-size:11px;font-style:normal;margin-top:2px}',
  '.xk a{color:var(--acento)}',
  /* ── ICONE DE AJUDA, colado no rotulo ──────────────────────────────
     Circulo de 14px com um "?" dentro. Caractere e nao SVG porque "?" e
     ASCII: nao vira emoji colorido em nenhum sistema, que e o motivo de o
     sol e a lua do botao de tema serem desenhados.
     O `.xk .ajuda` existe porque `.xk i{display:block}` colocaria o icone
     numa linha so dele -- duas classes ganham de uma classe e um elemento. */
  '.ajuda{display:inline-flex;align-items:center;justify-content:center;',
  'width:14px;height:14px;margin-left:5px;border-radius:50%;vertical-align:middle;',
  'border:1px solid var(--texto-3);color:var(--texto-3);',
  'font-size:10px;font-weight:700;font-style:normal;line-height:1;cursor:help}',
  '.ajuda:hover,.ajuda:focus-visible{border-color:var(--acento);color:var(--acento)}',
  '.xk .ajuda{display:inline-flex;margin-top:0}',
  /* na dica das categorias, a linha da loja aberta vem marcada: a lista das
     sete so ajuda se disser ONDE esta loja cai */
  '.dica .aqui th,.dica .aqui td{color:var(--acento);font-weight:650}',
  /* ── A PRIMEIRA LINHA DO EXTRATO ────────────────────────────────────
     resumo a ESQUERDA, categoria do cliente a direita, contato inteiro na
     linha de baixo. O resumo cresce (`1 1`) e a categoria nao (`0 1`):
     ela tem tres palavras e um numero, e o espaco que sobrar pertence ao
     texto corrido, nao a caixa de rotulo. */
  '.xk.resumo{flex:1 1 380px}',
  '.xk.resumo b{font-size:13.5px;font-weight:600;line-height:1.5}',
  '.xk.resumo i{font-size:12px;color:var(--texto-2);margin-top:3px;line-height:1.5}',
  '.xk.cat{flex:0 1 260px}',
  /* `1 1 100%` quebra a linha sozinho, sem precisar de style embutido */
  '.xk.contato{flex:1 1 100%}',
  '.xk.contato b{font-size:13px;font-weight:400;line-height:1.7}',
  /* `.tag` ja vem do tema; aqui so a variante de aviso */
  '.tag.w{background:color-mix(in srgb,var(--atencao) 20%,transparent);color:var(--atencao)}',
  /* farol de oferta: vermelho e verde reusam --negativo e --positivo, que ja
     leem como vermelho e verde de verdade. O amarelo NAO reusa --atencao --
     esse token e o vinho da marca (fica marrom, nao amarelo, ver o `.tag.w`
     acima), e um farol precisa das tres cores reais pra funcionar como
     farol. Por isso e cor literal, como a barra de score: e dado, nao voz
     de marca. */
  '.farol{display:inline-block;width:9px;height:9px;border-radius:50%;',
  'margin-right:5px;vertical-align:middle;flex:none}',
  '.farol.vermelho{background:var(--negativo)}',
  '.farol.amarelo{background:#E3A008}',
  '.farol.verde{background:var(--positivo)}',
  '.dim{color:var(--texto-3)}',
  '.mono{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:11.5px}',
  'code{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:12px;',
  'background:var(--superficie-2);padding:1px 5px;border-radius:6px}',
  /* a cor da barra e calculada por VALOR, nao posicao -- ver corScore() no
     APP. Aqui so o fallback (nunca deveria aparecer: barra() sempre define
     a cor inline antes de qualquer render). */
  '.bar{display:inline-block;height:6px;background:var(--marca-azul-claro);',
  'border-radius:99px;vertical-align:middle}',
  '.aviso{border-color:var(--negativo)}',
  '.aviso .card-h{color:var(--negativo);border-bottom-color:var(--negativo)}',
  '.aviso ul{margin:0;padding-left:18px}',
  '.aviso li{margin-bottom:5px}',
  '.ctx{background:var(--acento-veu);border:1px solid var(--borda);',
  'border-radius:var(--r-m);padding:10px 14px;margin-bottom:16px;font-size:12.5px}',

  /* 8. glossario.
        O modelo manda que ele seja bloco proprio e nunca rodape de outro
        cartao. Aqui ele ja e uma TELA inteira, que separa mais ainda. */
  /* ── DICA: UM balao so, reaproveitado ──────────────────────────────
     Serve o icone de atencao no topo e cada linha da tabela de veiculos.
     `position:fixed` e nao `absolute`, e isso nao e preferencia: a lista de
     veiculos mora dentro de um `.wrap` com `overflow:auto`, e balao
     absoluto dentro de caixa que rola e cortado na borda dela — nasceria
     pela metade ou invisivel. Quem posiciona e o JS, por
     getBoundingClientRect.
     `pointer-events:none` porque o balao costuma nascer POR CIMA do que o
     abriu: sem isso ele rouba o mouse do proprio alvo, o alvo recebe
     `mouseleave`, o balao some, o mouse volta pro alvo, o balao volta — e a
     tela pisca sozinha. */
  '.dica{position:fixed;z-index:60;display:none;pointer-events:none;',
  /* Largura pelo CONTEUDO, e nao 100% do teto: com largura fixa a coluna
     Leitura quebrava em quatro linhas por indicador e o balao passava de
     450px de altura, saindo pela base da tela. Com max-content a tabela
     ocupa o que precisa ate o teto, e a altura cai pela metade. */
  'width:max-content;max-width:min(700px,94vw);background:var(--superficie);',
  'border:var(--cartao-borda);border-radius:var(--r-m);box-shadow:var(--sombra);',
  'padding:12px 14px;color:var(--texto);font-size:12px;line-height:1.5}',
  '.dica .dica-t{font-weight:650;font-size:12.5px;margin-bottom:8px}',
  '.dica ul{margin:0;padding-left:16px}',
  '.dica li+li{margin-top:6px}',
  /* balao dos botoes de exportar (08/12): texto corrido, entao teto estreito */
  '.dica .dica-exp{max-width:320px}',
  '.dica table{width:100%;border-collapse:collapse;font-size:11.5px}',
  '.dica th{text-align:right;font-weight:600;color:var(--texto-3);',
  'padding:3px 7px;white-space:nowrap;border-bottom:1px solid var(--borda)}',
  '.dica td{text-align:right;padding:3px 7px;white-space:nowrap;',
  'border-bottom:1px solid var(--grade)}',
  '.dica tbody th{font-weight:650;color:var(--texto);border-bottom:1px solid var(--grade)}',
  '.dica th.tx,.dica td.tx{text-align:left;white-space:normal}',
  '.dica .fora{color:var(--texto-3);font-weight:400}',
  '.dica .dica-p{color:var(--texto-3);font-size:11.5px;margin-top:9px}',
  /* a celula que guarda a dica precisa dizer que guarda alguma coisa */
  '.comp{cursor:help}',
  '.comp:hover{color:var(--acento)}',

  /* O glossario acompanha a largura da pagina (ele e o fim dela agora, nao
     uma tela a parte). Quem limita a linha e o TEXTO, nao o cartao — bloco
     estreito debaixo de um largo pareceria desalinhado. */
  /* ── GLOSSARIO ─────────────────────────────────────────────────────
     Um bloco so, fechado ate clicarem. O <details> E o cartao: o cabecalho
     inteiro e a area de clique. */
  /* As regras de `<details>`-como-cartao valem pro glossario E pro extrato
     (21/09). Sao os dois blocos que abrem e fecham, e duplicar a folha faria
     um deles apodrecer: o cabecalho inteiro e a area de clique, o marcador
     nativo some, e a seta gira. */
  '.gl,.dobra{padding:0}',
  '.gl>summary,.dobra>summary{cursor:pointer;list-style:none;border-radius:var(--r-g)}',
  '.gl>summary::-webkit-details-marker,.dobra>summary::-webkit-details-marker{display:none}',
  '.gl>summary:focus-visible,.dobra>summary:focus-visible{outline:2px solid var(--acento);',
  'outline-offset:-2px}',
  '.gl[open]>summary,.dobra[open]>summary{border-radius:var(--r-g) var(--r-g) 0 0}',
  '.gl .seta,.dobra .seta{color:var(--texto-3);font-size:12px;transition:transform .15s}',
  '.gl[open] .seta,.dobra[open] .seta{transform:rotate(180deg)}',
  /* no extrato o `#id` da loja ja foi pra direita pelo `.card-h .n`; a seta
     vem depois dele, colada na borda */
  '.dobra .seta{margin-left:10px}',
  '.dobra>summary:hover{background:var(--superficie-2)}',
  '.gl .n{margin-left:auto;margin-right:10px}',
  '.gl-sub{display:flex;align-items:center;gap:10px;margin:26px 0 10px;',
  'font-size:13.5px;font-weight:650;color:var(--texto)}',
  '.gl-sub:first-child{margin-top:0}',
  /* ── ALINHAMENTO (21/09) ───────────────────────────────────────────
     O chip do titulo de secao empurrava o TEXTO do titulo 36px pra dentro,
     enquanto termo, definicao e tabela comecavam colados na borda do
     cartao: duas margens esquerdas diferentes na mesma coluna de leitura,
     alternando a cada secao. Agora o chip e a unica coisa que fica na
     margem e todo o resto nasce na MESMA vertical.
     44px = 34 do chip (ver .chip la em cima) + 10 do intervalo do flex;
     se um dos dois mudar, este numero muda junto. */
  /* ── E OCUPA A LARGURA TODA (21/09) ────────────────────────────────
     O cartao tem 1.300px e o texto usava 645 deles: metade do bloco em
     branco, com tudo encostado na esquerda. Limitar a LINHA continua certo
     — linha de 200 caracteres nao se le —, so que a forma de limitar era
     deixar o resto vazio.

     `columns:2 34em` resolve as duas coisas de uma vez: no maximo duas
     colunas, cada uma com pelo menos 34em. Onde nao cabem duas, vira uma
     sozinha — sem media query, e a medida da linha nunca passa do que se
     le. O `break-inside` impede que um verbete seja partido ao meio pela
     quebra de coluna, e que um termo fique orfao no pe de uma delas. */
  '.gl dl{padding-left:44px;columns:2 34em;column-gap:44px}',
  '.gl dt{break-inside:avoid;break-after:avoid}',
  /* `break-before:avoid` no dd, e nao so `break-inside`: sem ele o TERMO
     fica no pe de uma coluna e a tabela que o explica aparece na outra,
     desgarrada. Com os dois mais o `break-after` do dt, o verbete inteiro
     -- termo, definicoes e tabela -- vira um bloco que a coluna leva junto
     ou nao leva. Aconteceu com as sete categorias de cliente. */
  '.gl dd{break-inside:avoid;break-before:avoid}',
  '@media(max-width:620px){.gl dl{padding-left:0}}',
  '.gl .sub{max-width:92ch}',
  '.gl h2{font-size:13px;margin:0 0 4px;color:var(--acento);',
  'text-transform:none;letter-spacing:0}',
  '.gl .sub{color:var(--texto-3);font-size:12.5px;margin:0 0 16px}',
  '.gl dl{margin:0}',
  '.gl dt{font-weight:650;margin-top:16px;font-size:13px;color:var(--texto)}',
  '.gl dt:first-child{margin-top:0}',
  '.gl dd{margin:3px 0 0;color:var(--texto-2);line-height:1.65}',
  '.gl dd+dd{margin-top:6px}',
  '.gl .ex{color:var(--texto-3);font-size:12.5px}',
  '.gl table{margin-top:8px;font-size:12.5px;border:1px solid var(--borda)}',
  '.gl td,.gl th{white-space:normal}',
  '.gl .st-in{color:var(--positivo);font-weight:600}',
  '.gl .st-out{color:var(--texto-3)}'
].join('');

const CSS = [TEMA, PONTE].join('');

/* As QUATRO artes da marca, em data URI. Injetadas por `_aplica-modelo.js` a
   partir de design/marca/cars2you/.

   Duas larguras x duas cores. O TEMA escolhe a cor -- a escura (#3A4552, o
   mesmo tom do texto) no claro, a branca no escuro, porque o azul da marca
   some no fundo escuro (1,65:1). A LARGURA DA TELA escolhe a arte, e quem faz
   isso e o CSS: extensa na web, curta ("c2y") abaixo de 620px. */
const LOGOS = {
/* LOGOS:INICIO */
  claro_extensa: 'data:image/svg+xml;base64,PHN2ZyB2aWV3Qm94PSIwIDAgOTMzIDE2OCIgd2lkdGg9IjkzMyIgaGVpZ2h0PSIxNjgiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyIgeG1sbnM6eGxpbms9Imh0dHA6Ly93d3cudzMub3JnLzE5OTkveGxpbmsiIHhtbDpzcGFjZT0icHJlc2VydmUiIG92ZXJmbG93PSJoaWRkZW4iPjxkZWZzPjxjbGlwUGF0aCBpZD0iY2xpcDAiPjxyZWN0IHg9IjIwIiB5PSIxNCIgd2lkdGg9IjkzMyIgaGVpZ2h0PSIxNjgiLz48L2NsaXBQYXRoPjwvZGVmcz48ZyBjbGlwLXBhdGg9InVybCgjY2xpcDApIiB0cmFuc2Zvcm09InRyYW5zbGF0ZSgtMjAgLTE0KSI+PHBhdGggZD0iTTU0MC40MTggNjMuOTcwMyA1NDAuNDE4IDM4Ljk4NTEgNDY1LjQ2MyAzOC45ODUxIDQ2NS40NjMgMTQgNTQwLjQxOCAxNCA1NDAuNDE4IDM4Ljk4NTEgNTY1LjQwMyAzOC45ODUxIDU2NS40MDMgNjMuOTcwMyA1NDAuNDE4IDYzLjk3MDNaTTQ2NS40NjMgMTM4LjkyNiA0NjUuNDYzIDg4Ljk1NTQgNDkwLjQ0OCA4OC45NTU0IDQ5MC40NDggMTEzLjk0MSA1NjUuNDAzIDExMy45NDEgNTY1LjQwMyAxMzguOTI2IDQ2NS40NjMgMTM4LjkyNlpNNDkwLjQ0OCA4OC45NTU0IDQ5MC40NDggNjMuOTcwMyA1NDAuNDE4IDYzLjk3MDMgNTQwLjQxOCA4OC45NTU0IDQ5MC40NDggODguOTU1NFoiIGZpbGw9IiMzQTQ1NTIiLz48cGF0aCBkPSJNMzE5Ljc0OSA0My4zODI1IDMxNC43NTIgNjQuMDcwMkMzMTAuMzU1IDYxLjc3MTYgMzAzLjk1OSA2MC41NzIzIDI5OC44NjIgNjAuNTcyMyAyODUuNTcgNjAuNTcyMyAyNzYuMDc1IDY5Ljk2NjcgMjc2LjA3NSA4Ni4yNTdMMjc2LjA3NSAxMzguOTI2IDI1NS4xODggMTM4LjkyNiAyNTUuMTg4IDQzLjE4MjYgMjc1Ljg3NSA0My4xODI2IDI3NS44NzUgNTMuOTc2MkMyODIuMTcyIDQ0Ljg4MTYgMjkxLjk2NiA0MC42ODQxIDMwMy42NTkgNDAuNjg0MSAzMTUuMzUyIDQwLjY4NDEgMzE0Ljk1MiA0MS40ODM2IDMxOS43NDkgNDMuMzgyNVoiIGZpbGw9IiMzQTQ1NTIiLz48cGF0aCBkPSJNNDA0LjE5OSA2Ny4xNjg0QzM5OC40MDIgNjMuNTcwNSAzODYuNTEgNTguOTczMiAzNzQuNjE3IDU4Ljk3MzIgMzYyLjcyNCA1OC45NzMyIDM1Ni41MjcgNjMuNTcwNSAzNTYuNTI3IDcwLjM2NjUgMzU2LjUyNyA3Ny4xNjI0IDM2My41MjMgNzguOTYxMyAzNzIuMzE4IDgwLjI2MDZMMzgyLjIxMiA4MS43NTk3QzQwMy4xIDg0Ljc1NzkgNDE1LjQ5MiA5My42NTI2IDQxNS40OTIgMTEwLjA0MyA0MTUuNDkyIDEyNi40MzMgMzk5LjUwMiAxNDEuMzI0IDM3MS45MTggMTQxLjMyNCAzNDQuMzM1IDE0MS4zMjQgMzQ0LjgzNCAxMzkuNDI1IDMzMC44NDMgMTI5LjAzMkwzNDAuNTM3IDExMy4zNDFDMzQ3LjQzMyAxMTguNjM4IDM1Ni41MjcgMTIzLjEzNSAzNzIuMTE4IDEyMy4xMzUgMzg3LjcwOSAxMjMuMTM1IDM5My45MDUgMTE4LjYzOCAzOTMuOTA1IDExMS40NDIgMzkzLjkwNSAxMDQuMjQ2IDM4OC43MDggMTAyLjQ0NyAzNzcuMzE1IDEwMC44NDhMMzY3LjMyMSA5OS41NDkxQzM0Ni4xMzQgOTYuNjUwOCAzMzQuODQgODYuODU2NiAzMzQuODQgNzEuNDY1OCAzMzQuODQgNTYuMDc1IDM1MC4wMzEgNDAuNzg0MSAzNzQuNDE3IDQwLjc4NDEgMzk4LjgwMiA0MC43ODQxIDQwMy4zIDQ0LjQ4MTkgNDEzLjE5NCA1MC44NzgxTDQwNC4xOTkgNjcuMTY4NFoiIGZpbGw9IiMzQTQ1NTIiLz48cGF0aCBkPSJNNjQ0LjY1NiAxODIgNjIxLjQ3IDE4MiA2NTUuNzQ5IDEyMS43MzYgNjEzLjI3NSA0NS42ODExIDYzNi43NjEgNDUuNjgxMSA2NjcuNTQyIDEwMC42NDggNjk3LjIyNSA0NS42ODExIDcyMC4yMTEgNDUuNjgxMSA2NDQuNjU2IDE4MloiIGZpbGw9IiMzQTQ1NTIiLz48cGF0aCBkPSJNOTUyLjc3MiAxMDAuODQ4Qzk1Mi43NzIgMTMxLjMzIDkzMC43ODYgMTQzLjkyMyA5MDguMzk5IDE0My45MjMgODg2LjAxMiAxNDMuOTIzIDg2NC4wMjUgMTMxLjMzIDg2NC4wMjUgMTAwLjg0OEw4NjQuMDI1IDQ1LjY4MTEgODg1LjAxMyA0NS42ODExIDg4NS4wMTMgOTguOTQ5NEM4ODUuMDEzIDExNy40MzggODk1LjMwNyAxMjQuMjM0IDkwOC4zOTkgMTI0LjIzNCA5MjEuNDkxIDEyNC4yMzQgOTMxLjc4NSAxMTcuNDM4IDkzMS43ODUgOTguOTQ5NEw5MzEuNzg1IDQ1LjY4MTEgOTUyLjc3MiA0NS42ODExIDk1Mi43NzIgMTAwLjg0OFoiIGZpbGw9IiMzQTQ1NTIiLz48cGF0aCBkPSJNMTA2LjM3NiA1NS45NzUgOTIuOTg0MiA3MC4yNjY1Qzg2LjI4ODIgNjMuOTcwMyA3OS4xOTI0IDYwLjM3MjQgNjkuOTk3OSA2MC4zNzI0IDUzLjkwNzUgNjAuMzcyNCA0MS43MTQ4IDcyLjk2NDkgNDEuNzE0OCA5MS4wNTQxIDQxLjcxNDggMTA5LjE0MyA1My45MDc1IDEyMS43MzYgNjkuOTk3OSAxMjEuNzM2IDg2LjA4ODMgMTIxLjczNiA4Ny4zODc2IDExNy40MzggOTMuNDgzOSAxMTEuNzQyTDEwNi4zNzYgMTI2LjEzM0M5Ny42ODE0IDEzNi4yMjcgODQuODg5MSAxNDEuNDI0IDcwLjU5NzYgMTQxLjQyNCA0MC4xMTU3IDE0MS40MjQgMjAuMjI3NSAxMTkuNzM3IDIwLjIyNzUgOTEuMDU0MSAyMC4yMjc1IDYyLjM3MTIgNDAuMTE1NyA0MC42ODQxIDcwLjU5NzYgNDAuNjg0MSAxMDEuMDc5IDQwLjY4NDEgOTcuODgxMyA0NS44ODEgMTA2LjM3NiA1NS45NzVaIiBmaWxsPSIjM0E0NTUyIi8+PHBhdGggZD0iTTIyMS45MDggMTM4LjkyNiAyMDEuMDIgMTM4LjkyNiAyMDEuMDIgMTI3LjQzMkMxOTQuNDI0IDEzNS45MjcgMTg0LjUzIDE0MS40MjQgMTcwLjkzOCAxNDEuNDI0IDE0NC4xNTQgMTQxLjQyNCAxMjMuMDY2IDEyMC4zMzcgMTIzLjA2NiA5MS4wNTQxIDEyMy4wNjYgNjEuNzcxNiAxNDQuMTU0IDQwLjY4NDEgMTcwLjkzOCA0MC42ODQxIDE5Ny43MjIgNDAuNjg0MSAxOTQuNDI0IDQ2LjI4MDggMjAxLjAyIDU0Ljc3NTdMMjAxLjAyIDQzLjE4MjYgMjIxLjkwOCA0My4xODI2IDIyMS45MDggMTM4LjkyNlpNMTQ0LjU1NCA5MS4wNTQxQzE0NC41NTQgMTA3Ljg0NCAxNTUuNDQ3IDEyMS43MzYgMTczLjQzNiAxMjEuNzM2IDE5MS40MjYgMTIxLjczNiAyMDIuMzE5IDEwOC41NDQgMjAyLjMxOSA5MS4wNTQxIDIwMi4zMTkgNzMuNTY0NSAxOTAuNzI2IDYwLjM3MjQgMTczLjQzNiA2MC4zNzI0IDE1Ni4xNDcgNjAuMzcyNCAxNDQuNTU0IDc0LjI2NDEgMTQ0LjU1NCA5MS4wNTQxWiIgZmlsbD0iIzNBNDU1MiIvPjxwYXRoIGQ9Ik04MzUuMTQzIDkzLjU1MjdDODM1LjE0MyAxMjIuMjM2IDgxMy4xNTYgMTQzLjkyMyA3ODMuNTczIDE0My45MjMgNzUzLjk5MSAxNDMuOTIzIDczMi4xMDQgMTIyLjIzNiA3MzIuMTA0IDkzLjU1MjcgNzMyLjEwNCA2NC44Njk3IDc1My45OTEgNDMuMTgyNiA3ODMuNTczIDQzLjE4MjYgODEzLjE1NiA0My4xODI2IDgzNS4xNDMgNjQuODY5NyA4MzUuMTQzIDkzLjU1MjdaTTc1My41OTEgOTMuNTUyN0M3NTMuNTkxIDExMS42NDIgNzY2LjQ4MyAxMjQuMjM0IDc4My41NzMgMTI0LjIzNCA4MDAuNjYzIDEyNC4yMzQgODEzLjY1NSAxMTEuNjQyIDgxMy42NTUgOTMuNTUyNyA4MTMuNjU1IDc1LjQ2MzQgODAwLjY2MyA2Mi44NzA5IDc4My41NzMgNjIuODcwOSA3NjYuNDgzIDYyLjg3MDkgNzUzLjU5MSA3NS40NjM0IDc1My41OTEgOTMuNTUyN1oiIGZpbGw9IiMzQTQ1NTIiLz48L2c+PC9zdmc+',
  claro_curta: 'data:image/svg+xml;base64,PHN2ZyB2aWV3Qm94PSIwIDAgOTkwIDQ1NCIgd2lkdGg9Ijk5MCIgaGVpZ2h0PSI0NTQiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyIgeG1sbnM6eGxpbms9Imh0dHA6Ly93d3cudzMub3JnLzE5OTkveGxpbmsiIHhtbDpzcGFjZT0icHJlc2VydmUiIG92ZXJmbG93PSJoaWRkZW4iPjxnIHRyYW5zZm9ybT0idHJhbnNsYXRlKDk2IC0xOTcpIj48cGF0aCBkPSJNMjE5Ljc4IDEzOC4yNTggMTg1LjU4MyAxNzUuMjczQzE2OC41MjEgMTU4Ljk2OSAxNTAuMzc2IDE0OS42NDIgMTI2Ljk1MiAxNDkuNjQyIDg1Ljg4NzYgMTQ5LjY0MiA1NC44MDAzIDE4Mi4yNSA1NC44MDAzIDIyOS4xNzkgNTQuODAwMyAyNzYuMTA4IDg1Ljg4NzYgMzA4LjcxNiAxMjYuOTUyIDMwOC43MTYgMTUwLjQ0OCAzMDguNzE2IDE3MS4zNDEgMjk3LjU1MyAxODYuODg1IDI4Mi43OTFMMjE5Ljc4IDMyMC4wOTlDMTk3LjU4NSAzNDYuMjQ1IDE2NC45OCAzNTkuNzU4IDEyOC40NyAzNTkuNzU4IDUwLjc1MTcgMzU5LjY4NCAwIDMwMy41MDEgMCAyMjkuMTc5IDAgMTU0Ljg1NiA1MC43NTE3IDk4LjYwMDEgMTI4LjU0MiA5OC42MDAxIDE2NC45OCA5OC42MDAxIDE5OC4xNjMgMTEyLjA0IDIxOS44NTEgMTM4LjI1OEwyMTkuNzggMTM4LjI1OFoiIGZpbGw9IiMzQTQ1NTIiIHRyYW5zZm9ybT0ibWF0cml4KDEgMCAwIDEuMDAxMzEgLTk2IDE5NykiLz48cGF0aCBkPSJNNTMyLjI5MSAxNDMuODIyIDUzMi4yOTEgNzEuODcgMzQyLjQzNiA3MS44NyAzNDIuNDM2IDAgNTMyLjI5MSAwIDUzMi4yOTEgNzEuOTUxNiA1OTUuNTk5IDcxLjk1MTYgNTk1LjU5OSAxNDMuOTAzIDUzMi4yOTEgMTQzLjkwMyA1MzIuMjkxIDE0My44MjJaTTM0Mi40MzYgMzU5LjY3NiAzNDIuNDM2IDIxNS44NTUgNDA1Ljc0NCAyMTUuODU1IDQwNS43NDQgMjg3LjgwNiA1OTUuNTk5IDI4Ny44MDYgNTk1LjU5OSAzNTkuNzU4IDM0Mi40MzYgMzU5Ljc1OCAzNDIuNDM2IDM1OS42NzZaTTQwNS42NzMgMjE1Ljc3MyA0MDUuNjczIDE0My44MjIgNTMyLjIxOCAxNDMuODIyIDUzMi4yMTggMjE1Ljc3MyA0MDUuNjczIDIxNS43NzNaIiBmaWxsPSIjM0E0NTUyIiB0cmFuc2Zvcm09Im1hdHJpeCgxIDAgMCAxLjAwMTMxIC05NiAxOTcpIi8+PHBhdGggZD0iTTc5Ni45NzEgNDUzLjAyOSA3MzcuNzY4IDQ1My4wMjkgODI1LjM0NCAyOTYuMzMxIDcxNi44NSA5OC42MDAxIDc3Ni44NTEgOTguNjAwMSA4NTUuNDUxIDI0MS41MiA5MzEuMzAzIDk4LjYwMDEgOTkwIDk4LjYwMDEgNzk2Ljk3MSA0NTMuMDI5WiIgZmlsbD0iIzNBNDU1MiIgdHJhbnNmb3JtPSJtYXRyaXgoMSAwIDAgMS4wMDEzMSAtOTYgMTk3KSIvPjwvZz48L3N2Zz4=',
  escuro_extensa: 'data:image/svg+xml;base64,PHN2ZyB2aWV3Qm94PSIwIDAgOTMzIDE2OCIgd2lkdGg9IjkzMyIgaGVpZ2h0PSIxNjgiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyIgeG1sbnM6eGxpbms9Imh0dHA6Ly93d3cudzMub3JnLzE5OTkveGxpbmsiIHhtbDpzcGFjZT0icHJlc2VydmUiIG92ZXJmbG93PSJoaWRkZW4iPjxkZWZzPjxjbGlwUGF0aCBpZD0iY2xpcDAiPjxyZWN0IHg9IjIwIiB5PSIxNCIgd2lkdGg9IjkzMyIgaGVpZ2h0PSIxNjgiLz48L2NsaXBQYXRoPjwvZGVmcz48ZyBjbGlwLXBhdGg9InVybCgjY2xpcDApIiB0cmFuc2Zvcm09InRyYW5zbGF0ZSgtMjAgLTE0KSI+PHBhdGggZD0iTTU0MC40MTggNjMuOTcwMyA1NDAuNDE4IDM4Ljk4NTEgNDY1LjQ2MyAzOC45ODUxIDQ2NS40NjMgMTQgNTQwLjQxOCAxNCA1NDAuNDE4IDM4Ljk4NTEgNTY1LjQwMyAzOC45ODUxIDU2NS40MDMgNjMuOTcwMyA1NDAuNDE4IDYzLjk3MDNaTTQ2NS40NjMgMTM4LjkyNiA0NjUuNDYzIDg4Ljk1NTQgNDkwLjQ0OCA4OC45NTU0IDQ5MC40NDggMTEzLjk0MSA1NjUuNDAzIDExMy45NDEgNTY1LjQwMyAxMzguOTI2IDQ2NS40NjMgMTM4LjkyNlpNNDkwLjQ0OCA4OC45NTU0IDQ5MC40NDggNjMuOTcwMyA1NDAuNDE4IDYzLjk3MDMgNTQwLjQxOCA4OC45NTU0IDQ5MC40NDggODguOTU1NFoiIGZpbGw9IiNGRkZGRkYiLz48cGF0aCBkPSJNMzE5Ljc0OSA0My4zODI1IDMxNC43NTIgNjQuMDcwMkMzMTAuMzU1IDYxLjc3MTYgMzAzLjk1OSA2MC41NzIzIDI5OC44NjIgNjAuNTcyMyAyODUuNTcgNjAuNTcyMyAyNzYuMDc1IDY5Ljk2NjcgMjc2LjA3NSA4Ni4yNTdMMjc2LjA3NSAxMzguOTI2IDI1NS4xODggMTM4LjkyNiAyNTUuMTg4IDQzLjE4MjYgMjc1Ljg3NSA0My4xODI2IDI3NS44NzUgNTMuOTc2MkMyODIuMTcyIDQ0Ljg4MTYgMjkxLjk2NiA0MC42ODQxIDMwMy42NTkgNDAuNjg0MSAzMTUuMzUyIDQwLjY4NDEgMzE0Ljk1MiA0MS40ODM2IDMxOS43NDkgNDMuMzgyNVoiIGZpbGw9IiNGRkZGRkYiLz48cGF0aCBkPSJNNDA0LjE5OSA2Ny4xNjg0QzM5OC40MDIgNjMuNTcwNSAzODYuNTEgNTguOTczMiAzNzQuNjE3IDU4Ljk3MzIgMzYyLjcyNCA1OC45NzMyIDM1Ni41MjcgNjMuNTcwNSAzNTYuNTI3IDcwLjM2NjUgMzU2LjUyNyA3Ny4xNjI0IDM2My41MjMgNzguOTYxMyAzNzIuMzE4IDgwLjI2MDZMMzgyLjIxMiA4MS43NTk3QzQwMy4xIDg0Ljc1NzkgNDE1LjQ5MiA5My42NTI2IDQxNS40OTIgMTEwLjA0MyA0MTUuNDkyIDEyNi40MzMgMzk5LjUwMiAxNDEuMzI0IDM3MS45MTggMTQxLjMyNCAzNDQuMzM1IDE0MS4zMjQgMzQ0LjgzNCAxMzkuNDI1IDMzMC44NDMgMTI5LjAzMkwzNDAuNTM3IDExMy4zNDFDMzQ3LjQzMyAxMTguNjM4IDM1Ni41MjcgMTIzLjEzNSAzNzIuMTE4IDEyMy4xMzUgMzg3LjcwOSAxMjMuMTM1IDM5My45MDUgMTE4LjYzOCAzOTMuOTA1IDExMS40NDIgMzkzLjkwNSAxMDQuMjQ2IDM4OC43MDggMTAyLjQ0NyAzNzcuMzE1IDEwMC44NDhMMzY3LjMyMSA5OS41NDkxQzM0Ni4xMzQgOTYuNjUwOCAzMzQuODQgODYuODU2NiAzMzQuODQgNzEuNDY1OCAzMzQuODQgNTYuMDc1IDM1MC4wMzEgNDAuNzg0MSAzNzQuNDE3IDQwLjc4NDEgMzk4LjgwMiA0MC43ODQxIDQwMy4zIDQ0LjQ4MTkgNDEzLjE5NCA1MC44NzgxTDQwNC4xOTkgNjcuMTY4NFoiIGZpbGw9IiNGRkZGRkYiLz48cGF0aCBkPSJNNjQ0LjY1NiAxODIgNjIxLjQ3IDE4MiA2NTUuNzQ5IDEyMS43MzYgNjEzLjI3NSA0NS42ODExIDYzNi43NjEgNDUuNjgxMSA2NjcuNTQyIDEwMC42NDggNjk3LjIyNSA0NS42ODExIDcyMC4yMTEgNDUuNjgxMSA2NDQuNjU2IDE4MloiIGZpbGw9IiNGRkZGRkYiLz48cGF0aCBkPSJNOTUyLjc3MiAxMDAuODQ4Qzk1Mi43NzIgMTMxLjMzIDkzMC43ODYgMTQzLjkyMyA5MDguMzk5IDE0My45MjMgODg2LjAxMiAxNDMuOTIzIDg2NC4wMjUgMTMxLjMzIDg2NC4wMjUgMTAwLjg0OEw4NjQuMDI1IDQ1LjY4MTEgODg1LjAxMyA0NS42ODExIDg4NS4wMTMgOTguOTQ5NEM4ODUuMDEzIDExNy40MzggODk1LjMwNyAxMjQuMjM0IDkwOC4zOTkgMTI0LjIzNCA5MjEuNDkxIDEyNC4yMzQgOTMxLjc4NSAxMTcuNDM4IDkzMS43ODUgOTguOTQ5NEw5MzEuNzg1IDQ1LjY4MTEgOTUyLjc3MiA0NS42ODExIDk1Mi43NzIgMTAwLjg0OFoiIGZpbGw9IiNGRkZGRkYiLz48cGF0aCBkPSJNMTA2LjM3NiA1NS45NzUgOTIuOTg0MiA3MC4yNjY1Qzg2LjI4ODIgNjMuOTcwMyA3OS4xOTI0IDYwLjM3MjQgNjkuOTk3OSA2MC4zNzI0IDUzLjkwNzUgNjAuMzcyNCA0MS43MTQ4IDcyLjk2NDkgNDEuNzE0OCA5MS4wNTQxIDQxLjcxNDggMTA5LjE0MyA1My45MDc1IDEyMS43MzYgNjkuOTk3OSAxMjEuNzM2IDg2LjA4ODMgMTIxLjczNiA4Ny4zODc2IDExNy40MzggOTMuNDgzOSAxMTEuNzQyTDEwNi4zNzYgMTI2LjEzM0M5Ny42ODE0IDEzNi4yMjcgODQuODg5MSAxNDEuNDI0IDcwLjU5NzYgMTQxLjQyNCA0MC4xMTU3IDE0MS40MjQgMjAuMjI3NSAxMTkuNzM3IDIwLjIyNzUgOTEuMDU0MSAyMC4yMjc1IDYyLjM3MTIgNDAuMTE1NyA0MC42ODQxIDcwLjU5NzYgNDAuNjg0MSAxMDEuMDc5IDQwLjY4NDEgOTcuODgxMyA0NS44ODEgMTA2LjM3NiA1NS45NzVaIiBmaWxsPSIjRkZGRkZGIi8+PHBhdGggZD0iTTIyMS45MDggMTM4LjkyNiAyMDEuMDIgMTM4LjkyNiAyMDEuMDIgMTI3LjQzMkMxOTQuNDI0IDEzNS45MjcgMTg0LjUzIDE0MS40MjQgMTcwLjkzOCAxNDEuNDI0IDE0NC4xNTQgMTQxLjQyNCAxMjMuMDY2IDEyMC4zMzcgMTIzLjA2NiA5MS4wNTQxIDEyMy4wNjYgNjEuNzcxNiAxNDQuMTU0IDQwLjY4NDEgMTcwLjkzOCA0MC42ODQxIDE5Ny43MjIgNDAuNjg0MSAxOTQuNDI0IDQ2LjI4MDggMjAxLjAyIDU0Ljc3NTdMMjAxLjAyIDQzLjE4MjYgMjIxLjkwOCA0My4xODI2IDIyMS45MDggMTM4LjkyNlpNMTQ0LjU1NCA5MS4wNTQxQzE0NC41NTQgMTA3Ljg0NCAxNTUuNDQ3IDEyMS43MzYgMTczLjQzNiAxMjEuNzM2IDE5MS40MjYgMTIxLjczNiAyMDIuMzE5IDEwOC41NDQgMjAyLjMxOSA5MS4wNTQxIDIwMi4zMTkgNzMuNTY0NSAxOTAuNzI2IDYwLjM3MjQgMTczLjQzNiA2MC4zNzI0IDE1Ni4xNDcgNjAuMzcyNCAxNDQuNTU0IDc0LjI2NDEgMTQ0LjU1NCA5MS4wNTQxWiIgZmlsbD0iI0ZGRkZGRiIvPjxwYXRoIGQ9Ik04MzUuMTQzIDkzLjU1MjdDODM1LjE0MyAxMjIuMjM2IDgxMy4xNTYgMTQzLjkyMyA3ODMuNTczIDE0My45MjMgNzUzLjk5MSAxNDMuOTIzIDczMi4xMDQgMTIyLjIzNiA3MzIuMTA0IDkzLjU1MjcgNzMyLjEwNCA2NC44Njk3IDc1My45OTEgNDMuMTgyNiA3ODMuNTczIDQzLjE4MjYgODEzLjE1NiA0My4xODI2IDgzNS4xNDMgNjQuODY5NyA4MzUuMTQzIDkzLjU1MjdaTTc1My41OTEgOTMuNTUyN0M3NTMuNTkxIDExMS42NDIgNzY2LjQ4MyAxMjQuMjM0IDc4My41NzMgMTI0LjIzNCA4MDAuNjYzIDEyNC4yMzQgODEzLjY1NSAxMTEuNjQyIDgxMy42NTUgOTMuNTUyNyA4MTMuNjU1IDc1LjQ2MzQgODAwLjY2MyA2Mi44NzA5IDc4My41NzMgNjIuODcwOSA3NjYuNDgzIDYyLjg3MDkgNzUzLjU5MSA3NS40NjM0IDc1My41OTEgOTMuNTUyN1oiIGZpbGw9IiNGRkZGRkYiLz48L2c+PC9zdmc+',
  escuro_curta: 'data:image/svg+xml;base64,PHN2ZyB2aWV3Qm94PSIwIDAgOTkwIDQ1NCIgd2lkdGg9Ijk5MCIgaGVpZ2h0PSI0NTQiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyIgeG1sbnM6eGxpbms9Imh0dHA6Ly93d3cudzMub3JnLzE5OTkveGxpbmsiIHhtbDpzcGFjZT0icHJlc2VydmUiIG92ZXJmbG93PSJoaWRkZW4iPjxnIHRyYW5zZm9ybT0idHJhbnNsYXRlKDk2IC0xOTcpIj48cGF0aCBkPSJNMjE5Ljc4IDEzOC4yNTggMTg1LjU4MyAxNzUuMjczQzE2OC41MjEgMTU4Ljk2OSAxNTAuMzc2IDE0OS42NDIgMTI2Ljk1MiAxNDkuNjQyIDg1Ljg4NzYgMTQ5LjY0MiA1NC44MDAzIDE4Mi4yNSA1NC44MDAzIDIyOS4xNzkgNTQuODAwMyAyNzYuMTA4IDg1Ljg4NzYgMzA4LjcxNiAxMjYuOTUyIDMwOC43MTYgMTUwLjQ0OCAzMDguNzE2IDE3MS4zNDEgMjk3LjU1MyAxODYuODg1IDI4Mi43OTFMMjE5Ljc4IDMyMC4wOTlDMTk3LjU4NSAzNDYuMjQ1IDE2NC45OCAzNTkuNzU4IDEyOC40NyAzNTkuNzU4IDUwLjc1MTcgMzU5LjY4NCAwIDMwMy41MDEgMCAyMjkuMTc5IDAgMTU0Ljg1NiA1MC43NTE3IDk4LjYwMDEgMTI4LjU0MiA5OC42MDAxIDE2NC45OCA5OC42MDAxIDE5OC4xNjMgMTEyLjA0IDIxOS44NTEgMTM4LjI1OEwyMTkuNzggMTM4LjI1OFoiIGZpbGw9IiNGRkZGRkYiIHRyYW5zZm9ybT0ibWF0cml4KDEgMCAwIDEuMDAxMzEgLTk2IDE5NykiLz48cGF0aCBkPSJNNTMyLjI5MSAxNDMuODIyIDUzMi4yOTEgNzEuODcgMzQyLjQzNiA3MS44NyAzNDIuNDM2IDAgNTMyLjI5MSAwIDUzMi4yOTEgNzEuOTUxNiA1OTUuNTk5IDcxLjk1MTYgNTk1LjU5OSAxNDMuOTAzIDUzMi4yOTEgMTQzLjkwMyA1MzIuMjkxIDE0My44MjJaTTM0Mi40MzYgMzU5LjY3NiAzNDIuNDM2IDIxNS44NTUgNDA1Ljc0NCAyMTUuODU1IDQwNS43NDQgMjg3LjgwNiA1OTUuNTk5IDI4Ny44MDYgNTk1LjU5OSAzNTkuNzU4IDM0Mi40MzYgMzU5Ljc1OCAzNDIuNDM2IDM1OS42NzZaTTQwNS42NzMgMjE1Ljc3MyA0MDUuNjczIDE0My44MjIgNTMyLjIxOCAxNDMuODIyIDUzMi4yMTggMjE1Ljc3MyA0MDUuNjczIDIxNS43NzNaIiBmaWxsPSIjRkZGRkZGIiB0cmFuc2Zvcm09Im1hdHJpeCgxIDAgMCAxLjAwMTMxIC05NiAxOTcpIi8+PHBhdGggZD0iTTc5Ni45NzEgNDUzLjAyOSA3MzcuNzY4IDQ1My4wMjkgODI1LjM0NCAyOTYuMzMxIDcxNi44NSA5OC42MDAxIDc3Ni44NTEgOTguNjAwMSA4NTUuNDUxIDI0MS41MiA5MzEuMzAzIDk4LjYwMDEgOTkwIDk4LjYwMDEgNzk2Ljk3MSA0NTMuMDI5WiIgZmlsbD0iI0ZGRkZGRiIgdHJhbnNmb3JtPSJtYXRyaXgoMSAwIDAgMS4wMDEzMSAtOTYgMTk3KSIvPjwvZz48L3N2Zz4='
/* LOGOS:FIM */
};

/* O JS do cliente viaja como STRING dentro deste no, e este no viaja pro n8n
   como string JSON transcrita a mao. Barra invertida e onde este projeto
   erra: em 2026-09-10 as 248 sequencias de escape de aspa foram dobradas em
   duas tentativas seguidas e o cliente nem compilou. Por isso:

     - elemento que emite aspa simples de atributo HTML usa CRASE, e dentro
       de template literal a aspa nao precisa de escape nenhum;
     - ·, — e ↗ vao como CARACTERE.

   Resultado: 4 barras no arquivo inteiro, que dao pra conferir na mao.
   NAO reintroduza \' aqui, e nao use ${ -- a prova local mede as duas. */
const APP = [
  'const $=(s)=>document.querySelector(s);',
  'const nf=(v,d)=>v===null||v===undefined?"—":Number(v).toLocaleString("pt-BR",{minimumFractionDigits:d||0,maximumFractionDigits:d||0});',
  'const money=(v)=>v===null||v===undefined?"—":"R$ "+nf(v,0);',
  'const esc=(s)=>String(s===null||s===undefined?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;");',
  '$("#ger").textContent=new Date(D.gerado_em).toLocaleString("pt-BR");',
  /* ── O BALAO DAS DICAS ──────────────────────────────────────────────
     Um elemento so, preenchido na hora. Alternativa seria um balao por
     alvo, escondido no HTML: sao ate 30 linhas de veiculo por loja, cada
     uma com uma tabela de oito indicadores dentro, reescritas a cada
     movimento da barra de aderencia. Isso e peso de sobra pra mostrar uma
     coisa de cada vez.

     Posiciona ACIMA do alvo, e so cai pra baixo quando nao cabe. O balao e
     `fixed`, entao a conta e em coordenada de tela (getBoundingClientRect
     ja devolve nessa) e nao precisa saber nada de rolagem. */
  'const DICA=$("#dica");',
  'function dicaAberta(){return DICA.style.display==="block";}',
  'function escondeDica(){DICA.style.display="none";}',
  'function mostraDica(alvo,corpo){',
  'DICA.innerHTML=corpo;DICA.style.display="block";',
  'if(!alvo.getBoundingClientRect)return;',
  'const r=alvo.getBoundingClientRect();',
  'const lg=window.innerWidth||1200,al=window.innerHeight||800;',
  'const w=DICA.offsetWidth||320,h=DICA.offsetHeight||120;',
  'let x=r.left+r.width/2-w/2;',
  'if(x<8)x=8;if(x+w>lg-8)x=Math.max(8,lg-8-w);',
  'let y=r.top-h-10;',
  'if(y<8)y=Math.min(al-h-8,r.bottom+10);',
  'DICA.style.left=x+"px";DICA.style.top=y+"px";}',
  /* ---- indexa os pares nas duas direcoes ---- */
  'const P=D.pares,DET=D.det;',
  /* LOJAS NOS VEICULOS FILTRADOS (22/10). Com filtro de VEICULO ativo --
     evento, farol ou a busca de veiculo (e a busca e o unico filtro de
     modelo) --, a tabela de lojas e o KPI "Lojas elegiveis" passam a contar
     so loja com score >= MIN_LOJA em pelo menos um dos veiculos filtrados.
     MIN_LOJA e o piso de publicacao (70, o mesmo ponto em que nasce a barra
     deslizante do extrato), e NAO a barra: o arquivo so garante TODOS os
     pares >= 70, entao um corte mais baixo mostraria lista incompleta. */
  'const MIN_LOJA=(D.resumo&&D.resumo.piso_publicacao)||70;',
  'function buscaV(v,q){return ((v.marca||"")+" "+(v.modelo||"")+" "+(v.status_nome||"")).toLowerCase().indexOf(q)>=0;}',
  'function filtroVeic(){return evSel()!==null||faSel()!==null||$("#f_v").value!=="";}',
  'const porV={},porL={};',
  'for(let i=0,k=0;i<P.length;i+=3,k++){const vi=P[i],li=P[i+1],s=P[i+2]/10;',
  '(porV[vi]=porV[vi]||[]).push({o:li,s:s,d:DET[k]});',
  '(porL[li]=porL[li]||[]).push({o:vi,s:s,d:DET[k]});}',
  'for(const k in porV)porV[k].sort((a,b)=>b.s-a.s);',
  'for(const k in porL)porL[k].sort((a,b)=>b.s-a.s);',
  /* ---- catalogos dos filtros ---- */
  'const evs=Array.from(new Set(D.veiculos.map(v=>v.evento))).sort();',
  'const ufs=Array.from(new Set(D.veiculos.map(v=>v.uf).concat(D.lojas.map(l=>l.uf)))).sort();',
  'const evFechado={};D.veiculos.forEach(function(v){if(v.encerrado)evFechado[v.evento]=1;});',
  'const wlNome={};',
  'D.lojas.forEach(function(l){if(l.whitelabel_id!==null&&l.whitelabel_id!==undefined&&!wlNome[l.whitelabel_id])wlNome[l.whitelabel_id]=l.whitelabel;});',
  'D.veiculos.forEach(function(v){const ns=String(v.wl_nomes||"").split(", ");(v.wls||[]).forEach(function(w,i){if(!wlNome[w])wlNome[w]=ns[i]||("#"+w);});});',
  'const wls=Object.keys(wlNome).map(Number).sort(function(a,b){return String(wlNome[a]).localeCompare(String(wlNome[b]));});',
  /* ---- responsavel: o unico filtro que e SO de loja ----
     Whitelabel, UF e evento existem dos dois lados e por isso entram no
     `passaV` e no `passaL`. Carteira comercial nao: quem responde por uma
     loja nao diz nada sobre um veiculo. Entao ele filtra as lojas e, por
     consequencia, os pares — a lista de veiculos continua inteira. Botar o
     responsavel no `passaV` esconderia carro do evento porque nenhuma loja
     da carteira o quer, que e o contrario do que o relatorio serve. */
  'const rps=Array.from(new Set(D.lojas.map(l=>l.responsavel||"' + SEMDONO + '"))).sort(function(a,b){',
  'if(a==="' + SEMDONO + '")return 1;if(b==="' + SEMDONO + '")return -1;return a.localeCompare(b);});',
  /* ---- farol: como responsavel, mas do lado do VEICULO ----
     Um veiculo tem farol (o resultado da negociacao dele); uma loja nao.
     Entao, ao contrario do responsavel, este entra no `passaV` e NAO entra
     no `passaL` -- e por isso, como whitelabel/UF/evento, ele pesa na
     pagina inteira: KPIs, as duas tabelas e o extrato, nao so uma delas.
     A ORDEM e a que o Thomas pediu (atingido, nao atingido, sem oferta),
     nao a ordem interna de `farol_nome`. */
  'const FAROIS=["verde","amarelo","vermelho"];',
  'function wlSel(){const i=$("#f_wl").value;return i===""?null:wls[Number(i)];}',
  'function evSel(){const i=$("#f_ev").value;return i===""?null:evs[Number(i)];}',
  'function ufSel(){const i=$("#f_uf").value;return i===""?null:ufs[Number(i)];}',
  'function rpSel(){const i=$("#f_rp").value;return i===""?null:rps[Number(i)];}',
  'function faSel(){const i=$("#f_fa").value;return i===""?null:FAROIS[Number(i)];}',
  'function noWl(v,w){return w===null||(v.wls||[]).indexOf(w)>=0;}',
  'function passaV(v,ev,w,uf,fa){return (!ev||v.evento===ev)&&noWl(v,w)&&(uf===null||v.uf===uf)' +
  '&&(fa===null||fa===undefined||v.farol===fa);}',
  'function passaL(l,w,uf,rp){return (w===null||l.whitelabel_id===w)&&(uf===null||l.uf===uf)' +
  '&&(rp===null||rp===undefined||(l.responsavel||"' + SEMDONO + '")===rp);}',
  /* `tot` e CONTADO, nao somado. Somar as opcoes inflava o whitelabel:
     um evento alveja varios canais e o mesmo carro conta em cada um. */
  /* `extra` e um contador SECUNDARIO, opcional. Existe por causa do facete
     de UF: desde que a UF deixou de ser porta (11/09), uma loja pode ficar
     numa UF onde nao ha veiculo nenhum -- e ela sumia da lista, porque a
     contagem e de veiculos e opcao zerada era descartada. Medido no run
     50406: a loja #104753 fica em RR, tem 19 pares, e RR nao aparecia. */
  'function opcoes(alvo,itens,rotulo,conta,tot,cur,extra){',
  'var manteve=false;',
  'const opts=itens.map(function(it,i){',
  'const n=conta(it);const x=extra?extra(it):0;',
  'if(!n&&!x)return "";',
  'if(String(i)===cur)manteve=true;',
  `const rot=n?(" ("+n+")"):(" (0 · "+x+" loja"+(x>1?"s":"")+")");`,
  `return "<option value='"+i+"'>"+rotulo(it)+rot+"</option>";}).join("");`,
  `$(alvo).innerHTML="<option value=''>"+(alvo==="#f_wl"?"Todos os whitelabels":alvo==="#f_uf"?"Todas as UFs":alvo==="#f_rp"?"Todos os responsáveis":alvo==="#f_fa"?"Todos os status":"Todos os eventos")+" ("+tot+")</option>"+opts;`,
  '$(alvo).value=manteve?cur:"";}',
  'function pintaFiltros(){',
  'const w=wlSel(),ev=evSel(),uf=ufSel(),rp=rpSel(),fa=faSel();',
  'const qt=function(e2,w2,u2,f2){return D.veiculos.filter(function(v){return passaV(v,e2,w2,u2,f2);}).length;};',
  'opcoes("#f_wl",wls,function(x){return esc(wlNome[x]);},',
  'function(x){return qt(ev,x,uf,fa);},qt(ev,null,uf,fa),$("#f_wl").value);',
  /* o quinto argumento conta LOJAS naquela UF: e o que impede uma UF com
     loja e sem veiculo de desaparecer do filtro. */
  'const qtL=function(w2,u2,r2){return D.lojas.filter(function(l){return passaL(l,w2,u2,r2);}).length;};',
  'opcoes("#f_uf",ufs,function(x){return esc(x);},',
  'function(x){return qt(ev,w,x,fa);},qt(ev,w,null,fa),$("#f_uf").value,',
  'function(x){return qtL(w,x,rp);});',
  'opcoes("#f_ev",evs,function(x){return esc(x)+(evFechado[x]?" [encerrado]":"");},',
  'function(x){return qt(x,w,uf,fa);},qt(null,w,uf,fa),$("#f_ev").value);',
  /* farol: o mesmo padrao dos tres de cima (conta VEICULO, pesa na pagina
     inteira). O rotulo vem de farol_nome -- a mesma fonte da dica da
     bolinha e do glossario, pra nao ter uma terceira lista de tres textos
     que pode divergir das outras duas. */
  'opcoes("#f_fa",FAROIS,function(x){return esc(FAROL_NOME[x]||x);},',
  'function(x){return qt(ev,w,uf,x);},qt(ev,w,uf,null),$("#f_fa").value);',
  /* Aqui a contagem e de LOJAS, e nao de veiculos como nos tres de cima.
     Nao ha escolha honesta: um veiculo nao tem responsavel, e contar quantos
     carros "sao da Gabriela" so faria sentido somando os pares dela — numero
     que mudaria com o corte de aderencia e nao caberia num rotulo. A nota da
     gaveta diz que este conta loja. */
  'opcoes("#f_rp",rps,function(x){return esc(x);},',
  'function(x){return qtL(w,uf,x);},qtL(w,uf,null),$("#f_rp").value);}',
  'var selV=null,selL=null;',
  /* ---- KPIs: recalculados a cada troca de filtro ---- */
  `function ic(p){return "<svg class='ic' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'>"+p+"</svg>";}`,
  'const ICO={',
  `veic:"<rect x='2.5' y='8' width='19' height='8' rx='2'/><path d='M6.5 16v2M17.5 16v2M5 8l1.6-3.2A2 2 0 018.4 3.7h7.2a2 2 0 011.8 1.1L19 8'/>",`,
  `loja:"<path d='M4.5 9.5h15V20h-15z'/><path d='M4.5 9.5L5.7 4.5h12.6l1.2 5'/><path d='M10 20v-5h4v5'/>",`,
  `par:"<circle cx='8.5' cy='12' r='4.5'/><circle cx='15.5' cy='12' r='4.5'/>",`,
  `med:"<path d='M3.5 19.5h17'/><path d='M6.5 19.5v-6M11 19.5v-11M15.5 19.5v-8M20 19.5v-4'/>",`,
  `sobra:"<path d='M12 3.5l8.5 4-8.5 4-8.5-4z'/><path d='M3.5 7.5v9l8.5 4 8.5-4v-9'/>",`,
  `zero:"<circle cx='12' cy='12' r='8.5'/><path d='M9 9l6 6M15 9l-6 6'/>",`,
  `info:"<circle cx='12' cy='12' r='9'/><path d='M12 11v5M12 7.6v.6'/>"};`,
  `function kpi(cor,icone,rot,val){return "<div class='kpi'><div class='ring' style='color:"+cor+"'>"+ic(icone)+"</div>"+`,
  `"<div class='tx'><div class='lb' style='color:"+cor+"'>"+rot+"</div><div class='vl'>"+val+"</div></div></div>";}`,
  'function pintaKpis(){',
  'const ev=evSel(),w=wlSel(),uf=ufSel(),rp=rpSel(),fa=faSel();',
  'const vIdx=[];D.veiculos.forEach(function(v,i){if(passaV(v,ev,w,uf,fa))vIdx.push(i);});',
  'const naLista={};vIdx.forEach(function(i){naLista[i]=1;});',
  'var nPares=0;const lojasVistas={};const porVeic={};',
  'const kAtivo=filtroVeic(),kQ=$("#f_v").value.toLowerCase();',
  'for(let i=0;i<P.length;i+=3){',
  'if(!naLista[P[i]])continue;',
  'if(!passaL(D.lojas[P[i+1]],w,uf,rp))continue;',
  /* a loja so conta como "elegivel" se, com filtro de veiculo ativo, passa do
     minimo num dos veiculos filtrados -- a mesma regra da tabela de lojas */
  'nPares++;porVeic[P[i]]=(porVeic[P[i]]||0)+1;',
  'if(!kAtivo||(P[i+2]/10>=MIN_LOJA&&(!kQ||buscaV(D.veiculos[P[i]],kQ))))lojasVistas[P[i+1]]=1;}',
  /* "Sem correspondencia" so conta quem PODIA ter par. Veiculo cujo canal
     nao tem loja alguma vai pro KPI proprio, em cinza: numero que nao e
     culpa de ninguem nao deve aparecer em vermelho ao lado dos que sao. */
  /* canal sem loja e grupo sem loja dividem o KPI cinza: nos dois nenhuma
     loja PODE comprar. A etiqueta da linha diz qual das duas causas. */
  'const semCanal=vIdx.filter(function(i){return D.veiculos[i].canal_sem_loja||D.veiculos[i].grupo_sem_loja;}).length;',
  'const semPar=vIdx.filter(function(i){return !porVeic[i]&&!D.veiculos[i].canal_sem_loja&&!D.veiculos[i].grupo_sem_loja;}).length;',
  'const media=vIdx.length?Math.round(nPares/vIdx.length):0;',
  '$("#kpis").innerHTML=',
  'kpi("var(--ac)",ICO.veic,"Veículos",nf(vIdx.length))+',
  'kpi("var(--gr)",ICO.loja,"Lojas elegíveis",nf(Object.keys(lojasVistas).length))+',
  'kpi("var(--tl)",ICO.med,"Média de lojas por veículo",nf(media))+',
  'kpi("var(--dim)",ICO.sobra,"Sem loja com acesso",nf(semCanal))+',
  'kpi(semPar?"var(--rd)":"var(--dim)",ICO.zero,"Sem correspondência",nf(semPar));}',
  /* ---- helpers de celula ---- */
  /* cor da barra por VALOR, pedido em 23/09: uma cor so por barra, nao um
     degrade correndo dentro dela. 25 e abaixo e o azul claro da marca
     (#487DEA); 75 e acima e o azul escuro (#1523A0); entre os dois,
     interpola canal a canal -- e o mesmo criterio da barra em si (score
     baixo = loja fraca pro carro, score alto = loja forte). RGB literal
     porque e mais barato que ler --marca-azul via getComputedStyle a cada
     linha da tabela, e os dois numeros sao os mesmos da paleta oficial. */
  'function corScore(s){',
  'var t=Math.max(0,Math.min(1,(Number(s)-25)/50));',
  'var r=Math.round(72+(21-72)*t),g=Math.round(125+(35-125)*t),b=Math.round(234+(160-234)*t);',
  'return "rgb("+r+","+g+","+b+")";}',
  `function barra(s){return "<span class='bar' style='width:"+Math.round(s/2.6)+"px;background:"+corScore(s)+"'></span> "+nf(s,1);}`,
  'function celulas(s,conf){if(s===null||s===undefined)return "<td>—</td><td>—</td>";const c=conf||1;const bruto=s/c;return "<td>"+nf(bruto,1)+"</td><td>"+barra(s)+"</td>";}',
  `function det(d){if(!d)return "";const p=[];["preco","idade","km","desagio","modelo","categoria","laudo","uf"].forEach(k=>{if(d[k]!==undefined)p.push(k[0].toUpperCase()+" "+d[k]);});return "<span class='dim mono'>"+p.join(" · ")+"</span>";}`,
  /* farol de oferta: o rotulo vem de D.parametros.farol_nome -- mesma fonte
     que alimenta o glossario, pra nao ter duas listas de tres linhas que
     podem divergir. */
  'const FAROL_NOME=(D.parametros&&D.parametros.farol_nome)||{};',
  'function farolTitulo(v){const t=[FAROL_NOME[v.farol]||v.farol];',
  't.push(nf(v.qt_ofertas)+" oferta(s)");',
  't.push(v.vmv!==null&&v.vmv!==undefined?("VMV "+money(v.vmv)):"VMV não informado");',
  'if(v.oferta_max!==null&&v.oferta_max!==undefined)t.push("maior oferta "+money(v.oferta_max));',
  'return t.join(" · ");}',
  `function farolSpan(v){return "<span class='farol "+v.farol+"' title='"+esc(farolTitulo(v))+"'></span>";}`,
  /* ---- veiculos: dois niveis por carro ---- */
  'function linhasV(){',
  'const q=$("#f_v").value.toLowerCase();',
  'const ev=evSel(),w=wlSel(),uf=ufSel(),fa=faSel();',
  'let base;',
  'if(selL!==null){base=(porL[selL]||[]).map(x=>({v:D.veiculos[x.o],i:x.o,s:x.s,d:x.d}));}',
  'else{base=D.veiculos.map((v,i)=>({v:v,i:i,s:v.melhor,d:null}));base.sort((a,b)=>(b.s||0)-(a.s||0));}',
  'return base.filter(r=>passaV(r.v,ev,w,uf,fa)&&(!q||buscaV(r.v,q)));}',
  'function pintaV(){',
  'const rows=linhasV();',
  'const comScore=selL!==null;',
  /* uma coluna a menos desde 23/09: a de Lojas (candidatos) saiu -- o
     numero ja aparecia no #ctx ao clicar no veiculo, e repetia aqui sem
     acrescentar nada que a tabela de lojas ao lado ja nao mostrasse. */
  'const nCols=comScore?6:5;',
  '$("#cv").textContent=rows.length+" de "+D.veiculos.length;',
  `if(!rows.length){$("#t_v").innerHTML="";$("#v_vazio").innerHTML="<div class='vazio'>Nenhum veículo no filtro atual.</div>";return;}`,
  '$("#v_vazio").innerHTML="";',
  `$("#t_v").innerHTML="<thead><tr><th class='tx'>Veículo</th><th>Ano</th><th>Km</th><th>Valor</th>"+(comScore?"<th>Aderência</th><th>Score</th>":"<th>Melhor score</th>")+"</tr></thead><tbody>"+`,
  'rows.map(function(r){',
  'const sel=(r.i===selV?" sel":"");',
  /* nivel 1 agora e o VEICULO (invertido em 23/09): nome, farol e o link do
     anuncio -- o que identifica a linha e convida ao clique. UF e evento
     desceram pro nivel 2, como contexto secundario. */
  `return "<tr data-i='"+r.i+"' class='dado"+sel+"'>"+`,
  `"<td class='tx nm' title='"+esc((r.v.marca?r.v.marca+" ":"")+(r.v.modelo||"?"))+"'>"+farolSpan(r.v)+esc((r.v.marca?r.v.marca+" ":"")+(r.v.modelo||"?"))+" <span class='dim mono'>#"+r.v.vehicle_id+"</span>"+`,
  /* stopPropagation: a linha toda seleciona o veiculo, e clicar no link nao
     deve mexer na selecao por baixo */
  `(r.v.link?" · <a class='lk' href='"+esc(r.v.link)+"' target='_blank' rel='noopener' onclick='event.stopPropagation()'>anúncio ↗</a>":"")+"</td>"+`,
  '"<td>"+(r.v.model_year||"—")+"</td><td>"+nf(r.v.km)+"</td><td>"+money(r.v.valor)+"</td>"+',
  '(comScore?celulas(r.s,D.lojas[selL].confianca):"<td>"+(r.s===null?"—":barra(r.s))+"</td>")+"</tr>"+',
  /* nivel 2: UF e evento, com os avisos que ja existiam */
  `"<tr data-i='"+r.i+"' class='ctxr"+sel+"'><td class='tx' colspan='"+nCols+"'>"+`,
  `"<span class='uf'>"+esc(r.v.uf)+"</span> · "+esc(r.v.evento)+`,
  /* status 11 (Sem Ofertas) NAO ganha mais tag: e exatamente o que o farol
     vermelho ja diz (nenhuma oferta chegou), e repetir a mesma informacao
     de duas formas na mesma linha e ruido, nao reforco. Os outros tres
     estados de sobra continuam com tag -- eles dizem algo que o farol NAO
     diz (chegou oferta, e o motivo dela nao ter virado venda). Por CODIGO,
     nao pelo texto do nome: comparar string quebraria se o rotulo mudasse. */
  `(r.v.sobra&&r.v.neg_status!==11?" <span class='tag w'>"+esc(r.v.status_nome)+"</span>":"")+`,
  /* canal sem loja: dizer na propria linha, senao o carro parece so "sem
     correspondencia" e o leitor procura culpa na aderencia */
  `(r.v.canal_sem_loja?" <span class='tag'>canal sem loja</span>":"")+`,
  `(r.v.grupo_sem_loja?" <span class='tag'>grupo sem loja</span>":"")+"</td></tr>";}).join("")+"</tbody>";`,
  'Array.prototype.forEach.call($("#t_v").querySelectorAll("tbody tr"),function(tr){tr.onclick=function(){const i=Number(tr.getAttribute("data-i"));selV=(selV===i?null:i);selL=null;escolhidos={};pinta();};});}',
  /* ---- lojas ---- */
  'function lojasNosFiltrados(){',
  'const ev=evSel(),w=wlSel(),uf=ufSel(),fa=faSel(),q=$("#f_v").value.toLowerCase();',
  'const ok={};D.veiculos.forEach(function(v,i){if(passaV(v,ev,w,uf,fa)&&(!q||buscaV(v,q)))ok[i]=1;});',
  'const m={};',
  'for(let i=0;i<P.length;i+=3){if(!ok[P[i]])continue;const sc=P[i+2]/10;if(sc<MIN_LOJA)continue;',
  'const a=m[P[i+1]]||(m[P[i+1]]={s:0,n:0});a.n++;if(sc>a.s)a.s=sc;}',
  'return m;}',
  'function linhasL(){',
  'const q=$("#f_l").value.toLowerCase();',
  'const w=wlSel(),uf=ufSel(),rp=rpSel();',
  'let base;',
  'if(selV!==null){base=(porV[selV]||[]).map(x=>({l:D.lojas[x.o],i:x.o,s:x.s,d:x.d}));}',
  /* modo agregado: sem veiculo clicado, mas com filtro de veiculo. Score = o
     MELHOR da loja entre os veiculos filtrados, n = em quantos deles passa */
  'else if(filtroVeic()){const ag=lojasNosFiltrados();base=Object.keys(ag).map(k=>({l:D.lojas[k],i:Number(k),s:ag[k].s,d:null,n:ag[k].n}));base.sort((a,b)=>(b.s||0)-(a.s||0));}',
  'else{base=D.lojas.map((l,i)=>({l:l,i:i,s:l.melhor,d:null}));base.sort((a,b)=>(b.s||0)-(a.s||0));}',
  'return base.filter(r=>passaL(r.l,w,uf,rp)&&(!q||((r.l.loja||"")+" "+(r.l.uf||"")+" "+(r.l.whitelabel||"")+" "+(r.l.responsavel||"")).toLowerCase().indexOf(q)>=0));}',
  'function pintaL(){',
  'const rows=linhasL();',
  'const comScore=selV!==null;const agg=!comScore&&filtroVeic();',
  '$("#cl").textContent=rows.length+" de "+D.lojas.length;',
  `if(!rows.length){$("#t_l").innerHTML="";$("#l_vazio").innerHTML="<div class='vazio'>"+(agg?"Nenhuma loja passa de "+MIN_LOJA+"% em algum dos veículos filtrados.":"Nenhuma loja no filtro atual.")+"</div>";return;}`,
  '$("#l_vazio").innerHTML="";',
  `$("#t_l").innerHTML="<thead><tr><th class='tx'>Loja</th><th class='tx'>UF</th>"+(comScore?"<th>Aderência</th><th>Score</th><th class='tx'>Componentes</th>":(agg?"<th title='Melhor score entre os veículos filtrados'>Melhor score</th><th title='Em quantos dos veículos filtrados a loja passa de "+MIN_LOJA+"%'>Veículos ≥ "+MIN_LOJA+"%</th>":"<th>Melhor score</th>"))+"<th>Veículos ofertados 6m</th><th>Compras 6m</th></tr></thead><tbody>"+`,
  `rows.map(r=>"<tr data-i='"+r.i+"' class='"+(r.i===selL?"sel":"")+"'>"+`,
  `"<td class='tx nm' title='"+esc(r.l.loja)+"'>"+esc(r.l.loja)+" <span class='dim mono'>#"+r.l.loja_id+"</span>"+(r.l.amostra_baixa?" <span class='tag w'>amostra baixa</span>":"")+"</td>"+`,
  `"<td class='tx'>"+esc(r.l.uf)+"</td>"+`,
  `(comScore?celulas(r.s,r.l.confianca)+"<td class='tx'>"+det(r.d)+"</td>":"<td>"+(r.s===null?"—":barra(r.s))+"</td>"+(agg?"<td>"+nf(r.n)+"</td>":""))+`,
  `"<td>"+nf(r.l.qt_veiculos)+"</td><td>"+(r.l.qt_compras?nf(r.l.qt_compras)+" <span class='dim'>· "+money(r.l.vl_compras)+"</span>":"0")+"</td></tr>").join("")+"</tbody>";`,
  'Array.prototype.forEach.call($("#t_l").querySelectorAll("tbody tr"),function(tr){tr.onclick=function(){const i=Number(tr.getAttribute("data-i"));selL=(selL===i?null:i);selV=null;escolhidos={};pinta();};});}',
  /* ---- exportar o analitico (22/10) ----
     Um botao no cabecalho de cada tabela. Sai EXATAMENTE o que a tabela
     mostra naquele instante: mesmos filtros de pagina, mesma busca, mesma
     ordem -- `linhasV`/`linhasL` sao a fonte das duas telas e das duas
     exportacoes, entao nao ha um segundo criterio pra divergir.

     CSV com `;` e BOM: e o que o Excel em pt-BR abre sem pedir assistente,
     com acento certo e virgula decimal. Sem barra invertida (o nome da
     funcao que gera quebra de linha e String.fromCharCode) -- a regra do
     arquivo vale tambem aqui. O contato e PII e ja esta no HTML publicado;
     a exportacao nao abre nenhum dado novo, so os poe em colunas. */
  'var NL=String.fromCharCode(10),CR=String.fromCharCode(13),Q=String.fromCharCode(34),BOM=String.fromCharCode(65279);',
  'function csvCel(x){var t=(x===null||x===undefined)?"":String(x);if(t.indexOf(";")>=0||t.indexOf(Q)>=0||t.indexOf(NL)>=0||t.indexOf(CR)>=0)t=Q+t.split(Q).join(Q+Q)+Q;return t;}',
  'function dec(v,d){return (v===null||v===undefined||isNaN(Number(v)))?"":Number(v).toFixed(d).split(".").join(",");}',
  'function nomeV(v){return v?((v.marca?v.marca+" ":"")+(v.modelo||"?")):"";}',
  'function detTxt(d){if(!d)return "";var p=[];["preco","idade","km","desagio","modelo","categoria","laudo","uf"].forEach(function(k){if(d[k]!==undefined)p.push(k[0].toUpperCase()+" "+d[k]);});return p.join(" · ");}',
  /* mesma leitura de data do `dataBr` do extrato, que mora dentro de outra
     funcao e por isso nao alcanca aqui; vazio fica vazio, nao "—" */
  'function dataCsv(x){if(!x)return "";const t=Date.parse(String(x).indexOf("T")>0?String(x):String(x).split(" ").join("T")+"Z");return isNaN(t)?"":new Date(t).toLocaleDateString("pt-BR");}',
  'function hoje(){return new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);}',
  'function baixaCsv(nome,cab,linhas){',
  'var txt=BOM+[cab].concat(linhas).map(function(l){return l.map(csvCel).join(";");}).join(CR+NL);',
  'var blob=new Blob([txt],{type:"text/csv;charset=utf-8"});',
  'var a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=nome;',
  'document.body.appendChild(a);a.click();document.body.removeChild(a);',
  'setTimeout(function(){URL.revokeObjectURL(a.href);},1000);}',
  /* lojistas: a loja inteira, contato incluido. Com um veiculo selecionado
     (clique na tabela de veiculos) entram as colunas dele e o par com cada
     loja -- aderencia, score e componentes; sem selecao essas ficam vazias e
     o "melhor score" diz o resto. */
  'function exportaL(){',
  'const rows=linhasL();const v=selV!==null?D.veiculos[selV]:null;',
  'const cab=["Loja","ID loja","UF","Whitelabel","Responsável","Categoria do cliente","Última oferta","Último acesso","E-mail","E-mails vinculados","Telefone comercial","WhatsApp","Telefone privativo",',
  '"Modelo selecionado","ID do veículo selecionado","Ano","Km","Valor (R$)","Categoria do veículo","UF do pátio","Evento","Link do anúncio","Aderência (%)","Score","Componentes",',
  '"Modelo mais ofertado pela loja","% das ofertas nesse modelo","Categoria mais ofertada","Preço médio ofertado (R$)","Idade média (anos)","Km médio","Deságio médio (%)","Veículos ofertados 6m","Compras 6m","Valor das compras 6m (R$)","Veículos elegíveis","Melhor score","Amostra baixa","Melhor score nos veículos filtrados","Veículos filtrados acima do mínimo"];',
  'const linhas=rows.map(function(r){const l=r.l;const par=v&&r.s!==null&&r.s!==undefined;return [',
  'l.loja,l.loja_id,l.uf,l.whitelabel,l.responsavel||"' + SEMDONO + '",l.cluster_nome,dataCsv(l.ult_oferta),dataCsv(l.ult_acesso),l.email,l.qt_emails||"",l.tel_comercial,l.whatsapp,l.tel_privativo,',
  'nomeV(v),v?v.vehicle_id:"",v?v.model_year:"",v?v.km:"",v?dec(v.valor,2):"",v?v.categoria:"",v?v.uf:"",v?v.evento:"",v?v.link:"",par?dec(r.s/(l.confianca||1),1):"",par?dec(r.s,1):"",par?detTxt(r.d):"",',
  'l.modelo,dec(l.pct_modelo,1),l.categoria,dec(l.preco_medio,2),dec(l.idade_media,1),dec(l.km_medio,0),dec(l.desagio,1),l.qt_veiculos,l.qt_compras,dec(l.vl_compras,2),(porL[r.i]||[]).length,dec(l.melhor,1),l.amostra_baixa?"sim":"não",r.n!==undefined?dec(r.s,1):"",r.n!==undefined?r.n:""];});',
  'baixaCsv("radar-lojistas-"+hoje()+".csv",cab,linhas);}',
  /* veiculos: o carro e a oferta. Com uma loja selecionada entram a loja e o
     par (aderencia, score, componentes). */
  'function exportaV(){',
  'const rows=linhasV();const l=selL!==null?D.lojas[selL]:null;',
  'const cab=["ID do veículo","Marca","Modelo","Ano","Km","Valor (R$)","Categoria","UF do pátio","Evento","Canal","Status","Farol de oferta","Ofertas","VMV (R$)","Maior oferta (R$)","Lojas elegíveis","Lojas acima do corte","Sem loja com acesso","Link do anúncio",',
  '"Loja selecionada","ID da loja selecionada","Aderência (%)","Score","Componentes","Melhor score"];',
  'const linhas=rows.map(function(r){const x=r.v;const par=l&&r.s!==null&&r.s!==undefined;return [',
  'x.vehicle_id,x.marca,x.modelo,x.model_year,x.km,dec(x.valor,2),x.categoria,x.uf,x.evento,x.wl_nomes,x.status_nome,FAROL_NOME[x.farol]||x.farol,x.qt_ofertas,dec(x.vmv,2),dec(x.oferta_max,2),x.elegiveis,x.candidatos,(x.canal_sem_loja||x.grupo_sem_loja)?"sim":"não",x.link,',
  'l?l.loja:"",l?l.loja_id:"",par?dec(r.s/(l.confianca||1),1):"",par?dec(r.s,1):"",par?detTxt(r.d):"",l?"":dec(r.s,1)];});',
  'baixaCsv("radar-veiculos-"+hoje()+".csv",cab,linhas);}',
  /* ---- contexto da selecao ---- */
  'function ctx(){',
  'if(selV!==null){const v=D.veiculos[selV];',
  `$("#ctx").innerHTML="<b>"+esc((v.marca?v.marca+" ":"")+(v.modelo||"?"))+" "+(v.model_year||"")+"</b> · "+money(v.valor)+" · "+nf(v.km)+" km · "+esc(v.categoria||"?")+" · "+esc(v.uf)+" · "+esc(v.evento)+(v.link?" · <a class='lk' href='"+esc(v.link)+"' target='_blank' rel='noopener'>abrir anúncio ↗</a>":"")+"<br><span class='dim'>"+(v.canal_sem_loja?"O canal deste evento (<b>"+esc(v.wl_nomes||"?")+"</b>) não tem loja compradora alguma — é canal de pessoa física, então não existe par possível para este veículo.":"Lojas elegíveis: as do canal do evento (<b>"+esc(v.wl_nomes||"nenhum")+"</b>) — "+nf(v.elegiveis)+" elegível(is), "+nf(v.candidatos)+" acima de "+MIN+"%. A UF do pátio (<b>"+esc(v.uf)+"</b>) não exclui ninguém: ela <b>pesa</b> no score de cada loja, conforme o quanto aquela loja compra na própria praça.")+"</span>";`,
  '$("#ctx").style.display="";return;}',
  /* O resumo da LOJA mudou de endereco em 21/09: ele agora nasce DENTRO do
     cartao do extrato, na mesma linha e a esquerda da categoria do cliente
     (ver `resumoLoja`). Aqui sobrou so o do veiculo, que nao tem extrato
     pra morar — e por isso a caixa continua existindo acima das tabelas.

     A troca nao e so de lugar: la o resumo ficava a uma tela de distancia do
     extrato que ele descrevia, e repetia a linha de identificacao que o
     extrato ja trazia. Agora e um texto so, no bloco a que pertence. */
  '$("#ctx").style.display="none";}',
  /* ---- extrato ---- */
  /* ---- o corte de aderencia agora e do usuario ----
     Era `const LIMIAR=70`, escolhido por mim. 70 nao tem nada de especial:
     numa loja com perfil apertado sobra carro demais, e numa loja de nicho
     nao sobra nenhum. Quem conhece a loja e quem deve decidir, entao virou
     barra deslizante. O padrao continua 70 pra ninguem ter que mexer. */
  'var LIMIAR=70;',
  /* Selecao de veiculos, por id — sobrevive a mover a barra e a trocar de
     filtro. Guardar por POSICAO na lista seria mais simples e estaria errado:
     a lista se reordena. Desde 01/10 a selecao ZERA a cada mudanca de filtro,
     de aderencia minima ou de veiculo/loja clicado: a lista muda por baixo. */
  'var escolhidos={};',
  'function idsEscolhidos(){return Object.keys(escolhidos).filter(function(k){return escolhidos[k];});}',
  'const MIN=(D.parametros&&D.parametros.corresp_min)||0;',
  'function cvDe(m,d){if(!m||d===null||d===undefined)return null;return d/m;}',
  `function leitura(cv){if(cv===null)return "<span class='dim'>sem desvio medido</span>";if(cv<0.25)return "faixa apertada: acertar este número vale muito";if(cv<0.6)return "faixa média";return "dispersão alta: este indicador quase não informa";}`,
  `const chipLista="<span class='chip' aria-hidden='true'><svg viewBox='0 0 24 24'><path d='M9 11l3 3 8-8'/><path d='M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11'/></svg></span>";`,
  /* ══ A DICA DOS INDICADORES ═══════════════════════════════════════
     Ate 21/09 isto era uma tabela fixa no alto do extrato, com o perfil da
     loja e NADA do veiculo. Para usa-la era preciso guardar "media 264 mil,
     desvio 69 mil" na cabeca e descer a lista comparando de memoria — e a
     tabela ficava la em cima enquanto os carros rolavam la embaixo.

     Agora ela nasce ao lado da LINHA, com a coluna que faltava: o valor
     daquele veiculo ao lado da media da loja com que ele foi comparado. E
     traz a aderencia de cada indicador, que e o que a coluna Componentes
     mostra em codigo (`P 96 · I 83`) — a dica e a legenda dela.

     Peso e leitura continuam identicos aos de antes: eles descrevem a LOJA,
     nao o par, e por isso se repetem em todas as linhas dela. */
  'function linhaDica(rot,doVeic,daLoja,ad,peso,lei){',
  `return "<tr><th class='tx'>"+rot+"</th><td>"+doVeic+"</td><td>"+daLoja+"</td>"+`,
  `"<td>"+((ad===null||ad===undefined)?"<span class='fora'>fora do cálculo</span>":nf(ad,0))+"</td>"+`,
  `"<td>"+nf(peso,3)+"</td><td class='tx'>"+lei+"</td></tr>";}`,
  /* o par (valor, formatador) aparece tres vezes por linha; sem isto cada
     uma repetiria o mesmo teste de nulo */
  'function fmt(v,g){return (v===null||v===undefined)?"—":g(v);}',
  'function dicaInd(l,x){',
  'const v=D.veiculos[x.o];const d=x.d||{};',
  'const L=[];',
  '[["Preço","preco",v.valor,l.preco_medio,l.preco_desvio,l.p_preco,money],',
  ' ["Idade","idade",v.idade,l.idade_media,l.idade_desvio,l.p_idade,function(y){return nf(y,1)+" anos";}],',
  ' ["Km","km",v.km,l.km_medio,l.km_desvio,l.p_km,function(y){return nf(y)+" km";}],',
  /* desagio entrou como quantitativo em 11/09: mesma forma de preco, idade
     e km, entao entra na MESMA tabela e nao num canto separado. */
  ' ["Deságio","desagio",v.desagio,l.desagio,l.desagio_desvio,l.p_desagio,function(y){return nf(y,1)+"%";}]',
  '].forEach(function(r){',
  'const cv=cvDe(r[3],r[4]);',
  'const ref=fmt(r[3],r[6])+((r[4]===null||r[4]===undefined)?"":" ± "+r[6](r[4]));',
  'L.push(linhaDica(r[0],fmt(r[2],r[6]),ref,d[r[1]],r[5],leitura(cv)));});',
  /* nos qualitativos a "media da loja" e a MODA: o item que ela mais oferta.
     O peso e o quanto ela concentra nele, e vem em fracao — a leitura ao
     lado diz a mesma coisa em porcentagem, pra quem le. */
  'L.push(linhaDica("Modelo",esc(v.modelo||"—"),esc(l.modelo||"—"),d.modelo,l.pct_modelo/100,',
  'nf(l.pct_modelo,1)+"% das ofertas caem neste modelo"));',
  'L.push(linhaDica("Categoria",esc(v.categoria||"—"),esc(l.categoria||"—"),d.categoria,l.pct_categoria/100,',
  'nf(l.pct_categoria,1)+"% das ofertas caem nesta categoria"));',
  /* laudo e UF SE APAGAM quando o dado nao existe, em vez de renderizar NaN.
     Acontece de verdade: um `dados-*.json` anterior a 11/09 (noite) nao tem
     pct_laudo, e `undefined/100` vira NaN na tela. O smoke pegou isso na
     regeneracao do run 50379. */
  'if(l.pct_laudo!==null&&l.pct_laudo!==undefined){',
  'L.push(linhaDica("Laudo",esc(v.laudo_nome||"—"),esc(l.laudo_moda_nome||"—"),d.laudo,l.pct_laudo/100,',
  'nf(l.pct_laudo,1)+"% das ofertas caem neste estado de laudo"));}',
  'if(l.p_uf!==null&&l.p_uf!==undefined){',
  'L.push(linhaDica("UF",esc(v.uf||"—"),esc(l.uf||"—"),d.uf,l.p_uf,',
  `nf(l.pct_mesma_uf,1)+"% das ofertas na própria praça"+(l.p_uf?"":" — indiferente à UF")));}`,
  `return "<div class='dica-t'>"+esc((v.marca?v.marca+" ":"")+(v.modelo||"?"))+" "+(v.model_year||"")+`,
  `" · aderência "+nf(x.s/(l.confianca||1),1)+" · score "+nf(x.s,1)+"</div>"+`,
  `"<table><thead><tr><th class='tx'>Indicador</th><th>Este veículo</th><th>Média da loja</th>"+`,
  `"<th>Aderência</th><th>Peso</th><th class='tx'>Leitura</th></tr></thead><tbody>"+`,
  `L.join("")+"</tbody></table>"+`,
  `"<div class='dica-p'>Média, desvio e peso vêm do histórico de 6 meses da loja inteira e <b>não mudam</b> com o filtro. Aderência vai de 0 a 100 e é a deste par. Ver o glossário para como o peso é formado.</div>";}`,

  /* ── AS SETE CATEGORIAS, NA DICA ───────────────────────────────────
     A tela mostra UMA categoria por loja, e sozinha ela nao diz nada: saber
     que a loja e "Diamante" so vale sabendo que ha sete degraus e que este
     e o primeiro. A lista inteira num bloco fixo custaria sete linhas de
     tela para uma informacao que se consulta uma vez.

     Sai do mesmo catalogo publicado que alimenta a tabela do glossario
     (`D.parametros.clusters`), entao as duas nunca discordam. */
  'function dicaCategorias(atual){',
  'const C=(D.parametros&&D.parametros.clusters)||{};',
  'const ks=Object.keys(C).map(Number).sort(function(a,b){return a-b;});',
  'const L=ks.map(function(k){',
  'const aqui=(C[k].nome===atual);',
  `return "<tr"+(aqui?" class='aqui'":"")+"><th class='tx'>"+esc(C[k].nome)+"</th>"+`,
  `"<td class='tx'>"+esc(C[k].desc)+"</td></tr>";});`,
  `return "<div class='dica-t'>As sete categorias de cliente</div>"+`,
  `"<table><tbody>"+L.join("")+"</tbody></table>"+`,
  `"<div class='dica-p'>A <b>primeira</b> categoria que se aplica é a que vale — a ordem é a regra. Nesta tela quase toda loja é Diamante ou Ouro, e isso é esperado: a base do relatório <b>é</b> &ldquo;lojas que ofertaram nos últimos 6 meses&rdquo;. As sete só se separam sobre o conjunto completo de lojas da plataforma.</div>";}`,
  'function extrato(){',
  'if(selL===null){escondeDica();$("#extrato").innerHTML="";$("#extrato").style.display="none";return;}',
  'const l=D.lojas[selL];',
  'const ev2=evSel(),w2=wlSel(),uf2=ufSel(),fa2=faSel();',
  'const todos=(porL[selL]||[]).filter(function(x){return x.s>LIMIAR;});',
  /* ══ O QUE SOBROU DO EXTRATO ══════════════════════════════════════
     Ate 21/09 este painel tinha seis blocos e uma tabela de oito linhas.
     Sobraram DOIS, e o criterio foi: o que se usa pra AGIR sobre a loja
     fica; o que descreve a loja sai.

       fica  categoria do cliente (Diamante, Ouro...) — diz com quem se
             esta falando, e vem com a data da ultima oferta
       fica  contato — e o que se faz depois de escolher os carros
       sai   desagio medio, ofertas na propria UF, laudo cautelar: perfil,
             e perfil quantitativo ja esta na dica de cada linha
       sai   a linha de identificacao (UF, canal, responsavel, confianca):
             o resumo logo acima da tabela (`#ctx`) diz tudo isso, e dizia
             junto — duas vezes a mesma frase, a 300px de distancia
       sai   a tabela de indicadores, que virou a dica da tabela de baixo

     Cada bloco continua se apagando sozinho quando o dado nao existe:
     linha vazia ocupa espaco e nao informa nada. */
  /* o resumo, sem o nome da loja: ele ja e o titulo do cartao, e repeti-lo
     dois centimetros abaixo e a mesma redundancia que tirou a linha de
     identificacao daqui em primeiro lugar */
  'function resumoLoja(l){',
  `return "<div class='xk resumo'><span>Resumo</span>"+`,
  `"<b>"+esc(l.uf)+" · "+esc(l.whitelabel)+" · resp. "+esc(l.responsavel||"` + SEMDONO + `")+"</b>"+`,
  `"<i>perfil: "+money(l.preco_medio)+" · "+nf(l.idade_media,1)+" anos · "+nf(l.km_medio)+" km · "+esc(l.modelo||"?")+" ("+nf(l.pct_modelo,1)+"% das ofertas)</i>"+`,
  `"<i>compras 6m: "+(l.qt_compras?nf(l.qt_compras)+" veículo(s) · "+money(l.vl_compras):"nenhuma")+"</i>"+`,
  `"<i>"+nf(l.pares)+" veículo(s) elegível(is), ordenados por aderência</i></div>";}`,
  'function perfilExtra(l){',
  'const b=[resumoLoja(l)];',
  /* "categoria do cliente" e o nome que a area comercial usa; o campo no
     banco e o cluster de recencia, e o rotulo antigo ("Faixa de recência")
     era o nome do calculo, nao o da coisa */
  `if(l.cluster_nome){b.push("<div class='xk cat'><span>Categoria do cliente<i class='ajuda' id='aj_cat' tabindex='0' role='button' aria-label='O que significa cada categoria'>?</i></span><b>"+esc(l.cluster_nome||"—")+"</b><i>"+(l.ult_oferta?("última oferta "+dataBr(l.ult_oferta)):"sem oferta registrada")+"</i></div>");}`,
  /* contato: PII, por isso so aparece no painel que se abre por clique */
  'const c=[];',
  `if(l.email){c.push("<a href='mailto:"+esc(l.email)+"'>"+esc(l.email)+"</a>"+(l.qt_emails>1?" <span class='dim'>(1 de "+l.qt_emails+")</span>":""));}`,
  `if(l.tel_comercial){c.push(esc(l.tel_comercial)+" <span class='dim'>comercial</span>");}`,
  `if(l.whatsapp){c.push(esc(l.whatsapp)+" <span class='dim'>WhatsApp</span>");}`,
  `if(l.tel_privativo){c.push(esc(l.tel_privativo)+" <span class='dim'>privativo</span>");}`,
  `if(c.length){b.push("<div class='xk contato'><span>Contato</span><b>"+c.join(" &middot; ")+"</b></div>");}`,
  `return b.length?("<div class='xg'>"+b.join("")+"</div>"):"";}`,
  /* data curta em pt-BR, tolerante a formato do banco */
  'function dataBr(x){const t=Date.parse(String(x).indexOf("T")>0?String(x):String(x).split(" ").join("T")+"Z");return isNaN(t)?"—":new Date(t).toLocaleDateString("pt-BR");}',
  'const acima=todos.filter(function(x){return passaV(D.veiculos[x.o],ev2,w2,uf2,fa2);});',
  'const escondidos=todos.length-acima.length;',
  /* `onclick=event.stopPropagation()` na celula da caixa: sem isso o clique
     sobe pra linha, que tem handler de selecao de veiculo, e marcar a caixa
     trocaria a tela inteira. Pelo mesmo motivo o link do anuncio para o
     clique dele.

     O link entrou aqui em 22/09. Ele ja existia na tabela de cima, mas esta
     e a tabela em que se AGE: e dela que sai a lista copiada pro consultor,
     e ate agora era preciso voltar pra tabela de cima -- e reachar o carro
     -- so pra ver o anuncio. Mesma regra de la: sem um pedaco, sem link. */
  /* o cabecalho reflete a selecao: marcado so quando TODOS os visiveis estao escolhidos */
  'const todosMarcados=acima.length>0&&acima.every(function(x){return escolhidos[D.veiculos[x.o].vehicle_id];});',
  `const listaV=acima.length?("<div class='wrap' style='max-height:40vh'><table><thead><tr><th class='sel'><input type='checkbox' id='sel_todos' title='Selecionar todos os visíveis'"+(todosMarcados?" checked":"")+"></th><th>Aderência</th><th>Score</th><th class='tx'>Veículo</th><th class='tx'>Categoria</th><th>Ano</th><th>Km</th><th>Valor</th><th class='tx'>Evento</th><th class='tx'>Componentes</th></tr></thead><tbody>"+acima.map(function(x,ki){const v=D.veiculos[x.o];return "<tr><td class='sel' onclick='event.stopPropagation()'><input type='checkbox' class='cx' data-vid='"+v.vehicle_id+"'"+(escolhidos[v.vehicle_id]?" checked":"")+"></td>"+celulas(x.s,l.confianca)+"<td class='tx'>"+farolSpan(v)+esc((v.marca?v.marca+" ":"")+(v.modelo||"?"))+" <span class='dim mono'>#"+v.vehicle_id+"</span>"+(v.link?" · <a class='lk' href='"+esc(v.link)+"' target='_blank' rel='noopener' onclick='event.stopPropagation()'>anúncio ↗</a>":"")+"</td><td class='tx'>"+esc(v.categoria||"—")+"</td><td>"+(v.model_year||"—")+"</td><td>"+nf(v.km)+"</td><td>"+money(v.valor)+"</td><td class='tx'>"+esc(v.evento)+"</td><td class='tx comp' data-k='"+ki+"'>"+det(x.d)+"</td></tr>";}).join("")+"</tbody></table></div>")`,
  `:(todos.length?("<div class='vazio'>Os "+todos.length+" veículo(s) acima de "+LIMIAR+"% desta loja estão fora do filtro atual.</div>"):("<div class='vazio'>Nenhum veículo passa de "+LIMIAR+"% de aderência para esta loja. O melhor é "+nf(l.melhor,1)+"%.</div>"));`,
  /* RETRATIL (21/09), e `open` por padrao: o mesmo `<details>` do
     glossario, com o cabecalho inteiro como area de clique. Aberto porque o
     contato e a categoria sao o motivo de clicar na loja; fechavel porque
     quem ja anotou os dois quer a lista de veiculos mais acima na tela.

     O estado NAO e guardado entre trocas de loja: o cartao e reescrito
     inteiro a cada render, e `open` volta. Guardar exigiria uma variavel a
     mais pra economizar um clique — e o caso comum e justamente querer ver
     os dados da loja que se acabou de escolher. */
  'const daLoja=perfilExtra(l);',
  `$("#extrato").innerHTML="<details class='card dobra' open><summary class='card-h'>Extrato da loja — "+esc(l.loja)+" <span class='n mono'>#"+l.loja_id+"</span><span class='seta' aria-hidden='true'>&#9662;</span></summary><div class='card-b'>"+daLoja+"</div></details>"+`,
  `"<div class='card'><div class='card-h'>"+chipLista+"Veículos selecionáveis <span class='n'>"+acima.length+" de "+nf(l.pares)+" elegíveis"+(escondidos?", "+escondidos+" fora do filtro":"")+"</span></div>"+`,
  `"<div class='card-b barra-corte'><label for='lim'>Aderência mínima</label>"+`,
  `"<input type='range' id='lim' min='0' max='100' step='1' value='"+LIMIAR+"'>"+`,
  `"<output id='lim_v'>"+LIMIAR+"%</output>"+`,
  `"<button id='btn_msg' type='button'>Gerar texto para o lojista</button>"+`,
  `"<span class='dim' id='msg_n'></span></div>"+`,
  `listaV+"<div id='saida_msg'></div></div>";`,
  '$("#extrato").style.display="";',
  'ligaExtrato(l,acima);}',

  /* ══ controles do extrato ═══════════════════════════════════════════
     Ligados a cada render: o innerHTML do extrato e reescrito inteiro, e
     handler preso no no antigo morre com ele. */
  'function ligaExtrato(l,acima){',
  'const bar=$("#lim");if(!bar)return;',
  /* `oninput` e nao `onchange`: o numero tem que acompanhar o dedo. Redesenhar
     a lista a cada pixel e barato aqui (dezenas de linhas), e a selecao
     sobrevive porque mora em `escolhidos`, fora do HTML. */
  'bar.oninput=function(){LIMIAR=Number(bar.value);escolhidos={};$("#lim_v").textContent=LIMIAR+"%";extrato();};',
  'const todosCx=$("#sel_todos");',
  'if(todosCx){todosCx.onclick=function(e){e.stopPropagation();',
  'const m=todosCx.checked;',
  'acima.forEach(function(x){escolhidos[D.veiculos[x.o].vehicle_id]=m;});',
  'extrato();};}',
  'Array.prototype.forEach.call(document.querySelectorAll("#extrato .cx"),function(cx){',
  'cx.onclick=function(e){e.stopPropagation();',
  'escolhidos[cx.getAttribute("data-vid")]=cx.checked;contaEscolhidos();',
  'if(todosCx)todosCx.checked=acima.every(function(x){return escolhidos[D.veiculos[x.o].vehicle_id];});};});',
  /* A dica de cada linha. Ligada AQUI, e nao uma vez so na carga, porque o
     innerHTML do extrato e reescrito inteiro a cada render — handler preso
     no no antigo morre junto com ele. Mesma razao da barra e das caixas.

     `acima` chega por parametro: e dele que sai o par (veiculo, componentes)
     de cada linha, pelo indice guardado no `data-k`. Guardar o indice do
     VEICULO nao bastaria: a dica mostra a aderencia de cada indicador, que
     e do PAR e nao do carro. */
  'Array.prototype.forEach.call(document.querySelectorAll("#extrato .comp"),function(td){',
  'const x=acima[Number(td.getAttribute("data-k"))];if(!x)return;',
  'td.onmouseenter=function(){mostraDica(td,dicaInd(l,x));};',
  'td.onmouseleave=escondeDica;',
  /* no telefone nao ha mouse: o clique abre, e nao pode subir pra linha, que
     tem handler de selecao de veiculo */
  'td.onclick=function(e){e.stopPropagation();',
  'if(dicaAberta())escondeDica();else mostraDica(td,dicaInd(l,x));};});',
  /* o "?" da categoria do cliente. Mesmo trio do icone de atencao no topo:
     mouse, foco e clique -- so hover deixaria de fora quem abre no telefone
     e quem navega por teclado. */
  'const ajCat=$("#aj_cat");',
  'if(ajCat){const corpoCat=dicaCategorias(l.cluster_nome);',
  'ajCat.onmouseenter=function(){mostraDica(ajCat,corpoCat);};',
  'ajCat.onmouseleave=escondeDica;',
  'ajCat.onfocus=function(){mostraDica(ajCat,corpoCat);};',
  'ajCat.onblur=escondeDica;',
  'ajCat.onclick=function(e){e.stopPropagation();',
  'if(dicaAberta())escondeDica();else mostraDica(ajCat,corpoCat);};}',
  'contaEscolhidos();',
  '$("#btn_msg").onclick=function(){montaMensagem(l);};}',

  'function contaEscolhidos(){const n=idsEscolhidos().length;',
  'const el=$("#msg_n");if(el)el.textContent=n?(n+" selecionado(s)"):"nenhum selecionado";}',

  /* ══ o texto para o lojista ═════════════════════════════════════════
     Texto PURO, sem marcacao: o mesmo bloco precisa colar limpo no corpo de
     um e-mail e no WhatsApp. `*negrito*` ficaria certo num e errado no outro.
     Nada e enviado daqui — isto gera e copia; quem manda e a pessoa. */
  'function montaMensagem(l){',
  'const ids=idsEscolhidos();',
  'const box=$("#saida_msg");',
  `if(!ids.length){box.innerHTML="<div class='vazio'>Selecione ao menos um veículo na lista acima.</div>";return;}`,
  'const dentro={};ids.forEach(function(i){dentro[i]=1;});',
  'const vs=D.veiculos.filter(function(v){return dentro[v.vehicle_id];});',
  'const L=[];',
  'L.push("Olá, "+l.loja+"!");L.push("");',
  'L.push("Separamos "+vs.length+" veículo(s) que combinam com o perfil de compra da sua loja:");',
  'L.push("");',
  'vs.forEach(function(v,i){',
  'const cab=(i+1)+". "+((v.marca?v.marca+" ":"")+(v.modelo||"")).trim()+(v.model_year?" "+v.model_year:"");',
  'L.push(cab);',
  'const d=[];',
  'if(v.km||v.km===0)d.push(nf(v.km)+" km");',
  'if(v.valor)d.push(money(v.valor));',
  'if(v.categoria)d.push(v.categoria);',
  'if(d.length)L.push("   "+d.join(" | "));',
  'if(v.evento)L.push("   Evento: "+v.evento);',
  /* sem link e melhor do que link quebrado — mesma regra da tabela */
  'if(v.link)L.push("   "+v.link);',
  'L.push("");});',
  'L.push("Qualquer dúvida, é só responder por aqui.");',
  /* `String.fromCharCode(10)` e nao "
": dentro desta string de JS o
     escape seria consumido AQUI e chegaria no cliente como quebra de linha
     de verdade no meio de um literal — foi o erro de sintaxe da primeira
     versao. Escapar em dobro resolveria e acrescentaria barra invertida,
     que e o que este arquivo nao pode ter. */
  'const NL=String.fromCharCode(10);',
  'const txt=L.join(NL);',
  `box.innerHTML="<div class='card-b'><label for='msg_txt' class='dim'>Texto pronto — confira antes de enviar</label>"+`,
  `"<textarea id='msg_txt' rows='12' spellcheck='false'></textarea>"+`,
  `"<div class='msg_acoes'><button id='btn_copiar' type='button'>Copiar</button>"+`,
  `"<span class='dim' id='copiado'></span></div></div>";`,
  'const ta=$("#msg_txt");ta.value=txt;',
  'const cp=$("#btn_copiar");',
  'cp.onclick=function(){',
  'ta.select();',
  'let ok=false;',
  /* `navigator.clipboard` so existe em contexto seguro (https ou localhost).
     Este relatorio abre de arquivo local e do SharePoint, entao o caminho
     antigo fica como alternativa em vez de o botao nao fazer nada. */
  'try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(ta.value);ok=true;}',
  'else{ok=document.execCommand("copy");}}catch(e){ok=false;}',
  '$("#copiado").textContent=ok?"copiado":"não consegui copiar — use Ctrl+C";};}',
  /* ---- avisos: icone no topo, lista dentro da dica (21/09) ----
     Eram um cartao vermelho de largura inteira entre os KPIs e as tabelas.
     Cobravam a primeira dobra todo santo dia pra dizer, quase sempre, o
     mesmo par de linhas sobre o teto de lojas e o corte de score. O que
     eles dizem continua igual, e continua chegando inteiro — mudou so
     quanto custa nao precisar deles. */
  'const av=[];D.falhas.forEach(f=>av.push("<li>"+esc(f)+"</li>"));',
  `D.diagnostico.filter(d=>d.veredito!=="ok").forEach(p=>av.push("<li><code>"+p.queryName+"</code>: "+esc(p.veredito)+(p.erro?" — <span class='mono'>"+esc(p.erro)+"</span>":"")+"</li>"));`,
  'const icoAv=$("#aviso");',
  'if(av.length){',
  'icoAv.style.display="inline-flex";',
  'const rotAv=av.length+" ponto(s) de atenção";',
  'icoAv.setAttribute("aria-label",rotAv);',
  `const corpoAv="<div class='dica-t'>"+rotAv+"</div><ul>"+av.join("")+"</ul>";`,
  /* `querySelector` no elemento so existe no navegador de verdade; o DOM de
     mentira do smoke nao o tem, e a contagem no canto e enfeite. */
  'const ptAv=icoAv.querySelector?icoAv.querySelector(".pt"):null;',
  'if(ptAv)ptAv.textContent=av.length;',
  'icoAv.onmouseenter=function(){mostraDica(icoAv,corpoAv);};',
  'icoAv.onmouseleave=escondeDica;',
  /* teclado e telefone: `tabindex=0` da foco, o foco abre, e o clique
     alterna. Sem isto o aviso so existiria pra quem tem mouse. */
  'icoAv.onfocus=function(){mostraDica(icoAv,corpoAv);};',
  'icoAv.onblur=escondeDica;',
  'icoAv.onclick=function(){if(dicaAberta())escondeDica();else mostraDica(icoAv,corpoAv);};}',
  /* ---- o glossario ----
     Ate 18/09 ele era uma SEGUNDA TELA: clicar escondia o relatorio inteiro.
     Virou o fim da MESMA pagina, como manda o modelo do brain — glossario e
     referencia, e referencia que exige trocar de tela nao e consultada.
     O botao agora leva ate la; o endereco proprio continua existindo. */
  /* ---- gaveta de filtros ----
     Sem `document.body`: o DOM de mentira do smoke so tem querySelector, e
     amarrar o estado a uma classe no <body> tornaria o teste impossivel sem
     motivo. O estado mora na propria gaveta. */
  'function gaveta(abre){',
  '$("#gaveta").className=abre?"gaveta aberta":"gaveta";',
  '$("#veu_filtros").style.display=abre?"":"none";',
  '$("#btn_filtros").setAttribute("aria-expanded",abre?"true":"false");}',
  'function gavetaAberta(){return $("#gaveta").className.indexOf("aberta")>=0;}',
  '$("#btn_filtros").onclick=function(){gaveta(!gavetaAberta());};',
  '$("#fecha_filtros").onclick=function(){gaveta(false);};',
  '$("#veu_filtros").onclick=function(){gaveta(false);};',
  'gaveta(false);',

  /* ── TEMA ────────────────────────────────────────────────────────────
     O arquivo nasce no tema declarado no <html> e o botao troca ao vivo.
     A escolha NAO e gravada: o relatorio vai por link pra muita gente e
     precisa abrir igual pra todo mundo. Mesma regra do modelo do brain,
     em design/modelos/ — arquivo chamado claro que abre escuro e cilada.
     O logo troca junto, porque o azul da marca some no fundo escuro. */
  'const LOGOS=' + JSON.stringify(LOGOS) + ';',
  /* O icone mostra PARA ONDE o botao leva, nao onde voce esta: sol quando o
     tema atual e escuro. SVG e nao caractere — ☀ e ☾ viram emoji colorido em
     parte dos sistemas. Sem texto visivel, o nome vem do aria-label. */
  /* CRASE nestas linhas, nao aspa simples com escape: a aspa simples do
     atributo HTML entra literal dentro de template literal, sem nenhuma
     barra invertida. E a convencao deste arquivo (ver o comentario antes do
     APP) — a primeira versao deste trecho subiu a contagem de 4 para 9. */
  `var ICO_TEMA={claro:"<circle cx='12' cy='12' r='4'/><path d='M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4'/>",`,
  `escuro:"<path d='M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z'/>"};`,
  'function aplicaTema(t){document.documentElement.dataset.tema=t;',
  '$("#logo").src=LOGOS[t+"_extensa"];$("#logo-curta").src=LOGOS[t+"_curta"];',
  'var alvo=(t==="escuro"?"claro":"escuro");var b=$("#btn_tema");',
  `b.innerHTML="<svg viewBox='0 0 24 24' aria-hidden='true'>"+ICO_TEMA[alvo]+"</svg>";`,
  'b.setAttribute("aria-label","Mudar para o tema "+alvo);',
  'b.setAttribute("title","Tema "+alvo);}',
  'aplicaTema(document.documentElement.dataset.tema||"claro");',
  '$("#btn_tema").onclick=function(){',
  'aplicaTema(document.documentElement.dataset.tema==="escuro"?"claro":"escuro");};',
  /* quem abre o link com #pg_gloss encontra o glossario ja aberto */
  'if(location.hash==="#pg_gloss"||location.hash==="#glossario"){',
  'var gl=$("#pg_gloss");if(gl){gl.open=true;',
  'if(gl.scrollIntoView)gl.scrollIntoView({block:"start"});}}',
  /* ---- orquestracao ---- */
  'function pinta(){pintaKpis();ctx();pintaV();pintaL();extrato();}',
  /* a busca de veiculo e filtro de MODELO e, desde 22/10, chega as lojas e ao
     KPI: repinta as tres coisas. A busca de loja continua so na dela. */
  '$("#f_v").oninput=function(){pintaV();pintaL();pintaKpis();};$("#f_l").oninput=pintaL;',
  '$("#f_ev").onchange=function(){escolhidos={};pintaFiltros();pinta();};',
  '$("#f_uf").onchange=function(){escolhidos={};pintaFiltros();pinta();};',
  '$("#f_wl").onchange=function(){escolhidos={};pintaFiltros();pinta();};',
  '$("#f_rp").onchange=function(){escolhidos={};pintaFiltros();pinta();};',
  '$("#f_fa").onchange=function(){escolhidos={};pintaFiltros();pinta();};',
  '$("#exp_v").onclick=exportaV;$("#exp_l").onclick=exportaL;',
  /* Balao dos botoes de exportar (08/12, pedido do Thomas): aberto direto
     no SharePoint o download nao acontece; precisa salvar o HTML e abrir
     no navegador. Substitui o title de antes, para nao abrir dois baloes. */
  'const AVISO_EXP="<b>Para baixar</b>, salve este HTML no computador (no SharePoint, Baixar; ou Ctrl+S) e abra o arquivo salvo no navegador. Aberto direto no SharePoint, o botão não baixa.";',
  'const DICA_EXP={exp_v:"Baixa em CSV o que está na tabela de veículos, com os filtros aplicados",exp_l:"Baixa em CSV o que está na tabela de lojas, com contato e o modelo selecionado"};',
  'Object.keys(DICA_EXP).forEach(function(id){const b=$("#"+id);const corpo="<div class=dica-exp><div class=dica-t>"+DICA_EXP[id]+"</div>"+AVISO_EXP+"</div>";b.onmouseenter=b.onfocus=function(){mostraDica(b,corpo);};b.onmouseleave=b.onblur=escondeDica;});',
  '$("#limpar").onclick=function(){escolhidos={};selV=null;selL=null;$("#f_v").value="";$("#f_l").value="";$("#f_ev").value="";$("#f_wl").value="";$("#f_uf").value="";$("#f_rp").value="";$("#f_fa").value="";pintaFiltros();pinta();};',
  'pintaFiltros();pinta();'
].join('\n');

const MIN_TX = (DADOS.parametros && DADOS.parametros.corresp_min) || 0;
const CORTADOS = (DADOS.parametros && DADOS.parametros.pares_descartados) || 0;
const ST_NOME = (DADOS.parametros && DADOS.parametros.status_nome) || {};
const ST_OK = (DADOS.parametros && DADOS.parametros.status_ok) || [];

/* As duas tabelas do glossario saem dos dicionarios PUBLICADOS, entao mexer
   em STATUS_OK ou em CLUSTERS la em cima muda a documentacao junto -- e a
   dica do icone, que le o mesmo catalogo, nunca discorda dela. */
const CL_CAT = (DADOS.parametros && DADOS.parametros.clusters) || {};
const LINHAS_CL = Object.keys(CL_CAT).map(Number).sort((a, b) => a - b).map((k) =>
  '<tr><td class="tx">' + CL_CAT[k].nome + '</td><td class="tx">' +
  CL_CAT[k].desc + '</td></tr>').join('');

const LINHAS_ST = Object.keys(ST_NOME).map(Number).sort((a, b) => a - b).map((k) => {
  const dentro = ST_OK.indexOf(k) >= 0;
  return '<tr><td>' + k + '</td><td class="tx">' + ST_NOME[k] + '</td><td class="tx ' +
    (dentro ? 'st-in">entra' : 'st-out">fica de fora') + '</td></tr>';
}).join('');

/* Cabecalho de cartao segue a anatomia do modelo do brain: chip redondo com
   icone no canto superior esquerdo, titulo ao lado, contagem empurrada pra
   direita. No tema escuro o cartao ainda ganha o brilho azul no mesmo canto
   (`--brilho`), que e o que da profundidade ao vidro. */
function chip(d) {
  return '<span class="chip" aria-hidden="true"><svg viewBox="0 0 24 24">' + d + '</svg></span>';
}
const ICO_CARD = {
  filtros: '<path d="M3 5h18M6 12h12M10 19h4"/>',
  veiculos: '<path d="M3 17v-4l2-5h12l3 5v4"/><path d="M5 17h14"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
  lojas: '<path d="M3 21V10l9-7 9 7v11"/><path d="M9 21v-6h6v6"/>',
  base: '<path d="M4 19V5a2 2 0 012-2h13v18H6a2 2 0 01-2-2z"/><path d="M4 19a2 2 0 012-2h13"/>',
  regras: '<path d="M9 11l3 3 8-8"/><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/>',
  calculo: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8M8 12h3M8 16h3M14 12v5"/>',
};

const html = [
  '<!doctype html><html lang="pt-BR" data-tema="claro"><head><meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width,initial-scale=1">',
  '<title>Radar de Estoque — Cars2You</title>',
  '<style>' + CSS + '</style></head><body>',
  /* O topo carrega SO identidade, o aviso e a troca de tema. Tres colunas:
     logo na esquerda, TITULO NO CENTRO (21/09, e a regra 5 do
     design/regras-de-layout.md), acoes na direita. Saíram daqui o botao do
     glossario (ele agora e um bloco que abre no proprio lugar) e o
     "Gerado em" (foi pro rodape, junto da descricao da base). */
  '<div class="topo"><span class="esq">' +
  /* src vazio de proposito: quem preenche e o APP, porque o arquivo
     muda com o tema. Ver `aplicaTema` no fim do APP. */
  /* Duas artes: a extensa na web e a curta ("c2y") no telefone. Quem esconde
     uma delas e o CSS, por largura; o APP so troca a COR, que segue o tema.
     A escondida sai da arvore de acessibilidade com o `display:none`, entao
     as duas podem levar o mesmo `alt` sem repetir no leitor de tela. */
  '<img class="logo logo-extensa" id="logo" alt="Cars2You" src="">' +
  '<img class="logo logo-curta" id="logo-curta" alt="Cars2You" src="">' +
  '</span>',
  '<span class="meio"><b>Radar de Estoque</b></span>',
  /* O icone dos pontos de atencao vem ANTES da troca de tema, e nasce
     escondido: quem o mostra, conta e preenche e o APP — e so quando ha
     aviso. Dia limpo, dia nenhum icone. */
  '<span class="dir">' +
  '<span id="aviso" class="ico-aviso" tabindex="0" role="button" aria-label="Pontos de atenção">' +
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 9v4M12 17h.01"/>' +
  '<path d="M10.3 3.9L2 18a2 2 0 001.7 3h16.6a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z"/></svg>' +
  '<i class="pt"></i></span>' +
  '<button id="btn_tema" type="button" aria-label="Mudar o tema"></button></span></div>',
  /* ═══ TELA 1: o relatorio ═══ */
  '<div class="pg" id="pg_rel">',
  /* ═══ FILTROS SUSPENSOS ═══
     Eles ocupavam a primeira dobra inteira e sao consultados poucas vezes por
     sessao: quem abre o relatorio quer ver o dado. Viraram gaveta, com aba
     fixa na lateral esquerda. Fecha clicando fora, no X, ou no Esc. */
  '<button id="btn_filtros" class="aba" type="button" aria-expanded="false" aria-controls="gaveta">' +
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18M6 12h12M10 19h4"/></svg>' +
  '<span>Filtros</span></button>',
  '<div id="veu_filtros" class="veu" style="display:none"></div>',
  '<aside id="gaveta" class="gaveta">',
  '<div class="card"><div class="card-h">' + chip(ICO_CARD.filtros) + 'Filtros' +
  '<button id="fecha_filtros" class="fechar" type="button" aria-label="Fechar filtros">&times;</button>' +
  '</div><div class="card-b">',
  '<div class="filtros">',
  '<div class="fg"><label for="f_wl">Whitelabel</label><select id="f_wl"></select></div>',
  '<div class="fg"><label for="f_uf">UF</label><select id="f_uf"></select></div>',
  '<div class="fg"><label for="f_ev">Evento</label><select id="f_ev"></select></div>',
  '<div class="fg"><label for="f_fa">Farol de oferta</label><select id="f_fa"></select></div>',
  '<div class="fg"><label for="f_rp">Responsável</label><select id="f_rp"></select></div>',
  '<div class="fg"><label for="f_v">Buscar veículo</label><input id="f_v" placeholder="marca, modelo ou status" size="26"></div>',
  '<div class="fg"><label for="f_l">Buscar loja</label><input id="f_l" placeholder="loja, UF, whitelabel ou responsável" size="26"></div>',
  '<div class="fg"><label>&nbsp;</label><button id="limpar">Limpar tudo</button></div>',
  '</div>',
  '<div class="nota"><b>Whitelabel</b>, <b>UF</b>, <b>evento</b> e <b>farol de oferta</b> valem para a página inteira: KPIs, as duas tabelas e o extrato. A <b>busca de loja</b> só filtra a tabela de lojas. Já os filtros de <b>veículo</b> &mdash; evento, farol e a <b>busca de veículo</b>, que é o filtro de modelo &mdash; também chegam à tabela de lojas e ao KPI <b>Lojas elegíveis</b>: com um deles ativo, só aparece a loja com score de <b>70% ou mais em pelo menos um</b> dos veículos filtrados (o piso de publicação; abaixo disso o arquivo não guarda todos os pares).<br>',
  '<b>Responsável</b> é o consultor dono da loja na carteira comercial, e é o único filtro que age <b>só sobre as lojas</b>: um veículo não tem responsável, então a lista de veículos continua inteira — o que muda é quais lojas concorrem por ele. Por isso a contagem ao lado de cada nome conta <b>lojas</b>, e não veículos como nos três de cima. Loja fora da planilha aparece como <b>' + SEMDONO + '</b>.<br>',
  'O filtro <b>não</b> alcança o perfil de compra da loja nem o fator de confiança: esses vêm do histórico de <b>6 meses da loja inteira</b>. Como a aderência é calculada contra esse perfil, o <b>score de cada par também não muda</b> com o filtro &mdash; o filtro escolhe quais pares aparecem, não os recalcula.' +
  (MIN_TX ? ' Correspondência mínima de <b>' + MIN_TX + '%</b>' + (CORTADOS ? ' (' + CORTADOS.toLocaleString('pt-BR') + ' pares descartados nesta coleta)' : '') + '.' : '') +
  ' Os termos estão no <b>glossário</b>, no fim da página.</div>',
  '</div></div>',
  '</aside>',
  '<div class="kpis" id="kpis"></div>',
  /* o `<div id="alerta">` morava aqui e foi pro topo, como icone (21/09) */
  '<div id="ctx" class="ctx" style="display:none"></div>',
  '<div class="grid">',
  '<div class="card"><div class="card-h">' + chip(ICO_CARD.veiculos) + 'Veículos <span class="n" id="cv"></span><button type="button" class="exp" id="exp_v">Exportar analítico</button></div>',
  '<div class="wrap"><table id="t_v"></table></div><div id="v_vazio"></div></div>',
  '<div class="card"><div class="card-h">' + chip(ICO_CARD.lojas) + 'Lojas <span class="n" id="cl"></span><button type="button" class="exp" id="exp_l">Exportar analítico</button></div>',
  '<div class="wrap"><table id="t_l"></table></div><div id="l_vazio"></div></div>',
  '</div>',
  '<div id="extrato" style="display:none"></div>',
  '</div>',
  /* ═══ GLOSSARIO — ultimo bloco, e FECHADO ate clicarem ═══
     Regra do modelo (design/regras-de-layout.md): peca obrigatoria, bloco
     proprio, fim da pagina. Fechado porque e referencia: quem precisa, abre.
     Era uma segunda tela ate 18/09, e tela que esconde o relatorio inteiro
     nao e consultada. */
  '<div class="pg">',
  '<details class="card gl" id="pg_gloss">',
  '<summary class="card-h">' + chip(ICO_CARD.base) + 'Glossário' +
  '<span class="n">o que entra na base, as regras, e como o número é feito</span>' +
  '<span class="seta" aria-hidden="true">&#9662;</span></summary>',
  '<div class="card-b">',

  '<h3 class="gl-sub">' + chip(ICO_CARD.base) + 'O que entra na base</h3><dl>',
  '<dt>Uma linha por veículo</dt>',
  '<dd>Não uma linha por negociação. O mesmo carro aparece em vários eventos &mdash; os feirões são diários e reciclam estoque &mdash; e contar por negociação o duplicava.</dd>',
  '<dt>Última negociação</dt>',
  '<dd>De cada veículo, vale o status da <b>última</b> negociação dentro da janela de eventos escolhida. A ordem importa e é fácil de inverter sem perceber: primeiro se acha a última negociação, <b>depois</b> se olha o status dela. O contrário faria um carro vendido hoje reaparecer como disponível pela negociação de ontem, que ficou em "Sem Ofertas".</dd>',
  '<dt>Status da negociação</dt>',
  '<dd>Cinco dos doze estados entram. Ficam de fora os que têm <b>oferta viva na mesa</b> (9 e 13) &mdash; ranquear loja para um carro em negociação atrapalha o negócio em andamento &mdash; além da venda e do que foi suspenso ou cancelado.</dd>',
  '<dd><table><thead><tr><th>Cód.</th><th class="tx">Significado</th><th class="tx">No relatório</th></tr></thead><tbody>' + LINHAS_ST + '</tbody></table></dd>',
  '<dt>Sobra</dt>',
  '<dd>Veículo cuja última negociação NÃO está em "Ativo": passou pelo evento e não foi vendido. Vem marcado com o nome do status na tabela, exceto "Sem Ofertas" — essa informação já está no farol vermelho. Como a janela olha para os 7 dias à frente, a sobra costuma ser pouca aqui: a maior parte da base ainda está em evento por encerrar.</dd>',
  '<dt>Farol de oferta</dt>',
  '<dd>Uma bolinha antes do nome do veículo, nas duas tabelas, com o mesmo critério dos dois lados. <b style="color:var(--negativo)">Vermelho</b>: nenhuma oferta chegou nesta negociação. <b style="color:#E3A008">Amarelo</b>: chegou oferta, mas nenhuma alcançou o VMV (valor mínimo de venda) do vendedor. <b style="color:var(--positivo)">Verde</b>: alguma oferta alcançou o VMV. Passar o mouse mostra o número de ofertas e os valores.</dd>',
  '<dd class="ex">⚠️ Nem toda negociação tem VMV declarado. Sem ele não dá para afirmar "atingido" &mdash; fica amarelo, e a dica diz "VMV não informado" em vez de inventar um número. Mesma regra do link sem pedaço: quando não dá para decidir, declara-se.</dd>',
  '<dt>Canais que entram</dt>',
  /* o recorte de 2026-09-11. Quem le a tela tem que saber que a base NAO e
     a plataforma inteira, senao compara com outro numero e acha erro */
  '<dd>A base <b>não</b> é a plataforma inteira: só entram eventos e lojas de <b>' + ((DADOS.parametros.whitelabels || []).length || 'todos os') + '</b> canais &mdash; ' + (Object.keys(DADOS.parametros.wl_esperado || {}).length ? Object.keys(DADOS.parametros.wl_esperado).map((k) => DADOS.parametros.wl_esperado[k]).join(', ') : 'todos') + '. Evento que não alveja nenhum deles fica fora, e loja de outro canal sai do universo.</dd>',
  '<dt>UF do veículo</dt>',
  /* a UF mudou de fonte em 2026-09-10 e o glossario tem que dizer qual e,
     porque ela decide metade da elegibilidade */
  '<dd>É a UF do <b>pátio</b> onde o carro está (o estoque da loja), não a do endereço da loja vendedora. São coisas diferentes com frequência: <b>68%</b> dos veículos desta base têm pátio numa UF diferente da UF cadastral de quem vende. É a UF do pátio que entra no score, como preferência de praça &mdash; e era ela que, até 11/09/2026, decidia sozinha quem podia ver o carro.</dd>',
  '<dt>Link do anúncio</dt>',
  '<dd>Cada veículo leva o link do anúncio na plataforma, nas <b>duas</b> tabelas de veículos &mdash; a de cima e a lista selecionável do extrato da loja. Faltando marca, modelo, versão ou identificador, o link <b>não</b> é mostrado &mdash; melhor sem botão que botão que cai em lugar nenhum.</dd>',
  '<dd class="ex"><b>O domínio segue o canal do evento.</b> Veículo de evento exclusivo do C6 abre em <b>compraveiculos.cars2you.com.br</b>, a vitrine daquele canal; todo o resto abre em <b>cars2you.com.br</b>. O caminho é o mesmo nos dois. Quando um evento alveja o C6 <b>e</b> outro canal, o anúncio existe nas duas vitrines e não há resposta única: o link fica no domínio padrão e o caso é declarado nos avisos.</dd>',
  '<dd class="ex">Ter anúncio não é o mesmo que poder receber proposta: veículo de evento encerrado ou marcado como sobra tem link, mas o anúncio pode não aceitar mais lance. O status vem ao lado do link justamente por isso.</dd>',
  '<dt>Janela de eventos</dt>',
  /* o glossario descreve o recorte DESTA coleta, nao um recorte de exemplo */
  '<dd>Nesta coleta: ' + descreveRecorte() + '. Datas em <b>hora de Brasília</b> &mdash; o banco responde em UTC, então o recorte é calculado fora do SQL e vai como literal.</dd>',
  /* o piso na meia-noite nao e detalhe: sem ele o mesmo relatorio encolhe
     conforme a hora em que roda, e ninguem entende por que */
  '<dd class="ex">⚠️ O piso é a <b>meia-noite de hoje</b>, não o instante da coleta: evento que encerrou mais cedo no mesmo dia continua aqui até o dia virar. O teto é <b>os eventos que encerram nos próximos 7 dias</b> a partir de agora.</dd>',
  '<dd>Quando não há teto, tudo o que ainda não encerrou entra, inclusive evento de fim distante. O filtro de <b>evento</b> acima é a forma de isolar uma edição. O recorte também pode ser uma lista fixa de ids, modo usado para reanalisar edições específicas.</dd>',
  '</dl>',

  '<h3 class="gl-sub">' + chip(ICO_CARD.regras) + 'Regras de elegibilidade</h3><dl>',
  '<dt>Elegibilidade</dt>',
  '<dd>Um par (veículo, loja) <b>só existe</b> se a loja passa nas <b>duas travas de acesso do evento</b>: pertence a um dos <b>whitelabels</b> que ele alveja <b>e</b> está em um dos <b>grupos de cliente</b> que ele alveja. As duas são condição; todo o resto pesa no score.</dd>',
  '<dd class="ex">A <b>UF não é condição de elegibilidade</b>: ela <b>pesa</b> no score, não exclui (ver <i>UF como preferência</i> abaixo). Carro de São Paulo pode aparecer para loja de Minas — a UF diferente só reduz a aderência daquele componente.</dd>',
  '<dt>Whitelabel do evento</dt>',
  '<dd>Um evento pode alvejar vários whitelabels, então a comparação é "o whitelabel da loja está no conjunto do evento", não uma igualdade simples. Como consequência, somar veículos por whitelabel dá um número maior que o total: o mesmo carro conta em cada canal onde é exposto.</dd>',
  '<dt>Grupo de cliente do evento</dt>',
  '<dd>Além dos canais, cada evento lista os <b>grupos de cliente</b> que podem vê-lo. O grupo pertence ao <b>usuário</b>, não à loja: a loja está no grupo quando <b>algum usuário dela</b> está. Todo grupo listado conta, inclusive os de nome de bloqueio; grupo <b>inativo</b> não dá acesso.</dd>',
  '<dd class="ex">Evento sem grupo nenhum cadastrado fica só com a trava de canal. Evento cujos grupos estão todos inativos não tem loja com acesso.</dd>',
  '<dt>Sem loja com acesso</dt>',
  '<dd>KPI cinza para o veículo que <b>nenhuma</b> loja pode comprar, por uma de duas causas, dita na etiqueta da linha: <b>canal sem loja</b> (abaixo) ou <b>grupo sem loja</b> &mdash; o canal tem lojas, mas nenhuma está nos grupos que o evento alveja. Nos dois casos não é aderência baixa, então fica fora de <b>Sem correspondência</b>.</dd>',
  '<dt>Canal sem loja compradora</dt>',
  /* sem este verbete, esses carros parecem so "sem correspondencia" e o
     leitor procura culpa na aderencia ou no corte */
  '<dd>Alguns eventos alvejam <b>canais de pessoa física</b> &mdash; colaborador, associado, clube. Ali não existe loja compradora como categoria, então o veículo <b>nunca</b> pode ter par: não é aderência baixa, é ausência de contraparte. Esses carros vêm marcados com a etiqueta <b>canal sem loja</b> e contam em <b>Sem loja com acesso</b>.</dd>',
  '<dt>Correspondência mínima</dt>',
  (MIN_TX
    ? '<dd>Par com score abaixo de <b>' + MIN_TX + '%</b> não existe em lugar nenhum do relatório: não entra nas tabelas, não conta nos KPIs, não aparece em nenhuma das duas direções. O KPI <b>Sem correspondência</b> conta só quem <b>podia</b> ter par: tinha loja elegível e nenhuma alcançou o piso. São esses, e só esses, que mudariam se o corte baixasse.</dd>'
    : '<dd><b>Não há piso nesta coleta</b> (mudou em 18/09/2026): todo par elegível entra, inclusive score baixo. Quem filtra é você, na <b>barra deslizante</b> do extrato da loja, que nasce em 70%. O que ainda corta é a <b>regra de publicação por veículo</b> (ver abaixo) — ela guarda as melhores de cada carro, não as melhores no geral. Por isso o KPI <b>Sem correspondência</b> tende a zero: sobra só quem não tem contraparte possível.</dd>'),
  '</dl>',

  '<h3 class="gl-sub">' + chip(ICO_CARD.calculo) + 'Como o número é feito</h3><dl>',
  '<dt>A ideia</dt>',
  '<dd>Cada loja tem um <b>perfil de compra</b> tirado dos últimos ' + (META.meses_historico || 6) + ' meses de lances dela: em que faixa de preço compra, de que idade, de que quilometragem, e qual modelo e categoria mais oferta. A aderência mede o quanto um veículo cai dentro desse perfil.</dd>',
  '<dt>Aderência de um indicador</dt>',
  '<dd>Nos numéricos (preço, idade, km e deságio): <code>1 / (1 + |valor &minus; média| / desvio)</code>. Vale 1 quando o veículo está exatamente na média da loja e cai conforme se afasta, medido em desvios.</dd>',
  '<dd>Nos qualitativos (modelo, categoria, laudo e UF) é binário: 1 se bate com o item que a loja mais oferta, 0 se não bate.</dd>',
  '<dt>Peso de um indicador</dt>',
  '<dd>Nos numéricos: <code>1 / (1 + desvio / média)</code> &mdash; o inverso do coeficiente de variação. <b>Loja de faixa apertada é previsível</b>, então acertar o número dela vale muito; loja que compra de tudo tem dispersão alta, o peso cai sozinho e o indicador deixa de mandar no resultado.</dd>',
  '<dd>Nos qualitativos, o peso é o <b>% de ofertas</b> da loja naquele item. Loja que concentra 70% dos lances num modelo faz esse indicador pesar mais do que uma que espalha.</dd>',
  '<dt>Aderência (o total)</dt>',
  '<dd><code>&Sigma;(peso &times; aderência) / &Sigma;(peso)</code>, de 0 a 100. É a média dos <b>oito</b> indicadores ponderada pelo quanto cada um informa sobre aquela loja.</dd>',
  '<dd><b>Categoria é porta:</b> se o veículo não é da categoria que a loja mais oferta (indicador de categoria = 0), a aderência do par é <b>0</b>, e o score também, por melhor que seja o resto. Loja sem categoria no histórico não sofre a regra.</dd>',
  '<dd class="ex">Quantitativos: preço, idade, km e <b>deságio</b>. Qualitativos: modelo, categoria, <b>laudo</b> e <b>UF</b>. Indicador sem dado na loja simplesmente não entra na média — não entra como zero, que puxaria o resultado para baixo sem motivo.</dd>',
  '<dt>Fator de confiança</dt>',
  '<dd><code>min(1, veículos / ' + CONFIANCA_MIN + ')</code>. Loja com pouco histórico tem perfil pouco confiável, então o resultado dela é descontado &mdash; com menos de ' + CONFIANCA_MIN + ' veículos ela aparece marcada como <b>amostra baixa</b>.</dd>',
  '<dd class="ex">Esta parte foi adição minha, não estava no pedido original: sem ela, uma loja com um único carro de histórico e aderência 100 lideraria por sorte.</dd>',
  '<dt>Score</dt>',
  '<dd><b>Aderência &times; confiança.</b> É o número que ordena as duas tabelas e o que a barra azul desenha. Quando há seleção, as duas colunas aparecem lado a lado: <b>aderência</b> é o casamento bruto com o perfil, <b>score</b> já é o número descontado.</dd>',
  '<dt>Deságio médio</dt>',
  `<dd>Quanto a loja costuma pagar <b>abaixo da tabela FIPE</b>. Para cada veículo toma-se a <b>última</b> oferta dela e compara-se com a FIPE do anúncio; o número é a média dessas diferenças.</dd>`,
  '<dd class="ex">São descartadas as distorções fora da faixa de ' + META.desagio_min + '% a ' + META.desagio_max + '%. O dado cru chega a &minus;1.586%, ou seja oferta dezesseis vezes acima da FIPE registrada, e um único caso desses destrói a média de uma loja. A quantidade de veículos que sobrou aparece ao lado — média de três carros e média de trezentos não valem o mesmo.</dd>',
  '<dt>Compras</dt>',
  '<dd>Veículos que a loja <b>arrematou</b> nos últimos 6 meses, e quanto pagou por eles. Uma oferta vira compra quando é a <b>vencedora</b> da negociação e a negociação está em venda: Aguardando Pagamento, Aguardando Confirmação de Pagamento ou Vendido. O valor é o da oferta vencedora.</dd>',
  '<dd class="ex">Mostra o histórico da loja e <b>não entra no score</b>. Conta pela data da oferta, a mesma janela do perfil. Uma venda que caiu depois e fez o carro voltar a evento ainda aparece aqui: no estudo de preço isso foi cerca de 2,6% dos veículos vendidos.</dd>',
  '<dt>Ofertas na própria UF</dt>',
  `<dd>Fatia dos lances da loja em veículos cujo <b>pátio</b> fica no mesmo estado dela. O complemento é compra para fora, que envolve frete e logística.</dd>`,
  '<dt>Laudo cautelar</dt>',
  `<dd>Distribuição dos veículos que a loja ofertou por situação do laudo. <b>&ldquo;Não informado&rdquo; não é o mesmo que &ldquo;sem laudo&rdquo;:</b> o primeiro é um laudo que existe e não traz o resultado — a maior parte da base —, o segundo é veículo sem laudo nenhum. Os dois aparecem separados de propósito.</dd>`,
  '<dt>Categoria do cliente</dt>',
  `<dd>Classificação da loja em sete degraus, do mais ativo ao mais frio, combinando <b>quando ofertou pela última vez</b> e <b>quando acessou a plataforma pela última vez</b>. A <b>primeira</b> categoria que se aplica é a que vale &mdash; a ordem é a regra.</dd>`,
  '<dd><table><thead><tr><th class="tx">Categoria</th><th class="tx">Quando se aplica</th></tr></thead><tbody>' + LINHAS_CL + '</tbody></table></dd>',
  `<dd class="ex"><b>Nesta tela a faixa quase não varia, e isso é esperado:</b> a base do relatório é justamente &ldquo;lojas que ofertaram nos últimos 6 meses&rdquo;, então praticamente toda loja aqui é Diamante ou Ouro. As sete faixas só se separam sobre o conjunto completo de lojas da plataforma.</dd>`,
  `<dd class="ex">⚠️ O registro de acesso começa em 31/08/2025. Onde se lê &ldquo;nunca acessou&rdquo;, o que o dado sustenta é <b>&ldquo;não acessou nos últimos 12 meses&rdquo;</b>. Já &ldquo;nunca ofertou&rdquo; é verificável de verdade: o histórico de ofertas alcança 2020.</dd>`,
  '<dt>Contato</dt>',
  `<dd>Telefones vêm do cadastro da loja; o <b>e-mail vem do usuário vinculado a ela</b>, porque o campo de e-mail do cadastro está preenchido em menos de 6% dos casos contra 99% no usuário. Quando há mais de um usuário com e-mail, mostra-se o de menor identificador e a contagem aparece ao lado.</dd>`,
  '<dt>UF como preferência</dt>',
  '<dd>A UF do pátio do veículo comparada com a da loja. Vale 1 se batem, 0 se não batem &mdash; e o <b>peso</b> é a fatia de lances que aquela loja faz dentro do próprio estado.</dd>',
  '<dd class="ex">É o que torna a preferência <b>proporcional ao comportamento de cada loja</b>: quem compra 90% na própria praça prioriza forte o carro local; quem compra 20% quase não se importa; quem nunca comprou no próprio estado fica <b>exatamente indiferente</b>, porque o peso é zero e o indicador nem entra na conta.</dd>',
  '<dt>Quais lojas saem para cada veículo</dt>',
  /* DADOS.resumo, nao a constante: dentro do RENDER so existe o que o
     `monta_html_de_dados.js` injeta (DADOS, META, CONFIANCA_MIN,
     DADOS_JSON). Citar TETO_LOJAS aqui quebrou a regeneracao na hora --
     mesma familia do descreveRecorte() de 10/09, so que ao contrario. */
  '<dd>Cada veículo publica <b>todas as lojas com score de ' + ((DADOS.resumo && DADOS.resumo.piso_publicacao) || 0) + '% ou mais</b> &mdash; o mesmo ponto em que nasce a barra deslizante do extrato &mdash;, e <b>no mínimo as ' + ((DADOS.resumo && DADOS.resumo.min_por_veiculo) || 0) + ' melhores</b>, mesmo abaixo disso, para que baixar a barra ainda revele algo. Como trava de segurança, nunca passa de <b>' + ((DADOS.resumo && DADOS.resumo.teto_lojas) || 0) + '</b> lojas por carro. Existe porque a UF deixou de excluir: o universo de pares passa de 900 mil e, sem corte, o arquivo passaria de 90 MB e travaria o navegador.</dd>',
  '<dd class="ex">O corte é da <b>cauda</b> de cada carro, nunca de carros inteiros. Se a trava de segurança derrubar algum par de score alto, o número aparece no aviso do topo &mdash; descarte silencioso seria pior que corte nenhum.</dd>',
  '<dt>Componentes</dt>',
  '<dd>A decomposição do par, indicador a indicador (P preço, I idade, K km, D deságio, M modelo, C categoria, L laudo, U UF), cada um de 0 a 100. Serve para ver <i>por que</i> aquele score saiu: um 90 sustentado por preço e idade é diferente de um 90 que veio só de categoria.</dd>',
  '<dt>Responsável</dt>',
  '<dd>O consultor dono da loja na <b>carteira comercial</b> &mdash; a planilha que a área comercial mantém, não um campo do banco. O cruzamento é pelo <b>CNPJ</b> da loja. Quando o CNPJ não bate, tenta-se a razão social, e só quando ela aponta para <b>um único</b> consultor: nome ambíguo não é atribuído a ninguém.</dd>',
  '<dd class="ex">Loja que não está na planilha aparece como <b>' + SEMDONO + '</b>. Isso não quer dizer que ela não tenha dono &mdash; quer dizer que este relatório não conseguiu descobrir qual é, e chutar seria pior. A planilha usada foi <b>' +
  ((DADOS.resumo && DADOS.resumo.carteira && DADOS.resumo.carteira.origem) || '(nenhuma)') +
  '</b>, com ' + ((DADOS.resumo && DADOS.resumo.carteira && DADOS.resumo.carteira.consultores) || 0) + ' consultor(es).</dd>',
  '<dt>O que o filtro não muda</dt>',
  '<dd>O perfil de compra e o fator de confiança saem do histórico da <b>loja inteira</b>, sem recorte por whitelabel, UF ou evento. Como a aderência é calculada contra esse perfil, <b>o score de cada par não muda</b> com o filtro. O filtro escolhe quais pares aparecem; não os recalcula.</dd>',
  '<dt>Volume de ofertas</dt>',
  '<dd>Não entra no score. "Veículos ofertados 6m" está na tabela como leitura de porte da loja, não como critério de ranking.</dd>',
  '</dl>',
  '</div></details></div>',

  /* ═══ RODAPE ═══
     Fica so o que o modelo pede: quando foi atualizado, e qual base esta na
     tela. Os dois moraram no topo ate 18/09 — data de geracao competindo com
     o titulo, e o recorte como subtitulo de uma secao que nem existe mais. */
  '<div class="pg"><p class="rodape">',
  'Atualizado em <span id="ger"></span>',
  /* O topo passou a levar so o nome do projeto. O que ele dizia antes
     — "veículos em evento × lojas compradoras" — descreve a BASE, entao
     e aqui que ele pertence, junto do recorte. */
  ' &middot; veículos em evento &times; lojas compradoras',
  ' &middot; ' + descreveRecorte() + ' &middot; perfil de compra desde ' + (META.data_ini || '?'),
  '</p></div>',
  /* O balao das dicas: UM so pra pagina inteira, vazio ate alguem passar o
     mouse. Fica fora de `.pg` porque e `position:fixed` e nao pertence a
     coluna de conteudo nenhuma. */
  '<div id="dica" class="dica" role="tooltip"></div>',
  '<script>const D=' + DADOS_JSON + ';</' + 'script>',
  '<script>' + APP + '</' + 'script>',
  '</body></html>'
].join('\n');

/* ==== RENDER:FIM ==== */

return [{
  json: {
    resumo: DADOS.resumo,
    falhas: falhas,
    diagnostico: diagnostico,
    problemas: problemas,
    html_bytes: html.length,
    html: html,
    DADOS: DADOS
  }
}];