/* Nó Code "Montar Histórico" do workflow Carteira Clientes (23/12): a timeline de UMA loja (POST paineis/carteira-historico
   { cnpj }). Entra: as linhas da Data Table "Carteira Historico" com esse CNPJ. Sai: UM item { corpo } com
   { ok, cnpj, itens: [{ em, quem, campo, antes, depois }] }, da alteração mais nova para a mais antiga. */
/*__BASICO__*/
const cnpj = txt(($('__WEBHOOK__').first().json.body || {}).cnpj);
const itens = $input.all().map((i) => i.json)
  .filter((r) => r && cnpj && txt(r.cnpj) === cnpj)
  /* `em` vai até o minuto: no mesmo minuto, vale a ordem em que foi gravado (id) */
  .sort((a, b) => txt(a.em) < txt(b.em) ? 1 : txt(a.em) > txt(b.em) ? -1 : Number(b.id) - Number(a.id))
  .map((r) => ({ em: txt(r.em), quem: txt(r.quem), campo: txt(r.campo), antes: txt(r.antes), depois: txt(r.depois) }));
return [{ json: { corpo: JSON.stringify({ ok: true, cnpj: cnpj, itens: itens }) } }];
