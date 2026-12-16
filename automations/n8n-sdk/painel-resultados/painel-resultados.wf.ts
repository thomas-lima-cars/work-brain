import { workflow, node, trigger, newCredential, expr } from '@n8n/workflow-sdk';

/* os e-mails de resultado dos comitentes, na caixa Power BI/Automações (a única
   credencial de Outlook do n8n): a cada 10 minutos, só e-mail com anexo; o Dados
   do E-mail solta um item por .xlsx e o Juntar Respostas descarta o que não for
   resultado */
const emailLm = trigger({
  type: 'n8n-nodes-base.microsoftOutlookTrigger',
  version: 1,
  config: {
    name: 'Chegou Resultado',
    position: [0, 0],
    parameters: {
      pollTimes: { item: [{ mode: 'everyX', value: 10, unit: 'minutes' }] },
      event: 'messageReceived',
      output: 'fields',
      fields: ['subject', 'from', 'receivedDateTime', 'hasAttachments'],
      filters: { hasAttachments: true, readStatus: 'both' },
      options: { downloadAttachments: true, attachmentsPrefix: 'attachment_' }
    },
    credentials: { microsoftOutlookOAuth2Api: newCredential('Microsoft Outlook Power BI/Automações', 'G3MiTRT9jTVPx6Wn') }
  }
});

/* o painel refeito de hora em hora: o status de pagamento anda depois do e-mail */
const agenda = trigger({
  type: 'n8n-nodes-base.scheduleTrigger',
  version: 1.3,
  config: {
    name: 'De hora em hora, 9h às 18h',
    position: [896, 224],
    parameters: { rule: { interval: [{ field: 'cronExpression', expression: '0 9-18 * * *' }] } }
  }
});

const rodar = trigger({
  type: 'n8n-nodes-base.manualTrigger',
  version: 1,
  config: { name: 'Rodar', position: [896, 448] }
});

const email = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Dados do E-mail',
    position: [224, 0],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: `const REMETENTES = [];
const FUSO_MIN = -180;
const txt = (x) => (x === null || x === undefined ? '' : String(x).trim());
const minus = (x) => txt(x).toLowerCase();
const endereco = (de) => {
  if (!de) return '';
  if (typeof de === 'string') return minus(de);
  const e = de.emailAddress || de;
  return minus(e.address);
};
const brasilia = (iso) => {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) throw new Error('E-mail sem data de recebimento legível: "' + iso + '"');
  return new Date(t + FUSO_MIN * 60000).toISOString().slice(0, 16).replace('T', ' ');
};
const saida = [];
$input.all().forEach((it) => {
  const m = it.json || {};
  const de = endereco(m.from || m.sender);
  if (REMETENTES.length && !REMETENTES.some((r) => de.slice(-r.length) === minus(r))) return;
  const bin = it.binary || {};
  const anexos = Object.keys(bin).filter((k) => minus(bin[k].fileName).slice(-5) === '.xlsx').sort();
  if (!anexos.length) return;
  const recebido = brasilia(m.receivedDateTime);
  anexos.forEach((k, j) => {
    saida.push({
      json: { arquivo: txt(bin[k].fileName), recebido_em: recebido, assunto: txt(m.subject), de: de, message_id: txt(m.id), anexo: j },
      binary: { data: bin[k] }
    });
  });
});
saida.sort((a, b) => (a.json.recebido_em < b.json.recebido_em ? -1 : a.json.recebido_em > b.json.recebido_em ? 1 : a.json.anexo - b.json.anexo));
return saida;
` }
  }
});

const lerContra = node({
  type: 'n8n-nodes-base.extractFromFile',
  version: 1.2,
  config: {
    name: 'Ler Contraproposta',
    position: [448, 0],
    alwaysOutputData: true,
    onError: 'continueRegularOutput',
    parameters: { operation: 'xlsx', binaryPropertyName: 'data', options: { sheetName: 'CONTRAPROPOSTA', rawData: true } }
  }
});

const anexo = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Anexo de Novo',
    position: [672, 0],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: `return $('Dados do E-mail').all().map((it) => ({ json: it.json, binary: it.binary }));
` }
  }
});

const lerResp = node({
  type: 'n8n-nodes-base.extractFromFile',
  version: 1.2,
  config: {
    name: 'Ler Planilha',
    position: [896, 0],
    alwaysOutputData: true,
    onError: 'continueRegularOutput',
    parameters: { operation: 'xlsx', binaryPropertyName: 'data', options: { headerRow: false, rawData: true } }
  }
});

const lerAcum = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: 'Ler Acumulado',
    position: [1120, 0],
    onError: 'continueRegularOutput',
    executeOnce: true,
    parameters: {
      method: 'GET',
      url: 'https://automakers.sharepoint.com/sites/N8N/_api/v2.0/drives/b!WIoPIE-Ra0WlwvYnLSod44VOGNL5_GRNoDqrqsWDT53xop-CS7vvT4Ura4LiRKaM/root:/Painel%20de%20Resultados/_dados/acumulado-resultados.json:/content',
      authentication: 'predefinedCredentialType',
      nodeCredentialType: 'microsoftSharePointOAuth2Api',
      options: { timeout: 60000, response: { response: { responseFormat: 'json' } } }
    },
    credentials: { microsoftSharePointOAuth2Api: newCredential('Microsoft SharePoint Conta PowerBI/Automações', 'AOTm9J6pFcF0DS6g') }
  }
});

const juntar = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Juntar Respostas',
    position: [1344, 0],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: `const VERSAO = 2;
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
const RESP_C6 = {
  'VENDIDO': ['Aprovado', true], 'APROVADO': ['Aprovado', true], 'SEM OFERTAS': ['Sem lance', true], 'SEM OFERTA': ['Sem lance', true],
  'RECUSADO': ['Recusado', true], 'REJEITADO': ['Recusado', true], 'REPROVADO': ['Recusado', true], 'NEGADO': ['Recusado', true],
  'EM ANALISE': ['Aguardando o comitente', false]
};
const RESP_VW = {
  'VENDIDO': ['Aprovado', true], 'APROVADO': ['Aprovado', true], 'NEGADO': ['Recusado', true], 'RECUSADO': ['Recusado', true],
  'CONDICIONAL': ['Aguardando o comitente', true], 'S LANCE': ['Sem lance', true], 'SEM LANCE': ['Sem lance', true]
};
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
const novaOutro = (id, cm) => ({ id: id, cm: cm, data: '', placa: '', chassi: '', veiculo: '', ano: '', fipe: null, lance: null,
  razao: '', cnpj: '', evento: '', rp: '', ro: '', forte: false, resp_em: '', resp_arq: '', contrato: '', bens: 1, chassis: [], nt: [] });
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
  const tipoArq = maisComum(ls.map((x) => normCab(x.tipo)).filter(Boolean));
  const cm = tipoArq === 'PESADO' ? 'VWFS Pesados' : tipoArq === 'LEVE' ? 'VWFS Leves'
    : (arquivo.toLowerCase().indexOf('t2y') >= 0 || arquivo.toLowerCase().indexOf('truck') >= 0 ? 'VWFS Pesados' : 'VWFS Leves');
  Object.keys(lotes).forEach((k) => {
    const rs = lotes[k];
    const id = Number(k);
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
if (!feitos.length) return [];
const ult = feitos[feitos.length - 1];
return [{ json: {
  acumulado: acumulado,
  resumo: { modo: 'email', arquivo: ult.arquivo, recebido_em: ult.recebido_em,
    linhas: feitos.reduce((s, f) => s + f.linhas + f.contraproposta, 0),
    anuncios: Object.keys(acumulado.r).length, reprocessado: feitos.every((f) => f.reprocessado), anexos: feitos,
    ignorados: ignorados, avisos: avisos }
} }];
` }
  }
});

const acumArq = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Acumulado em Arquivo',
    position: [1568, -224],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: `const PASTA = 'Painel de Resultados/_dados';
const NOME = 'acumulado-resultados.json';
const j = $('Juntar Respostas').first().json;
if (!j.resumo || j.resumo.modo !== 'email') return [];
const ac = j.acumulado;
if (!ac || !ac.r || !Object.keys(ac.r).length) throw new Error('Acumulado em Arquivo: acumulado vazio no modo e-mail');
const texto = JSON.stringify(ac);
const b64 = Buffer.from(texto, 'utf8').toString('base64');
if (Buffer.from(b64, 'base64').toString('utf8') !== texto) throw new Error('Acumulado em Arquivo: o base64 não voltou igual');
const caminho = PASTA.split('/').concat([NOME]).map((p) => encodeURIComponent(p)).join('/');
return [{
  json: { caminho: caminho, anuncios: Object.keys(ac.r).length, arquivos: ac.arquivos.length, bytes: Buffer.byteLength(texto) },
  binary: { data: { data: b64, mimeType: 'application/json', fileName: NOME, fileExtension: 'json' } }
}];
` }
  }
});

const gravar = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: 'Gravar Acumulado',
    position: [1792, -224],
    parameters: {
      method: 'PUT',
      url: expr('{{ "https://automakers.sharepoint.com/sites/N8N/_api/v2.0/drives/b!WIoPIE-Ra0WlwvYnLSod44VOGNL5_GRNoDqrqsWDT53xop-CS7vvT4Ura4LiRKaM/root:/" + $json.caminho + ":/content" }}'),
      authentication: 'predefinedCredentialType',
      nodeCredentialType: 'microsoftSharePointOAuth2Api',
      sendBody: true,
      contentType: 'binaryData',
      inputDataFieldName: 'data',
      options: { timeout: 60000 }
    },
    credentials: { microsoftSharePointOAuth2Api: newCredential('Microsoft SharePoint Conta PowerBI/Automações', 'AOTm9J6pFcF0DS6g') }
  }
});

const consultas = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Montar Consultas',
    position: [1568, 0],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: `const PARTE = 400;
const DB = 'cars2you_production';
const ac = $('Juntar Respostas').first().json.acumulado;
const ids = Object.keys(ac.r).map(Number).filter((n) => n > 0).sort((a, b) => a - b);
if (!ids.length) throw new Error('Juntar Respostas não trouxe nenhum anúncio');
const agora = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 16).replace('T', ' ');
const COLS = ['anuncio', 'neg', 'status', 'sitc', 'evento', 'evento_nome', 'evento_fim', 'placa', 'oferta', 'valor',
  'loja', 'cnpj', 'loja_nome', 'loja_vendedora', 'loja_comprador', 'cnpj_comprador', 'nome_comprador',
  'contra_sis', 'contras', 't_sit', 't_pago', 't_cancelada', 't_motivo', 'chassi'];
const sql = (lista) =>
  'SELECT COUNT(*) AS total, JSON_ARRAYAGG(JSON_ARRAY(' +
  'an.advertisement_id, an.id, an.status, an.situation_counterproposal, an.event_id, e.name, ' +
  "DATE_FORMAT(e.finish_date_event, '%Y-%m-%d %H:%i'), v.plate, an.offer_actual_id, o.price, " +
  'o.buyer_shop_id, s.cnpj, s.name, a.shop_id, ' +
  'oc.buyer_shop_id, sc.cnpj, sc.name, ' +
  '(SELECT o4.price FROM offers o4 WHERE o4.advs_negotiation_id = an.id AND o4.deleted_at IS NULL AND o4.counter_proposal = 1 ORDER BY o4.id LIMIT 1), ' +
  '(SELECT COUNT(*) FROM offers o5 WHERE o5.advs_negotiation_id = an.id AND o5.deleted_at IS NULL AND o5.counter_proposal = 1), ' +
  "t.situation, DATE_FORMAT(t.payment_confirmed_at, '%Y-%m-%d %H:%i'), DATE_FORMAT(t.canceled_at, '%Y-%m-%d %H:%i'), " +
  'LEFT(t.cancellation_reason, 200), v.chassi' +
  ')) AS linhas ' +
  'FROM advertisement_negotiations an ' +
  'JOIN advertisements a ON a.id = an.advertisement_id ' +
  'LEFT JOIN vehicles v ON v.id = a.vehicle_id ' +
  'LEFT JOIN events e ON e.id = an.event_id ' +
  'LEFT JOIN offers o ON o.id = an.offer_actual_id AND o.deleted_at IS NULL ' +
  'LEFT JOIN shops s ON s.id = o.buyer_shop_id ' +
  'LEFT JOIN offers oc ON oc.id = (SELECT o2.id FROM offers o2 WHERE o2.advs_negotiation_id = an.id AND o2.deleted_at IS NULL ' +
  'AND o2.buyer_shop_id IS NOT NULL AND o2.buyer_shop_id <> a.shop_id ORDER BY o2.id DESC LIMIT 1) ' +
  'LEFT JOIN shops sc ON sc.id = oc.buyer_shop_id ' +
  'LEFT JOIN transactions t ON t.id = (SELECT MAX(t2.id) FROM transactions t2 WHERE t2.advertisement_id = an.advertisement_id ' +
  'AND t2.offer_id = an.offer_actual_id AND t2.deleted_at IS NULL) ' +
  'WHERE an.deleted_at IS NULL AND an.advertisement_id IN (' + lista.join(',') + ')';
const itens = [];
for (let i = 0; i < ids.length; i += PARTE) {
  const parte = ids.slice(i, i + PARTE);
  itens.push({ json: {
    queryName: 'negs_' + (itens.length + 1), database: DB, sql: sql(parte), cols: COLS,
    meta: { anuncios: ids.length, agora_br: agora }
  } });
}
return itens;
` }
  }
});

