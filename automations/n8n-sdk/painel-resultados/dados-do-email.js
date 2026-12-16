/* ══════════════════════════════════════════════════════════════════════
   NÓ "Dados do E-mail" — Painel de Resultados (todos os comitentes)

   Entra:  os e-mails do gatilho do Outlook (caixa Power BI/Automações), um
           item por e-mail, anexos baixados em binary.attachment_0, _1, ...
   Sai:    um item por ANEXO .xlsx:
           json   { arquivo, recebido_em ('aaaa-mm-dd hh:mm', Brasília), assunto, de, message_id, anexo }
           binary { data }   o .xlsx, que o Ler Contraproposta e o Ler Planilha leem
           Nenhum .xlsx = nada (o workflow para quieto).

   Todo .xlsx entra, com qualquer nome: o do Mercado Pago chega como "Evento
   Mercado Pago 10.12.26.xlsx" e o da VWFS como "Resultado_C2Y_1212.xlsx", e
   um e-mail da VWFS traz dois. Quem decide se a planilha é resultado é o
   Juntar Respostas, pelo cabeçalho; o que não for fica de fora com aviso.

   REMETENTES: se tiver algum endereço ou domínio, só e-mails deles entram
   (comparação por "termina com", sem maiúscula). Vazio aceita qualquer um.

   Os itens saem do mais velho para o mais novo; o Juntar Respostas casa as
   linhas com o anexo pelo pairedItem e aplica nessa ordem.
   ══════════════════════════════════════════════════════════════════════ */

const REMETENTES = [];
const FUSO_MIN = -180;

const txt = (x) => (x === null || x === undefined ? '' : String(x).trim());
const minus = (x) => txt(x).toLowerCase();
const endereco = (de) => {
  if (!de) return '';
  if (typeof de === 'string') return minus(de);
  const e = de.emailAddress || de;
  return minus(e.address);
};
const brasilia = (iso) => {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) throw new Error('E-mail sem data de recebimento legível: "' + iso + '"');
  return new Date(t + FUSO_MIN * 60000).toISOString().slice(0, 16).replace('T', ' ');
};

const saida = [];
$input.all().forEach((it) => {
  const m = it.json || {};
  const de = endereco(m.from || m.sender);
  if (REMETENTES.length && !REMETENTES.some((r) => de.slice(-r.length) === minus(r))) return;
  const bin = it.binary || {};
  const anexos = Object.keys(bin).filter((k) => minus(bin[k].fileName).slice(-5) === '.xlsx').sort();
  if (!anexos.length) return;
  const recebido = brasilia(m.receivedDateTime);
  anexos.forEach((k, j) => {
    saida.push({
      json: { arquivo: txt(bin[k].fileName), recebido_em: recebido, assunto: txt(m.subject), de: de, message_id: txt(m.id), anexo: j },
      binary: { data: bin[k] }
    });
  });
});
saida.sort((a, b) => (a.json.recebido_em < b.json.recebido_em ? -1 : a.json.recebido_em > b.json.recebido_em ? 1 : a.json.anexo - b.json.anexo));
return saida;
