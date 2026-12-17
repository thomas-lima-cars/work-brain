/* Nó Code "Normalizar" do workflow Importar Carteira (Parte 3 do PLANO).

   Entra (pelo nome dos nós):
     Ler Todos       linhas da aba "Todos os Clientes" (lida como texto): a BASE. Uma loja por CNPJ, com o consultor.
     Abas            um item por aba de consultor ({ aba })
     Ler Abas        as linhas das abas de consultor (dados crus: data vem como número do Excel)
     Ler Existentes  o que já está na Data Table "Carteira Clientes" (vazio na 1ª importação)
   Sai: uma linha por loja com todas as colunas da tabela, mais `_acao` = inserir | atualizar.

   Regras (PLANO, D6 e D10): chave = CNPJ com 14 dígitos (sem CNPJ válido: SEM-CNPJ-<n>); consultor = o da aba
   "Todos os Clientes"; os dados de contato e as métricas vêm da aba do consultor (casada pelo CNPJ); nenhum texto se
   perde: lista fechada só junta grafias do MESMO valor, o resto fica como veio. Linha já editada no painel
   (versao > 1) mantém os 13 campos e o consultor; só os de leitura são atualizados. */
/*__CAMPOS__*/
const txt = (x) => String(x === null || x === undefined ? '' : x).trim();
const DE = 'aaaaaaaceeeeiiiinoooooouuuuy';
const PA = 'àáâãäåāçèéêëìíîïñòóôõöøùúûüý';
const chave = (s) => txt(s).toLowerCase().split('').map((c) => { const p = PA.indexOf(c); return p >= 0 ? DE.charAt(p) : c; }).join('').replace(/[^a-z0-9]/g, '');
const agoraBr = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 16).replace('T', ' ');

function soDigitos(v) { return txt(v).replace(/[^0-9]/g, ''); }
function cnpjDe(v) {
  if (typeof v === 'number') v = Math.round(v).toString();
  const d = soDigitos(v);
  if (!d) return '';
  if (d.length < 14 && d.length >= 11) return ('00000000000000' + d).slice(-14);
  return d.length === 14 ? d : '';
}
function dataDe(v) {
  if (v === null || v === undefined || v === '') return '';
  if (typeof v === 'number' && v > 20000 && v < 80000) {
    return new Date(Math.round((v - 25569) * 86400000)).toISOString().slice(0, 10);
  }
  const s = txt(v);
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return m[1] + '-' + m[2] + '-' + m[3];
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  if (/^\d+(\.\d+)?$/.test(s) && Number(s) > 20000 && Number(s) < 80000) return dataDe(Number(s));
  return s;
}
function numDe(v) {
  if (typeof v === 'number') return String(Math.round(v * 10000) / 10000);
  return txt(v);
}
function listaDe(col, v) {
  const s = txt(v);
  const lista = LISTAS[col];
  if (!s || !lista) return s;
  const k = chave(s);
  const achou = lista.find((o) => chave(o) === k);
  if (achou) return achou;
  const ap = (APELIDOS[col] || {})[k];
  return ap || s;
}

/* cabeçalho da planilha → campo */
const PORCAB = {};
CAMPOS.forEach((c) => (c.planilha || []).forEach((p) => { PORCAB[chave(p)] = c; }));
function lerLinha(l) {
  const r = {};
  Object.keys(l || {}).forEach((h) => {
    const c = PORCAB[chave(h)];
    if (!c) return;
    const v = l[h];
    if (c.col === 'cnpj') r.cnpj = cnpjDe(v);
    else if (c.data) r[c.col] = dataDe(v);
    else if (c.num) r[c.col] = numDe(v);
    else if (c.lista && c.lista !== 'consultores') r[c.col] = listaDe(c.lista, v);
    else r[c.col] = txt(v);
  });
  return r;
}

const EDIT = CAMPOS.filter((c) => c.edit).map((c) => c.col);
const COLS = CAMPOS.map((c) => c.col);
const vazio = () => { const r = {}; COLS.forEach((c) => { r[c] = c === 'versao' ? 1 : ''; }); return r; };

/* ── base: Todos os Clientes ── */
const todos = $('Ler Todos').all().map((i) => i.json).filter((l) => l && l.error === undefined);
if (todos.length < 500) throw new Error('Normalizar: só ' + todos.length + ' linhas em "Todos os Clientes" (piso 500).');

