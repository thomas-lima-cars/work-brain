/* Nó Code "Guardar Dados" — o fim da rodada de hora em hora (22/12). O painel deixou de ser um HTML no SharePoint:
   a página é servida pelo n8n (GET paineis/resultados) e monta na hora com estes dados e o status manual da
   Data Table. Aqui o resultado do Cruzar Resultados vira um JSON em Painel de Resultados/_dados/, que o nó
   Subir Dados grava no SharePoint e a página lê (Ler Dados Guardados). */
const ARQ = 'painel-resultados-dados.json';
const dados = $('Cruzar Resultados').first().json.dados;
if (!dados || !Array.isArray(dados.linhas) || !Array.isArray(dados.eventos)) throw new Error('Guardar Dados: o Cruzar Resultados não trouxe as linhas');
const texto = JSON.stringify({ dados: dados });
const caminho = ['Painel de Resultados', '_dados', ARQ].map((p) => encodeURIComponent(p)).join('/');
return [{
  json: { caminho: caminho, bytes: Buffer.byteLength(texto, 'utf8'), agora: dados.agora, linhas: dados.linhas.length },
  binary: { data: { data: Buffer.from(texto, 'utf8').toString('base64'), mimeType: 'application/json', fileName: ARQ, fileExtension: 'json' } }
}];
