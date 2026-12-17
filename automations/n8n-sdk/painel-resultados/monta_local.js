/* Monta o painel local a partir da coleta (dados-local.json), com os mesmos nós do n8n.

     python coleta_local.py && node monta_local.js     -> saida-local.html (fora do git)
     node monta_local.js n8n                           -> com os arquivos de n8n/
     node monta_local.js teste                         -> saida-teste-status.html (fora do git), apontando para o
                                                          servidor de teste do status manual (status-manual/servidor-teste.js)
     node monta_local.js real                          -> saida-real-status.html (fora do git), apontando para o webhook
                                                          do n8n (URL e LEITURA de ~/.status-pagamento-n8n.env)

   O status manual (nó Ler Status Manual) vem de status-manual/teste-dados.json quando existe. Sem o
   argumento teste, o endereço e a chave ficam como marcador e o cartão do status manual some. */
const fs = require('fs');
const path = require('path');
const { roda } = require('./_roda_no');
const { TESTE } = require('./status-manual/teste-config');

const modo = process.argv[2] || '';
const dir = modo === 'n8n' ? 'n8n/' : '';
const env = () => {
  const v = {};
  fs.readFileSync(path.join(require('os').homedir(), '.status-pagamento-n8n.env'), 'utf8').split(String.fromCharCode(10))
    .forEach((l) => { const i = l.indexOf('='); if (i > 0) v[l.slice(0, i).trim()] = l.slice(i + 1).trim(); });
  return v;
};
const troca = modo === 'teste' ? { __STATUS_URL__: TESTE.url, __STATUS_LEITURA__: TESTE.leitura }
  : modo === 'real' ? (() => { const v = env(); return { __STATUS_URL__: v.URL, __STATUS_LEITURA__: v.LEITURA }; })() : {};
const nos = JSON.parse(fs.readFileSync(path.join(__dirname, 'dados-local.json'), 'utf8'));
const arqManual = path.join(__dirname, 'status-manual', 'teste-dados.json');
nos['Ler Status Manual'] = (fs.existsSync(arqManual) ? JSON.parse(fs.readFileSync(arqManual, 'utf8')) : []).map((r) => ({ json: r }));
nos['Cruzar Resultados'] = roda(dir + 'cruzar-resultados.js', nos);
if (dir) nos['Peças do Tema'] = roda(dir + 'pecas-tema.js', nos);
const r = roda(dir + 'montar-painel.js', nos, [], troca)[0].json;
const saida = modo === 'teste' || modo === 'real' ? 'saida-' + modo + '-status.html' : 'saida-local' + (dir ? '-n8n' : '') + '.html';
fs.writeFileSync(path.join(__dirname, saida), r.html);
const k = r.resumo.kpi;
console.log(saida + ' · negociações com lance', r.resumo.negociacoes, '· HTML', (r.resumo.bytes_html / 1024).toFixed(0) + ' KB');
console.log(JSON.stringify(k));
console.log('funil', JSON.stringify(r.resumo.funil));
console.log('motivos', JSON.stringify(r.resumo.motivos));
console.log('faixas', JSON.stringify(r.resumo.faixas));
console.log('status manual', JSON.stringify(r.resumo.manual));
console.log('avisos', r.resumo.avisos.join(' | '));
