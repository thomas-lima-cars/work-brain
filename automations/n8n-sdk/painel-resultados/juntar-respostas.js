/* ══════════════════════════════════════════════════════════════════════
   NÓ "Juntar Respostas" — Painel de Resultados (todos os comitentes)

   Entra:  $('Dados do E-mail')     um item por ANEXO .xlsx: { arquivo, recebido_em ('aaaa-mm-dd hh:mm',
                                    Brasília), assunto, de }. Não rodou = modo agenda (abaixo)
           $('Ler Planilha')        a 1ª aba de cada anexo, SEM cabeçalho (headerRow desligado): uma
                                    linha por item, { row: [...] }. O cabeçalho é achado aqui, porque
                                    no arquivo da VWFS e no do BB ele não está na linha 1
           $('Ler Contraproposta')  a aba CONTRAPROPOSTA (só a LM tem; nos outros vem item de erro)
           $('Ler Acumulado')       o acumulado anterior { versao, r: {...}, arquivos: [...] }
   Sai:    UM item: { acumulado, resumo }, ou nada (agenda sem acumulado, ou e-mail sem anexo de
           resultado conhecido)

   O LAYOUT do anexo diz de quem ele é (pelo cabeçalho, não pelo nome do arquivo):

     LM     APROVAÇÃO LM + ID CARS2YOU     APROVADO · CONTRA · RETIRAR ANUNCIO (+ aba CONTRAPROPOSTA)
     C6     LOTE + STATUS                  Vendido · Sem Ofertas · (recusa ainda não vista)
     VWFS   Lote + Condicional (+Contrato) vendido · condicional · s/ lance · negado
            Leves ou Pesados pelo "Tipo de Bem" da maioria das linhas do arquivo
     NOSSO  ID + Situação + Anunciante     o arquivo que a Cars2You manda ao comitente (BB e Mercado
            Pago, pela Dealers; e o nosso da VWFS). Não é resposta: entra como "Aguardando o
            comitente" (ou "Sem lance"), FRACA, só onde ainda não há resposta do comitente
     outro  fica de fora, com aviso (a caixa recebe outras planilhas)

   Resposta normalizada (rp): Aprovado · Contraproposta (só a LM) · Aguardando o comitente ·
   Recusado · Sem lance. O texto do arquivo vai em ro.

   Mais novo vence, por anúncio (o id do anúncio é a chave em todos os comitentes). Resposta fraca
   nunca passa por cima de resposta do comitente. Na LM, as duas etapas (resposta do evento e
   desfecho da contra) seguem em campos separados, como na 1ª versão.

   Falha alto: valor de aprovação desconhecido num layout conhecido, coluna obrigatória faltando,
   anexo conhecido sem linha válida. Arquivo ruim não pode virar painel errado sem aviso.

   Sem regex com barra invertida e sem template literal: o nó viaja para o n8n como string.
   ══════════════════════════════════════════════════════════════════════ */

const VERSAO = 2;

