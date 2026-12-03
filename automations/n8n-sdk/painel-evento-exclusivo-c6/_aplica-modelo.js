/* Injeta o tema do brain e as marcas (C6 Auto e Cars2You) dentro de `montar-painel.js`.

       node automations/n8n-sdk/painel-evento-exclusivo-c6/_aplica-modelo.js

   Entra:  design/tokens/tema.css + design/tokens/tema-c6.css (nessa ordem)
           design/marca/c6-auto/logo-c6-auto-preto.svg (09/11; inline, o escuro é CSS)
           design/marca/cars2you/logo-cars2you-preto.svg (02/12; inline, as duas cores são CSS)
   Sai:    os blocos TEMA e LOGOS de montar-painel.js, reescritos.

   O nó roda dentro do n8n, sem `fs` nem pasta do repo: folha e logos viajam
   como literal. Cópia desatualiza calada, então `prova-local.js` compara o
   que está no nó com o que este injetor produziria hoje, e reprova se
   divergir. Não edite os blocos à mão. */

const fs = require('fs');
const path = require('path');

const AQUI = __dirname;
const DESIGN = path.resolve(AQUI, '..', '..', '..', 'design');
const ALVO = path.join(AQUI, 'montar-painel.js');

const compacta = (css) => css
  .split(/\/\*[\s\S]*?\*\//).join('')
  .split(/\s*\n\s*/).filter(Boolean).join('');

function recusa(txt, onde) {
  const achou = [];
  if (txt.indexOf(String.fromCharCode(92)) >= 0) achou.push('barra invertida');
  if (txt.indexOf("'") >= 0) achou.push('aspa simples');
  if (txt.indexOf('${') >= 0) achou.push('${');
  if (achou.length) {
    console.error('✗ %s contém %s — o nó viaja pro n8n como string.', onde, achou.join(' e '));
    process.exit(1);
  }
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

/* o checkout do git grava CRLF aqui (core.autocrlf): sem normalizar, o bloco
   injetado e o que a prova recalcula divergem só no fim de linha */
const semCR = (s) => s.split(String.fromCharCode(13, 10)).join(String.fromCharCode(10));
const ler = (...p) => semCR(fs.readFileSync(path.join(DESIGN, ...p), 'utf8'));
const css = compacta(ler('tokens', 'tema.css')) + compacta(ler('tokens', 'tema-c6.css'));
recusa(css, 'tema.css + tema-c6.css');

const blocoTema = 'const CSS_TEMA = [\n' +
  emLinhas(css, 96).map((l) => "  '" + l + "'").join(',\n') + '\n].join(\'\');';

/* a logo "C6 Auto" (Thomas, 09/11), no lugar do monograma C6 em base64:
   vetor traçado do PNG que ele mandou (design/marca/c6-auto), dentro do HTML
   numa cópia só, como a da Fenauto. A cor de cada tema é CSS: sem o fill,
   sem width/height (o tamanho é do CSS), com nome para leitor de tela. */
const c6 = ler('marca', 'c6-auto', 'logo-c6-auto-preto.svg')
  .split(String.fromCharCode(10)).join('')
  .replace(/ width="[^"]*" height="[^"]*"/, ' role="img" aria-label="C6 Auto"')
  .replace(/ fill="#242424"/, '');
if (c6.indexOf('<svg ') !== 0 || c6.indexOf('viewBox="2.1 1.5 112.2 22.9"') < 0 || c6.indexOf('fill=') >= 0) {
  console.error('✗ logo-c6-auto-preto.svg mudou de forma: conferir o viewBox e a cor antes de injetar');
  process.exit(1);
}
recusa(c6, 'logo C6 Auto em SVG');

/* Evento exclusivo C6 (Thomas, 02/12): à direita, primeiro o monograma C6
   no lugar da Fenauto; depois, no mesmo dia, "retire a logo do C6 da
   direita e adicione a logo da Cars2You". A extensa (design/marca/cars2you,
   933 x 168), inline e numa cópia só, como a C6 Auto. Sem width/height (o
   tamanho é do CSS) e sem a tinta (#3A4552 nos oito caminhos): a cor de
   cada tema é CSS, a mesma do C6 Auto. O id do recorte ganha nome próprio,
   para não colidir com outro SVG da página. */
const c2y = ler('marca', 'cars2you', 'logo-cars2you-preto.svg')
  .split(String.fromCharCode(10)).join('')
  .replace(/ width="933" height="168"/, ' role="img" aria-label="Cars2You"')
  .split(' fill="#3A4552"').join('')
  .split('id="clip0"').join('id="c2y-recorte"')
  .split('url(#clip0)').join('url(#c2y-recorte)');
if (c2y.indexOf('<svg ') !== 0 || c2y.indexOf('viewBox="0 0 933 168"') < 0 || c2y.indexOf('fill=') >= 0 ||
    c2y.indexOf('clip0') >= 0 || c2y.indexOf('aria-label="Cars2You"') < 0) {
  console.error('✗ logo-cars2you-preto.svg mudou de forma: conferir o viewBox, a tinta e o recorte antes de injetar');
  process.exit(1);
}
recusa(c2y, 'logo Cars2You em SVG');
const blocoLogos = "const LOGO_C6 = '" + c6 + "';\n" +
  "const LOGO_C2Y = '" + c2y + "';";

function troca(fonte, marca, conteudo) {
  const ini = '/* ' + marca + ':INICIO */';
  const fim = '/* ' + marca + ':FIM */';
  const a = fonte.indexOf(ini);
  const b = fonte.indexOf(fim);
  if (a < 0 || b < a) { console.error('✗ marcadores de %s não encontrados', marca); process.exit(1); }
  return fonte.slice(0, a + ini.length) + '\n' + conteudo + '\n' + fonte.slice(b);
}

module.exports = { blocoTema, blocoLogos, logoC2Y: c2y, logoC6: c6, alvo: ALVO };

if (require.main === module) {
  let fonte = semCR(fs.readFileSync(ALVO, 'utf8'));
  fonte = troca(fonte, 'TEMA', blocoTema);
  fonte = troca(fonte, 'LOGOS', blocoLogos);
  fs.writeFileSync(ALVO, fonte, 'utf8');
  console.log('✓ montar-painel.js: tema %d bytes compactados · C6 Auto (%d bytes) + Cars2You (%d bytes) inline', css.length, c6.length, c2y.length);
}
