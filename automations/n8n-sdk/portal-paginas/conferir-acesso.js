/* Nó Code "Conferir Acesso" — o login de toda página servida pelo n8n (opção B, decisão de 17/12).

   Entra: as linhas da Data Table "Acesso Paineis" (nó anterior, uma por usuário) e o cabeçalho Authorization do
   webhook (lido pelo nome do nó, __WEBHOOK__). Sai: UM item
   { liberado, status (200/401/403), mensagem, usuario, nome, pode_gravar, pode_trocar_consultor, consultor }.

   Regras: sem Basic → 401 · usuário inexistente, inativo ou senha errada → 401, com a MESMA mensagem (não diz qual
   falhou) · página fora de `paginas` (aceita "*") → 403. senha_hash = sha256(SAL + usuario + ':' + senha), com o
   usuário em minúsculas. O SAL não mora no repositório: o monta_wf.js troca __SAL__ só no arquivo de envio.

   Gerado pelo monta_wf.js da pasta carteira-clientes a partir de portal-paginas/conferir-acesso.js. Não editar no n8n. */
const PAGINA = '__PAGINA__';
const SAL = '__SAL__';
/*__SHA256__*/
const txt = (x) => String(x === null || x === undefined ? '' : x).trim();
const sim = (x) => txt(x).toLowerCase() === 'sim';
function base64Texto(b64) {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const limpo = txt(b64).replace(/=+$/, '');
  let bits = 0, n = 0, bin = '';
  for (let i = 0; i < limpo.length; i++) {
    const v = A.indexOf(limpo.charAt(i));
    if (v < 0) return null;
    bits = (bits << 6) | v; n += 6;
    if (n >= 8) { n -= 8; bin += String.fromCharCode((bits >>> n) & 0xff); }
  }
  try { return decodeURIComponent(escape(bin)); } catch (e) { return bin; }
}
function igual(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
const NEGADO = { liberado: false, status: 401, mensagem: 'Acesso negado: usuário ou senha incorretos.' };
function conferir(cabecalhos, linhas) {
  const h = cabecalhos || {};
  const auth = txt(h.authorization || h.Authorization);
  if (auth.slice(0, 6).toLowerCase() !== 'basic ') return NEGADO;
  const par = base64Texto(auth.slice(6));
  if (par === null || par.indexOf(':') < 0) return NEGADO;
  const usuario = txt(par.slice(0, par.indexOf(':'))).toLowerCase();
  const senha = par.slice(par.indexOf(':') + 1);
  const u = (linhas || []).find((l) => l && txt(l.usuario).toLowerCase() === usuario);
  const hash = sha256(SAL + usuario + ':' + senha);
  if (!u || !sim(u.ativo) || !igual(hash, txt(u.senha_hash).toLowerCase())) return NEGADO;
  const paginas = txt(u.paginas).split(',').map((p) => p.trim().toLowerCase()).filter(Boolean);
  if (paginas.indexOf('*') < 0 && paginas.indexOf(PAGINA) < 0) {
    return { liberado: false, status: 403, mensagem: 'Sem acesso a esta página.' };
  }
  return {
    liberado: true, status: 200, mensagem: 'ok', usuario: usuario, nome: txt(u.nome) || usuario,
    pode_gravar: sim(u.pode_gravar), pode_trocar_consultor: sim(u.pode_trocar_consultor), consultor: txt(u.consultor)
  };
}
/*__FIM_FUNCOES__*/
const cab = $('__WEBHOOK__').first().json.headers;
const linhas = $input.all().map((i) => i.json);
return [{ json: conferir(cab, linhas) }];
