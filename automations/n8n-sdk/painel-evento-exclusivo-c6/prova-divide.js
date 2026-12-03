/* Provas da divisão para o n8n (node prova-divide.js, depois do _divide.js).

   Contra as duas coletas locais: o Montar Painel INTEIRO (n8n/montar-painel.js)
   e os três pedaços (Peças do Tema → Peças da Página → Montar Painel) dão o
   MESMO HTML e o MESMO resumo; o gravado é o que o _divide gera; cada nó
   fica abaixo de 56 KB; o Virar Arquivo publica em Evento Exclusivo C6/. */

const fs = require('fs');
const path = require('path');
const { TETO, nos } = require('./_divide');

let ok = 0;
let falhas = 0;
const prova = (nome, cond, info) => {
  if (cond) { ok++; return; }
  falhas++;
  console.log('✗ ' + nome + (info === undefined ? '' : ' · ' + JSON.stringify(info).slice(0, 300)));
};
const roda = (fonte, tabela, input) => {
  const $ = (nome) => {
    if (!tabela[nome]) throw new Error('no ' + nome + ' nao existe ou nao rodou');
    return { all: () => tabela[nome], first: () => tabela[nome][0] };
  };
  const $input = { all: () => input || [], first: () => (input || [])[0] };
  return new Function('$', '$input', 'Buffer', fonte)($, $input, Buffer);
};

const n = nos();
const inteiro = fs.readFileSync(path.join(__dirname, 'n8n', 'montar-painel.js'), 'utf8');
Object.keys(n).forEach((arq) => {
  const gravado = fs.readFileSync(path.join(__dirname, 'n8n', 'divididos', arq), 'utf8');
  prova(arq + ': o gravado é o que o _divide gera', gravado === n[arq]);
  prova(arq + ': abaixo do teto de ' + TETO + ' bytes', Buffer.byteLength(n[arq]) <= TETO, Buffer.byteLength(n[arq]));
});
prova('o Montar Painel lê as peças pelo nome', ["$('Peças do Tema')", "$('Peças da Página')", "$('Montar Consultas')", "$('MCP Consultas')"]
  .every((r) => n['montar-painel.js'].indexOf(r) >= 0) && n['montar-painel.js'].indexOf('function APP(') < 0);

['dados-local.json', 'dados-prova.json'].forEach((coleta) => {
  const arq = path.join(__dirname, coleta);
  if (!fs.existsSync(arq)) { prova(coleta + ' existe', false); return; }
  const d = JSON.parse(fs.readFileSync(arq, 'utf8'));
  const a = roda(inteiro, { 'Montar Consultas': d.consultas, 'MCP Consultas': d.mcp })[0].json;
  const tab = { 'Montar Consultas': d.consultas, 'MCP Consultas': d.mcp };
  tab['Peças do Tema'] = roda(n['pecas-tema.js'], {});
  tab['Peças da Página'] = roda(n['pecas-pagina.js'], {});
  const b = roda(n['montar-painel.js'], tab)[0].json;
  prova(coleta + ': o mesmo HTML do nó inteiro', a.html === b.html, [a.html.length, b.html.length]);
  prova(coleta + ': o mesmo resumo', JSON.stringify(a.resumo) === JSON.stringify(b.resumo));
  prova(coleta + ': as peças viajam como JSON', JSON.stringify(JSON.parse(JSON.stringify(tab['Peças do Tema']))) === JSON.stringify(tab['Peças do Tema']));
  if (coleta !== 'dados-local.json') return;
  const v = roda(n['virar-arquivo.js'], {}, [{ json: b }])[0];
  prova('publica em Evento Exclusivo C6/evento-exclusivo-c6.html', v.json.caminho === 'Evento%20Exclusivo%20C6/evento-exclusivo-c6.html', v.json.caminho);
  prova('o arquivo volta inteiro do base64', Buffer.from(v.binary.data.data, 'base64').toString('utf8') === String.fromCharCode(0xFEFF) + b.html);
});

console.log((falhas ? '✗' : '✓') + ' %d provas, %d falha(s)', ok + falhas, falhas);
if (falhas) process.exit(1);
