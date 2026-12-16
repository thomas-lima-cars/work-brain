/* ══════════════════════════════════════════════════════════════════════
   NÓ "Juntar Respostas" — Painel de Resultados (LM)

   Entra:  $('Dados do E-mail')     um item por e-mail: { arquivo, recebido_em ('aaaa-mm-dd hh:mm',
                                    Brasília), assunto }. Não rodou = modo agenda (abaixo)
           $('Ler Resposta')        linhas da 1ª aba de cada anexo (a resposta do evento)
           $('Ler Contraproposta')  linhas da aba CONTRAPROPOSTA (pode vir vazia ou faltar)
           $('Ler Acumulado')       o acumulado anterior { versao, r: {...}, arquivos: [...] }
   Sai:    UM item: { acumulado, resumo }, ou nada (agenda sem acumulado ainda)

   Vários e-mails no mesmo disparo (a regra encaminha um lote): cada linha do
   Extract aponta, pelo pairedItem, para o e-mail de onde veio, e os e-mails
   entram do mais velho para o mais novo.

   Modo agenda: o painel é refeito de hora em hora para o status de pagamento
   andar, sem e-mail novo. O acumulado passa como está, e quem grava o
   acumulado (Acumulado em Arquivo) não grava nada.

   Ler Acumulado com erro: só o 404 (o arquivo ainda não existe) vira acumulado
   vazio. Qualquer outro erro para tudo: seguir com acumulado vazio e gravar
   apagaria o histórico.

   O acumulado guarda uma linha por anúncio (o id do anúncio é a chave: a LM
   recria o anúncio a cada evento). Duas etapas por anúncio, gravadas em
   campos separados, para uma não apagar a outra:
     resposta do evento   aprov (APROVADO / CONTRA / RETIRAR ANUNCIO), vcontra, resp_em
     desfecho da contra   aprov_final (APROVADO / REPROVADO), retorno, vcontra_lm, final_em
   Reprocessar o mesmo e-mail não duplica nada; e-mail mais novo sobrescreve
   a etapa que ele traz.

   Falha alto: coluna obrigatória faltando, valor de aprovação desconhecido ou
   nenhuma linha. Arquivo ruim não pode virar painel errado sem aviso.

   Sem regex com barra invertida e sem template literal: o nó viaja para o
   n8n como string.
   ══════════════════════════════════════════════════════════════════════ */

const COMITENTE = 'LM';

/* cabeçalho normalizado -> campo. O comitente muda o texto (espaço no fim,
   acento, "MODELO " na outra aba): a busca é pelo normalizado */
const SINONIMOS = {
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
  id: ['ID CARS2YOU', 'ID DO ANUNCIO', 'ID ANUNCIO', 'LOTE'],
  aprov: ['APROVACAO LM', 'APROVACAO', 'CONDICIONAL', 'STATUS DE APROVACAO'],
  vcontra: ['VALOR CONTRA', 'VALOR DA CONTRAPROPOSTA LM', 'VALOR DA CONTRAPROPOSTA'],
  retorno: ['RETORNO CLIENTE', 'RETORNO DO CLIENTE'],
  evento: ['EVENTO'],
  passagens: ['PASSAGENS']
};
const APROV_RESPOSTA = ['APROVADO', 'CONTRA', 'RETIRAR ANUNCIO'];
const APROV_FINAL = ['APROVADO', 'REPROVADO'];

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
  /* "R$ 44.517,56", "44517.56" ou "R$ 44,517.56" (o Extract sem valor cru
     formata à americana): o separador que vem por último é o decimal */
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
    return new Date(Date.UTC(1899, 11, 30) + Math.round(x) * 86400000).toISOString().slice(0, 10);
  }
  const s = String(x).trim();
  if (s.length >= 10 && s.charAt(4) === '-') return s.slice(0, 10);
  const p = s.split(' ')[0].split('/');
  if (p.length === 3) {
    const ano = p[2].length === 2 ? '20' + p[2] : p[2];
    return ano + '-' + p[1].padStart(2, '0') + '-' + p[0].padStart(2, '0');
  }
  throw new Error('Data do evento em formato desconhecido: "' + s + '"');
};
const soDigitos = (x) => txt(x).replace(/[^0-9]/g, '');
const placaNorm = (x) => semAcento(x).replace(/[^A-Z0-9]/g, '');

