/* Divide o Montar Painel enxuto em quatro nós Code, para caber no n8n.

     node _divide.js        (depois do _enxuga.js montar-painel.js)

   Por quê (06/11): o workflow inteiro tem 164 KB (~97 mil tokens) e a API do
   n8n só recebe o código inline — nenhuma chamada carrega isso de uma vez
   sem trocar caractere. Dividido, cada nó fica abaixo de ~55 KB e é enviado
   numa chamada própria, com o md5 conferido depois.

     Peças do Tema    o CSS do tema, as logos, o CSS do painel e os ícones
                      (texto puro: só entram no HTML)
     Peças da Página  a função APP da página e, desde 26/11, a
                      calculaVeicMes (só entram no HTML pelo texto, o
                      toString(); o Montar Painel passava do teto)
     (17/11: o texto do glossário, com marcas, vai na Peças do Tema — sem
     ele o Montar Painel passava dos 56 KB, e na Página não cabia)
     Montar Painel    o resto, que lê as outras pelo nome

   30/11 (os testes fora e os veículos que faltam para a meta): os três
   estavam no teto (folga de 89 bytes no Tema) e somavam ~1 KB livre. Um
   QUARTO nó, a Peças do Texto, leva o glossário e os textos dos avisos
   (~16 KB), e a calculaVeicMes vai da Página para o Tema (VEIC):

     Peças do Tema    CSS do tema, logos, CSS do painel, ícones e a calculaVeicMes
     Peças da Página  a função APP
     Peças do Texto   o glossário e os textos dos avisos
     Montar Painel    o resto

   01/12 (a aba Clientes): CINCO nós. O APP passou de 74 KB e vai como
   texto em dois (Peças da Página e Peças da Página 2); a calculaCli, os
   auxiliares de HTML e o CORPO (o HTML estático) vão na Peças do Texto:

     Peças do Tema      CSS do tema, logos, CSS do painel, ícones e a calculaVeicMes
     Peças da Página    a 1ª metade do texto do APP
     Peças da Página 2  a 2ª metade
     Peças do Texto     glossário, avisos, calculaCli e o CORPO
     Montar Painel      o resto

   A FONTE não muda: montar-painel.js segue um arquivo só, e as provas rodam
   o montar-painel.js inteiro e também os três pedaços, e exigem o mesmo
   resumo e o mesmo HTML (prova-local.js, "dividido"). */

const fs = require('fs');
const path = require('path');

const N8N = path.join(__dirname, 'n8n');
const s = fs.readFileSync(path.join(N8N, 'montar-painel.js'), 'utf8').split(String.fromCharCode(13, 10)).join(String.fromCharCode(10));
const NL = String.fromCharCode(10);

const corta = (ini, fim) => {
  const a = s.indexOf(ini);
  const b = s.indexOf(fim, a + 1);
  if (a < 0 || b < 0 || s.indexOf(ini, a + 1) >= 0) throw new Error('marcador ausente ou repetido: ' + ini + ' / ' + fim);
  return [a, b];
};
/* as fatias, pelos marcadores de início de linha */
const T = corta(NL === s[0] ? NL + 'const CSS_TEMA = [' : 'const CSS_TEMA = [', NL + 'const WL_VITRINE_C6 = ');
/* 01/12: a calculaCli (a aba Clientes) só entra no HTML pelo texto, como a
   calculaVeicMes: vai na Peças do Texto */
const CL = corta(NL + 'function calculaCli(D, F) {', NL + 'function calculaVeicMes(D, F) {');
const V = corta(NL + 'function calculaVeicMes(D, F) {', NL + 'function APP(');
const A = corta(NL + 'function APP(', NL + 'const GLOSSARIO_TXT = [');
/* o glossário (17/11): texto com marcas, vai na Peças do Tema — sem ele,
   o Montar Painel passava dos 56 KB */
const G = corta(NL + 'const GLOSSARIO_TXT = [', NL + 'const nomesCanais = ');
const C = corta(NL + 'const CSS_PAINEL = [', NL + 'const chip = ');
/* 01/12: os auxiliares de HTML e o CORPO (o HTML que não depende do dado)
   vão na Peças do Texto */
const K = corta(NL + 'const chip = ', NL + 'const dadosJs = ');
if (!(T[1] < CL[0] && CL[1] <= V[0] && V[1] <= A[0] && A[1] <= G[0] && G[1] < C[0] && C[1] <= K[0])) throw new Error('as fatias fora da ordem esperada');
const fatia = (x) => s.slice(x[0], x[1] + 1).replace(/^\n/, '');

