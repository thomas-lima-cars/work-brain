/* NÓ "Resposta" — Status de Pagamento Manual: o que o painel recebe depois de gravar ou apagar.
   Lê o Conferir Pedido (a Data Table devolve a linha gravada, ou nada quando não havia o que apagar). */
const p = $('Conferir Pedido').first().json;
return [{ json: { ok: true, placa: p.placa, status: p.status, obs: p.obs, quem: p.quem, em: p.alterado_em, removido: p.remover } }];
