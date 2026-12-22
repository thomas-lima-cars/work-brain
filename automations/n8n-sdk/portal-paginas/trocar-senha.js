/* Nó Code "Validar Senha" — a troca da senha da própria conta, para toda página servida pelo n8n (opção B).
   Pedido do Thomas em 21/12/2026; primeira página que usa: Carteira de Clientes (POST paineis/carteira-senha).

   Entra: o resultado do Conferir Acesso (__CONFERIR__: a conta já entrou com a senha atual no cabeçalho), as contas
   da Data Table "Acesso Paineis" (__USUARIOS__) e o pedido (__WEBHOOK__ → body { atual, nova, confirma }).
   Sai: UM item
     acao = 'gravar'    → usuario, gravar: { senha_hash }, resposta (a de sucesso)
     acao = 'responder' → status 400 e resposta { ok: false, mensagem }

   Regras: vale para toda conta ativa, mesmo a que só lê; a senha atual digitada confere com a da tabela (além do
   cabeçalho, para quem achar o navegador aberto não trocar a senha de outra pessoa); a nova tem de 8 a 64 caracteres,
   letra e número, não contém o usuário, não começa nem termina com espaço, é diferente da atual e igual à confirmação.
   senha_hash = sha256(SAL + usuario + ':' + nova), como no gera-conta.js. O SAL só entra no arquivo de envio. */
const SAL = '__SAL__';
/*__SHA256__*/
const txt = (x) => String(x === null || x === undefined ? '' : x).trim();
function igual(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
const eu = $('__CONFERIR__').first().json;
const usuarios = $('__USUARIOS__').all().map((i) => i.json);
let pedido = $('__WEBHOOK__').first().json.body;
if (typeof pedido === 'string') { try { pedido = JSON.parse(pedido); } catch (e) { pedido = null; } }
pedido = pedido && typeof pedido === 'object' ? pedido : {};

function responder(mensagem) {
  return [{ json: { acao: 'responder', status: 400, resposta: { ok: false, mensagem: mensagem } } }];
}
const texto = (x) => (typeof x === 'string' ? x : '');

function validar() {
  const usuario = txt(eu.usuario).toLowerCase();
  const u = usuarios.find((l) => l && txt(l.usuario).toLowerCase() === usuario);
  if (!usuario || !u) return responder('Conta não encontrada.');
  const atual = texto(pedido.atual);
  const nova = texto(pedido.nova);
  const confirma = texto(pedido.confirma);
  if (!atual || !igual(sha256(SAL + usuario + ':' + atual), txt(u.senha_hash).toLowerCase())) return responder('A senha atual não confere.');
  if (nova.length < 8) return responder('A senha nova precisa ter pelo menos 8 caracteres.');
  if (nova.length > 64) return responder('A senha nova pode ter no máximo 64 caracteres.');
  if (/[\u0000-\u001f\u007f]/.test(nova)) return responder('A senha nova tem um caractere inválido.');
  if (nova !== nova.trim()) return responder('A senha nova não pode começar nem terminar com espaço.');
  if (!/[A-Za-zÀ-ÿ]/.test(nova) || !/[0-9]/.test(nova)) return responder('A senha nova precisa ter letras e números.');
  if (nova.toLowerCase().indexOf(usuario) >= 0) return responder('A senha nova não pode conter o seu usuário.');
  if (nova === atual) return responder('A senha nova precisa ser diferente da atual.');
  if (nova !== confirma) return responder('A confirmação não é igual à senha nova.');
  return [{ json: {
    acao: 'gravar', usuario: usuario, gravar: { senha_hash: sha256(SAL + usuario + ':' + nova) },
    resposta: { ok: true, mensagem: 'Senha trocada. Na próxima vez, entre com a senha nova.' }
  } }];
}
return validar();