/* ── abas: casadas pelo CNPJ; a aba de cada linha vem do pairedItem quando o n8n entrega ── */
const abas = $('Abas').all().map((i) => txt(i.json.aba));
const porCnpjAba = {};
let linhasAba = 0, abaSemCnpj = 0;
$('Ler Abas').all().forEach((it) => {
  const l = it.json;
  if (!l || l.error !== undefined) return;
  const r = lerLinha(l);
  const pi = it.pairedItem;
  const idx = pi && typeof pi === 'object' ? (Array.isArray(pi) ? pi[0] && pi[0].item : pi.item) : undefined;
  r.aba_origem = idx !== undefined && abas[idx] !== undefined ? abas[idx] : '';
  r.carteira = Object.keys(l).some((h) => chave(h) === 'compracaminhao') ? 'pesados' : 'leves';
  if (!r.razao_social && !r.cnpj) return;
  linhasAba++;
  if (!r.cnpj) { abaSemCnpj++; return; }
  if (!porCnpjAba[r.cnpj]) porCnpjAba[r.cnpj] = r;
});

/* ── existentes ── */
const existentes = {};
$('Ler Existentes').all().forEach((i) => { const r = i.json; if (r && r.cnpj) existentes[txt(r.cnpj)] = r; });

const saida = [];
const vistos = {};
let semCnpj = 0, repetidos = 0;
const agora = agoraBr();
todos.forEach((l) => {
  const base = lerLinha(l);
  let cnpj = base.cnpj;
  if (!cnpj) { semCnpj++; cnpj = 'SEM-CNPJ-' + semCnpj; }
  if (vistos[cnpj]) { repetidos++; return; }
  vistos[cnpj] = true;
  const r = vazio();
  const aba = porCnpjAba[cnpj] || {};
  Object.keys(aba).forEach((k) => { if (aba[k] !== '' && aba[k] !== undefined) r[k] = aba[k]; });
  /* da aba "Todos": identificação, consultor e o que a aba do consultor não tem */
  ['razao_social', 'uf', 'cidade', 'telefone', 'segmento', 'temperatura', 'prioridade', 'observacao'].forEach((k) => {
    if (base[k] && !r[k]) r[k] = base[k];
  });
  if (base.razao_social) r.razao_social = base.razao_social;
  r.cnpj = cnpj;
  r.consultor = base.consultor || r.aba_origem || SEM_CONSULTOR;
  if (!r.aba_origem && aba.cnpj) r.aba_origem = r.consultor;
  if (!aba.cnpj) r.carteira = r.carteira || '';
  r.importado_em = agora;
  const ex = existentes[cnpj];
  if (ex) {
    const v = Number(ex.versao) || 1;
    if (v > 1) {
      EDIT.forEach((k) => { r[k] = txt(ex[k]); });
      r.alterado_em = txt(ex.alterado_em);
      r.alterado_por = txt(ex.alterado_por);
    }
    r.versao = v;
    r._acao = 'atualizar';
  } else {
    r._acao = 'inserir';
  }
  saida.push(r);
});

/* o resumo vai no 1º item, para o nó Relatório */
const fora = {};
EDIT.forEach((k) => {
  const c = CAMPOS.find((x) => x.col === k);
  if (!c.lista || c.lista === 'consultores') return;
  const n = {};
  saida.forEach((r) => { if (r[k] && LISTAS[c.lista].indexOf(r[k]) < 0) n[r[k]] = (n[r[k]] || 0) + 1; });
  fora[k] = n;
});
const porConsultor = {};
saida.forEach((r) => { porConsultor[r.consultor] = (porConsultor[r.consultor] || 0) + 1; });
if (saida.length) {
  saida[0]._resumo = {
    linhas_todos: todos.length, lojas: saida.length, abas: abas, linhas_abas: linhasAba,
    linhas_aba_sem_cnpj: abaSemCnpj, todos_sem_cnpj: semCnpj, cnpj_repetido: repetidos,
    com_dados_da_aba: saida.filter((r) => porCnpjAba[r.cnpj]).length,
    inserir: saida.filter((r) => r._acao === 'inserir').length,
    atualizar: saida.filter((r) => r._acao === 'atualizar').length,
    editadas_preservadas: saida.filter((r) => Number(r.versao) > 1).length,
    por_consultor: porConsultor, fora_da_lista: fora
  };
}
return saida.map((r) => ({ json: r }));