/* os textos dos avisos (19/11): o Montar Painel passou dos 56 KB com o
   Mensal por evento (58,3 KB) — o dicionário vai como dado e o Montar
   Painel lê pelo nome. Desde 30/11 na Peças do Texto */
const AV = corta(NL + 'const TEXTO_AVISO = {', NL + 'Object.keys(conta).forEach(');
const avisos = fatia(AV);

/* 01/12: o APP (a página) passou de 74 KB com a aba Clientes — não cabe num
   nó. Vai em DOIS nós, cada um com metade do TEXTO do APP dentro de um
   comentário de bloco (o nó enxuto não tem comentário, então o "fim de
   comentário" não aparece no meio); o Montar Painel junta as duas metades.
   O texto junto é o APP.toString() do arquivo inteiro: a prova "dividido"
   exige o mesmo HTML */
const appTxt = s.slice(A[0] + 1, A[1]).replace(/\s+$/, '');
const FIM_COM = '*' + '/';
if (appTxt.indexOf(FIM_COM) >= 0 || appTxt.indexOf('/' + '*') >= 0) throw new Error('o APP enxuto tem marca de comentario: nao da para levar como texto');
let meio = appTxt.indexOf(NL, Math.floor(appTxt.length / 2));
if (meio < 0) throw new Error('o APP nao tem quebra de linha depois do meio');
meio += 1;
const comoTexto = (txt) => 'function TXT() {/' + '*' + txt + FIM_COM + '}' + NL +
  "const t = TXT.toString();" + NL +
  "return [{ json: { APP: t.slice(t.indexOf('/" + "*') + 2, t.lastIndexOf('" + FIM_COM + "')) } }];" + NL;
const pagina = comoTexto(appTxt.slice(0, meio));
const pagina2 = comoTexto(appTxt.slice(meio));

const tema = fatia(T) + fatia(C) + fatia(V) +
  'return [{ json: { CSS_TEMA: CSS_TEMA, LOGO: LOGO, CSS_PAINEL: CSS_PAINEL, ICONE: ICONE, VEIC: calculaVeicMes.toString() } }];' + NL;
const texto = "const ICONE = $('Peças do Tema').first().json.ICONE;" + NL + fatia(G) + avisos + fatia(CL) + fatia(K) +
  'return [{ json: { GLOSSARIO_TXT: GLOSSARIO_TXT, TEXTO_AVISO: TEXTO_AVISO, CLI: calculaCli.toString(), CORPO: CORPO } }];' + NL;

let painel = "const PECAS = $('Peças do Tema').first().json;" + NL + "const PTXT = $('Peças do Texto').first().json;" + NL +
  'const CSS_TEMA = PECAS.CSS_TEMA;' + NL + 'const LOGO = PECAS.LOGO;' + NL +
  s.slice(T[1] + 1, CL[0] + 1) +
  'const GLOSSARIO_TXT = PTXT.GLOSSARIO_TXT;' + NL +
  s.slice(G[1] + 1, C[0] + 1) +
  'const CSS_PAINEL = PECAS.CSS_PAINEL;' + NL + 'const ICONE = PECAS.ICONE;' + NL +
  'const CORPO = PTXT.CORPO;' + NL +
  s.slice(K[1] + 1);
if (painel.split(avisos).length !== 2) throw new Error('esperado um TEXTO_AVISO no Montar Painel');
painel = painel.replace(avisos, 'const TEXTO_AVISO = PTXT.TEXTO_AVISO;' + NL);
const USO = 'calculaVeicMes.toString() + calculaCli.toString() + APP.toString()';
if (painel.split(USO).length !== 2) throw new Error('esperado um ' + USO + ' no Montar Painel');
painel = painel.replace(USO, "PECAS.VEIC + PTXT.CLI + $('Peças da Página').first().json.APP + $('Peças da Página 2').first().json.APP");

const TETO = 56 * 1024;
[['pecas-tema.js', tema], ['pecas-pagina.js', pagina], ['pecas-pagina-2.js', pagina2], ['pecas-texto.js', texto], ['montar-painel-n8n.js', painel]].forEach((p) => {
  if (Buffer.byteLength(p[1]) > TETO) throw new Error(p[0] + ' passou de ' + TETO + ' bytes: ' + Buffer.byteLength(p[1]));
  fs.writeFileSync(path.join(N8N, p[0]), p[1], 'utf8');
  console.log('✓ n8n/%s · %d bytes', p[0], Buffer.byteLength(p[1]));
});
