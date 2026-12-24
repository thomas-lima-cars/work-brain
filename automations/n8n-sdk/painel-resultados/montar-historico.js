/* Nó Code "Montar Histórico" (24/12): as edições manuais de UMA negociação (POST paineis/resultados-historico { neg }).
   Entra: as linhas da Data Table "Resultados Historico" com esse neg. Sai: UM item { corpo } com { ok, neg, itens }, da
   edição mais nova para a mais antiga. */
const txt = (x) => String(x === null || x === undefined ? '' : x).trim();
let pedido = $('Webhook Histórico').first().json.body;
if (typeof pedido === 'string') { try { pedido = JSON.parse(pedido); } catch (e) { pedido = null; } }
const neg = txt((pedido || {}).neg);
const itens = $input.all().map((i) => i.json)
  .filter((r) => r && neg && txt(r.neg) === neg)
  /* `em` vai até o minuto: no mesmo minuto, vale a ordem em que foi gravado (id) */
  .sort((a, b) => txt(a.em) < txt(b.em) ? 1 : txt(a.em) > txt(b.em) ? -1 : Number(b.id) - Number(a.id))
  .map((r) => ({ em: txt(r.em), quem: txt(r.quem) || txt(r.usuario), acao: txt(r.acao), pg_antes: txt(r.pagamento_antes), pg: txt(r.pagamento),
    mc_antes: txt(r.motivo_antes), mc: txt(r.motivo), obs: txt(r.obs) }));
return [{ json: { corpo: JSON.stringify({ ok: true, neg: neg, itens: itens }) } }];
