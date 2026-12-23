/* Temperatura, Potencial e Prioridade (documento "Carteiras comerciais — como o cliente é classificado", 22/12/2026).
   Injetado no nó Distribuir (pelo nos.js) e usado direto pelas provas. Funções puras: datas em
   AAAA-MM-DD, sem relógio.

   Temperatura  pela última compra, em meses corridos: até 3 QUENTE · até 12 MORNO · mais de 12 FRIO · nunca SEM HISTÓRICO
   Potencial    a faixa do Score da planilha (A+, A, B, C); sem Score: A+ com 20 compras ou R$ 1 milhão, A com 10 ou
                R$ 500 mil, C abaixo disso
   Prioridade   o cruzamento dos dois; 0 - Onboarding para quem nunca comprou, foi distribuído há até 60 dias e tem o
                cadastro MAIS ANTIGO do CNPJ há até 2 meses
   Acesso e oferta não entram na classificação. */
const PRIORIDADES = ['0 - Onboarding', '1 - Ativo estratégico', '2 - Recuperar', '3 - Manter ativo', '4 - Desenvolver', '5 - Reconquistar'];
const dataOk = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
const numOk = (s) => /^\d+(\.\d+)?$/.test(String(s === null || s === undefined ? '' : s).trim());

/* n meses antes, pelo calendário (31/08 menos 6 meses = 28 ou 29/02) */
function mesesAntes(dia, n) {
  const [a, m, d] = dia.split('-').map(Number);
  const x = new Date(Date.UTC(a, m - 1 - n, 1));
  const ult = new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate();
  x.setUTCDate(Math.min(d, ult));
  return x.toISOString().slice(0, 10);
}
function diasAntes(dia, n) { return new Date(Date.parse(dia + 'T00:00:00Z') - n * 86400000).toISOString().slice(0, 10); }
/* meses corridos completos de `de` até `ate` */
function mesesCorridos(de, ate) {
  let n = 0;
  while (n < 600 && de <= mesesAntes(ate, n + 1)) n++;
  return n;
}

function temperaturaDe(ultimaCompra, hoje) {
  if (!dataOk(ultimaCompra)) return 'SEM HISTÓRICO';
  if (ultimaCompra >= mesesAntes(hoje, 3)) return 'QUENTE';
  if (ultimaCompra >= mesesAntes(hoje, 12)) return 'MORNO';
  return 'FRIO';
}
function potencialDe(score, faixa, compras, volume) {
  if (numOk(score) && ['A+', 'A', 'B', 'C'].indexOf(faixa) >= 0) return faixa;
  if (compras >= 20 || volume >= 1000000) return 'A+';
  if (compras >= 10 || volume >= 500000) return 'A';
  return 'C';
}
function prioridadeDe(x, hoje) {
  const alto = x.potencial === 'A+' || x.potencial === 'A';
  if (x.temperatura === 'QUENTE') return alto ? PRIORIDADES[1] : PRIORIDADES[3];
  if (x.temperatura === 'MORNO') return alto ? PRIORIDADES[2] : PRIORIDADES[4];
  if (x.temperatura === 'FRIO') return alto ? PRIORIDADES[2] : PRIORIDADES[5];
  if (dataOk(x.distribuido) && x.distribuido >= diasAntes(hoje, 60) && dataOk(x.cadastro) && x.cadastro >= mesesAntes(hoje, 2)) return PRIORIDADES[0];
  return PRIORIDADES[4];
}
/* o dia em que a loja foi para o consultor: a coluna distribuido_em ou, na loja da planilha, o DD/MM da origem
   ("Distribuicao 14/12", "Cadastro novo 09-11-2026 em 18/11"). Sem data, vazio. */
function distribuidoEm(r, hoje) {
  if (dataOk(r.distribuido_em)) return r.distribuido_em;
  const m = String(r.origem_carteira || '').match(/(\d{2})\/(\d{2})(?!\d|\/)/g);
  if (!m) return '';
  const p = m[m.length - 1].split('/');
  const d = hoje.slice(0, 4) + '-' + p[1] + '-' + p[0];
  if (isNaN(Date.parse(d + 'T00:00:00Z'))) return '';
  return d <= hoje ? d : (Number(hoje.slice(0, 4)) - 1) + d.slice(4);
}

/* As colunas da classificação de uma loja. r = linha da carteira; b = { cad, n, vol, pc, uc } do banco (somado no CNPJ).
   CNPJ que o banco conhece (b.cad preenchido): só o banco vale, porque a planilha guardou venda que depois foi cancelada
   (medido em 23/12). CNPJ fora do banco: a planilha. Data de compra no futuro não vale. */
function classificar(r, b, hoje, comConsultor) {
  const t = (x) => String(x === null || x === undefined ? '' : x).trim();
  const num = (x) => (numOk(x) ? Number(x) : 0);
  const passada = (s) => (dataOk(s) && s <= hoje ? s : '');
  const noBanco = !!t(b.cad);
  const uc = passada(t(noBanco ? b.uc : r.ultima_compra)), pc = passada(t(noBanco ? b.pc : r.primeira_compra));
  const n = noBanco ? Number(b.n) || 0 : num(t(r.veiculos)), vol = Math.round(noBanco ? Number(b.vol) || 0 : num(t(r.volume_total)));
  const score = numOk(t(r.score)) ? t(r.score) : '';
  const temperatura = temperaturaDe(uc, hoje);
  const potencial = potencialDe(score, t(r.potencial), n, vol);
  return {
    temperatura: temperatura, potencial: potencial, score: score,
    prioridade: prioridadeDe({ temperatura: temperatura, potencial: potencial, cadastro: t(b.cad), distribuido: comConsultor ? distribuidoEm(r, hoje) : '' }, hoje),
    ultima_compra: uc, meses_sem_comprar: uc ? String(mesesCorridos(uc, hoje)) : '',
    veiculos: n ? String(n) : '', volume_total: vol ? String(vol) : '', ticket_medio: n && vol ? String(Math.round(vol / n)) : '',
    primeira_compra: pc
  };
}

if (typeof module !== 'undefined') module.exports = { PRIORIDADES, mesesAntes, diasAntes, mesesCorridos, temperaturaDe, potencialDe, prioridadeDe, distribuidoEm, classificar };
