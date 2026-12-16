/* ══════════════════════════════════════════════════════════════════════
   NÓ "Dados do E-mail" — Painel de Resultados (LM)

   Entra:  os e-mails do gatilho do Outlook (caixa Power BI/Automações), um
           item por e-mail, anexos baixados em binary.attachment_0, _1, ...
   Sai:    um item por e-mail com o anexo da resposta:
           json   { arquivo, recebido_em ('aaaa-mm-dd hh:mm', Brasília), assunto, de, message_id }
           binary { data }   o .xlsx, que o Ler Contraproposta e o Ler Resposta leem
           Nenhum e-mail com o anexo = nada (o workflow para quieto).

   O anexo da resposta: .xlsx com "resultado" no nome ("Resultado cars2you
   09-12.xlsx"). Mais de um no mesmo e-mail: o primeiro, com aviso. A caixa
   recebe outras coisas, então e-mail sem esse anexo não é erro, é ruído.

   REMETENTES: se tiver algum endereço ou domínio, só e-mails deles entram
   (comparação por "termina com", sem maiúscula). Vazio aceita qualquer um.

   Os itens saem do mais velho para o mais novo; o Juntar Respostas casa as
   linhas com o e-mail pelo pairedItem e aplica nessa ordem.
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
  const anexos = Object.keys(bin).filter((k) => {
    const nome = minus(bin[k].fileName);
    return nome.slice(-5) === '.xlsx' && nome.indexOf('resultado') >= 0;
  }).sort();
  if (!anexos.length) return;
  saida.push({
    json: {
      arquivo: txt(bin[anexos[0]].fileName), recebido_em: brasilia(m.receivedDateTime), assunto: txt(m.subject), de: de,
      message_id: txt(m.id), outros_anexos: anexos.length - 1
    },
    binary: { data: bin[anexos[0]] }
  });
});
saida.sort((a, b) => (a.json.recebido_em < b.json.recebido_em ? -1 : a.json.recebido_em > b.json.recebido_em ? 1 : 0));
return saida;
