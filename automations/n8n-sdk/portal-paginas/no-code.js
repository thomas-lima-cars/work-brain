/* Monta e roda localmente o código de um nó Code do n8n — o MESMO texto que vai ao workflow.

   montar(arquivo, trocas)  → o texto do nó, com __SHA256__ e os marcadores trocados (o SAL só entra no envio)
   rodar(codigo, nos, entrada) → o que o nó devolve; `nos` = { 'Nome do Nó': [json, ...] } para $('Nome'),
                                 `entrada` = [json, ...] para $input. */
const fs = require('fs');
const path = require('path');

const SHA = fs.readFileSync(path.join(__dirname, 'sha256.js'), 'utf8').split('\r\n').join('\n'); /* sem CR: o checkout grava CRLF */
const SHA_FUNCAO = SHA.slice(SHA.indexOf('/* SHA256:INICIO */'), SHA.indexOf('/* SHA256:FIM */') + '/* SHA256:FIM */'.length);

function montar(arquivo, trocas) {
  let t = fs.readFileSync(arquivo, 'utf8').split('\r\n').join('\n');
  t = t.split('/*__SHA256__*/').join(SHA_FUNCAO);
  Object.keys(trocas || {}).forEach((k) => { t = t.split(k).join(trocas[k]); });
  return t;
}

function rodar(codigo, nos, entrada) {
  /* lista de json, ou { itens: [{ json, pairedItem }] } quando o teste precisa do pairedItem */
  const itens = (l) => (l && l.itens ? l.itens : (l || []).map((j) => ({ json: j })));
  const $ = (nome) => {
    if (!nos || !(nome in nos)) throw new Error('nó não executado: ' + nome);
    const l = itens(nos[nome]);
    return { first: () => l[0], all: () => l, item: l[0], isExecuted: true };
  };
  const ent = itens(entrada);
  const $input = { first: () => ent[0], all: () => ent, item: ent[0] };
  const fn = new Function('$', '$input', codigo);
  return fn($, $input);
}

module.exports = { montar, rodar, SHA_FUNCAO };
