/* Prepara os nós Code para o n8n.

     node _aplica-modelo.js && node _prepara-n8n.js

   Grava em n8n/ a versão enxuta (sem comentário de bloco, _enxuga.js) de cada
   nó, e divide o Montar Painel em dois, como no Painel de Eventos:

     Peças do Tema   o CSS do tema e as duas logos (o bloco TEMA..LOGOS), texto puro
     Montar Painel   o resto, que lê as peças pelo nome

   Teto de 56 KB por nó: acima disso a API do n8n não levou o código sem
   trocar caractere (Painel de Eventos, 06/11). Os arquivos de n8n/ são
   DERIVADOS: não se editam, regeram-se. prova-local.js roda a cadeia de n8n/
   e exige o mesmo HTML da fonte. */

const fs = require('fs');
const path = require('path');
const { enxuga } = require('./_enxuga');

const TETO = 56 * 1024;
const NL = String.fromCharCode(10);
const ler = (arq) => fs.readFileSync(path.join(__dirname, arq), 'utf8').split(String.fromCharCode(13, 10)).join(NL);
const pasta = path.join(__dirname, 'n8n');
if (!fs.existsSync(pasta)) fs.mkdirSync(pasta);
const grava = (nome, texto) => {
  for (const [proibido, porque] of [[String.fromCharCode(92), 'barra invertida'], [String.fromCharCode(96), 'crase'], ['$' + '{', '${']]) {
    if (texto.indexOf(proibido) >= 0) throw new Error(nome + ' tem ' + porque + ': quebraria o literal do build_wf.py');
  }
  const bytes = Buffer.byteLength(texto);
  if (bytes > TETO) throw new Error(nome + ' tem ' + Math.round(bytes / 1024) + ' KB, acima do teto de 56 KB');
  fs.writeFileSync(path.join(pasta, nome), texto, 'utf8');
  console.log('✓ n8n/%s · %d KB', nome, Math.round(bytes / 1024));
};

['dados-do-email.js', 'anexo-de-novo.js', 'juntar-respostas.js', 'acumulado-em-arquivo.js', 'montar-consultas.js', 'cruzar-respostas.js', 'virar-arquivo.js']
  .forEach((f) => grava(f, enxuga(ler(f))));

const fonte = ler('montar-painel.js');
const A = '/* TEMA:INICIO */';
const B = '/* LOGOS:FIM */';
const i = fonte.indexOf(A);
const j = fonte.indexOf(B);
if (i < 0 || j < i || fonte.indexOf(A, i + 1) >= 0) throw new Error('marcadores TEMA/LOGOS ausentes ou repetidos no montar-painel.js');
const bloco = fonte.slice(i, j + B.length);
['CSS_TEMA', 'LOGO_EXTENSA', 'LOGO_CURTA'].forEach((n) => {
  if (bloco.indexOf('const ' + n + ' = ') < 0) throw new Error('faltou ' + n + ' no bloco do tema');
});
grava('pecas-tema.js', enxuga(bloco + NL +
  'return [{ json: { CSS_TEMA: CSS_TEMA, LOGO_EXTENSA: LOGO_EXTENSA, LOGO_CURTA: LOGO_CURTA } }];' + NL));
grava('montar-painel.js', enxuga(fonte.slice(0, i) +
  "const PECAS = $('Peças do Tema').first().json;" + NL +
  'const CSS_TEMA = PECAS.CSS_TEMA;' + NL + 'const LOGO_EXTENSA = PECAS.LOGO_EXTENSA;' + NL + 'const LOGO_CURTA = PECAS.LOGO_CURTA;' + NL +
  fonte.slice(j + B.length)));