/* cabeçalho normalizado -> campo, por layout */
const SIN_LM = {
  data: ['DATA DO EVENTO', 'DATA EVENTO', 'DATA DO LEILAO', 'DATA'],
  placa: ['PLACA'],
  chassi: ['CHASSI'],
  veiculo: ['VEICULO', 'MODELO'],
  ano: ['ANO MODELO', 'ANO'],
  fipe: ['FIPE'],
  lance: ['VALOR DO LANCE', 'LANCE', 'VALOR DA OFERTA', 'OFERTA'],
  razao: ['RAZAO SOCIAL'],
  cnpj: ['CNPJ'],
  email: ['E MAIL', 'EMAIL'],
  contato: ['CONTATO', 'TELEFONE'],
  id: ['ID CARS2YOU', 'ID DO ANUNCIO', 'ID ANUNCIO'],
  aprov: ['APROVACAO LM', 'APROVACAO', 'STATUS DE APROVACAO'],
  vcontra: ['VALOR CONTRA', 'VALOR DA CONTRAPROPOSTA LM', 'VALOR DA CONTRAPROPOSTA'],
  retorno: ['RETORNO CLIENTE', 'RETORNO DO CLIENTE'],
  evento: ['EVENTO'],
  passagens: ['PASSAGENS']
};
const SIN_C6 = {
  id: ['LOTE'], resp: ['STATUS'], data: ['DATA EVENTO'], placa: ['PLACA'], chassi: ['CHASSI'], veiculo: ['MODELO'],
  ano: ['ANO MODELO'], fipe: ['FIPE'], razao: ['LOJA'], cnpj: ['CNPJ LOJA'], evento: ['EVENTO']
};
const SIN_VW = {
  id: ['LOTE'], resp: ['CONDICIONAL'], data: ['DATA LEILAO'], placa: ['PLACA'], chassi: ['CHASSI'], veiculo: ['BEM'],
  ano: ['ANO'], mod: ['MOD'], tipo: ['TIPO DE BEM'], contrato: ['CONTRATO'], lance: ['VLR LANCE'], situacao: ['SITUACAO']
};
const SIN_NOSSO = {
  id: ['ID'], situacao: ['SITUACAO'], anunciante: ['ANUNCIANTE'], data: ['DATA FIM OFERTAS'], placa: ['PLACA'], chassi: ['CHASSI'],
  marca: ['MARCA'], modelo: ['MODELO'], versao: ['VERSAO'], fab: ['ANO FABRICACAO'], anomod: ['ANO MODELO'],
  fipe: ['FIPE', 'VALOR FIPE'], razao: ['NOME DA LOJA'], cnpj: ['CNPJ'], evento: ['EVENTO']
};

const APROV_RESPOSTA = ['APROVADO', 'CONTRA', 'RETIRAR ANUNCIO'];
const APROV_FINAL = ['APROVADO', 'REPROVADO'];
const RESP_LM = { APROVADO: 'Aprovado', CONTRA: 'Contraproposta', 'RETIRAR ANUNCIO': 'Recusado' };
/* texto normalizado do arquivo -> [resposta, forte]. Valor fora daqui falha alto */
const RESP_C6 = {
  'VENDIDO': ['Aprovado', true], 'APROVADO': ['Aprovado', true], 'SEM OFERTAS': ['Sem lance', true], 'SEM OFERTA': ['Sem lance', true],
  'RECUSADO': ['Recusado', true], 'REJEITADO': ['Recusado', true], 'REPROVADO': ['Recusado', true], 'NEGADO': ['Recusado', true],
  'EM ANALISE': ['Aguardando o comitente', false]
};
const RESP_VW = {
  'VENDIDO': ['Aprovado', true], 'APROVADO': ['Aprovado', true], 'NEGADO': ['Recusado', true], 'RECUSADO': ['Recusado', true],
  'CONDICIONAL': ['Aguardando o comitente', true], 'S LANCE': ['Sem lance', true], 'SEM LANCE': ['Sem lance', true]
};
/* o anunciante do nosso arquivo -> comitente do painel */
const ANUNCIANTE = {
  'BANCO VOLKSWAGEN S A': 'VWFS Pesados', 'BANCO VOLKSWAGEN': 'VWFS Leves', 'BB CONSORCIOS': 'Banco do Brasil',
  'MERCADO PAGO': 'Mercado Pago', 'C6 BANK LOJISTA': 'C6', 'C6': 'C6'
};
const LAYOUT = {
  LM: { de: 'LM', coluna: 'APROVAÇÃO LM', chave: 'ID CARS2YOU' },
  C6: { de: 'C6', coluna: 'STATUS', chave: 'LOTE' },
  VWFS: { de: 'Banco VWFS', coluna: 'Condicional', chave: 'Lote' },
  NOSSO: { de: 'Cars2You (o arquivo que mandamos)', coluna: '—', chave: 'ID' }
};

