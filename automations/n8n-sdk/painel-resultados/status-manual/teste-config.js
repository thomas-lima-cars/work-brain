/* Endereço e chaves do SERVIDOR DE TESTE (status-manual/servidor-teste.js, só no PC, localhost).
   São valores de teste, não as chaves do n8n: as do n8n moram em ~/.status-pagamento-n8n.env, fora do repo. */
const PORTA = 8778;
const TESTE = {
  porta: PORTA,
  url: 'http://localhost:' + PORTA + '/webhook/status-pagamento',
  leitura: 'leitura-teste',
  edicao: 'edicao-teste'
};
module.exports = { TESTE };
