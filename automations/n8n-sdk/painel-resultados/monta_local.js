/* Monta o painel local a partir da coleta (dados-local.json), com os mesmos nós do n8n.

     python coleta_local.py && node monta_local.js     -> saida-local.html (fora do git)
     node monta_local.js n8n                           -> com os arquivos de n8n/ (Peças do Tema e do Navegador)

   O status manual (nó Ler Status Manual) vem de dados/teste-status.json, o que o servidor de teste
   (servidor-teste.js) gravou, quando existe. Para ver a página com login, janela e senha, use o
   servidor de teste; este arquivo só confere os números. */
const fs = require('fs');
const path = require('path');
const { roda } = require('./_roda_no');

const dir = process.argv[2] === 'n8n' ? 'n8n/' : '';
const nos = JSON.parse(fs.readFileSync(path.join(__dirname, 'dados-local.json'), 'utf8'));
const arqManual = path.join(__dirname, 'dados', 'teste-status.json');
nos['Ler Status Manual'] = (fs.existsSync(arqManual) ? JSON.parse(fs.readFileSync(arqManual, 'utf8')) : []).map((r) => ({ json: r }));
nos['Cruzar Resultados'] = roda(dir + 'cruzar-resultados.js', nos);
if (dir) {
  nos['Peças do Tema'] = roda(dir + 'pecas-tema.js', nos);
  nos['Peças do Navegador'] = roda(dir + 'pecas-navegador.js', nos);
}
const r = roda(dir + 'montar-painel.js', nos, [])[0].json;
const saida = 'saida-local' + (dir ? '-n8n' : '') + '.html';
fs.writeFileSync(path.join(__dirname, saida), r.html);
const k = r.resumo.kpi;
console.log(saida + ' · negociações com lance', r.resumo.negociacoes, '· HTML', (r.resumo.bytes_html / 1024).toFixed(0) + ' KB');
console.log(JSON.stringify(k));
console.log('funil', JSON.stringify(r.resumo.funil));
console.log('motivos', JSON.stringify(r.resumo.motivos));
console.log('faixas', JSON.stringify(r.resumo.faixas));
console.log('manual', JSON.stringify(r.resumo.manual));