const semAcento = (s) => {
  const de = 'AAAAAAACEEEEIIIINOOOOOOUUUUY';
  const pa = 'ÀÁÂÃÄÅĀÇÈÉÊËÌÍÎÏÑÒÓÔÕÖØÙÚÛÜÝ';
  let fora = '';
  const t = String(s === null || s === undefined ? '' : s).toUpperCase();
  for (let i = 0; i < t.length; i++) {
    const p = pa.indexOf(t.charAt(i));
    fora += p >= 0 ? de.charAt(p) : t.charAt(i);
  }
  return fora;
};
const normCab = (s) => semAcento(s).replace(/[^A-Z0-9]+/g, ' ').trim();
const txt = (x) => (x === null || x === undefined ? '' : String(x).trim());
const numOuNulo = (x) => {
  if (x === null || x === undefined || x === '') return null;
  if (typeof x === 'number') return x;
  /* "R$ 44.517,56", "44517.56" ou "R$ 44,517.56": o separador que vem por último é o decimal */
  let s = String(x).replace(/[^0-9,.-]/g, '');
  const iv = s.lastIndexOf(','); const ip = s.lastIndexOf('.');
  if (iv >= 0 && ip >= 0) s = iv > ip ? s.split('.').join('').split(',').join('.') : s.split(',').join('');
  else if (iv >= 0) s = s.split(',').join('.');
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};
const dataIso = (x) => {
  if (x === null || x === undefined || x === '') return '';
  if (typeof x === 'number') {
    /* data serial do Excel (dias desde 1899-12-30) */
    return new Date(Date.UTC(1899, 11, 30) + Math.floor(x) * 86400000).toISOString().slice(0, 10);
  }
  const s = String(x).trim();
  if (s.length >= 10 && s.charAt(4) === '-') return s.slice(0, 10);
  const p = s.split(' ')[0].split('/');
  if (p.length === 3) {
    const ano = p[2].length === 2 ? '20' + p[2] : p[2];
    return ano + '-' + p[1].padStart(2, '0') + '-' + p[0].padStart(2, '0');
  }
  throw new Error('Data em formato desconhecido: "' + s + '"');
};
const dataOuVazio = (x) => { try { return dataIso(x); } catch (e) { return ''; } };
const soDigitos = (x) => txt(x).replace(/[^0-9]/g, '');
const placaNorm = (x) => semAcento(x).replace(/[^A-Z0-9]/g, '');
const ordemTxt = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/* objetos (cabeçalho -> valor) -> campos de um dicionário de sinônimos */
function mapeia(linhas, aba, sin, obrigatorios) {
  if (!linhas.length) return [];
  const cabs = {};
  linhas.forEach((l) => Object.keys(l).forEach((k) => { cabs[k] = 1; }));
  const deCampo = {};
  Object.keys(cabs).forEach((k) => {
    const n = normCab(k);
    Object.keys(sin).forEach((campo) => {
      if (deCampo[campo]) return;
      if (sin[campo].indexOf(n) >= 0) deCampo[campo] = k;
    });
  });
  const faltam = obrigatorios.filter((c) => !deCampo[c]);
  if (faltam.length) {
    throw new Error('Aba ' + aba + ' sem a(s) coluna(s) ' + faltam.join(', ') + '. Cabeçalhos lidos: ' +
      Object.keys(cabs).join(' | '));
  }
  return linhas.map((l) => {
    const o = {};
    Object.keys(deCampo).forEach((c) => { o[c] = l[deCampo[c]]; });
    return o;
  });
}

/* ── entradas ─────────────────────────────────────────────────────────── */
const itensDe = (nome) => { try { return $(nome).all(); } catch (e) { return []; } };
const par = (it) => {
  const p = Array.isArray(it.pairedItem) ? it.pairedItem[0] : it.pairedItem;
  if (typeof p === 'number') return p;
  return p && typeof p.item === 'number' ? p.item : 0;
};
const anexos = itensDe('Dados do E-mail').map((it, i) => ({ i: i, json: it.json }));
const modoAgenda = anexos.length === 0;

const acItem = itensDe('Ler Acumulado')[0];
let anterior = acItem ? acItem.json : null;
if (anterior && anterior.error !== undefined && !anterior.r) {
  const msg = JSON.stringify(anterior.error);
  const naoExiste = msg.indexOf('404') >= 0 || msg.indexOf('itemNotFound') >= 0 || msg.indexOf('could not be found') >= 0;
  if (!naoExiste) throw new Error('Não deu para ler o acumulado no SharePoint (e não é arquivo inexistente): ' + msg.slice(0, 300));
  anterior = null;
}
anterior = JSON.parse(JSON.stringify(anterior || {}));
const acumulado = {
  versao: VERSAO,
  r: anterior.r && typeof anterior.r === 'object' ? anterior.r : {},
  arquivos: Array.isArray(anterior.arquivos) ? anterior.arquivos : []
};
if (anterior.atualizado_em) acumulado.atualizado_em = anterior.atualizado_em;

