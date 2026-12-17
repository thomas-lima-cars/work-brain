/* ══════════════════════════════════════════════════════════════════════
   NÓ "Conferir Pedido" — Status de Pagamento Manual (16/12, teste)

   Entra:  o POST do Painel de Resultados, form-urlencoded (pedido "simples" do navegador, sem
           preflight de CORS): chave, placa, status, obs, quem. A chave já foi conferida no
           onlyRunIf do webhook: pedido sem ela nem cria execução.
   Sai:    UM item { placa, status, obs, quem, alterado_em, remover }

   Falha alto em placa, status ou nome fora do formato. O painel confere antes de enviar, então
   só chega aqui errado o pedido feito à mão. Sem regex, sem barra invertida, sem crase: o texto
   vai por extenso dentro do .wf.ts.
   ══════════════════════════════════════════════════════════════════════ */
const STATUS = ['Pago', 'Em confirmação', 'Aguardando pagamento', 'Cancelada'];
const VOLTA = 'Voltar ao banco';
const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const DIG = '0123456789';
const txt = (x) => String(x === null || x === undefined ? '' : x).trim();
const so = (s, ok) => s.split('').filter((c) => ok.indexOf(c) >= 0).join('');

const b = $input.first().json.body || {};
const placa = so(txt(b.placa).toUpperCase(), LETRAS + DIG);
/* ABC1234 (antiga) ou ABC1D23 (Mercosul): três letras, um dígito, letra ou dígito, dois dígitos */
const formato = placa.length === 7 && [0, 1, 2].every((i) => LETRAS.indexOf(placa.charAt(i)) >= 0) &&
  DIG.indexOf(placa.charAt(3)) >= 0 && [5, 6].every((i) => DIG.indexOf(placa.charAt(i)) >= 0);
if (!formato) throw new Error('placa fora do formato: ' + txt(b.placa).slice(0, 12));

const status = txt(b.status);
const remover = status === VOLTA;
if (!remover && STATUS.indexOf(status) < 0) throw new Error('status desconhecido: ' + status.slice(0, 40));

const quem = txt(b.quem).slice(0, 60);
if (quem.length < 2) throw new Error('falta o nome de quem alterou');
const obs = txt(b.obs).slice(0, 200);

/* hora de Brasília (sem horário de verão desde 2019), no formato do painel */
const alterado_em = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 16).split('T').join(' ');

return [{ json: { placa: placa, status: remover ? '' : status, obs: obs, quem: quem, alterado_em: alterado_em, remover: remover } }];