/* linhas do Extract from File -> objetos com os campos do SINONIMOS */
function mapeia(linhas, aba, obrigatorios) {
  if (!linhas.length) return [];
  const cabs = {};
  linhas.forEach((l) => Object.keys(l).forEach((k) => { cabs[k] = 1; }));
  const deCampo = {};
  Object.keys(cabs).forEach((k) => {
    const n = normCab(k);
    Object.keys(SINONIMOS).forEach((campo) => {
      if (deCampo[campo]) return;
      if (SINONIMOS[campo].indexOf(n) >= 0) deCampo[campo] = k;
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
/* o índice do item de entrada de onde a linha veio (o e-mail) */
const par = (it) => {
  const p = Array.isArray(it.pairedItem) ? it.pairedItem[0] : it.pairedItem;
  if (typeof p === 'number') return p;
  return p && typeof p.item === 'number' ? p.item : 0;
};
const emails = itensDe('Dados do E-mail').map((it, i) => ({ i: i, json: it.json }));
const modoAgenda = emails.length === 0;

const acItem = itensDe('Ler Acumulado')[0];
let anterior = acItem ? acItem.json : null;
if (anterior && anterior.error !== undefined && !anterior.r) {
  const msg = JSON.stringify(anterior.error);
  const naoExiste = msg.indexOf('404') >= 0 || msg.indexOf('itemNotFound') >= 0 || msg.indexOf('could not be found') >= 0;
  if (!naoExiste) throw new Error('Não deu para ler o acumulado no SharePoint (e não é arquivo inexistente): ' + msg.slice(0, 300));
  anterior = null;
}
/* cópia: o item de outro nó não é mexido no lugar */
anterior = JSON.parse(JSON.stringify(anterior || {}));
const acumulado = {
  versao: 1, comitente: COMITENTE,
  r: anterior.r && typeof anterior.r === 'object' ? anterior.r : {},
  arquivos: Array.isArray(anterior.arquivos) ? anterior.arquivos : []
};
if (anterior.atualizado_em) acumulado.atualizado_em = anterior.atualizado_em;

if (modoAgenda) {
  if (!Object.keys(acumulado.r).length) return [];
  return [{ json: {
    acumulado: acumulado,
    resumo: { modo: 'agenda', arquivo: null, recebido_em: null, resposta: 0, contraproposta: 0,
      anuncios: Object.keys(acumulado.r).length, reprocessado: false, emails: [], avisos: [] }
  } }];
}

/* linha vazia do Excel (só fórmula, ou rodapé) chega sem id; item de erro do
   Extract (a aba CONTRAPROPOSTA não existe nesse anexo) também fica de fora */
const vazia = (l) => Object.keys(l).every((k) => txt(l[k]) === '');
const deErro = (l) => Object.keys(l).length === 1 && l.error !== undefined;
const linhasPorEmail = (nome) => {
  const por = {};
  itensDe(nome).forEach((it) => {
    const l = it.json || {};
    if (vazia(l) || deErro(l)) return;
    (por[par(it)] = por[par(it)] || []).push(l);
  });
  return por;
};
const respPor = linhasPorEmail('Ler Resposta');
const contraPor = linhasPorEmail('Ler Contraproposta');

const avisos = [];
const novaLinha = (id) => ({ id: id, data: '', placa: '', chassi: '', veiculo: '', ano: '', fipe: null, lance: null, razao: '',
  cnpj: '', email: '', contato: '', evento: '', passagens: null,
  aprov: '', vcontra: null, resp_em: '', resp_arq: '',
  aprov_final: '', retorno: '', retorno_valor: null, vcontra_lm: null, final_em: '', final_arq: '' });
const base = (o, x) => {
  /* dados do veículo e do comprador: o e-mail mais novo vale */
  ['placa', 'chassi', 'veiculo', 'ano', 'razao', 'email', 'contato', 'evento'].forEach((k) => { if (txt(x[k])) o[k] = txt(x[k]); });
  if (txt(x.data)) o.data = dataIso(x.data);
  if (o.placa) o.placa = placaNorm(o.placa);
  if (soDigitos(x.cnpj)) o.cnpj = soDigitos(x.cnpj).padStart(14, '0');
  if (numOuNulo(x.fipe) !== null) o.fipe = numOuNulo(x.fipe);
  if (numOuNulo(x.lance) !== null) o.lance = numOuNulo(x.lance);
  if (numOuNulo(x.passagens) !== null) o.passagens = numOuNulo(x.passagens);
};

/* um e-mail: as duas abas entram no acumulado */
function processa(email, brutoResp, brutoContra) {
  const recebido = txt(email.recebido_em);
  if (!recebido) throw new Error('Dados do E-mail sem recebido_em: sem a data não dá para saber qual resposta é a mais nova');
  const arquivo = txt(email.arquivo) || 'sem nome';
  if (!brutoResp.length && !brutoContra.length) {
    throw new Error('O anexo ' + arquivo + ' chegou sem nenhuma linha nas duas abas');
  }
  const resp = mapeia(brutoResp, 'de resposta', ['id', 'aprov', 'data']);
  const contra = mapeia(brutoContra, 'CONTRAPROPOSTA', ['id', 'aprov', 'retorno', 'data']);
  const desconhecidos = {};
  const idDe = (x, aba) => {
    const id = Number(soDigitos(x.id));
    if (!id) { avisos.push('Linha da aba ' + aba + ' de ' + arquivo + ' sem id de anúncio (placa ' + txt(x.placa) + '): ficou de fora.'); return 0; }
    return id;
  };

  let nResp = 0; let nContra = 0; let nValidas = 0; let nVelhas = 0;
  resp.forEach((x) => {
    const id = idDe(x, 'de resposta');
    if (!id) return;
    const ap = semAcento(x.aprov).replace(/[^A-Z]+/g, ' ').trim();
    if (APROV_RESPOSTA.indexOf(ap) < 0) { desconhecidos[ap || '(vazio)'] = 1; return; }
    nValidas++;
    const o = acumulado.r[id] || novaLinha(id);
    if (o.resp_em && o.resp_em > recebido) { nVelhas++; return; } /* já tem resposta mais nova */
    base(o, x);
    o.aprov = ap;
    o.vcontra = ap === 'CONTRA' ? numOuNulo(x.vcontra) : null;
    if (ap === 'CONTRA' && o.vcontra === null) avisos.push('Anúncio ' + id + ' com CONTRA e sem VALOR CONTRA.');
    if (o.vcontra !== null) o.vcontra = Math.round(o.vcontra * 100) / 100;
    o.resp_em = recebido;
    o.resp_arq = arquivo;
    acumulado.r[id] = o;
    nResp++;
  });

  contra.forEach((x) => {
    const id = idDe(x, 'CONTRAPROPOSTA');
    if (!id) return;
    const ap = semAcento(x.aprov).replace(/[^A-Z]+/g, ' ').trim();
    if (APROV_FINAL.indexOf(ap) < 0) { desconhecidos[ap || '(vazio)'] = 1; return; }
    nValidas++;
    const o = acumulado.r[id] || novaLinha(id);
    if (o.final_em && o.final_em > recebido) { nVelhas++; return; }
    if (!o.resp_em) {
      /* contra de um evento anterior ao começo do acumulado: entra com o que a
         aba traz, e a resposta do evento fica implícita (houve contra) */
      base(o, x);
      o.aprov = 'CONTRA';
    }
    const r = txt(x.retorno);
    o.retorno = semAcento(r) === 'ACEITO' ? 'ACEITO' : (numOuNulo(r) !== null ? 'CONTRA DO COMPRADOR' : r.toUpperCase());
    o.retorno_valor = semAcento(r) === 'ACEITO' ? null : numOuNulo(r);
    o.vcontra_lm = numOuNulo(x.vcontra);
    o.aprov_final = ap;
    o.final_em = recebido;
    o.final_arq = arquivo;
    acumulado.r[id] = o;
    nContra++;
  });

  const dk = Object.keys(desconhecidos);
  if (dk.length) {
    throw new Error('Valor de aprovação desconhecido no anexo ' + arquivo + ': ' + dk.join(', ') +
      '. Esperados: ' + APROV_RESPOSTA.join(', ') + ' (resposta) e ' + APROV_FINAL.join(', ') +
      ' (contraproposta). O comitente mudou o texto? Ajustar APROV_* no Juntar Respostas.');
  }
  if (!nValidas) throw new Error('Nenhuma linha válida no anexo ' + arquivo);
  if (nVelhas) avisos.push(nVelhas + ' linha(s) do anexo ' + arquivo + ' já tinham resposta mais nova no acumulado e ficaram como estavam.');

  const jaVisto = acumulado.arquivos.filter((a) => a.arquivo === arquivo && a.recebido_em === recebido).length > 0;
  if (!jaVisto) acumulado.arquivos.push({ arquivo: arquivo, recebido_em: recebido, resposta: nResp, contraproposta: nContra });
  acumulado.arquivos.sort((a, b) => (a.recebido_em < b.recebido_em ? -1 : a.recebido_em > b.recebido_em ? 1 : 0));
  if (!acumulado.atualizado_em || recebido > acumulado.atualizado_em) acumulado.atualizado_em = recebido;
  return { arquivo: arquivo, recebido_em: recebido, resposta: nResp, contraproposta: nContra, reprocessado: jaVisto };
}

const feitos = emails.slice().sort((a, b) => (txt(a.json.recebido_em) < txt(b.json.recebido_em) ? -1 : 1))
  .map((e) => processa(e.json, respPor[e.i] || [], contraPor[e.i] || []));
const ult = feitos[feitos.length - 1];

return [{ json: {
  acumulado: acumulado,
  resumo: { modo: 'email', arquivo: ult.arquivo, recebido_em: ult.recebido_em,
    resposta: feitos.reduce((s, f) => s + f.resposta, 0), contraproposta: feitos.reduce((s, f) => s + f.contraproposta, 0),
    anuncios: Object.keys(acumulado.r).length, reprocessado: feitos.every((f) => f.reprocessado), emails: feitos, avisos: avisos }
} }];