if (modoAgenda) {
  if (!Object.keys(acumulado.r).length) return [];
  return [{ json: {
    acumulado: acumulado,
    resumo: { modo: 'agenda', arquivo: null, recebido_em: null, linhas: 0, anuncios: Object.keys(acumulado.r).length,
      reprocessado: false, anexos: [], ignorados: [], avisos: [] }
  } }];
}

/* a linha do Extract sem cabeçalho: { row: [...] }, ou um objeto de chaves 0, 1, 2... */
const paraLista = (j) => {
  if (Array.isArray(j)) return j;
  if (j && Array.isArray(j.row)) return j.row;
  const ks = Object.keys(j || {});
  if (ks.length && ks.every((k) => String(Number(k)) === k)) {
    const l = [];
    ks.forEach((k) => { l[Number(k)] = j[k]; });
    return l;
  }
  return null;
};
const vaziaL = (l) => l.every((c) => txt(c) === '');
const deErro = (l) => Object.keys(l).length === 1 && l.error !== undefined;
const planilhaPor = {};
itensDe('Ler Planilha').forEach((it) => {
  const j = it.json || {};
  if (deErro(j)) return;
  const l = paraLista(j);
  if (l === null) {
    if (!Object.keys(j).length) return;
    throw new Error('Ler Planilha devolveu uma linha que não é lista (o Header Row está desligado?). Chaves: ' + Object.keys(j).slice(0, 10).join(' | '));
  }
  if (vaziaL(l)) return;
  (planilhaPor[par(it)] = planilhaPor[par(it)] || []).push(l);
});
const contraPor = {};
itensDe('Ler Contraproposta').forEach((it) => {
  const l = it.json || {};
  if (deErro(l) || Object.keys(l).every((k) => txt(l[k]) === '')) return;
  (contraPor[par(it)] = contraPor[par(it)] || []).push(l);
});

/* o cabeçalho: a 1ª das 10 primeiras linhas com uma coluna-chave e 5+ textos */
const CHAVES = ['ID CARS2YOU', 'LOTE', 'ID', 'APROVACAO LM'];
function cabecalho(linhas) {
  for (let i = 0; i < Math.min(10, linhas.length); i++) {
    const n = linhas[i].map(normCab);
    const textos = linhas[i].filter((c) => typeof c === 'string' && txt(c) !== '').length;
    if (textos >= 5 && n.some((c) => CHAVES.indexOf(c) >= 0)) return i;
  }
  return -1;
}
function layoutDe(cab) {
  const n = cab.map(normCab);
  const tem = (c) => n.indexOf(c) >= 0;
  if (tem('APROVACAO LM')) return 'LM';
  if (tem('LOTE') && tem('CONDICIONAL')) return 'VWFS';
  if (tem('LOTE') && tem('STATUS')) return 'C6';
  if (tem('ID') && tem('SITUACAO') && tem('ANUNCIANTE')) return 'NOSSO';
  return '';
}
/* linhas (listas) -> objetos com o texto do cabeçalho como chave */
const objetos = (linhas, hi) => {
  const cab = linhas[hi].map(txt);
  return linhas.slice(hi + 1).map((l) => {
    const o = {};
    cab.forEach((c, j) => { if (c && l[j] !== undefined && l[j] !== null) o[c] = l[j]; });
    return o;
  }).filter((o) => Object.keys(o).length >= 3);
};

const avisos = [];
const ignorados = [];

/* ── LM: igual à 1ª versão (duas etapas por anúncio) ─────────────────── */
const novaLm = (id) => ({ id: id, cm: 'LM', data: '', placa: '', chassi: '', veiculo: '', ano: '', fipe: null, lance: null, razao: '',
  cnpj: '', email: '', contato: '', evento: '', passagens: null, rp: '', ro: '', forte: true,
  aprov: '', vcontra: null, resp_em: '', resp_arq: '',
  aprov_final: '', retorno: '', retorno_valor: null, vcontra_lm: null, final_em: '', final_arq: '' });
