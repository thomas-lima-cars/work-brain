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
