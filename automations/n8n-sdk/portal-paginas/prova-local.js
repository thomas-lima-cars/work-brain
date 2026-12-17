/* Provas do login compartilhado (Parte 2 do PLANO da carteira). node prova-local.js */
const path = require('path');
const crypto = require('crypto');
const { sha256 } = require('./sha256');
const { montar, rodar } = require('./no-code');
const { linha } = require('./gera-conta');

let ok = 0, falhas = 0;
function prova(nome, cond) {
  if (cond) ok++; else { falhas++; console.log('✗ ' + nome); }
}

// SHA-256 puro = crypto do node
['', 'abc', 'ção ✓', 'x'.repeat(55), 'y'.repeat(56), 'z'.repeat(64), 'w'.repeat(999)].forEach((s) =>
  prova('sha256 ' + JSON.stringify(s.slice(0, 8)), sha256(s) === crypto.createHash('sha256').update(s, 'utf8').digest('hex')));
prova('gera-conta --teste fixo', sha256('sal-de-teste' + 'teste:senha-de-teste') ===
  crypto.createHash('sha256').update('sal-de-testeteste:senha-de-teste').digest('hex'));

const SAL = 'sal-local';
const contas = [
  linha({ usuario: 'Admin', nome: 'Admin', senha: '1234', paginas: '*' }, SAL),
  linha({ usuario: 'bianca', nome: 'Bianca', senha: '1234', consultor: 'Bianca' }, SAL),
  linha({ usuario: 'donizeti', nome: 'Donizeti', senha: '1234', trocar: 'sim' }, SAL),
  linha({ usuario: 'joão', nome: 'João Acentuado', senha: 'ção', paginas: 'carteira' }, SAL),
  linha({ usuario: 'inativo', senha: '1234', ativo: 'nao' }, SAL),
  linha({ usuario: 'outra', senha: '1234', paginas: 'resultados,ola' }, SAL),
  linha({ usuario: 'leitor', senha: '1234', gravar: 'nao' }, SAL)
];
const codigo = montar(path.join(__dirname, 'conferir-acesso.js'),
  { __PAGINA__: 'carteira', __SAL__: SAL, __WEBHOOK__: 'Webhook' });
const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');
const chama = (headers) => rodar(codigo, { Webhook: [{ headers: headers }] }, contas)[0].json;

prova('marcadores trocados', ['__PAGINA__', '__SAL__', '__WEBHOOK__', '/*__SHA256__*/'].every((m) => codigo.indexOf(m) < 0));
prova('sem cabeçalho → 401', chama({}).status === 401);
prova('Bearer → 401', chama({ authorization: 'Bearer x' }).status === 401);
prova('base64 quebrado → 401', chama({ authorization: 'Basic @@@' }).status === 401);
prova('sem dois-pontos → 401', chama({ authorization: 'Basic ' + b64('bianca') }).status === 401);
prova('senha errada → 401', chama({ authorization: 'Basic ' + b64('bianca:12345') }).status === 401);
prova('usuário inexistente → 401', chama({ authorization: 'Basic ' + b64('ninguem:1234') }).status === 401);
prova('mesma mensagem nos 401', chama({ authorization: 'Basic ' + b64('bianca:x') }).mensagem === chama({}).mensagem);
prova('inativo → 401', chama({ authorization: 'Basic ' + b64('inativo:1234') }).status === 401);
prova('página fora → 403', chama({ authorization: 'Basic ' + b64('outra:1234') }).status === 403);
const bi = chama({ authorization: 'Basic ' + b64('bianca:1234') });
prova('bianca liberada', bi.liberado === true && bi.status === 200 && bi.nome === 'Bianca' && bi.consultor === 'Bianca');
prova('bianca grava e não troca consultor', bi.pode_gravar === true && bi.pode_trocar_consultor === false);
prova('donizeti troca consultor', chama({ authorization: 'Basic ' + b64('donizeti:1234') }).pode_trocar_consultor === true);
prova('admin com "*" e usuário em maiúscula', chama({ Authorization: 'basic ' + b64('ADMIN:1234') }).liberado === true);
prova('acento no usuário e na senha', chama({ authorization: 'Basic ' + b64('joão:ção') }).nome === 'João Acentuado');
prova('leitor sem gravar', chama({ authorization: 'Basic ' + b64('leitor:1234') }).pode_gravar === false);
prova('senha com dois-pontos', (() => {
  const c2 = contas.concat([linha({ usuario: 'dp', senha: 'a:b', paginas: '*' }, SAL)]);
  return rodar(codigo, { Webhook: [{ headers: { authorization: 'Basic ' + b64('dp:a:b') } }] }, c2)[0].json.liberado;
})());

console.log((falhas ? '✗ ' : '✓ ') + ok + ' provas ok, ' + falhas + ' falha(s)');
process.exit(falhas ? 1 : 0);