const mcp = node({
  type: '@n8n/n8n-nodes-langchain.mcpClient',
  version: 1.1,
  config: {
    name: 'MCP Consultas',
    position: [1792, 0],
    parameters: {
      serverTransport: 'sse',
      endpointUrl: 'https://mcp-cars2you-readonly.cars2you.com.br/sse',
      authentication: 'bearerAuth',
      tool: { __rl: true, mode: 'id', value: 'run_query', cachedResultName: 'run_query' },
      inputMode: 'json',
      jsonInput: expr('{{ JSON.stringify({ sql: $json.sql, database: $json.database }) }}'),
      options: { timeout: 60000 }
    },
    credentials: { httpBearerAuth: newCredential('MCP Cars2You Readonly - BD SQL', 'Cc8CxzVDwvA3EysZ') }
  }
});

const carteira = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: 'Ler Carteira',
    position: [2016, 0],
    executeOnce: true,
    parameters: {
      method: 'GET',
      url: 'https://automakers.sharepoint.com/sites/N8N/_api/v2.0/drives/b!WIoPIE-Ra0WlwvYnLSod44VOGNL5_GRNoDqrqsWDT53xop-CS7vvT4Ura4LiRKaM/root:/Radar%20de%20Estoque/_dados/carteira-comercial.json:/content',
      authentication: 'predefinedCredentialType',
      nodeCredentialType: 'microsoftSharePointOAuth2Api',
      options: { timeout: 60000, response: { response: { responseFormat: 'json' } } }
    },
    credentials: { microsoftSharePointOAuth2Api: newCredential('Microsoft SharePoint Conta PowerBI/Automações', 'AOTm9J6pFcF0DS6g') }
  }
});

const cruzar = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Cruzar Respostas',
    position: [2240, 0],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: `function normNome(s) {
  var t = String(s === null || s === undefined ? '' : s).toUpperCase();
  var de = 'AAAAAAACEEEEIIIINOOOOOOUUUUY';
  var pa = 'ÀÁÂÃÄÅĀÇÈÉÊËÌÍÎÏÑÒÓÔÕÖØÙÚÛÜÝ';
  var fora = '';
  for (var i = 0; i < t.length; i++) {
    var p = pa.indexOf(t.charAt(i));
    fora += p >= 0 ? de.charAt(p) : t.charAt(i);
  }
  fora = fora.replace(/[^A-Z0-9]+/g, ' ');
  fora = ' ' + fora + ' ';
  var lixo = ['LTDA', 'LTD', 'LT', 'ME', 'EPP', 'EIRELI', 'SA', 'S A', 'CIA'];
  for (var j = 0; j < lixo.length; j++) {
    fora = fora.split(' ' + lixo[j] + ' ').join(' ');
  }
  return fora.replace(/[ ]+/g, ' ').trim();
}
const ac = $('Juntar Respostas').first().json.acumulado;
const pedidos = $('Montar Consultas').all().map((i) => i.json);
const respostas = $('MCP Consultas').all();
if (respostas.length !== pedidos.length) {
  throw new Error('MCP Consultas devolveu ' + respostas.length + ' respostas para ' + pedidos.length + ' consultas.');
}
const negs = [];
pedidos.forEach((p, i) => {
  const r = respostas[i] ? respostas[i].json : null;
  const sc = r ? (r.structuredContent || r) : null;
  if (!sc || !sc.rows || !sc.columns) throw new Error('A consulta ' + p.queryName + ' nao voltou do MCP: ' + JSON.stringify(r).slice(0, 400));
  const row = sc.rows[0] || [];
  const total = Number(row[sc.columns.indexOf('total')]);
  let linhas = row[sc.columns.indexOf('linhas')];
  if (typeof linhas === 'string') linhas = JSON.parse(linhas);
  if (linhas === null || linhas === undefined) linhas = [];
  if (!Number.isFinite(total) || linhas.length !== total) {
    throw new Error('Pacote incompleto em ' + p.queryName + ': o banco contou ' + total + ' e chegaram ' + linhas.length);
  }
  linhas.forEach((arr) => {
    if (arr.length !== p.cols.length) throw new Error(p.queryName + ': linha com ' + arr.length + ' colunas, esperadas ' + p.cols.length);
    const o = {};
    p.cols.forEach((k, j) => { o[k] = arr[j]; });
    negs.push(o);
  });
});
const META = pedidos[0].meta;
const carteira = $('Ler Carteira').first().json;
if (!carteira || !carteira.cnpj || !Array.isArray(carteira.consultores)) throw new Error('Ler Carteira não trouxe o carteira-comercial.json');
const avisos = [];
const num = (x) => (x === null || x === undefined || x === '' ? null : Number(x));
const txt = (x) => (x === null || x === undefined ? '' : String(x).trim());
const dig = (x) => txt(x).replace(/[^0-9]/g, '');
const ST = { 1: 'Ativo', 2: 'Aguardando pagamento', 3: 'Aguardando confirmação de pagamento', 7: 'Vendido', 8: 'Suspenso',
  9: 'Em análise do comprador', 10: 'Cancelado', 11: 'Sem ofertas', 13: 'Em análise do vendedor', 14: 'Vendedor rejeitou',
  15: 'Comprador rejeitou', 18: 'Venda cancelada' };
const VENDA = [2, 3, 7];
const porAnuncio = {};
negs.forEach((n) => { (porAnuncio[Number(n.anuncio)] = porAnuncio[Number(n.anuncio)] || []).push(n); });
const escolhe = (lista, data) => {
  if (!lista || !lista.length) return null;
  const doDia = lista.filter((n) => txt(n.evento_fim).slice(0, 10) === data);
  const pool = doDia.length ? doDia : lista;
  return pool.slice().sort((a, b) => Number(b.neg) - Number(a.neg))[0];
};
const consultorDe = (cnpj, razao) => {
  let i = -1;
  if (cnpj && carteira.cnpj[cnpj] !== undefined) i = carteira.cnpj[cnpj];
  else {
    const n = normNome(razao);
    if (n && carteira.nome && carteira.nome[n] !== undefined) i = carteira.nome[n];
  }
  return i >= 0 && carteira.consultores[i] !== undefined ? txt(carteira.consultores[i]) : '';
};
const centena = (v) => Math.ceil(Math.round(v * 100) / 10000) * 100;
const nomeEvento = (s) => {
  const p = txt(s).split(' - ');
  const fim = p[p.length - 1];
  if (p.length > 1 && fim.length === 8 && fim.charAt(2) === '/' && fim.charAt(5) === '/') p.pop();
  return p.join(' - ');
};
const pagamento = (n, st) => {
  if (!n) return 'Sem venda';
  if (st === 18 || txt(n.t_cancelada)) return 'Cancelada';
  if (st === 7 || txt(n.t_pago)) return 'Pago';
  return st === 3 ? 'Em confirmação' : st === 2 ? 'Aguardando pagamento' : 'Sem venda';
};
const compradorSis = (n) => {
  if (!n) return { cj: '', rz: '' };
  const vend = num(n.loja_vendedora);
  const ehVend = num(n.loja) !== null && num(n.loja) === vend;
  const cj = dig(ehVend ? n.cnpj_comprador : n.cnpj);
  return { cj: cj ? cj.padStart(14, '0') : '', rz: txt(ehVend ? n.nome_comprador : n.loja_nome) };
};
let semNeg = 0; let compradorDifere = 0; let datasDiferem = 0; let veiculoDifere = 0;
function linhaLm(x) {
  const n = escolhe(porAnuncio[x.id], x.data);
  const st = n ? num(n.status) : null;
  const venda = VENDA.indexOf(st) >= 0;
  const sis = compradorSis(n);
  const notas = [];
  if (n && x.cnpj && sis.cj && sis.cj !== x.cnpj) {
    notas.push('Comprador no sistema: ' + sis.rz + ' (CNPJ ' + sis.cj + '), diferente do anexo.');
    compradorDifere++;
  }
  if (n && x.data && txt(n.evento_fim).slice(0, 10) !== x.data) {
    notas.push('Evento no sistema termina em ' + txt(n.evento_fim).slice(0, 10) + ', não em ' + x.data + '.');
    datasDiferem++;
  }
  let ds; let cf;
  const contras = n ? Number(n.contras || 0) : 0;
  if (!n) { ds = 'Não encontrado'; cf = 'Não encontrado'; semNeg++; } else {
    if (st === 18) ds = 'Venda cancelada';
    else if (venda) ds = x.aprov === 'CONTRA' || x.aprov_final ? 'Vendido na contraproposta' : 'Vendido';
    else if (st === 9) ds = 'Aguardando o comprador';
    else if (st === 13) ds = 'Aguardando a LM no sistema';
    else if (st === 15) ds = 'Recusado pelo comprador';
    else if (st === 14) ds = x.aprov === 'RETIRAR ANUNCIO' && !x.aprov_final ? 'Retirado' : 'Recusado pela LM';
    else ds = ST[st] || ('Status ' + st);
    const espera = st === 13 || st === 9;
    if (x.aprov_final === 'APROVADO') cf = venda || st === 18 ? 'Confere' : espera ? 'Pendente' : 'Divergente';
    else if (x.aprov_final === 'REPROVADO') cf = venda ? 'Divergente' : espera ? 'Pendente' : 'Confere';
    else if (x.aprov === 'APROVADO') cf = venda || st === 18 ? 'Confere' : st === 13 ? 'Pendente' : 'Divergente';
    else if (x.aprov === 'RETIRAR ANUNCIO') cf = venda ? 'Divergente' : st === 13 ? 'Pendente' : 'Confere';
    else cf = st === 13 ? 'Pendente' : 'Confere';
    if (cf === 'Divergente') notas.unshift('A LM respondeu ' + (x.aprov_final || x.aprov) + ' e o sistema está em "' + (ST[st] || st) + '".');
    if (cf === 'Pendente') notas.unshift('A LM já respondeu ' + (x.aprov_final || x.aprov) + ' e a negociação segue em "' + (ST[st] || st) + '".');
    if (x.aprov === 'CONTRA' && x.vcontra !== null && contras > 0 && num(n.contra_sis) !== centena(x.vcontra)) {
      cf = 'Divergente';
      notas.unshift('Contra da LM R$ ' + x.vcontra + ' (R$ ' + centena(x.vcontra) + ' na centena) e no sistema R$ ' + num(n.contra_sis) + '.');
    }
    if (x.aprov === 'CONTRA' && contras === 0 && x.resp_em) notas.push('Nenhuma contraproposta lançada no sistema.');
  }
  return {
    id: x.id, cm: 'LM', d: x.data, ev: n && txt(n.evento_nome) ? nomeEvento(n.evento_nome) : nomeEvento(x.evento), pl: x.placa,
    ch: n ? txt(n.chassi) : '', ve: x.veiculo, an: x.ano, fp: x.fipe, rz: x.razao || sis.rz, cj: x.cnpj || sis.cj,
    rp: x.rp, ro: x.ro, vc: x.vcontra, ct: '', re: x.resp_em,
    st: st, stn: n ? (ST[st] || ('Status ' + st)) : '', la: x.lance, vv: n && (venda || st === 18) ? num(n.valor) : null,
    pg: pagamento(n, st), ds: ds, cf: cf, nt: notas, cn: consultorDe(x.cnpj || sis.cj, x.razao || sis.rz)
  };
}
function linhaOutro(x) {
  const n = escolhe(porAnuncio[x.id], x.data);
  const st = n ? num(n.status) : null;
  const venda = VENDA.indexOf(st) >= 0;
  const sis = compradorSis(n);
  const notas = (x.nt || []).slice();
  if (n && x.cnpj && sis.cj && sis.cj !== x.cnpj) {
    notas.push('Comprador no arquivo: ' + (x.razao || '') + ' (CNPJ ' + x.cnpj + '), diferente do sistema.');
    compradorDifere++;
  }
  if (n && x.placa && txt(n.placa) && x.placa !== txt(n.placa).toUpperCase().split('-').join('')) {
    notas.push('Placa ' + x.placa + ' no arquivo e ' + txt(n.placa) + ' no sistema.');
    veiculoDifere++;
  }
  if (n && txt(n.chassi) && x.chassis && x.chassis.length && x.chassis.indexOf(txt(n.chassi).toUpperCase()) < 0) {
    notas.push('Chassi do sistema (' + txt(n.chassi) + ') não está no arquivo.');
    veiculoDifere++;
  }
  let ds; let cf;
  if (!n) { ds = 'Não encontrado'; cf = 'Não encontrado'; semNeg++; } else {
    if (st === 18) ds = 'Venda cancelada';
    else if (venda) ds = 'Vendido';
    else if (st === 9) ds = 'Aguardando o comprador (contraproposta)';
    else if (st === 13) ds = 'Aguardando o comitente no sistema';
    else if (st === 14) ds = 'Recusado pelo comitente';
    else if (st === 15) ds = 'Recusado pelo comprador';
    else ds = ST[st] || ('Status ' + st);
    const espera = st === 13 || st === 9;
    if (x.rp === 'Aprovado') cf = venda || st === 18 ? 'Confere' : espera ? 'Pendente' : 'Divergente';
    else if (x.rp === 'Recusado') cf = venda ? 'Divergente' : st === 13 ? 'Pendente' : 'Confere';
    else if (x.rp === 'Sem lance') cf = [11, 1, 8, 10].indexOf(st) >= 0 ? 'Confere' : 'Divergente';
    else cf = venda ? 'Divergente' : 'Pendente';
    if (cf === 'Divergente') notas.unshift('O comitente respondeu "' + x.ro + '" e o sistema está em "' + (ST[st] || st) + '".');
    else if (cf === 'Pendente') notas.unshift('Resposta "' + x.ro + '"; a negociação segue em "' + (ST[st] || st) + '".');
  }
  const d = x.data || (n ? txt(n.evento_fim).slice(0, 10) : '');
  if (n && x.data && txt(n.evento_fim).slice(0, 10) !== x.data) datasDiferem++;
  const rz = sis.rz || x.razao; const cj = sis.cj || x.cnpj;
  return {
    id: x.id, cm: x.cm, d: d, ev: n && txt(n.evento_nome) ? nomeEvento(n.evento_nome) : nomeEvento(x.evento), pl: x.placa,
    ch: x.chassi || (n ? txt(n.chassi) : ''), ve: x.veiculo, an: x.ano, fp: x.fipe, rz: rz, cj: cj,
    rp: x.rp, ro: x.ro, vc: null, ct: x.contrato || '', re: x.resp_em,
    st: st, stn: n ? (ST[st] || ('Status ' + st)) : '', la: n ? num(n.valor) : null, vv: n && (venda || st === 18) ? num(n.valor) : null,
    pg: pagamento(n, st), ds: ds, cf: cf, nt: notas, cn: consultorDe(cj, rz)
  };
}
const linhas = Object.keys(ac.r).map((k) => (ac.r[k].cm === 'LM' || !ac.r[k].cm ? linhaLm(ac.r[k]) : linhaOutro(ac.r[k])))
  .sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : a.cm < b.cm ? -1 : a.cm > b.cm ? 1 : a.id - b.id));
if (semNeg) avisos.push(semNeg + ' anúncio(s) da resposta não existem no banco.');
if (compradorDifere) avisos.push(compradorDifere + ' comprador(es) do anexo diferente(s) do sistema.');
if (datasDiferem) avisos.push(datasDiferem + ' anúncio(s) com a data do evento diferente da do sistema.');
if (veiculoDifere) avisos.push(veiculoDifere + ' placa(s) ou chassi(s) do arquivo diferente(s) do sistema.');
const porCm = {};
(ac.arquivos || []).forEach((a) => {
  const atual = porCm[a.comitente];
  const forte = a.situacao !== 'Sem resposta';
  const atualForte = atual && atual.situacao !== 'Sem resposta';
  if (!atual || (forte && !atualForte) || (forte === atualForte && a.recebido_em >= atual.recebido_em)) porCm[a.comitente] = a;
});
const comLinha = {};
linhas.forEach((l) => { comLinha[l.cm] = 1; });
const arquivos = Object.keys(porCm).filter((k) => comLinha[k]).sort().map((k) => {
  const a = porCm[k];
  return { comitente: k, arquivo: a.arquivo, de: a.de, coluna: a.coluna, chave: a.chave, situacao: a.situacao, recebido_em: a.recebido_em };
});
const dados = { agora: META.agora_br, carteira_em: txt(carteira.gerado_em), arquivos: arquivos, linhas: linhas, avisos: avisos };
const porChave = (ls, k) => ls.reduce((o, l) => { o[l[k]] = (o[l[k]] || 0) + 1; return o; }, {});
const comitentes = {};
Object.keys(porChave(linhas, 'cm')).sort().forEach((c) => {
  const L = linhas.filter((l) => l.cm === c);
  const v = L.filter((l) => VENDA.indexOf(l.st) >= 0);
  comitentes[c] = { n: L.length, resposta: porChave(L, 'rp'), vendidos: v.length, valor: v.reduce((s, l) => s + (l.vv || 0), 0),
    pagamento: porChave(L, 'pg'), conferencia: porChave(L, 'cf') };
});
const resumo = {
  agora: META.agora_br, anuncios: linhas.length, negociacoes: negs.length, comitentes: comitentes,
  conferencia: porChave(linhas, 'cf'), pagamento: porChave(linhas, 'pg'),
  sem_consultor: linhas.filter((l) => VENDA.indexOf(l.st) >= 0 && !l.cn).length, arquivos: arquivos.length, avisos: avisos
};
return [{ json: { dados: dados, resumo: resumo } }];
` }
  }
});

