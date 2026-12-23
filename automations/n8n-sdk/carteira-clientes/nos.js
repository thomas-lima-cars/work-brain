/* O texto de cada nó Code da carteira, com os campos e o SHA-256 injetados. Usado pelo monta_wf.js, pelas provas e
   pelo servidor de teste: os três rodam o MESMO texto. */
const fs = require('fs');
const path = require('path');
const { montar, rodar } = require('../portal-paginas/no-code');
const { CAMPOS, LISTAS, APELIDOS, SEM_CONSULTOR, MARKETING } = require('./campos');

const CAMPOS_TXT = 'const CAMPOS = ' + JSON.stringify(CAMPOS) + ';\n' +
  'const LISTAS = ' + JSON.stringify(LISTAS) + ';\n' +
  'const APELIDOS = ' + JSON.stringify(APELIDOS) + ';\n' +
  'const SEM_CONSULTOR = ' + JSON.stringify(SEM_CONSULTOR) + ';\n' +
  'const MARKETING = ' + JSON.stringify(MARKETING) + ';';

/* o que os nós da página (dados e gravação) têm em comum: as colunas enviadas e a linha em array, na mesma ordem */
const COMUM_TXT = [
  "const ENVIA = CAMPOS.filter((c) => c.col !== 'importado_em');",
  "const txt = (x) => String(x === null || x === undefined ? '' : x).trim();",
  "const paraLinha = (r) => ENVIA.map((c) => c.col === 'versao' ? (Number(r.versao) || 1) : txt(r[c.col]));",
  "const agoraBr = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 16).replace('T', ' ');",
  "function consultoresDe(linhas, usuarios) {",
  "  const s = {};",
  "  (linhas || []).forEach((r) => { const c = txt(r.consultor); if (c) s[c] = 1; });",
  "  (usuarios || []).forEach((u) => { const c = txt(u.consultor); if (c && txt(u.ativo).toLowerCase() === 'sim') s[c] = 1; });",
  "  delete s[SEM_CONSULTOR]; delete s[MARKETING];",
  "  return Object.keys(s).sort((a, b) => a.localeCompare(b, 'pt-BR')).concat([MARKETING, SEM_CONSULTOR]);",
  "}"
].join('\n');

/* temperatura, potencial e prioridade (classificar.js), sem a linha do module.exports */
const CLASSIF_TXT = fs.readFileSync(path.join(__dirname, 'classificar.js'), 'utf8').split('\r\n').join('\n').split('\nif (typeof module')[0];
/* a parte de datas do classificar.js, para o nó que só monta as consultas */
const DATAS_TXT = CLASSIF_TXT.slice(CLASSIF_TXT.indexOf('/* n meses antes'), CLASSIF_TXT.indexOf('/* meses corridos'));
/* a distribuição só usa o nome das colunas */
const COLUNAS_TXT = 'const COLUNAS = ' + JSON.stringify(CAMPOS.map((c) => c.col)) + ';\nconst SEM_CONSULTOR = ' + JSON.stringify(SEM_CONSULTOR) + ', MARKETING = ' + JSON.stringify(MARKETING) + ';';
const BASICO_TXT = [COMUM_TXT.split('\n')[1], COMUM_TXT.split('\n')[3]].join('\n');

function no(nome, trocas) {
  const arq = nome === 'conferir-acesso' || nome === 'trocar-senha'
    ? path.join(__dirname, '..', 'portal-paginas', nome + '.js')
    : path.join(__dirname, nome + '.js');
  return montar(arq, Object.assign({ '/*__CAMPOS__*/': CAMPOS_TXT, '/*__COMUM__*/': COMUM_TXT, '/*__CLASSIFICAR__*/': CLASSIF_TXT, '/*__DATAS__*/': DATAS_TXT, '/*__COLUNAS__*/': COLUNAS_TXT, '/*__BASICO__*/': BASICO_TXT }, trocas || {}));
}

module.exports = { no, rodar, CAMPOS_TXT, COMUM_TXT };