const baseLm = (o, x) => {
  ['placa', 'chassi', 'veiculo', 'ano', 'razao', 'email', 'contato', 'evento'].forEach((k) => { if (txt(x[k])) o[k] = txt(x[k]); });
  if (txt(x.data)) o.data = dataIso(x.data);
  if (o.placa) o.placa = placaNorm(o.placa);
  if (soDigitos(x.cnpj)) o.cnpj = soDigitos(x.cnpj).padStart(14, '0');
  if (numOuNulo(x.fipe) !== null) o.fipe = numOuNulo(x.fipe);
  if (numOuNulo(x.lance) !== null) o.lance = numOuNulo(x.lance);
  if (numOuNulo(x.passagens) !== null) o.passagens = numOuNulo(x.passagens);
};
const respLm = (o) => {
  o.rp = RESP_LM[o.aprov] || o.aprov;
  o.ro = o.aprov + (o.aprov_final ? ' → ' + o.aprov_final : '');
};

function processaLm(arquivo, recebido, brutoResp, brutoContra, desconhecidos) {
  const resp = mapeia(brutoResp, 'de resposta da LM', SIN_LM, ['id', 'aprov', 'data']);
  const contra = mapeia(brutoContra, 'CONTRAPROPOSTA', SIN_LM, ['id', 'aprov', 'retorno', 'data']);
  const idDe = (x, aba) => {
    const id = Number(soDigitos(x.id));
    if (!id) { avisos.push('Linha da aba ' + aba + ' de ' + arquivo + ' sem id de anúncio (placa ' + txt(x.placa) + '): ficou de fora.'); return 0; }
    return id;
  };
  const c = { linhas: 0, contraproposta: 0, validas: 0, velhas: 0, fracas: 0, outro: 0 };
  resp.forEach((x) => {
    const id = idDe(x, 'de resposta');
    if (!id) return;
    const ap = semAcento(x.aprov).replace(/[^A-Z]+/g, ' ').trim();
    if (APROV_RESPOSTA.indexOf(ap) < 0) { desconhecidos[ap || '(vazio)'] = 'LM'; return; }
    c.validas++;
    const ant = acumulado.r[id];
    if (ant && ant.cm !== 'LM') { c.outro++; return; }
    const o = ant || novaLm(id);
    if (o.resp_em && o.resp_em > recebido) { c.velhas++; return; }
    baseLm(o, x);
    o.aprov = ap;
    o.vcontra = ap === 'CONTRA' ? numOuNulo(x.vcontra) : null;
    if (ap === 'CONTRA' && o.vcontra === null) avisos.push('Anúncio ' + id + ' com CONTRA e sem VALOR CONTRA.');
    if (o.vcontra !== null) o.vcontra = Math.round(o.vcontra * 100) / 100;
    o.resp_em = recebido;
    o.resp_arq = arquivo;
    respLm(o);
    acumulado.r[id] = o;
    c.linhas++;
  });
  contra.forEach((x) => {
    const id = idDe(x, 'CONTRAPROPOSTA');
    if (!id) return;
    const ap = semAcento(x.aprov).replace(/[^A-Z]+/g, ' ').trim();
    if (APROV_FINAL.indexOf(ap) < 0) { desconhecidos[ap || '(vazio)'] = 'LM, aba CONTRAPROPOSTA'; return; }
    c.validas++;
    const ant = acumulado.r[id];
    if (ant && ant.cm !== 'LM') { c.outro++; return; }
    const o = ant || novaLm(id);
    if (o.final_em && o.final_em > recebido) { c.velhas++; return; }
    if (!o.resp_em) {
      /* contra de um evento anterior ao começo do acumulado: a resposta do evento fica implícita */
      baseLm(o, x);
      o.aprov = 'CONTRA';
    }
    const r = txt(x.retorno);
    o.retorno = semAcento(r) === 'ACEITO' ? 'ACEITO' : (numOuNulo(r) !== null ? 'CONTRA DO COMPRADOR' : r.toUpperCase());
    o.retorno_valor = semAcento(r) === 'ACEITO' ? null : numOuNulo(r);
    o.vcontra_lm = numOuNulo(x.vcontra);
    o.aprov_final = ap;
    o.final_em = recebido;
    o.final_arq = arquivo;
    respLm(o);
    acumulado.r[id] = o;
    c.contraproposta++;
  });
  return { comitente: 'LM', situacao: 'Resposta recebida', c: c };
}