const tema = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Peças do Tema',
    position: [2464, 0],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: `const CSS_TEMA = [
  ':root{--marca-azul:       #1523A0;--marca-azul-claro: #487DEA;--marca-cinza:      #E4E6E6;',
  '--marca-vinho:      #6F4047;--marca-vermelho:   #7F1112;--d-verde:          #0E7C55;',
  '--d-verde-vivo:     #35C08A;--d-vermelho-vivo:  #EF5B60;--r-g: 22px;--r-m: 14px;--r-p: 11px;',
  '--gap: 16px;--topo-h: 68px;',
  '--fonte: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto,"Helvetica Neue", Arial, "Noto Sans", sans-serif;',
  '}:root,[data-tema="claro"]{color-scheme: light;--fundo:          #D8E1E9;',
  '--fundo-veu:      radial-gradient(420px 300px at 0% -14%,rgba(255,255,255,.72), transparent 70%),radial-gradient(1200px 900px at 100% 100%,rgba(128,155,178,.50), transparent 66%);',
  '--superficie:     #FAFCFD;--superficie-2:   #EDF1F5;--borda:          #E3E9EE;',
  '--borda-forte:    #C9D4DD;--texto:          #3A4552;--texto-2:        #55626F;',
  '--texto-3:        #6F7D89;--acento:         #3A4552;--acento-cheio:   var(--marca-azul-claro);',
  '--acento-veu:     rgba(58,69,82,.07);--positivo:       #0C6E4B;',
  '--negativo:       var(--marca-vermelho);--atencao:        var(--marca-vinho);',
  '--grade:          rgba(23,33,43,.06);',
  '--sombra:         0 1px 1px  rgba(23,33,43,.03),0 6px 16px rgba(23,33,43,.05),0 18px 44px rgba(23,33,43,.07),inset 0 1px 0 rgba(255,255,255,.85);',
  '--cartao-borda:   1px solid rgba(255,255,255,.72);',
  '--cartao-fundo:   linear-gradient(155deg, rgba(255,255,255,.82) 0%,rgba(255,255,255,.95) 58%);',
  '--cartao-blur:    blur(18px) saturate(115%);',
  '--brilho:         radial-gradient(420px 260px at 0% 0%,rgba(86,112,138,.13), transparent 72%);}',
  '[data-tema="escuro"]{color-scheme: dark;--fundo:          #0B0D12;',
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
  '--brilho:         radial-gradient(420px 180px at 0% 0%,rgba(72,125,234,.16), transparent 70%);}',
  '*,*::before,*::after{ box-sizing:border-box }html{ -webkit-text-size-adjust:100% }body{margin:0;',
  'font-family:var(--fonte);font-size:14px;line-height:1.45;color:var(--texto);',
  'background-color:var(--fundo);background-image:var(--fundo-veu);background-attachment:fixed;',
  'background-repeat:no-repeat;-webkit-font-smoothing:antialiased;}h1,h2,h3{ margin:0;',
  ' font-weight:650; letter-spacing:-.01em }p{ margin:0 }.num{ font-variant-numeric:tabular-nums;',
  ' font-feature-settings:"tnum" 1 }.topo{position:sticky; top:0; z-index:30;',
  'background:transparent;backdrop-filter:var(--cartao-blur);',
  '-webkit-backdrop-filter:var(--cartao-blur);}.topo-in{max-width:1680px; margin:0 auto;',
  'min-height:var(--topo-h);padding:10px 20px;display:grid; grid-template-columns:1fr auto 1fr;',
  'align-items:center; gap:16px;}.marca{ justify-self:start; min-width:0; display:block;',
  ' line-height:0 }.logo{ height:26px; width:auto; display:block; flex:none }.logo-curta{',
  ' display:none }.topo-tit{ text-align:center; min-width:0 }.topo-tit h1{ font-size:22px;',
  ' letter-spacing:-.01em }.topo-tit .sub{ font-size:12.5px; color:var(--texto-2); margin-top:1px }',
  '.topo-acoes{ display:flex; align-items:center; justify-content:flex-end;gap:8px; flex-wrap:wrap;',
  ' justify-self:end }:root:not([data-tema="escuro"]) .ctrl{background:rgba(255,255,255,.55);',
  'border-color:rgba(255,255,255,.7);',
  'box-shadow:inset 0 1px 2px rgba(23,33,43,.06),0 1px 0 rgba(255,255,255,.9);}',
  ':root:not([data-tema="escuro"]) .chip{background:var(--acento);color:#FFFFFF;}',
  ':root:not([data-tema="escuro"]) .g4 .cartao{',
  'box-shadow:0 1px 1px rgba(23,33,43,.03),0 4px 12px rgba(23,33,43,.05),inset 0 1px 0 rgba(255,255,255,.85);',
  '}.ctrl{font:inherit; font-size:13px; color:var(--texto);background:var(--superficie-2);',
  'border:1px solid var(--borda);border-radius:var(--r-p);padding:7px 11px;cursor:pointer;',
  'transition:border-color .15s, background .15s;}.ctrl:hover{ border-color:var(--borda-forte) }',
  '.ctrl:focus-visible{ outline:2px solid var(--acento); outline-offset:1px }select.ctrl{',
  ' padding-right:26px }.ctrl.so-icone{ padding:7px; display:inline-flex; align-items:center }',
  '.ctrl.so-icone svg{ width:16px; height:16px; display:block; stroke:currentColor;fill:none;',
  ' stroke-width:1.9; stroke-linecap:round;stroke-linejoin:round }.area{max-width:1680px;',
  ' margin:0 auto;padding:var(--gap) 20px 48px;display:flex; flex-direction:column; gap:var(--gap);',
  '}.g4{ display:grid; gap:var(--gap); grid-template-columns:repeat(4,1fr) }.g2{ display:grid;',
  ' gap:var(--gap); grid-template-columns:2fr 1fr }@media (max-width:1100px){.g4{',
  ' grid-template-columns:repeat(2,1fr) }.g2{ grid-template-columns:1fr }}@media (max-width:620px){',
  '.g4{ grid-template-columns:1fr }.area{ padding:12px 12px 40px }.topo-in{ padding:10px 12px;',
  ' grid-template-columns:auto 1fr auto; gap:8px }.logo-extensa{ display:none }.logo-curta{',
  ' display:block; height:22px }.topo-tit h1{ font-size:16px }}.cartao{position:relative;',
  'background:var(--cartao-fundo);border:var(--cartao-borda);border-radius:var(--r-g);',
  'box-shadow:var(--sombra);backdrop-filter:var(--cartao-blur);',
  '-webkit-backdrop-filter:var(--cartao-blur);padding:18px;overflow:hidden;}.cartao::before{',
  'content:""; position:absolute; inset:0;background:var(--brilho);pointer-events:none;}',
  '.cartao > *{ position:relative }.cartao-topo{display:flex; align-items:center; gap:10px;',
  'margin-bottom:14px;}.cartao-topo h2{ font-size:14.5px; font-weight:650 }.cartao-topo .dir{',
  ' margin-left:auto; display:flex; gap:6px; align-items:center }.chip{flex:none; width:34px;',
  ' height:34px; border-radius:50%;display:grid; place-items:center;background:var(--acento-veu);',
  'color:var(--acento);}.chip svg{ width:17px; height:17px; stroke:currentColor; fill:none;',
  'stroke-width:1.9; stroke-linecap:round; stroke-linejoin:round }.g4 .cartao{ padding:13px 14px }',
  '.g4 .cartao-topo{ margin-bottom:6px; gap:8px }.g4 .chip{ width:26px; height:26px }.g4 .chip svg{',
  ' width:14px; height:14px }.kpi-rot{ font-size:12.5px; color:var(--texto-2); font-weight:500 }',
  '.kpi-val{font-size:23px; line-height:1.15; font-weight:700; letter-spacing:-.015em;',
  'margin:4px 0 2px;}.kpi-delta{ font-size:11.5px; font-weight:600; display:inline-flex; gap:4px;',
  'align-items:center }.sobe{ color:var(--positivo) } .desce{ color:var(--negativo) }.neutro{',
  ' color:var(--texto-3) }.kpi-pe{display:flex; gap:16px;margin-top:9px; padding-top:8px;',
  'border-top:1px solid var(--borda);}.kpi-pe div{ min-width:0 }.kpi-pe dt{ font-size:11px;',
  ' color:var(--texto-3); white-space:nowrap;overflow:hidden; text-overflow:ellipsis }.kpi-pe dd{',
  ' margin:1px 0 0; font-size:13.5px; font-weight:650 }.graf{ width:100%; height:auto;',
  ' display:block; overflow:visible }.graf .eixo{ font-size:10.5px; fill:var(--texto-3) }',
  '.graf .linha-grade{ stroke:var(--grade); stroke-width:1 }.graf .serie{ fill:none;',
  ' stroke:var(--acento-cheio); stroke-width:2.25;stroke-linecap:round; stroke-linejoin:round }',
  '.graf .area-serie{ fill:url(#veu-serie); stroke:none }.graf .ponto{ fill:var(--acento-cheio) }',
  '.graf .rotulo{ font-size:11px; font-weight:650; fill:var(--texto);',
  'font-variant-numeric:tabular-nums }.rank{ list-style:none; margin:0; padding:0; display:flex;',
  'flex-direction:column; gap:11px }.rank li{ display:grid; grid-template-columns:22px 1fr auto;',
  ' gap:10px;align-items:center }.rank .pos{ font-size:12px; color:var(--texto-3);',
  ' text-align:right }.rank .nome{ display:block; font-size:13px; overflow:hidden;',
  'text-overflow:ellipsis; white-space:nowrap }.rank .barra{ display:block; height:5px;',
  ' border-radius:3px;background:var(--acento-veu); margin-top:5px; overflow:hidden }',
  '.rank .barra i{ display:block; height:100%; border-radius:3px;background:var(--acento-cheio) }',
  '.rank .val{ font-size:13px; font-weight:650 }.rolo{ overflow-x:auto; margin:0 -18px -18px;',
  ' padding:0 18px 18px }table{ width:100%; border-collapse:collapse; font-size:13px }thead th{',
  'position:sticky; top:0;background:var(--superficie-2);color:var(--texto-2); font-weight:600;',
  ' font-size:12px;text-align:center; white-space:nowrap;padding:9px 10px;',
  'border-bottom:1px solid var(--borda);}tbody td{ padding:9px 10px; text-align:center;',
  'border-bottom:1px solid var(--borda) }tbody td:first-child, thead th:first-child{',
  ' text-align:left }tbody tr:last-child td{ border-bottom:none }tbody tr:hover td{',
  ' background:var(--acento-veu) }.tag{display:inline-block; font-size:11.5px; font-weight:600;',
  'padding:2px 8px; border-radius:999px;background:var(--acento-veu); color:var(--acento);}.tag.ok{',
  ' background:color-mix(in srgb, var(--positivo) 16%, transparent);color:var(--positivo) }',
  '.tag.ruim{ background:color-mix(in srgb, var(--negativo) 16%, transparent);',
  'color:var(--negativo) }.tag.atencao{',
  ' background:color-mix(in srgb, var(--atencao) 18%, transparent);color:var(--atencao) }.rodape{',
  ' color:var(--texto-3); font-size:12px; padding:4px 2px 0 }.rodape a{ color:var(--acento) }',
  '.gloss{ padding:0 }.gloss > summary{cursor:pointer; padding:18px; margin:0;list-style:none;',
  'border-radius:var(--r-g);}.gloss > summary::-webkit-details-marker{ display:none }',
  '.gloss > summary:focus-visible{ outline:2px solid var(--acento); outline-offset:-2px }',
  '.gloss .seta{ color:var(--texto-3); font-size:11px; transition:transform .15s }',
  '.gloss[open] > summary{ border-radius:var(--r-g) var(--r-g) 0 0 }.gloss[open] .seta{',
  ' transform:rotate(180deg) }.gloss dl{margin:0; padding:0 18px 18px;display:grid;',
  ' grid-template-columns:auto 1fr; gap:9px 18px;font-size:12.5px;}.gloss dt{ font-weight:650;',
  ' white-space:nowrap }.gloss dd{ margin:0; color:var(--texto-2) }@media (max-width:620px){',
  '.gloss dl{ grid-template-columns:1fr; gap:2px 0 }.gloss dt{ white-space:normal; margin-top:8px }',
  '.gloss dt:first-child{ margin-top:0 }}@media print{body{ background:#fff; color:#000 }.topo{',
  ' position:static }.topo-acoes{ display:none }.cartao{ box-shadow:none; border:1px solid #ccc;',
  ' backdrop-filter:none;break-inside:avoid }.cartao::before{ display:none }}',
  '@media (prefers-reduced-motion:reduce){*{ transition:none !important;',
  ' animation:none !important }}'
].join('');
const LOGO_EXTENSA = '<svg viewBox="0 0 933 168" class="logo logo-extensa" role="img" aria-label="Cars2You" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" xml:space="preserve" overflow="hidden"><defs><clipPath id="c2y-recorte"><rect x="20" y="14" width="933" height="168"/></clipPath></defs><g clip-path="url(#c2y-recorte)" transform="translate(-20 -14)"><path d="M540.418 63.9703 540.418 38.9851 465.463 38.9851 465.463 14 540.418 14 540.418 38.9851 565.403 38.9851 565.403 63.9703 540.418 63.9703ZM465.463 138.926 465.463 88.9554 490.448 88.9554 490.448 113.941 565.403 113.941 565.403 138.926 465.463 138.926ZM490.448 88.9554 490.448 63.9703 540.418 63.9703 540.418 88.9554 490.448 88.9554Z"/><path d="M319.749 43.3825 314.752 64.0702C310.355 61.7716 303.959 60.5723 298.862 60.5723 285.57 60.5723 276.075 69.9667 276.075 86.257L276.075 138.926 255.188 138.926 255.188 43.1826 275.875 43.1826 275.875 53.9762C282.172 44.8816 291.966 40.6841 303.659 40.6841 315.352 40.6841 314.952 41.4836 319.749 43.3825Z"/><path d="M404.199 67.1684C398.402 63.5705 386.51 58.9732 374.617 58.9732 362.724 58.9732 356.527 63.5705 356.527 70.3665 356.527 77.1624 363.523 78.9613 372.318 80.2606L382.212 81.7597C403.1 84.7579 415.492 93.6526 415.492 110.043 415.492 126.433 399.502 141.324 371.918 141.324 344.335 141.324 344.834 139.425 330.843 129.032L340.537 113.341C347.433 118.638 356.527 123.135 372.118 123.135 387.709 123.135 393.905 118.638 393.905 111.442 393.905 104.246 388.708 102.447 377.315 100.848L367.321 99.5491C346.134 96.6508 334.84 86.8566 334.84 71.4658 334.84 56.075 350.031 40.7841 374.417 40.7841 398.802 40.7841 403.3 44.4819 413.194 50.8781L404.199 67.1684Z"/><path d="M644.656 182 621.47 182 655.749 121.736 613.275 45.6811 636.761 45.6811 667.542 100.648 697.225 45.6811 720.211 45.6811 644.656 182Z"/><path d="M952.772 100.848C952.772 131.33 930.786 143.923 908.399 143.923 886.012 143.923 864.025 131.33 864.025 100.848L864.025 45.6811 885.013 45.6811 885.013 98.9494C885.013 117.438 895.307 124.234 908.399 124.234 921.491 124.234 931.785 117.438 931.785 98.9494L931.785 45.6811 952.772 45.6811 952.772 100.848Z"/><path d="M106.376 55.975 92.9842 70.2665C86.2882 63.9703 79.1924 60.3724 69.9979 60.3724 53.9075 60.3724 41.7148 72.9649 41.7148 91.0541 41.7148 109.143 53.9075 121.736 69.9979 121.736 86.0883 121.736 87.3876 117.438 93.4839 111.742L106.376 126.133C97.6814 136.227 84.8891 141.424 70.5976 141.424 40.1157 141.424 20.2275 119.737 20.2275 91.0541 20.2275 62.3712 40.1157 40.6841 70.5976 40.6841 101.079 40.6841 97.8813 45.881 106.376 55.975Z"/><path d="M221.908 138.926 201.02 138.926 201.02 127.432C194.424 135.927 184.53 141.424 170.938 141.424 144.154 141.424 123.066 120.337 123.066 91.0541 123.066 61.7716 144.154 40.6841 170.938 40.6841 197.722 40.6841 194.424 46.2808 201.02 54.7757L201.02 43.1826 221.908 43.1826 221.908 138.926ZM144.554 91.0541C144.554 107.844 155.447 121.736 173.436 121.736 191.426 121.736 202.319 108.544 202.319 91.0541 202.319 73.5645 190.726 60.3724 173.436 60.3724 156.147 60.3724 144.554 74.2641 144.554 91.0541Z"/><path d="M835.143 93.5527C835.143 122.236 813.156 143.923 783.573 143.923 753.991 143.923 732.104 122.236 732.104 93.5527 732.104 64.8697 753.991 43.1826 783.573 43.1826 813.156 43.1826 835.143 64.8697 835.143 93.5527ZM753.591 93.5527C753.591 111.642 766.483 124.234 783.573 124.234 800.663 124.234 813.655 111.642 813.655 93.5527 813.655 75.4634 800.663 62.8709 783.573 62.8709 766.483 62.8709 753.591 75.4634 753.591 93.5527Z"/></g></svg>';
const LOGO_CURTA = '<svg viewBox="0 0 990 454" class="logo logo-curta" role="img" aria-label="Cars2You" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" xml:space="preserve" overflow="hidden"><g transform="translate(96 -197)"><path d="M219.78 138.258 185.583 175.273C168.521 158.969 150.376 149.642 126.952 149.642 85.8876 149.642 54.8003 182.25 54.8003 229.179 54.8003 276.108 85.8876 308.716 126.952 308.716 150.448 308.716 171.341 297.553 186.885 282.791L219.78 320.099C197.585 346.245 164.98 359.758 128.47 359.758 50.7517 359.684 0 303.501 0 229.179 0 154.856 50.7517 98.6001 128.542 98.6001 164.98 98.6001 198.163 112.04 219.851 138.258L219.78 138.258Z" transform="matrix(1 0 0 1.00131 -96 197)"/><path d="M532.291 143.822 532.291 71.87 342.436 71.87 342.436 0 532.291 0 532.291 71.9516 595.599 71.9516 595.599 143.903 532.291 143.903 532.291 143.822ZM342.436 359.676 342.436 215.855 405.744 215.855 405.744 287.806 595.599 287.806 595.599 359.758 342.436 359.758 342.436 359.676ZM405.673 215.773 405.673 143.822 532.218 143.822 532.218 215.773 405.673 215.773Z" transform="matrix(1 0 0 1.00131 -96 197)"/><path d="M796.971 453.029 737.768 453.029 825.344 296.331 716.85 98.6001 776.851 98.6001 855.451 241.52 931.303 98.6001 990 98.6001 796.971 453.029Z" transform="matrix(1 0 0 1.00131 -96 197)"/></g></svg>';
return [{ json: { CSS_TEMA: CSS_TEMA, LOGO_EXTENSA: LOGO_EXTENSA, LOGO_CURTA: LOGO_CURTA } }];
` }
  }
});

