const txt = (x) => String(x === null || x === undefined ? '' : x).trim();
let pedido = $('Webhook Histórico').first().json.body;
if (typeof pedido === 'string') { try { pedido = JSON.parse(pedido); } catch (e) { pedido = null; } }
const neg = txt((pedido || {}).neg);
const itens = $input.all().map((i) => i.json)
  .filter((r) => r && neg && txt(r.neg) === neg)
  .sort((a, b) => txt(a.em) < txt(b.em) ? 1 : txt(a.em) > txt(b.em) ? -1 : Number(b.id) - Number(a.id))
  .map((r) => ({ em: txt(r.em), quem: txt(r.quem) || txt(r.usuario), acao: txt(r.acao), pg_antes: txt(r.pagamento_antes), pg: txt(r.pagamento),
    mc_antes: txt(r.motivo_antes), mc: txt(r.motivo), obs: txt(r.obs) }));
return [{ json: { corpo: JSON.stringify({ ok: true, neg: neg, itens: itens }) } }];
