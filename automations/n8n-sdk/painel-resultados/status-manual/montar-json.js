/* ══════════════════════════════════════════════════════════════════════
   NÓ "Montar JSON" — Status de Pagamento Manual (16/12, teste)

   Entra:  $('Buscar Status')  as linhas da Data Table (placa, status, obs, quem, alterado_em).
           A tabela vazia chega como um item vazio (alwaysOutputData), que fica de fora.
   Sai:    UM item, a resposta do GET:
           { ok, lido_em, total, status: { PLACA: { st, em, obs, quem } } }
   ══════════════════════════════════════════════════════════════════════ */
const STATUS = ['Pago', 'Em confirmação', 'Aguardando pagamento', 'Cancelada'];
const txt = (x) => String(x === null || x === undefined ? '' : x).trim();
const status = {};
$('Buscar Status').all().map((i) => i.json).forEach((r) => {
  const pl = txt(r && r.placa).toUpperCase();
  const st = txt(r && r.status);
  if (!pl || STATUS.indexOf(st) < 0) return;
  status[pl] = { st: st, em: txt(r.alterado_em), obs: txt(r.obs), quem: txt(r.quem) };
});
const lido_em = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 16).split('T').join(' ');
return [{ json: { ok: true, lido_em: lido_em, total: Object.keys(status).length, status: status } }];