/* ── C6, VWFS e o nosso arquivo: uma resposta por anúncio ─────────────── */
const novaOutro = (id, cm) => ({ id: id, cm: cm, data: '', placa: '', chassi: '', veiculo: '', ano: '', fipe: null, lance: null,
  razao: '', cnpj: '', evento: '', rp: '', ro: '', forte: false, resp_em: '', resp_arq: '', contrato: '', bens: 1, chassis: [], nt: [] });

/* grava a resposta se ela for mais nova (e não for fraca por cima de forte) */
function grava(x, recebido, arquivo, c) {
  const ant = acumulado.r[x.id];
  if (ant) {
    if (ant.cm === 'LM' && x.cm !== 'LM') { c.outro++; return; }
    if (ant.forte && !x.forte) { c.fracas++; return; }
    if (ant.resp_em && ant.resp_em > recebido && (ant.forte || !x.forte)) { c.velhas++; return; }
  }
  const o = ant || novaOutro(x.id, x.cm);
  o.cm = x.cm;
  ['data', 'placa', 'chassi', 'veiculo', 'ano', 'razao', 'cnpj', 'evento', 'contrato'].forEach((k) => { if (txt(x[k])) o[k] = txt(x[k]); });
  ['fipe', 'lance'].forEach((k) => { if (x[k] !== null && x[k] !== undefined) o[k] = x[k]; });
  o.bens = x.bens || 1;
  o.chassis = x.chassis || [];
  o.rp = x.rp; o.ro = x.ro; o.forte = x.forte;
  o.nt = x.nt || [];
  o.resp_em = recebido; o.resp_arq = arquivo;
  acumulado.r[x.id] = o;
  c.linhas++;
}
const titulo = (s) => txt(s).toLowerCase().split(' ').filter(Boolean)
  .map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(' ');
const maisComum = (lista) => {
  const n = {};
  lista.forEach((v) => { n[v] = (n[v] || 0) + 1; });
  return Object.keys(n).sort((a, b) => n[b] - n[a] || ordemTxt(a, b))[0] || '';
};

function processaC6(arquivo, recebido, objs, desconhecidos) {
  const ls = mapeia(objs, 'do C6', SIN_C6, ['id', 'resp']);
  const c = { linhas: 0, validas: 0, velhas: 0, fracas: 0, outro: 0 };
  let parcial = false;
  ls.forEach((x) => {
    const id = Number(soDigitos(x.id));
    if (!id) return;
    const t = semAcento(x.resp).replace(/[^A-Z]+/g, ' ').trim();
    const r = RESP_C6[t];
    if (!r) { desconhecidos[t || '(vazio)'] = 'C6'; return; }
    c.validas++;
    if (!r[1]) parcial = true;
    grava({ id: id, cm: 'C6', data: dataOuVazio(x.data), placa: placaNorm(x.placa), chassi: placaNorm(x.chassi), veiculo: titulo(x.veiculo),
      ano: txt(x.ano), fipe: numOuNulo(x.fipe), razao: txt(x.razao), cnpj: soDigitos(x.cnpj) ? soDigitos(x.cnpj).padStart(14, '0') : '',
      evento: txt(x.evento), rp: r[0], ro: txt(x.resp), forte: r[1] }, recebido, arquivo, c);
  });
  return { comitente: 'C6', situacao: parcial ? 'Resposta parcial' : 'Resposta recebida', c: c };
}

