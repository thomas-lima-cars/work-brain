/* ══════════════════════════════════════════════════════════════════════
   NÓ "Acumulado em Arquivo" — Painel de Resultados (todos os comitentes)

   O acumulado das respostas vira o JSON que o Gravar Acumulado sobe ao
   SharePoint (Painel de Resultados/_dados/acumulado-resultados.json). É a memória do
   painel: cada e-mail traz um evento, e o painel mostra todos.

   Só no modo e-mail. Na agenda (de hora em hora, sem e-mail) devolve nada e o
   ramo para: duas execuções ao mesmo tempo (um e-mail chegando durante a
   agenda) não podem gravar uma por cima da outra com o acumulado velho.

   Ramo próprio, acima do ramo do painel: grava ANTES de montar o painel, para
   a resposta não se perder se o painel quebrar (o gatilho não traz o e-mail
   de novo).
   ══════════════════════════════════════════════════════════════════════ */

const PASTA = 'Painel de Resultados/_dados';
const NOME = 'acumulado-resultados.json';

const j = $('Juntar Respostas').first().json;
if (!j.resumo || j.resumo.modo !== 'email') return [];
const ac = j.acumulado;
if (!ac || !ac.r || !Object.keys(ac.r).length) throw new Error('Acumulado em Arquivo: acumulado vazio no modo e-mail');

const texto = JSON.stringify(ac);
const b64 = Buffer.from(texto, 'utf8').toString('base64');
if (Buffer.from(b64, 'base64').toString('utf8') !== texto) throw new Error('Acumulado em Arquivo: o base64 não voltou igual');
const caminho = PASTA.split('/').concat([NOME]).map((p) => encodeURIComponent(p)).join('/');

return [{
  json: { caminho: caminho, anuncios: Object.keys(ac.r).length, arquivos: ac.arquivos.length, bytes: Buffer.byteLength(texto) },
  binary: { data: { data: b64, mimeType: 'application/json', fileName: NOME, fileExtension: 'json' } }
}];
