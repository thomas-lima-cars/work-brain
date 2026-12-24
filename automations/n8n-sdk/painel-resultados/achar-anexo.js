/* Nó Code "Achar Anexo" (24/12): POST paineis/resultados-anexo { neg, id }. Entra a linha da Data Table "Resultados
   Cancelamentos" com esse neg; só sai o caminho de um anexo que está na linha (o pedido não escolhe o caminho). */
const txt = (x) => String(x === null || x === undefined ? '' : x).trim();
let pedido = $('Webhook Anexo').first().json.body;
if (typeof pedido === 'string') { try { pedido = JSON.parse(pedido); } catch (e) { pedido = null; } }
const neg = txt((pedido || {}).neg);
const id = txt((pedido || {}).id);
const r = $input.all().map((i) => i.json).find((x) => x && neg && txt(x.neg) === neg && txt(x.ativo) === 'sim');
let lista = [];
try { lista = JSON.parse(txt(r && r.anexos) || '[]'); } catch (e) { lista = []; }
const a = id ? lista.find((x) => x.id === id) : null;
if (!a) return [{ json: { achou: false, status: 404, mensagem: 'Anexo não encontrado nesta negociação.' } }];
return [{ json: { achou: true, mime: a.mime, nome: a.nome, arq: a.arq,
  caminho: ['Painel de Resultados', '_dados', 'cancelamentos', neg, a.arq].map((p) => encodeURIComponent(p)).join('/') } }];