const painel = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Montar Painel',
    position: [2688, 0],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: `const PECAS = $('Peças do Tema').first().json;
const CSS_TEMA = PECAS.CSS_TEMA;
const LOGO_EXTENSA = PECAS.LOGO_EXTENSA;
const LOGO_CURTA = PECAS.LOGO_CURTA;
const DADOS = $('Cruzar Respostas').first().json.dados;
if (!DADOS || !Array.isArray(DADOS.linhas)) throw new Error('Cruzar Respostas não trouxe as linhas do painel');
function calcula(D, F) {
  const L = D.linhas.filter((l) => (!F.cm || l.cm === F.cm) && (!F.ev || l.d + '|' + l.ev === F.ev) && (F.cn === '' || l.cn === F.cn));
  const conta = (f) => L.filter(f).length;
  const soma = (f, v) => L.filter(f).reduce((s, l) => s + (v(l) || 0), 0);
  const venda = (l) => l.st === 2 || l.st === 3 || l.st === 7;
  const lance = (l) => l.rp !== 'Sem lance';
  const aceito = (l) => l.rp === 'Aprovado' || l.rp === 'Contraproposta';
  const comLance = L.filter(lance);
  const kpi = {
    n: L.length, comitentes: Object.keys(L.reduce((o, l) => { o[l.cm] = 1; return o; }, {})).length,
    lance: comLance.length, aprovado: conta((l) => l.rp === 'Aprovado'), contra: conta((l) => l.rp === 'Contraproposta'),
    recusado: conta((l) => l.rp === 'Recusado'), aguardando: conta((l) => l.rp === 'Aguardando o comitente'),
    vendidos: conta(venda), valor: soma(venda, (l) => l.vv), na_contra: conta((l) => venda(l) && l.ds === 'Vendido na contraproposta'),
    pagos: conta((l) => l.pg === 'Pago'), abertos: conta((l) => l.pg === 'Aguardando pagamento' || l.pg === 'Em confirmação'),
    valor_aberto: soma((l) => l.pg === 'Aguardando pagamento' || l.pg === 'Em confirmação', (l) => l.vv),
    divergentes: conta((l) => l.cf === 'Divergente' || l.cf === 'Não encontrado'), pendentes: conta((l) => l.cf === 'Pendente')
  };
  const a1 = comLance.filter(aceito); const a2 = a1.filter(venda); const a3 = a2.filter((l) => l.pg === 'Pago');
  const funil = [['No resultado', L.length], ['Com lance', comLance.length], ['Aceitos', a1.length], ['Vendidos', a2.length], ['Pagos', a3.length]];
  const RS = ['Aprovado', 'Contraproposta', 'Aguardando o comitente', 'Recusado', 'Sem lance'];
  const cm = {};
  L.forEach((l) => {
    const o = cm[l.cm] = cm[l.cm] || { cm: l.cm, n: 0, vend: 0, valor: 0 };
    o.n++; o[l.rp] = (o[l.rp] || 0) + 1;
    if (venda(l)) { o.vend++; o.valor += l.vv || 0; }
  });
  const porCm = Object.keys(cm).map((k) => cm[k]).sort((a, b) => b.n - a.n || (a.cm < b.cm ? -1 : 1));
  const co = {};
  L.filter(venda).forEach((l) => {
    const o = co[l.cn] = co[l.cn] || { cn: l.cn, vend: 0, valor: 0, pagos: 0, abertos: 0 };
    o.vend++; o.valor += l.vv || 0;
    if (l.pg === 'Pago') o.pagos++; else o.abertos++;
  });
  const porCons = Object.keys(co).map((k) => co[k]).sort((a, b) => (a.cn === '') - (b.cn === '') || b.vend - a.vend || b.valor - a.valor);
  return { linhas: L, kpi: kpi, funil: funil, porCm: porCm, RS: RS, porCons: porCons };
}
function APP(D) {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s === null || s === undefined ? '' : s).split('&').join('&amp;').split('<').join('&lt;')
    .split('>').join('&gt;').split('"').join('&quot;');
  const nf = (n, casas) => {
    const c = casas || 0; const neg = n < 0;
    const fixo = Math.abs(n).toFixed(c).split('.');
    let int = fixo[0]; let out = '';
    while (int.length > 3) { out = '.' + int.slice(-3) + out; int = int.slice(0, -3); }
    return (neg ? '-' : '') + int + out + (c ? ',' + fixo[1] : '');
  };
  const pc = (x) => nf(100 * x, 1) + '%';
  const brl = (n) => (n === null || n === undefined ? '—' : 'R$ ' + nf(n));
  const brlc = (n) => (n === null || n === undefined ? '' : nf(n, 2));
  const dataBr = (s) => (s ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : '');
  const dataHoraBr = (s) => (s ? dataBr(s) + (s.length > 10 ? ' ' + s.slice(11, 16) : '') : '');
  const cnpjFmt = (c) => (c && c.length === 14 ? c.slice(0, 2) + '.' + c.slice(2, 5) + '.' + c.slice(5, 8) + '/' + c.slice(8, 12) + '-' + c.slice(12) : c || '');
  const placaFmt = (p) => (p && p.length === 7 ? p.slice(0, 3) + '-' + p.slice(3) : p || '');
  const nomeCons = (c) => c || 'Sem consultor';
  const RESP = { 'Aprovado': 'r-apr', 'Contraproposta': 'r-con', 'Aguardando o comitente': 'r-agu', 'Recusado': 'r-ret', 'Sem lance': 'r-sem' };
  const TAG_PG = { 'Pago': 'ok', 'Aguardando pagamento': 'atencao', 'Em confirmação': 'atencao', 'Cancelada': 'ruim', 'Sem venda': 'nada' };
  const TAG_CF = { 'Confere': 'ok', 'Pendente': 'atencao', 'Divergente': 'ruim', 'Não encontrado': 'ruim' };
  const TAG_ARQ = { 'Resposta recebida': 'ok', 'Resposta parcial': 'atencao', 'Sem resposta': 'ruim' };
  const F = { cm: '', ev: '', cn: '' };
  const T = { rp: '', pg: '', cf: '' };
  let R = null; let ordem = { k: 'd', dir: -1 }; let busca = ''; let mostra = 100;
  const unicos = (f) => Object.keys(D.linhas.reduce((o, l) => { o[f(l)] = 1; return o; }, {}));
  $('#f-cm').innerHTML = '<option value="">Todos os comitentes</option>' +
    unicos((l) => l.cm).sort().map((c) => '<option value="' + esc(c) + '">' + esc(c) + '</option>').join('');
  function opcoesEvento() {
    const ls = D.linhas.filter((l) => !F.cm || l.cm === F.cm);
    const ev = Object.keys(ls.reduce((o, l) => { o[l.d + '|' + l.ev] = 1; return o; }, {})).sort().reverse();
    if (F.ev && ev.indexOf(F.ev) < 0) F.ev = '';
    $('#f-ev').innerHTML = '<option value="">Todos os eventos</option>' + ev.map((k) => {
      const p = k.split('|');
      return '<option value="' + esc(k) + '"' + (k === F.ev ? ' selected' : '') + '>' + dataBr(p[0]).slice(0, 5) + ' · ' + esc(p[1]) + '</option>';
    }).join('');
  }
  opcoesEvento();
  $('#f-cn').innerHTML = '<option value="">Todos os consultores</option>' +
    unicos((l) => l.cn).sort((a, b) => (a === '') - (b === '') || (a < b ? -1 : 1))
      .map((c) => '<option value="' + esc(c) + '">' + esc(nomeCons(c)) + '</option>').join('');
  $('#f-cn').value = '';
  F.cn = '';
  $('#f-cm').addEventListener('change', (e) => { F.cm = e.target.value; opcoesEvento(); mostra = 100; render(); });
  $('#f-ev').addEventListener('change', (e) => { F.ev = e.target.value; mostra = 100; render(); });
  $('#f-cn').addEventListener('change', (e) => { F.cn = e.target.value; mostra = 100; render(); });
  [['#t-rp', 'rp'], ['#t-pg', 'pg'], ['#t-cf', 'cf']].forEach((p) => {
    $(p[0]).addEventListener('change', (ev) => { T[p[1]] = ev.target.value; mostra = 100; tabela(); });
  });
  const dica = $('#dica-g');
  function mostraDica(alvo, html) {
    dica.innerHTML = html; dica.hidden = false;
    const r = alvo.getBoundingClientRect(); const w = dica.offsetWidth;
    let x = r.left + r.width / 2 - w / 2; x = Math.max(8, Math.min(window.innerWidth - w - 8, x));
    let y = r.top - dica.offsetHeight - 8; if (y < 8) y = r.bottom + 8;
    dica.style.left = x + 'px'; dica.style.top = y + 'px';
  }
  ['mouseover', 'focusin'].forEach((t) => document.addEventListener(t, (ev) => {
    const a = ev.target.closest ? ev.target.closest('[data-dica]') : null;
    if (a) mostraDica(a, a.getAttribute('data-dica'));
  }));
  ['mouseout', 'focusout'].forEach((t) => document.addEventListener(t, (ev) => {
    const a = ev.target.closest ? ev.target.closest('[data-dica]') : null;
    if (a) dica.hidden = true;
  }));
  window.addEventListener('scroll', () => { dica.hidden = true; }, { passive: true });
  function funil(alvo, etapas) {
    const W = 640; const COL_ROT = 120; const COL_PC = 60; const FW = W - COL_ROT - COL_PC - 16;
    const ALT_F = 34; const VAO = 18; const v0 = etapas[0][1] || 0; const MIN_F = 3 * 7.4 + 16;
    const larg = etapas.map((f) => MIN_F + (FW - MIN_F) * (v0 ? f[1] / v0 : 0));
    const H = etapas.length * ALT_F + (etapas.length - 1) * VAO; const c = COL_ROT + 8 + FW / 2;
    let s = '<svg class="graf funil-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Funil do resultado ao pagamento">';
    etapas.forEach((f, i) => {
      const y = i * (ALT_F + VAO); const meio = y + ALT_F / 2 + 4.5;
      const wt = larg[i]; const wb = i < etapas.length - 1 ? larg[i + 1] : Math.max(MIN_F, larg[i] * 0.94);
      const pts = [[c - wt / 2, y], [c + wt / 2, y], [c + wb / 2, y + ALT_F], [c - wb / 2, y + ALT_F]]
        .map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
      const pcTot = v0 ? pc(f[1] / v0) : '—'; const ant = i > 0 ? etapas[i - 1][1] : null; const tn = nf(f[1]);
      const cabe = Math.min(wt, wb) >= tn.length * 7.4 + 14;
      s += '<text class="f-rot" x="0" y="' + meio + '">' + esc(f[0]) + '</text>' +
        '<polygon class="f-forma" points="' + pts + '" tabindex="0" data-dica="' +
        esc('<b>' + esc(f[0]) + '</b><br>' + tn + ' veículos · ' + pcTot + ' do resultado' +
          (i ? '<br>' + (ant ? pc(f[1] / ant) : '—') + ' da etapa anterior' : '')) + '"/>' +
        (cabe ? '<text class="f-txt" x="' + c + '" y="' + meio + '" text-anchor="middle">' + tn + '</text>'
          : '<text class="f-txt" x="' + (c + Math.max(wt, wb) / 2 + 6).toFixed(1) + '" y="' + meio + '">' + tn + '</text>') +
        '<text class="f-pc" x="' + W + '" y="' + meio + '" text-anchor="end">' + pcTot + '</text>';
      if (i < etapas.length - 1) {
        s += '<text class="f-conv" x="' + c + '" y="' + (y + ALT_F + VAO / 2 + 4) + '" text-anchor="middle">↓ ' +
          (etapas[i][1] ? pc(etapas[i + 1][1] / etapas[i][1]) : '—') + '</text>';
      }
    });
    alvo.innerHTML = s + '</svg>';
  }
  function porCm(alvo, lista, RS) {
    const max = Math.max(1, ...lista.map((x) => x.n));
    alvo.innerHTML = lista.map((x) => {
      const seg = RS.map((k) => (x[k] ? '<i class="' + RESP[k] + '" style="width:' + (100 * x[k] / max).toFixed(2) + '%"></i>' : '')).join('');
      const d = '<b>' + esc(x.cm) + '</b><br>' + nf(x.n) + ' veículos no resultado<br>' +
        RS.filter((k) => x[k]).map((k) => '<span class="amostra ' + RESP[k] + '"></span>' + k + ': ' + nf(x[k])).join('<br>') +
        '<br>Vendidos: ' + nf(x.vend) + ' · ' + brl(x.valor);
      return '<li tabindex="0" data-dica="' + esc(d) + '"><span class="nome">' + esc(x.cm) + '</span>' +
        '<span class="pilha">' + seg + '</span><span class="val num">' + nf(x.n) + '</span></li>';
    }).join('') || '<li class="dim">Nenhum veículo neste recorte.</li>';
  }
  function respostas(alvo) {
    const ls = D.arquivos.filter((a) => !F.cm || a.comitente === F.cm);
    alvo.innerHTML = ls.map((a) => {
      const n = R.porCm.find((x) => x.cm === a.comitente);
      return '<tr><td><span class="forte">' + esc(a.comitente) + '</span><span class="sub dim">' + (n ? nf(n.n) + ' veículos' : '—') + '</span></td>' +
        '<td><span>' + esc(a.arquivo) + '</span><span class="sub dim">' + esc(a.de) + (a.recebido_em ? ' · ' + dataHoraBr(a.recebido_em) : '') + '</span></td>' +
        '<td><span>' + esc(a.coluna) + '</span><span class="sub dim">chave ' + esc(a.chave) + '</span></td>' +
        '<td><span class="tag ' + (TAG_ARQ[a.situacao] || '') + '">' + esc(a.situacao) + '</span></td></tr>';
    }).join('');
  }
  function porCons(alvo, lista) {
    const max = Math.max(1, ...lista.map((x) => x.vend));
    alvo.innerHTML = lista.map((x, i) => '<li tabindex="0" data-dica="' + esc('<b>' + esc(nomeCons(x.cn)) + '</b><br>' + nf(x.vend) +
      ' vendidos · ' + brl(x.valor) + '<br>Pagos: ' + nf(x.pagos) + ' · Em aberto: ' + nf(x.abertos)) + '">' +
      '<span class="pos num">' + (i + 1) + '</span><span><span class="nome">' + esc(nomeCons(x.cn)) + '</span>' +
      '<span class="barra"><i class="pg-ok" style="width:' + (100 * x.pagos / max).toFixed(1) + '%"></i><i class="pg-ab" style="width:' +
      (100 * x.abertos / max).toFixed(1) + '%"></i></span></span><span class="val num">' + nf(x.vend) +
      '<span class="sub dim">' + brl(x.valor) + '</span></span></li>').join('') || '<li class="dim">Nenhuma venda neste recorte.</li>';
  }
  const COLS = [
    { k: 'd', t: 'Evento', v: (x) => x.d + ' ' + x.cm + ' ' + x.ev },
    { k: 'pl', t: 'Veículo', v: (x) => x.pl },
    { k: 'rz', t: 'Comprador', v: (x) => (x.rz || '').toLowerCase() },
    { k: 'la', t: 'Oferta', n: true, v: (x) => x.la || 0 },
    { k: 'rp', t: 'Resposta do comitente', v: (x) => x.rp },
    { k: 'stn', t: 'Status no sistema', v: (x) => x.stn },
    { k: 'vv', t: 'Valor da venda', n: true, v: (x) => x.vv || 0 },
    { k: 'pg', t: 'Pagamento', v: (x) => x.pg },
    { k: 'cn', t: 'Consultor', v: (x) => (x.cn || '~') },
    { k: 'cf', t: 'Conferência', v: (x) => x.cf }
  ];
  const casa = (x) => (!T.rp || x.rp === T.rp) && (!T.pg || x.pg === T.pg) && (!T.cf || x.cf === T.cf) &&
    (!busca || [x.pl, x.ch, x.ve, x.rz, x.cj, x.ev, x.cm, x.id, x.ct, nomeCons(x.cn)].join(' ').toLowerCase().indexOf(busca) >= 0);
  function filtradas() {
    const c = COLS.find((x) => x.k === ordem.k);
    return R.linhas.filter(casa).slice().sort((a, b) => {
      const va = c.v(a); const vb = c.v(b);
      return (va < vb ? -1 : va > vb ? 1 : a.id - b.id) * ordem.dir;
    });
  }
  function resposta(x) {
    let s = '<span class="tag ' + (RESP[x.rp] || '') + '">' + esc(x.rp) + '</span><span class="sub dim">' + esc(x.ro) + '</span>';
    if (x.vc !== null && x.vc !== undefined) s += '<span class="sub dim">Contra ' + brl(x.vc) + '</span>';
    return s;
  }
  function tabela() {
    const ls = filtradas();
    $('#n-tab').textContent = nf(ls.length) + (ls.length === 1 ? ' veículo' : ' veículos');
    $('#t-cab').innerHTML = '<tr>' + COLS.map((c) => '<th' + (c.n ? ' class="n"' : '') + '><button class="ord' + (ordem.k === c.k ? ' at' : '') +
      '" type="button" data-k="' + c.k + '">' + esc(c.t) + '<span class="seta-ord">' + (ordem.k === c.k ? (ordem.dir > 0 ? '▲' : '▼') : '') +
      '</span></button></th>').join('') + '</tr>';
    $('#t-corpo').innerHTML = ls.slice(0, mostra).map((x) => {
      const nt = x.nt.length ? ' data-dica="' + esc(x.nt.map(esc).join('<br>')) + '" tabindex="0"' : '';
      return '<tr><td><span class="forte sem-quebra">' + esc(x.cm) + '</span><span class="sub dim">' + dataBr(x.d).slice(0, 5) + ' · ' + esc(x.ev) + '</span></td>' +
        '<td class="sem-quebra"><span class="forte">' + esc(placaFmt(x.pl)) + '</span><span class="sub dim">' + esc(x.ve) + '</span>' +
        '<span class="sub dim">' + esc(x.an || '') + ' · anúncio ' + x.id + (x.ct ? ' · contrato ' + esc(x.ct) : '') + '</span></td>' +
        '<td><span>' + esc(x.rz || '—') + '</span><span class="sub dim">' + esc(cnpjFmt(x.cj)) + '</span></td>' +
        '<td class="n">' + brl(x.la) + '</td>' +
        '<td>' + resposta(x) + '</td>' +
        '<td>' + esc(x.stn || '—') + '<span class="sub dim">' + esc(x.ds) + '</span></td>' +
        '<td class="n">' + brl(x.vv) + '</td>' +
        '<td><span class="tag ' + (TAG_PG[x.pg] || '') + '">' + esc(x.pg) + '</span></td>' +
        '<td class="sem-quebra">' + (x.rz || x.cj ? esc(nomeCons(x.cn)) : '<span class="dim">—</span>') + '</td>' +
        '<td><span class="tag ' + (TAG_CF[x.cf] || '') + '"' + nt + '>' + esc(x.cf) + (x.nt.length ? ' ⓘ' : '') + '</span></td></tr>';
    }).join('') || '<tr><td colspan="' + COLS.length + '" class="dim">Nenhum veículo neste recorte.</td></tr>';
    const resta = ls.length - mostra;
    $('#mais').hidden = resta <= 0;
    $('#mais').textContent = 'Mostrar mais ' + nf(Math.min(100, resta)) + ' de ' + nf(resta);
  }
  $('#t-cab').addEventListener('click', (ev) => {
    const b = ev.target.closest ? ev.target.closest('button[data-k]') : null;
    if (!b) return;
    const k = b.getAttribute('data-k'); const c = COLS.find((x) => x.k === k);
    if (ordem.k === k) ordem.dir = -ordem.dir; else ordem = { k: k, dir: c.n ? -1 : 1 };
    tabela();
  });
  $('#busca').addEventListener('input', (ev) => { busca = ev.target.value.trim().toLowerCase(); mostra = 100; tabela(); });
  $('#mais').addEventListener('click', () => { mostra += 100; tabela(); });
  $('#exporta').addEventListener('click', () => {
    const cab = ['Comitente', 'Data do evento', 'Evento', 'Anúncio', 'Placa', 'Chassi', 'Veículo', 'Ano/modelo', 'FIPE', 'Comprador', 'CNPJ',
      'Resposta do comitente', 'Resposta no arquivo', 'Valor da contra', 'Contrato', 'Status no sistema', 'Oferta no sistema', 'Valor da venda',
      'Status de pagamento', 'Consultor', 'Desfecho', 'Conferência', 'Observações'];
    const q = (v) => {
      const s = String(v === null || v === undefined ? '' : v);
      return s.indexOf(';') >= 0 || s.indexOf('"') >= 0 || s.indexOf(String.fromCharCode(10)) >= 0 ? '"' + s.split('"').join('""') + '"' : s;
    };
    const ls = filtradas();
    const out = [cab.map(q).join(';')].concat(ls.map((x) => [x.cm, dataBr(x.d), x.ev, x.id, placaFmt(x.pl), x.ch, x.ve, x.an, brlc(x.fp),
      x.rz, cnpjFmt(x.cj), x.rp, x.ro, brlc(x.vc), x.ct, x.stn, brlc(x.la), brlc(x.vv), x.pg, nomeCons(x.cn), x.ds, x.cf, x.nt.join(' ')]
      .map(q).join(';')));
    const url = URL.createObjectURL(new Blob([String.fromCharCode(0xFEFF) + out.join(String.fromCharCode(13, 10))], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'resultados-comitentes-' + D.agora.slice(0, 10) + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  function kpiPe(el, pares) {
    el.innerHTML = pares.map((p) => '<div><dt>' + esc(p[0]) + '</dt><dd class="num">' + p[1] + '</dd></div>').join('');
  }
  function render() {
    R = calcula(D, F);
    const k = R.kpi;
    $('#k-resp').textContent = nf(k.n);
    kpiPe($('#p-resp'), [['Comitentes', nf(k.comitentes)], ['Com lance', nf(k.lance)]]);
    $('#k-aprov').textContent = k.lance ? pc(k.aprovado / k.lance) : '—';
    kpiPe($('#p-aprov'), [['Aprovados', nf(k.aprovado)], ['Aguardando', nf(k.aguardando)]]);
    $('#k-vend').textContent = nf(k.vendidos);
    kpiPe($('#p-vend'), [['Valor vendido', brl(k.valor)], ['Na contraproposta', nf(k.na_contra)]]);
    $('#k-pago').textContent = nf(k.pagos);
    kpiPe($('#p-pago'), [['Aguardando', nf(k.abertos)], ['Em aberto', brl(k.valor_aberto)]]);
    $('#n-funil').textContent = nf(k.n) + ' veículos';
    funil($('#funil'), R.funil);
    $('#n-cm').textContent = nf(R.porCm.length) + (R.porCm.length === 1 ? ' comitente' : ' comitentes');
    porCm($('#l-cm'), R.porCm, R.RS);
    const sem = D.arquivos.filter((a) => (!F.cm || a.comitente === F.cm) && a.situacao !== 'Resposta recebida').length;
    $('#n-arq').textContent = sem ? nf(sem) + ' sem resposta final' : 'todas recebidas';
    $('#n-arq').className = 'tag ' + (sem ? 'atencao' : 'ok');
    respostas($('#l-arq'));
    $('#n-cons').textContent = nf(k.vendidos) + ' vendidos';
    porCons($('#l-cons'), R.porCons);
    $('#n-conf').textContent = k.divergentes + k.pendentes ? nf(k.divergentes) + ' divergentes · ' + nf(k.pendentes) + ' pendentes' : 'tudo confere';
    $('#n-conf').className = 'tag ' + (k.divergentes ? 'ruim' : k.pendentes ? 'atencao' : 'ok');
    tabela();
  }
  const ICO = {
    claro: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    escuro: '<path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z"/>'
  };
  function tema(t) {
    document.documentElement.dataset.tema = t;
    const alvo = t === 'escuro' ? 'claro' : 'escuro'; const b = $('#b-tema');
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICO[alvo] + '</svg>';
    b.setAttribute('aria-label', 'Mudar para o tema ' + alvo); b.setAttribute('title', 'Tema ' + alvo);
  }
  tema(document.documentElement.dataset.tema || 'escuro');
  $('#b-tema').addEventListener('click', () => tema(document.documentElement.dataset.tema === 'escuro' ? 'claro' : 'escuro'));
  const datas = D.linhas.map((l) => l.d).filter(Boolean).sort();
  $('#sub').textContent = nf(D.arquivos.length) + ' comitentes · eventos de ' + dataBr(datas[0]).slice(0, 5) + ' a ' + dataBr(datas[datas.length - 1]);
  $('#gloss-lista').innerHTML = D.glossario.map((g) => '<dt>' + esc(g[0]) + '</dt><dd>' + esc(g[1]) + '</dd>').join('');
  $('#gloss-n').textContent = D.glossario.length + ' termos';
  $('#gerado').textContent = dataHoraBr(D.agora);
  $('#carteira').textContent = dataHoraBr(D.carteira_em);
  $('#avisos').textContent = D.avisos.length ? ' · ' + D.avisos.join(' ') : '';
  render();
}
DADOS.glossario = [
  ['Resultado', 'O arquivo que cada comitente devolve depois do evento, com a decisão sobre cada veículo. Uma linha por anúncio.'],
  ['Resposta do comitente', 'A decisão lida do arquivo, num nome só para todos: Aprovado (aceita a oferta), Contraproposta (pede outro ' +
    'valor; só a LM manda), Recusado, Aguardando o comitente (ainda sem decisão) e Sem lance (o veículo não recebeu oferta).'],
  ['Resposta no arquivo', 'O texto como veio no arquivo: APROVAÇÃO LM na LM, STATUS no C6 e Condicional na VWFS. Comitente que ainda não ' +
    'respondeu (hoje BB e Mercado Pago) aparece pelo arquivo que a Cars2You mandou, como Aguardando o comitente.'],
  ['Com lance', 'Veículos com ao menos uma oferta, isto é, tudo menos Sem lance. A aprovação é calculada sobre eles.'],
  ['Aceitos', 'Respostas Aprovado ou Contraproposta. O funil segue com os que viraram venda e, desses, os pagos.'],
  ['Status no sistema', 'O status da negociação do anúncio no banco da Cars2You.'],
  ['Status de pagamento', 'Pago: negociação vendida, ou transação com pagamento confirmado. Em confirmação: aguardando ' +
    'confirmação de pagamento. Aguardando pagamento: venda fechada, boleto em aberto. Cancelada: venda ou transação cancelada. Sem venda: o resto.'],
  ['Oferta', 'A oferta atual da negociação no sistema (na LM, o valor do lance do arquivo).'],
  ['Valor da venda', 'A oferta vencedora no sistema, só para os vendidos. Na contraproposta, o valor acordado.'],
  ['Conferência', 'Confere: o sistema está como o comitente respondeu. Pendente: a negociação ainda espera o comitente ou o comprador. ' +
    'Divergente: o sistema contradiz a resposta. O ⓘ mostra o motivo.'],
  ['VWFS Pesados', 'Um lote pode ter duas linhas no arquivo do banco: o caminhão e o implemento do mesmo contrato. A resposta vale para o lote.'],
  ['Consultor', 'Responsável pela loja compradora na carteira comercial (pelo CNPJ; sem CNPJ, pela razão social).'],
  ['Exportar CSV', 'Baixa as linhas da tabela no recorte atual. Só funciona com o HTML salvo no computador e aberto no navegador.']
];
const ICONE = {
  caixa: '<path d="M21 8l-9-5-9 5 9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/>',
  ok: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.5 2.5L16 9.5"/>',
  martelo: '<path d="M14 4l6 6"/><path d="M11 7l6 6"/><path d="M12.5 5.5l-6 6 3 3 6-6"/><path d="M8 13l-5 5 2 2 5-5"/>',
  moeda: '<circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.5-1-1.6-1.5-3-1.5-1.7 0-3 .8-3 2s1.3 1.7 3 2 3 .8 3 2-1.3 2-3 2c-1.4 0-2.5-.5-3-1.5"/><path d="M12 6v2M12 16v2"/>',
  funil: '<path d="M3 4h18l-7 8v6l-4 2v-8z"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  troca: '<path d="M7 7h11l-3-3"/><path d="M17 17H6l3 3"/>',
  gente: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0113 0"/><path d="M16 4.5a3.5 3.5 0 010 7"/><path d="M18 14a6 6 0 013.5 6"/>',
  tabela: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 10v10"/>',
  gloss: '<path d="M4 19V5a2 2 0 012-2h13v18H6a2 2 0 01-2-2z"/><path d="M4 19a2 2 0 012-2h13"/>',
  baixar: '<path d="M12 4v11"/><path d="M7 10l5 5 5-5"/><path d="M4 20h16"/>'
};
const chip = (k) => '<span class="chip" aria-hidden="true"><svg viewBox="0 0 24 24">' + ICONE[k] + '</svg></span>';
const topoCartao = (ic, tit, idN) => '<div class="cartao-topo">' + chip(ic) + '<h2>' + tit + '</h2>' +
  (idN ? '<span class="dir"><span class="tag" id="' + idN + '">—</span></span>' : '') + '</div>';
const kpiCartao = (ic, rot, id) => '<article class="cartao"><div class="cartao-topo">' + chip(ic) + '<span class="kpi-rot">' + rot +
  '</span></div><p class="kpi-val num" id="k-' + id + '">—</p><dl class="kpi-pe" id="p-' + id + '"></dl></article>';
const CSS_PAINEL = [
  '[hidden]{display:none!important}',
  '.topo-acoes select.ctrl{width:168px;text-overflow:ellipsis}@media (min-width:1101px){.topo-acoes{flex-wrap:nowrap}}',
  '.marca svg.logo{fill:#3A4552}[data-tema="escuro"] .marca svg.logo{fill:#FFFFFF}',
  ':root{--r-apr:#0E7C5A;--r-con:#A05F00;--r-ret:#C2452D;--pg-ab:#2F63C9}',
  '[data-tema="escuro"]{--r-apr:#2EA878;--r-con:#BE9028;--r-ret:#E0705A;--pg-ab:#487DEA}',
  '.r-apr{background:var(--r-apr)}.r-con{background:var(--r-con)}.r-ret{background:var(--r-ret)}',
  '.pg-ok{background:var(--r-apr)}.pg-ab{background:var(--pg-ab)}',
  '.tag.r-apr,.tag.r-con,.tag.r-ret{color:var(--texto)}',
  '.tag.r-apr{background:color-mix(in srgb,var(--r-apr) 22%,transparent)}',
  '.tag.r-con{background:color-mix(in srgb,var(--r-con) 22%,transparent)}',
  '.tag.r-ret{background:color-mix(in srgb,var(--r-ret) 22%,transparent)}',
  '#dica-g{position:fixed;z-index:40;width:max-content;max-width:min(340px,92vw);background:var(--superficie);',
  'color:var(--texto);border:1px solid var(--borda-forte);border-radius:var(--r-p);box-shadow:var(--sombra);',
  'padding:8px 10px;font-size:12px;line-height:1.5;pointer-events:none;font-variant-numeric:tabular-nums}',
  '.legenda{display:flex;flex-wrap:wrap;gap:14px;font-size:12px;color:var(--texto-2);margin:-4px 0 12px}',
  '.amostra{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px;vertical-align:-1px}',
  '.graf .col-a{fill:var(--acento-cheio)}.graf .base{stroke:var(--borda-forte);stroke-width:1}',
  '.graf .alvo{fill:transparent}.graf .alvo:hover,.graf .alvo:focus{fill:var(--acento-veu);outline:none}',
  '.g2 > .cartao{min-width:0}.c-flex{display:flex;flex-direction:column}',
  '.funil-g{flex:1;display:flex;justify-content:center;align-items:center}.funil-svg{max-width:640px}',
  '.funil-svg .f-rot{fill:var(--texto);font-size:13px;font-weight:600}',
  '.funil-svg .f-pc{fill:var(--texto);font-size:13px;font-weight:700;font-variant-numeric:tabular-nums}',
  '.funil-svg .f-forma{fill:color-mix(in srgb,var(--acento-cheio) 20%,transparent);stroke:color-mix(in srgb,var(--acento-cheio) 45%,transparent);stroke-width:1;stroke-linejoin:round}',
  '.funil-svg .f-forma:hover,.funil-svg .f-forma:focus{fill:color-mix(in srgb,var(--acento-cheio) 30%,transparent);outline:none}',
  '[data-tema="escuro"] .funil-svg .f-forma{fill:rgba(255,255,255,.09);stroke:rgba(255,255,255,.20)}',
  '[data-tema="escuro"] .funil-svg .f-forma:hover,[data-tema="escuro"] .funil-svg .f-forma:focus{fill:rgba(255,255,255,.15)}',
  '.funil-svg .f-txt{fill:var(--texto);font-size:13px;font-weight:650;font-variant-numeric:tabular-nums;pointer-events:none}',
  '.funil-svg .f-conv{fill:var(--texto-3);font-size:11px;font-weight:600;font-variant-numeric:tabular-nums}',
  '.ev{list-style:none;margin:0;padding:0;display:grid;gap:12px}',
  '.ev li{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr) auto;gap:12px;align-items:center;border-radius:6px}',
  '.ev li:focus-visible{outline:2px solid var(--acento);outline-offset:3px}',
  '.ev .nome{font-size:12.5px;line-height:1.3}',
  '.ev .pilha{display:flex;height:12px;border-radius:4px;overflow:hidden;background:var(--acento-veu)}',
  '.ev .pilha i{display:block;height:100%}.ev .val{font-weight:700;font-size:13px;min-width:28px;text-align:right}',
  '.rank li{border-radius:6px}.rank li:focus-visible{outline:2px solid var(--acento);outline-offset:3px}',
  '.rank .barra{display:flex}.rank .barra i{border-radius:0}.rank .val{text-align:right}',
  '.barra-tab{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:-2px 0 12px}',
  '.barra-tab input{flex:1;min-width:220px}.barra-tab select{min-width:170px}',
  '.botao{display:inline-flex;align-items:center;gap:6px;font:inherit;font-size:12.5px;font-weight:600;cursor:pointer;',
  'padding:7px 12px;border-radius:var(--r-p);border:1px solid var(--borda-forte);background:var(--superficie-2);color:var(--texto)}',
  '.botao:hover{border-color:var(--acento)}.botao svg{width:15px;height:15px;stroke:currentColor;fill:none;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}',
  '.rolo.alto{max-height:680px;overflow:auto}',
  'table.dens thead th{text-align:center;position:sticky;top:0;background:var(--superficie);z-index:1}',
  'table.dens td{vertical-align:top;text-align:left}table.dens td.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}',
  'table.dens th.n{white-space:nowrap}table.dens .forte{font-weight:700}table.dens td.sem-quebra{white-space:nowrap}',
  'button.ord{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;display:inline-flex;gap:4px;align-items:center;white-space:nowrap}',
  'button.ord.at{color:var(--texto)}button.ord:focus-visible{outline:2px solid var(--acento);outline-offset:2px}',
  '.seta-ord{font-size:9px;min-width:8px}.dim{color:var(--texto-3)}.sub{display:block;font-size:11px;margin-top:2px}',
  '.tag[data-dica]{cursor:help}.mais{margin-top:12px}.tag.nada{background:none;color:var(--texto-3);padding:0;font-weight:500}'
].join('');
const legenda = (pares) => '<div class="legenda">' + pares.map((o) => '<span><span class="amostra ' + o[0] + '"></span>' + o[1] + '</span>').join('') + '</div>';
const opcoes = (lista) => lista.map((o) => '<option value="' + o + '">' + o + '</option>').join('');
const CSS_EXTRA = [
  ':root{--r-agu:#2F63C9;--r-sem:#AEB6C0}[data-tema="escuro"]{--r-agu:#487DEA;--r-sem:rgba(255,255,255,.26)}',
  '.r-agu{background:var(--r-agu)}.r-sem{background:var(--r-sem)}',
  '.tag.r-agu,.tag.r-sem{color:var(--texto)}',
  '.tag.r-agu{background:color-mix(in srgb,var(--r-agu) 22%,transparent)}.tag.r-sem{background:color-mix(in srgb,var(--r-sem) 35%,transparent)}',
  'table.arq{width:100%}table.arq td{padding:9px 8px;border-bottom:1px solid var(--borda);vertical-align:top;font-size:12.5px;text-align:left}',
  'table.arq .forte{font-weight:700}.forte.sem-quebra{white-space:nowrap}',
  'table.arq tr:last-child td{border-bottom:0}'
].join('');
const dadosJs = JSON.stringify(DADOS).split('<').join(String.fromCharCode(92) + 'u003c');
const html = '<!doctype html><html lang="pt-BR" data-tema="escuro"><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width, initial-scale=1">' +
  '<title>Painel de Resultados · Comitentes</title><style>' + CSS_TEMA + CSS_PAINEL + CSS_EXTRA + '</style></head><body>' +
  '<header class="topo"><div class="topo-in">' +
  '<span class="marca">' + LOGO_EXTENSA + LOGO_CURTA + '</span>' +
  '<div class="topo-tit"><h1>Painel de Resultados</h1><p class="sub" id="sub"></p></div>' +
  '<div class="topo-acoes">' +
  '<select class="ctrl" id="f-cm" aria-label="Comitente"></select>' +
  '<select class="ctrl" id="f-ev" aria-label="Evento"></select>' +
  '<select class="ctrl" id="f-cn" aria-label="Consultor"></select>' +
  '<button class="ctrl so-icone" id="b-tema" type="button" aria-label="Mudar o tema"></button>' +
  '</div></div></header><div id="dica-g" hidden></div>' +
  '<main class="area">' +
  '<section class="g4" aria-label="Indicadores">' +
  kpiCartao('caixa', 'Veículos no resultado', 'resp') + kpiCartao('ok', 'Aprovação direta', 'aprov') +
  kpiCartao('martelo', 'Vendidos', 'vend') + kpiCartao('moeda', 'Pagos', 'pago') +
  '</section>' +
  '<section class="g2">' +
  '<article class="cartao c-flex">' + topoCartao('funil', 'Do resultado ao pagamento', 'n-funil') + '<div class="funil-g" id="funil"></div></article>' +
  '<article class="cartao">' + topoCartao('cal', 'Resposta por comitente', 'n-cm') +
  legenda([['r-apr', 'Aprovado'], ['r-con', 'Contraproposta'], ['r-agu', 'Aguardando o comitente'], ['r-ret', 'Recusado'], ['r-sem', 'Sem lance']]) +
  '<ul class="ev" id="l-cm"></ul></article>' +
  '</section>' +
  '<section class="g2">' +
  '<article class="cartao">' + topoCartao('troca', 'Respostas recebidas', 'n-arq') +
  '<div class="rolo"><table class="arq"><tbody id="l-arq"></tbody></table></div></article>' +
  '<article class="cartao">' + topoCartao('gente', 'Vendas por consultor', 'n-cons') + legenda([['pg-ok', 'Pagos'], ['pg-ab', 'Em aberto']]) +
  '<ol class="rank" id="l-cons"></ol></article>' +
  '</section>' +
  '<section class="cartao">' + topoCartao('tabela', 'Veículos', 'n-tab') +
  '<div class="barra-tab"><input class="ctrl" id="busca" type="search" placeholder="Buscar placa, chassi, veículo, comprador, CNPJ, anúncio, contrato…" aria-label="Buscar">' +
  '<select class="ctrl" id="t-rp" aria-label="Resposta do comitente"><option value="">Todas as respostas</option>' +
  opcoes(['Aprovado', 'Contraproposta', 'Aguardando o comitente', 'Recusado', 'Sem lance']) + '</select>' +
  '<select class="ctrl" id="t-pg" aria-label="Pagamento"><option value="">Todo pagamento</option>' +
  opcoes(['Pago', 'Aguardando pagamento', 'Em confirmação', 'Cancelada', 'Sem venda']) + '</select>' +
  '<select class="ctrl" id="t-cf" aria-label="Conferência"><option value="">Toda conferência</option>' +
  opcoes(['Divergente', 'Pendente', 'Confere', 'Não encontrado']) + '</select>' +
  '<span class="tag" id="n-conf">—</span>' +
  '<button class="botao" id="exporta" type="button" data-dica="<b>Para baixar o CSV</b>, salve este HTML no computador ' +
  '(no SharePoint, Baixar; ou Ctrl+S) e abra o arquivo salvo no navegador."><svg viewBox="0 0 24 24" aria-hidden="true">' + ICONE.baixar + '</svg>Exportar CSV</button></div>' +
  '<div class="rolo alto"><table class="dens"><thead id="t-cab"></thead><tbody id="t-corpo"></tbody></table></div>' +
  '<button class="botao mais" id="mais" type="button" hidden></button>' +
  '</section>' +
  '<details class="cartao gloss" id="gloss"><summary class="cartao-topo">' + chip('gloss') + '<h2>Glossário</h2>' +
  '<span class="dir"><span class="tag" id="gloss-n">—</span><span class="seta" aria-hidden="true">▾</span></span>' +
  '</summary><dl id="gloss-lista"></dl></details>' +
  '<p class="rodape">Atualizado em <span id="gerado">—</span> · arquivos de resultado dos comitentes por e-mail e banco da plataforma Cars2You · ' +
  'carteira comercial de <span id="carteira">—</span><span id="avisos"></span></p>' +
  '</main><script>' + calcula.toString() + APP.toString() + 'APP(' + dadosJs + ');</script></body></html>';
const todos = calcula(DADOS, { cm: '', ev: '', cn: '' });
const resumo = { agora: DADOS.agora, anuncios: DADOS.linhas.length, kpi: todos.kpi, funil: todos.funil,
  por_comitente: todos.porCm, arquivos: DADOS.arquivos.length, avisos: DADOS.avisos, bytes_html: html.length };
if (CSS_TEMA.length < 5000) throw new Error('CSS do tema nao injetado (rode _aplica-modelo.js)');
if (LOGO_EXTENSA.indexOf('<svg') !== 0 || LOGO_CURTA.indexOf('<svg') !== 0) throw new Error('logos nao injetadas (rode _aplica-modelo.js)');
return [{ json: { html: html, resumo: resumo } }];
` }
  }
});

