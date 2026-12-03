/* Divide o Montar Painel do Evento exclusivo C6 em três nós para a API do n8n.

     node _divide.js      (depois de _aplica-modelo.js e _enxuga.js)

   O nó enxuto tem ~98 KB, e a API do n8n só recebe código inline: no Painel
   de Eventos Cars2You (06/11) nenhuma chamada levou 164 KB sem trocar
   caractere; abaixo de 56 KB, levou. A mesma divisão da Rotina Fenauto
   (../rotina-fenauto/_divide.js), num ramo só e sem sufixo no nome:

     Peças do Tema     o CSS do tema e as logos (até o LOGO_C2Y), o CSS do
                       painel e os ícones (CSS_PAINEL, ICONE): texto puro
     Peças da Página   a função APP da página (entra no HTML pelo texto)
     Montar Painel     o resto, que lê as duas pelo nome

   Grava em n8n/divididos/. O Montar Consultas e o Virar Arquivo vão como
   estão em n8n/. A fonte não muda: prova-divide.js roda o nó inteiro e os
   pedaços contra as mesmas coletas e exige o mesmo HTML e o mesmo resumo. */

const fs = require('fs');
const path = require('path');

const NL = String.fromCharCode(10);
const TETO = 56 * 1024;
const ler = (arq) => fs.readFileSync(path.join(__dirname, 'n8n', arq), 'utf8')
  .split(String.fromCharCode(13, 10)).join(NL);

const troca = (s, de, para, vezes) => {
  const n = s.split(de).length - 1;
  if (n !== vezes) throw new Error('esperado ' + vezes + 'x "' + de + '", achei ' + n);
  return s.split(de).join(para);
};
const nomes = (fatia) => fatia.split(NL).filter((l) => l.indexOf('const ') === 0)
  .map((l) => l.slice(6, l.indexOf(' = ')));

const nos = () => {
  const s = ler('montar-painel.js');
  const acha = (marca) => {
    const i = s.indexOf(marca);
    if (i < 0 || s.indexOf(marca, i + 1) >= 0) throw new Error('marcador ausente ou repetido: ' + marca);
    return i;
  };
  if (s.indexOf('const CSS_TEMA = [') !== 0) throw new Error('o nó não começa no CSS_TEMA');
  const fimLogo = s.indexOf("';" + NL, acha(NL + "const LOGO_C2Y = '")) + 3;
  const iApp = acha(NL + 'function APP(D) {') + 1;
  const fimApp = s.indexOf(NL + '}' + NL, iApp) + 3;
  const iCss = acha(NL + 'const CSS_PAINEL = [') + 1;
  const iChip = acha(NL + 'const chip = ') + 1;
  if (!(fimLogo < iApp && iApp < fimApp && fimApp <= iCss && iCss < iChip)) throw new Error('fatias fora de ordem');

  const temaA = s.slice(0, fimLogo);
  const temaB = s.slice(iCss, iChip);
  const app = s.slice(iApp, fimApp);
  const doTema = nomes(temaA).concat(nomes(temaB));
  if (nomes(app).length) throw new Error('a fatia da APP tem const solto: ' + nomes(app));
  ['CSS_TEMA', 'LOGO_C6', 'LOGO_C2Y', 'CSS_PAINEL', 'ICONE'].forEach((n) => {
    if (doTema.indexOf(n) < 0) throw new Error('faltou ' + n + ' nas peças');
  });

  const tema = temaA + temaB + 'return [{ json: { ' + doTema.map((n) => n + ': ' + n).join(', ') + ' } }];' + NL;
  const pagina = app + 'return [{ json: { APP: APP.toString() } }];' + NL;
  let painel = "const PECAS = $('Peças do Tema').first().json;" + NL +
    nomes(temaA).map((n) => 'const ' + n + ' = PECAS.' + n + ';').join(NL) + NL +
    s.slice(fimLogo, iApp) +
    s.slice(fimApp, iCss) +
    nomes(temaB).map((n) => 'const ' + n + ' = PECAS.' + n + ';').join(NL) + NL +
    s.slice(iChip);
  painel = troca(painel, 'APP.toString()', "$('Peças da Página').first().json.APP", 1);
  /* as referências aos outros nós ficam como estão: o ramo é um só */
  troca(painel, "$('Montar Consultas')", "$('Montar Consultas')", 1);
  troca(painel, "$('MCP Consultas')", "$('MCP Consultas')", 1);

  return {
    'pecas-tema.js': tema,
    'pecas-pagina.js': pagina,
    'montar-consultas.js': ler('montar-consultas.js'),
    'montar-painel.js': painel,
    'virar-arquivo.js': ler('virar-arquivo.js')
  };
};

module.exports = { TETO, nos };

if (require.main === module) {
  const dir = path.join(__dirname, 'n8n', 'divididos');
  fs.mkdirSync(dir, { recursive: true });
  const n = nos();
  Object.keys(n).forEach((arq) => {
    const b = Buffer.byteLength(n[arq]);
    if (b > TETO) throw new Error(arq + ' passou de ' + TETO + ' bytes: ' + b);
    [String.fromCharCode(92), '`', '${'].forEach((p) => {
      if (n[arq].indexOf(p) >= 0) throw new Error(arq + ' tem ' + p + ' (quebraria o literal)');
    });
    fs.writeFileSync(path.join(dir, arq), n[arq], 'utf8');
    console.log('✓ n8n/divididos/%s · %d bytes', arq, b);
  });
}
