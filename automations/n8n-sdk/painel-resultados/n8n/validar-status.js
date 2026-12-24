const PGS = ['Pago', 'Em confirmação', 'Aguardando pagamento'];
const txt = (x) => String(x === null || x === undefined ? '' : x).trim();
const eu = $('Conferir Acesso (Salvar)').first().json;
let pedido = $('Webhook Salvar').first().json.body;
if (typeof pedido === 'string') { try { pedido = JSON.parse(pedido); } catch (e) { pedido = null; } }
pedido = pedido && typeof pedido === 'object' ? pedido : {};
const atual = $input.all().map((i) => i.json).find((r) => r && txt(r.neg) === txt(pedido.neg)) || null;
function responder(status, mensagem) {
  return [{ json: { acao: 'responder', status: status, resposta: { ok: false, mensagem: mensagem } } }];
}
function agoraBr() {
  return new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 16).split('T').join(' ');
}
if (!eu.pode_gravar) return responder(403, 'Sua conta só lê esta página: nada foi gravado.');
const neg = txt(pedido.neg);
if (!/^[0-9]{1,12}$/.test(neg)) return responder(400, 'Negociação inválida.');
const placa = txt(pedido.placa).toUpperCase().split('').filter((c) => /[A-Z0-9]/.test(c)).join('').slice(0, 8);
const comitente = txt(pedido.comitente).slice(0, 80);
const pgBanco = txt(pedido.pg_banco);
const voltar = pedido.voltar === true || txt(pedido.voltar) === 'true';
const pagamento = voltar ? '' : txt(pedido.pagamento);
const obs = voltar ? '' : txt(pedido.obs);
if (pagamento && PGS.indexOf(pagamento) < 0) return responder(400, 'Pagamento fora da lista: ' + pagamento + '.');
if (obs.length > 200) return responder(400, 'A observação passa de 200 caracteres.');
const antes = { pagamento: atual ? txt(atual.pagamento) : '', obs: atual ? txt(atual.obs) : '' };
if (!pagamento && !antes.pagamento) return responder(400, 'Esta negociação já segue o banco: nada a gravar.');
if (pagamento === antes.pagamento && obs === antes.obs) return responder(400, 'Nada mudou: o que está na tela já está gravado.');
const em = agoraBr();
const quem = txt(eu.nome) || txt(eu.usuario);
const volta = !pagamento;
const gravar = { neg: neg, placa: placa, comitente: comitente, pagamento: pagamento, motivo: '', obs: volta ? '' : obs,
  quem: quem, usuario: txt(eu.usuario), alterado_em: em };
const historico = {
  neg: neg, placa: placa, comitente: comitente, acao: volta ? 'voltou ao banco' : (antes.pagamento ? 'alterou' : 'lançou'),
  pagamento_antes: antes.pagamento || (pgBanco ? 'banco: ' + pgBanco : 'banco'),
  pagamento: pagamento || (pgBanco ? 'banco: ' + pgBanco : 'banco'),
  motivo_antes: '', motivo: '',
  obs: gravar.obs, quem: quem, usuario: txt(eu.usuario), em: em
};
return [{ json: {
  acao: 'gravar', neg: neg, gravar: gravar, historico: historico,
  resposta: { ok: true, neg: neg, registro: volta ? null : { pg: pagamento, obs: gravar.obs, quem: quem, em: em } }
} }];