const arquivo = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Virar Arquivo',
    position: [2912, 0],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: `const FUSO_MIN = -180;
const PASTA = 'Painel de Resultados';
const PREFIXO = 'painel-resultados';
const MIN_BYTES = 40 * 1024;
const fonte = $input.first().json;
const html = fonte.html;
if (typeof html !== 'string') {
  throw new Error('Virar Arquivo: o Montar Painel nao entregou "html" como texto (veio ' + typeof html + ').');
}
const BOM = String.fromCharCode(0xFEFF);
const comBom = html.indexOf(BOM) === 0 ? html : BOM + html;
const bytesHtml = Buffer.byteLength(html, 'utf8');
const bytesFonte = Buffer.byteLength(comBom, 'utf8');
if (bytesHtml < MIN_BYTES) {
  throw new Error('Virar Arquivo: o HTML tem ' + bytesHtml + ' bytes, abaixo do piso de ' + MIN_BYTES +
    '. Melhor falhar do que publicar painel vazio.');
}
const b64 = Buffer.from(comBom, 'utf8').toString('base64');
const bytesVolta = Buffer.from(b64, 'base64').length;
if (bytesVolta !== bytesFonte) {
  throw new Error('Virar Arquivo: o base64 voltou com ' + bytesVolta + ' bytes e a fonte tem ' +
    bytesFonte + '. A conversao comeu conteudo.');
}
const agora = new Date(Date.now() + FUSO_MIN * 60000);
const nomeArquivo = PREFIXO + '.html';
const caminho = [PASTA, nomeArquivo].map((p) => encodeURIComponent(p)).join('/');
return [{
  json: {
    pasta: PASTA, nomeArquivo: nomeArquivo, caminho: caminho, bytes: bytesFonte,
    gerado_em: agora.toISOString().slice(0, 16).replace('T', ' '),
    resumo: fonte.resumo
  },
  binary: {
    data: { data: b64, mimeType: 'text/html; charset=utf-8', fileName: nomeArquivo, fileExtension: 'html' }
  }
}];
` }
  }
});

