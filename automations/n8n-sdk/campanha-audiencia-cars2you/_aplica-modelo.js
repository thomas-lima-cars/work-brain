/* Injeta o tema do brain e a marca Cars2You dentro de `montar-painel.js`.

       node automations/n8n-sdk/campanha-audiencia-cars2you/_aplica-modelo.js

   Entra:  design/tokens/tema.css (sem camada de produto: é a cara da Cars2You)
           design/marca/cars2you/logo-cars2you-preto.svg (extensa) e
           logo-c2y-preto.svg (curta, telefone) — inline, a cor de cada tema
           é CSS (#3A4552 no claro, branco no escuro, como as artes em uso)
   Sai:    os blocos TEMA e LOGOS de montar-painel.js, reescritos.

   O nó roda dentro do n8n, sem `fs`: folha e logos viajam como literal.
   Não edite os blocos à mão; prova-local.js compara o que está no nó com o
   que este injetor produziria hoje. */

const fs = require('fs');
const path = require('path');

const AQUI = __dirname;
const DESIGN = path.resolve(AQUI, '..', '..', '..', 'design');
const ALVO = path.join(AQUI, 'montar-painel.js');

const semCR = (s) => s.split(String.fromCharCode(13, 10)).join(String.fromCharCode(10));
const ler = (...p) => semCR(fs.readFileSync(path.join(DESIGN, ...p), 'utf8'));
const compacta = (css) => css.split(/\/\*[\s\S]*?\*\//).join('').split(/\s*\n\s*/).filter(Boolean).join('');

function recusa(txt, onde) {
  const achou = [];
  if (txt.indexOf(String.fromCharCode(92)) >= 0) achou.push('barra invertida');
  if (txt.indexOf("'") >= 0) achou.push('aspa simples');
  if (txt.indexOf('${') >= 0) achou.push('${');
  if (achou.length) { console.error('✗ %s contém %s — o nó viaja pro n8n como string.', onde, achou.join(' e ')); process.exit(1); }
}
function emLinhas(css, largura) {
  const partes = [];
  let atual = '';
  for (const t of css.split(/(?<=[;{}])/)) {
    if (atual.length + t.length > largura && atual) { partes.push(atual); atual = ''; }
    atual += t;
  }
  if (atual) partes.push(atual);
  return partes;
}

const css = compacta(ler('tokens', 'tema.css'));
recusa(css, 'tema.css');
const blocoTema = 'const CSS_TEMA = [\n' + emLinhas(css, 96).map((l) => "  '" + l + "'").join(',\n') + '\n].join(\'\');';

function logo(arquivo, tam, nFill, classe) {
  let s = ler('marca', 'cars2you', arquivo).split(String.fromCharCode(10)).join('');
  const contaFill = s.split(' fill="#3A4552"').length - 1;
  if (s.indexOf('<svg ') !== 0 || s.indexOf(tam) < 0 || contaFill !== nFill) {
    console.error('✗ %s mudou de forma: conferir o tamanho e a tinta antes de injetar', arquivo);
    process.exit(1);
  }
  s = s.replace(/ width="\d+" height="\d+"/, ' class="logo ' + classe + '" role="img" aria-label="Cars2You"')
    .split(' fill="#3A4552"').join('')
    .split('id="clip0"').join('id="c2y-recorte"').split('url(#clip0)').join('url(#c2y-recorte)');
  if (s.indexOf('fill=') >= 0 || s.indexOf('clip0') >= 0) { console.error('✗ %s: sobrou tinta ou recorte', arquivo); process.exit(1); }
  recusa(s, arquivo);
  return s;
}
const extensa = logo('logo-cars2you-preto.svg', 'viewBox="0 0 933 168"', 8, 'logo-extensa');
const curta = logo('logo-c2y-preto.svg', 'viewBox="0 0 990 454"', 3, 'logo-curta');
const blocoLogos = "const LOGO_EXTENSA = '" + extensa + "';\nconst LOGO_CURTA = '" + curta + "';";

function troca(fonte, marca, conteudo) {
  const ini = '/* ' + marca + ':INICIO */';
  const fim = '/* ' + marca + ':FIM */';
  const a = fonte.indexOf(ini);
  const b = fonte.indexOf(fim);
  if (a < 0 || b < a) { console.error('✗ marcadores de %s não encontrados', marca); process.exit(1); }
  return fonte.slice(0, a + ini.length) + '\n' + conteudo + '\n' + fonte.slice(b);
}

module.exports = { blocoTema, blocoLogos, alvo: ALVO };

if (require.main === module) {
  let fonte = semCR(fs.readFileSync(ALVO, 'utf8'));
  fonte = troca(fonte, 'TEMA', blocoTema);
  fonte = troca(fonte, 'LOGOS', blocoLogos);
  fs.writeFileSync(ALVO, fonte, 'utf8');
  console.log('✓ montar-painel.js: tema %d bytes · logos %d + %d bytes', css.length, extensa.length, curta.length);
}