function processaVw(arquivo, recebido, objs, desconhecidos) {
  const ls = mapeia(objs, 'da VWFS', SIN_VW, ['id', 'resp', 'chassi']);
  const c = { linhas: 0, validas: 0, velhas: 0, fracas: 0, outro: 0 };
  const lotes = {};
  ls.forEach((x) => {
    const id = Number(soDigitos(x.id));
    if (id) (lotes[id] = lotes[id] || []).push(x);
  });
  let parcial = false;
  /* Leves ou Pesados pelo arquivo inteiro (a maioria do "Tipo de Bem"), não pela linha: no evento
     de pesados de 12/12 uma Transit van veio como LEVE */
  const tipoArq = maisComum(ls.map((x) => normCab(x.tipo)).filter(Boolean));
  const cm = tipoArq === 'PESADO' ? 'VWFS Pesados' : tipoArq === 'LEVE' ? 'VWFS Leves'
    : (arquivo.toLowerCase().indexOf('t2y') >= 0 || arquivo.toLowerCase().indexOf('truck') >= 0 ? 'VWFS Pesados' : 'VWFS Leves');
  Object.keys(lotes).forEach((k) => {
    const rs = lotes[k];
    const id = Number(k);
    /* pesados: a 2ª linha do lote é o implemento do mesmo contrato (mesma placa, nº de série no
       chassi). A linha do veículo é a de chassi com 17 caracteres */
    const p = rs.filter((x) => placaNorm(x.chassi).length === 17)[0] || rs[0];
    const t = semAcento(p.resp).replace(/[^A-Z]+/g, ' ').trim();
    const r = RESP_VW[t];
    if (!r) { desconhecidos[t || '(vazio)'] = 'VWFS'; return; }
    c.validas++;
    if (t === 'CONDICIONAL') parcial = true;
    const nt = [];
    const resps = {};
    rs.forEach((x) => { resps[txt(x.resp).toLowerCase()] = 1; });
    if (Object.keys(resps).length > 1) {
      nt.push('Linhas do mesmo lote com respostas diferentes no arquivo: ' + Object.keys(resps).sort().join(', ') + '.');
      avisos.push(arquivo + ': lote ' + id + ' com respostas diferentes entre as linhas (' + Object.keys(resps).sort().join(', ') + ').');
    }
    const lb = Math.round(rs.reduce((s, x) => s + (numOuNulo(x.lance) || 0), 0) * 100) / 100;
    if (rs.length > 1) nt.push(rs.length + ' bens no contrato (veículo + implemento); lance somado R$ ' + lb + '.');
    const ano = [txt(p.ano), txt(p.mod)].filter(Boolean).join('/');
    grava({ id: id, cm: cm, data: dataOuVazio(p.data), placa: placaNorm(p.placa), chassi: placaNorm(p.chassi), veiculo: txt(p.veiculo),
      ano: ano, fipe: null, lance: lb || null, contrato: soDigitos(p.contrato), bens: rs.length,
      chassis: rs.map((x) => placaNorm(x.chassi)), rp: r[0], ro: txt(p.resp), forte: r[1], nt: nt }, recebido, arquivo, c);
  });
  return { comitente: cm, situacao: parcial ? 'Resposta parcial' : 'Resposta recebida', c: c };
}

function processaNosso(arquivo, recebido, objs) {
  const ls = mapeia(objs, 'do arquivo enviado', SIN_NOSSO, ['id', 'situacao', 'anunciante']);
  const c = { linhas: 0, validas: 0, velhas: 0, fracas: 0, outro: 0 };
  const cms = [];
  ls.forEach((x) => {
    const id = Number(soDigitos(x.id));
    if (!id) return;
    c.validas++;
    const an = normCab(x.anunciante);
    const cm = ANUNCIANTE[an] || txt(x.anunciante);
    cms.push(cm);
    const s = txt(x.situacao);
    const sem = semAcento(s).indexOf('SEM OFERTA') === 0;
    const veic = [x.marca, x.modelo, x.versao].map(txt).filter(Boolean).join(' ');
    grava({ id: id, cm: cm, data: dataOuVazio(x.data), placa: placaNorm(x.placa), chassi: placaNorm(x.chassi), veiculo: veic,
      ano: [txt(x.fab), txt(x.anomod)].filter(Boolean).join('/'), fipe: numOuNulo(x.fipe), razao: txt(x.razao),
      cnpj: soDigitos(x.cnpj) ? soDigitos(x.cnpj).padStart(14, '0') : '', evento: txt(x.evento),
      rp: sem ? 'Sem lance' : 'Aguardando o comitente', ro: sem ? s : 'sem resposta (' + s + ')', forte: false }, recebido, arquivo, c);
  });
  return { comitente: maisComum(cms), situacao: 'Sem resposta', c: c };
}

