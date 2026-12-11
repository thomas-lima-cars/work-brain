// Monta o HTML: dados-brutos.json + eventos-especiais.json + dashboard.template.html
// + design/tokens/tema.css e tema-c6.css + logos do C6 Auto (tudo embutido: zero rede)
//   node monta-dashboard.js                       -> dashboard-c6-eventos.html
//   node monta-dashboard.js dados-ficticios.json _previa-ficticia.html   (so para ver o layout)
const fs = require('fs'), path = require('path');
const dir = __dirname;
const design = path.resolve(dir, '..', '..', 'design');
const dadosArq = process.argv[2] || 'dados-brutos.json';
const saida = process.argv[3] || 'dashboard-c6-eventos.html';
const dados = JSON.parse(fs.readFileSync(path.join(dir, dadosArq), 'utf8'));
const esp = JSON.parse(fs.readFileSync(path.join(dir, 'eventos-especiais.json'), 'utf8'));
dados.especiais = esp.eventos;
let tpl = fs.readFileSync(path.join(dir, 'dashboard.template.html'), 'utf8');
const ler = (...p) => fs.readFileSync(path.join(design, ...p), 'utf8');
const uri = arq => 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(design, 'marca', 'c6-auto', arq)).toString('base64');
const css = ler('tokens', 'tema.css') + '\n' + ler('tokens', 'tema-c6.css');
for (const m of ['/*__CSS__*/', '/*DADOS*/', '__LOGO_CLARO__', '__LOGO_ESCURO__'])
  if (!tpl.includes(m)) throw new Error('marcador ausente no template: ' + m);
const json = JSON.stringify(dados).replace(/</g, '\\u003c');   // nome de loja com "</script>" nao quebra a pagina
const html = tpl
  .replace('/*__CSS__*/', () => css)
  .replace('/*DADOS*/', () => 'window.DADOS=' + json + ';')
  .replace('__LOGO_CLARO__', () => uri('logo-c6-auto-preto.svg'))
  .replace('__LOGO_ESCURO__', () => uri('logo-c6-auto-branco.svg'));
if (/https?:\/\/(?!www\.w3\.org)/.test(html.replace(/window\.DADOS=.*?;\n/s, ''))) console.warn('ATENCAO: ha URL externa no HTML (quebra o offline)');
fs.writeFileSync(path.join(dir, saida), html);
console.log(saida, (html.length / 1024).toFixed(0) + ' KB;', dados.usuarios.length, 'clientes,', dados.especiais.length, 'campanhas');
