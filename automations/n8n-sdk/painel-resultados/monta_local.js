/* Monta o painel local a partir da coleta (dados-local.json), com os mesmos nós do n8n.

     python coleta_local.py && node monta_local.js     -> saida-local.html (fora do git)
     node monta_local.js n8n                           -> com os arquivos de n8n/ */
const fs = require('fs');
const path = require('path');
const { roda } = require('./_roda_no');

const dir = process.argv[2] === 'n8n' ? 'n8n/' : '';
const nos = JSON.parse(fs.readFileSync(path.join(__dirname, 'dados-local.json'), 'utf8'));
nos['Cruzar Resultados'] = roda(dir + 'cruzar-resultados.js', nos);
if (dir) nos['Peças do Tema'] = roda(dir + 'pecas-tema.js', nos);
const r = roda(dir + 'montar-painel.js', nos)[0].json;
fs.writeFileSync(path.join(__dirname, 'saida-local' + (dir ? '-n8n' : '') + '.html'), r.html);
const k = r.resumo.kpi;
console.log('negociações com lance', r.resumo.negociacoes, '· HTML', (r.resumo.bytes_html / 1024).toFixed(0) + ' KB');
console.log(JSON.stringify(k));
console.log('funil', JSON.stringify(r.resumo.funil));
console.log('motivos', JSON.stringify(r.resumo.motivos));
console.log('faixas', JSON.stringify(r.resumo.faixas));
console.log('avisos', r.resumo.avisos.join(' | '));