/* ── um anexo ─────────────────────────────────────────────────────────── */
function processa(anexo, linhas, brutoContra) {
  const recebido = txt(anexo.recebido_em);
  if (!recebido) throw new Error('Dados do E-mail sem recebido_em: sem a data não dá para saber qual resposta é a mais nova');
  const arquivo = txt(anexo.arquivo) || 'sem nome';
  const hi = linhas.length ? cabecalho(linhas) : -1;
  const lay = hi >= 0 ? layoutDe(linhas[hi]) : (brutoContra.length ? 'LM' : '');
  if (!lay) {
    ignorados.push(arquivo);
    return null;
  }
  const objs = hi >= 0 ? objetos(linhas, hi) : [];
  const desconhecidos = {};
  let r;
  if (lay === 'LM') r = processaLm(arquivo, recebido, objs, brutoContra, desconhecidos);
  else if (lay === 'C6') r = processaC6(arquivo, recebido, objs, desconhecidos);
  else if (lay === 'VWFS') r = processaVw(arquivo, recebido, objs, desconhecidos);
  else r = processaNosso(arquivo, recebido, objs);
  const dk = Object.keys(desconhecidos);
  if (dk.length) {
    throw new Error('Resposta desconhecida no anexo ' + arquivo + ' (' + lay + '): ' + dk.join(', ') +
      '. O comitente mudou o texto? Ajustar RESP_* / APROV_* no Juntar Respostas.');
  }
  if (!r.c.validas) throw new Error('Nenhuma linha válida no anexo ' + arquivo + ' (' + lay + ')');
  if (r.c.velhas) avisos.push(r.c.velhas + ' linha(s) de ' + arquivo + ' já tinham resposta mais nova e ficaram como estavam.');
  if (r.c.outro) avisos.push(r.c.outro + ' linha(s) de ' + arquivo + ' são de anúncio de outro comitente no acumulado e ficaram de fora.');

  const L = LAYOUT[lay];
  const reg = { arquivo: arquivo, recebido_em: recebido, comitente: r.comitente, layout: lay, de: L.de, coluna: L.coluna,
    chave: L.chave, situacao: r.situacao, linhas: r.c.validas };
  if (lay === 'LM') { reg.resposta = r.c.linhas; reg.contraproposta = r.c.contraproposta; }
  const jaVisto = acumulado.arquivos.filter((a) => a.arquivo === arquivo && a.recebido_em === recebido).length > 0;
  if (!jaVisto) acumulado.arquivos.push(reg);
  acumulado.arquivos.sort((a, b) => ordemTxt(a.recebido_em, b.recebido_em) || ordemTxt(a.arquivo, b.arquivo));
  if (!acumulado.atualizado_em || recebido > acumulado.atualizado_em) acumulado.atualizado_em = recebido;
  return { arquivo: arquivo, recebido_em: recebido, layout: lay, comitente: r.comitente, linhas: r.c.linhas,
    contraproposta: r.c.contraproposta || 0, fracas: r.c.fracas, reprocessado: jaVisto };
}

const feitos = anexos.slice().sort((a, b) => ordemTxt(txt(a.json.recebido_em), txt(b.json.recebido_em)) || a.i - b.i)
  .map((a) => processa(a.json, planilhaPor[a.i] || [], contraPor[a.i] || []))
  .filter(Boolean);
if (ignorados.length) avisos.push('Anexo(s) sem layout de resultado conhecido, de fora: ' + ignorados.join(', ') + '.');
/* nenhum anexo de resultado no lote: a caixa recebe outras planilhas; para quieto */
if (!feitos.length) return [];
const ult = feitos[feitos.length - 1];

return [{ json: {
  acumulado: acumulado,
  resumo: { modo: 'email', arquivo: ult.arquivo, recebido_em: ult.recebido_em,
    linhas: feitos.reduce((s, f) => s + f.linhas + f.contraproposta, 0),
    anuncios: Object.keys(acumulado.r).length, reprocessado: feitos.every((f) => f.reprocessado), anexos: feitos,
    ignorados: ignorados, avisos: avisos }
} }];