const subir = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: 'Subir no SharePoint',
    position: [3136, 0],
    parameters: {
      method: 'PUT',
      url: expr('{{ "https://automakers.sharepoint.com/sites/N8N/_api/v2.0/drives/b!WIoPIE-Ra0WlwvYnLSod44VOGNL5_GRNoDqrqsWDT53xop-CS7vvT4Ura4LiRKaM/root:/" + $json.caminho + ":/content" }}'),
      authentication: 'predefinedCredentialType',
      nodeCredentialType: 'microsoftSharePointOAuth2Api',
      sendBody: true,
      contentType: 'binaryData',
      inputDataFieldName: 'data',
      options: { timeout: 180000 }
    },
    credentials: { microsoftSharePointOAuth2Api: newCredential('Microsoft SharePoint Conta PowerBI/Automações', 'AOTm9J6pFcF0DS6g') }
  }
});

export default workflow('painel-resultados', 'Painel de Resultados')
  .add(emailLm)
  .to(email)
  .to(lerContra)
  .to(anexo)
  .to(lerResp)
  .to(lerAcum)
  .to(juntar)
  .to(acumArq)
  .to(gravar)
  .add(juntar)
  .to(consultas)
  .to(mcp)
  .to(carteira)
  .to(cruzar)
  .to(tema)
  .to(painel)
  .to(arquivo)
  .to(subir)
  .add(agenda)
  .to(lerAcum)
  .add(rodar)
  .to(lerAcum);
