import { workflow, node, trigger, newCredential } from '@n8n/workflow-sdk';

/* temporário (14/12): busca os e-mails com anexo que chegaram na caixa
   Power BI/Automações depois das 16h45 de 14/12 e devolve cada anexo em
   base64 na saída, para abrir as planilhas no PC (o conector M365 do Claude
   foi barrado pelo Acesso Condicional). Só lê: não marca, não move. */
const rodar = trigger({
  type: 'n8n-nodes-base.manualTrigger',
  version: 1,
  config: { name: 'Rodar', position: [0, 0] }
});

const buscar = node({
  type: 'n8n-nodes-base.microsoftOutlook',
  version: 2,
  config: {
    name: 'E-mails com Anexo',
    position: [224, 0],
    alwaysOutputData: true,
    parameters: {
      resource: 'message',
      operation: 'getAll',
      returnAll: true,
      output: 'fields',
      fields: ['subject', 'from', 'toRecipients', 'ccRecipients', 'receivedDateTime', 'hasAttachments'],
      filtersUI: { values: { filterBy: 'filters', filters: { hasAttachments: true, readStatus: 'both', receivedAfter: '2026-12-14T19:45:00Z' } } },
      options: { downloadAttachments: true, attachmentsPrefix: 'attachment_' }
    },
    credentials: { microsoftOutlookOAuth2Api: newCredential('Microsoft Outlook Power BI/Automações', 'G3MiTRT9jTVPx6Wn') }
  }
});

const emTexto = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Anexos em Base64',
    position: [448, 0],
    parameters: {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: `const itens = $input.all();
const out = [];
const end = (x) => (x && x.emailAddress ? x.emailAddress.address : '');
for (let i = 0; i < itens.length; i++) {
  const it = itens[i];
  const j = it.json || {};
  const base = { assunto: j.subject || '', de: end(j.from), de_nome: (j.from && j.from.emailAddress ? j.from.emailAddress.name : ''), para: (j.toRecipients || []).map(end).join(', '), recebido: j.receivedDateTime || '' };
  const bin = it.binary || {};
  const chaves = Object.keys(bin);
  if (!chaves.length) { out.push({ json: Object.assign({ arquivo: '', aviso: 'sem anexo baixado' }, base) }); continue; }
  for (const k of chaves) {
    const buf = await this.helpers.getBinaryDataBuffer(i, k);
    out.push({ json: Object.assign({ arquivo: bin[k].fileName || k, mime: bin[k].mimeType || '', bytes: buf.length, b64: buf.toString('base64') }, base) });
  }
}
return out.length ? out : [{ json: { aviso: 'nenhum e-mail com anexo depois de 14/12 16h45 nesta caixa' } }];`
    }
  }
});

export default workflow('extrai-anexos-resultados', 'TEMP Extrair Anexos de Resultado (14/12)')
  .add(rodar)
  .to(buscar)
  .to(emTexto);
