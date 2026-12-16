/* Provas do Painel de Resultados (todos os comitentes), sem banco e sem n8n.

     node _prepara-n8n.js && node prova-local.js

   Dado sintético (nenhum dado real de loja): monta as entradas dos nós à mão e confere Dados do
   E-mail, Juntar Respostas (LM, C6, VWFS, o nosso arquivo), Montar Consultas, Cruzar Respostas e
   Montar Painel, a cadeia de n8n/ contra a fonte e a forma dos arquivos. Os números reais
   ficam na prova-real.js. A 1ª versão (só LM, 82 provas) está em _versao-lm-14-12/. */

const fs = require('fs');
const path = require('path');
const { roda } = require('./_roda_no');

let ok = 0; let falhas = 0;
const prova = (nome, cond, detalhe) => {
  if (cond) { ok++; return; }
  falhas++;
  console.log('✗ ' + nome + (detalhe !== undefined ? ' — ' + JSON.stringify(detalhe).slice(0, 500) : ''));
};
const lanca = (f) => { try { f(); return null; } catch (e) { return e.message; } };
const item = (o) => ({ json: o });

/* uma aba como o Ler Planilha devolve (Header Row desligado): linhas { row: [...] } do anexo k */
const planilha = (objs, k, antes) => {
  const cab = [];
  objs.forEach((o) => Object.keys(o).forEach((c) => { if (cab.indexOf(c) < 0) cab.push(c); }));
  return (antes || []).concat([cab]).concat(objs.map((o) => cab.map((c) => (o[c] === undefined ? null : o[c]))))
    .map((l) => ({ json: { row: l }, pairedItem: { item: k || 0 } }));
};
const comPar = (linhas, k) => linhas.map((l) => ({ json: l, pairedItem: { item: k } }));
const semAba = (k) => ({ json: { error: 'Sheet with name CONTRAPROPOSTA not found' }, pairedItem: { item: k } });

/* ── Juntar Respostas: LM (as regras da 1ª versão) ────────────────────── */
const resp = [
  { 'DATA DO EVENTO': '09/12/2026', PLACA: 'AAA1B23', 'Veículo': 'Carro A', 'ANO/MODELO': '2024/2025', FIPE: 100000, 'VALOR DO LANCE': 70000,
    'RAZÃO SOCIAL': 'LOJA UM LTDA', CNPJ: '11.111.111/0001-11', 'E-MAIL ': 'a@x', CONTATO: '1', 'ID CARS2YOU': 1, 'APROVAÇÃO LM ': 'APROVADO', EVENTO: 'Evento X', PASSAGENS: 1 },
  { 'DATA DO EVENTO': '09/12/2026', PLACA: 'BBB-2C34', 'Veículo': 'Carro B', 'VALOR DO LANCE': 50000, CNPJ: '22222222000122', 'ID CARS2YOU': 2,
    'APROVAÇÃO LM ': 'contra', 'VALOR CONTRA': 54517.56, EVENTO: 'Evento X' },
  { 'DATA DO EVENTO': '09/12/2026', PLACA: 'CCC3D45', 'ID CARS2YOU': 3, 'APROVAÇÃO LM ': 'RETIRAR ANUNCIO', EVENTO: 'Evento Y', CNPJ: '33333333000133' },
  { 'DATA DO EVENTO': '09/12/2026', PLACA: 'DDD4E56', 'ID CARS2YOU': 4, 'APROVAÇÃO LM ': 'APROVADO', EVENTO: 'Evento Y', CNPJ: '44444444000144' },
  { 'DATA DO EVENTO': '09/12/2026', PLACA: 'EEE5F67', 'ID CARS2YOU': 5, 'APROVAÇÃO LM ': 'RETIRAR ANUNCIO', EVENTO: 'Evento Y', CNPJ: '55555555000155' },
  { 'DATA DO EVENTO': '09/12/2026', PLACA: 'FFF6G78', 'ID CARS2YOU': 6, 'APROVAÇÃO LM ': 'CONTRA', 'VALOR CONTRA': 40282.52, EVENTO: 'Evento Y', CNPJ: '66666666000166' }
];
const contraAba = [
  { 'DATA DO EVENTO': '04/12/2026', PLACA: 'GGG7H89', 'MODELO ': 'Carro G', 'VALOR DA CONTRAPROPOSTA LM': 36800, 'RETORNO CLIENTE ': 34000,
    'RAZÃO SOCIAL': 'LOJA SETE', CNPJ: '77777777000177', 'APROVAÇÃO LM ': 'APROVADO', 'ID DO ANUNCIO': 7 },
  { 'DATA DO EVENTO': '07/12/2026', PLACA: 'HHH8I90', 'MODELO ': 'Carro H', 'VALOR DA CONTRAPROPOSTA LM': 52100, 'RETORNO CLIENTE ': 'ACEITO',
    CNPJ: '88888888000188', 'APROVAÇÃO LM ': 'REPROVADO', 'ID DO ANUNCIO': 8 }
];
const nosJ = (extra) => Object.assign({
  'Ler Planilha': planilha(resp), 'Ler Contraproposta': comPar(contraAba, 0),
  'Dados do E-mail': [item({ arquivo: 'teste.xlsx', recebido_em: '2026-12-09 15:50' })]
}, extra || {});
const J = roda('juntar-respostas.js', nosJ())[0].json;
const A = J.acumulado;
prova('juntar LM: 8 anúncios', Object.keys(A.r).length === 8, Object.keys(A.r));
prova('juntar LM: resposta 6 + contra 2', J.resumo.linhas === 8 && J.resumo.anexos[0].contraproposta === 2, J.resumo);
prova('juntar LM: cabeçalho com espaço e acento', A.r[1].aprov === 'APROVADO' && A.r[1].razao === 'LOJA UM LTDA');
prova('juntar LM: aprovação minúscula normaliza', A.r[2].aprov === 'CONTRA' && A.r[2].rp === 'Contraproposta');
prova('juntar LM: resposta normalizada', A.r[1].rp === 'Aprovado' && A.r[3].rp === 'Recusado' && A.r[3].ro === 'RETIRAR ANUNCIO' && A.r[1].cm === 'LM');
prova('juntar LM: data dd/mm/aaaa vira ISO', A.r[1].data === '2026-12-09');
prova('juntar LM: placa sem hífen', A.r[2].placa === 'BBB2C34');
prova('juntar LM: CNPJ só dígitos', A.r[1].cnpj === '11111111000111');
prova('juntar LM: valor contra com centavos', A.r[2].vcontra === 54517.56);
prova('juntar LM: contra fora da resposta vira CONTRA implícito', A.r[7].aprov === 'CONTRA' && A.r[7].aprov_final === 'APROVADO' && A.r[7].ro === 'CONTRA → APROVADO');
prova('juntar LM: retorno numérico', A.r[7].retorno === 'CONTRA DO COMPRADOR' && A.r[7].retorno_valor === 34000);
prova('juntar LM: retorno ACEITO', A.r[8].retorno === 'ACEITO' && A.r[8].retorno_valor === null);
prova('juntar LM: MODELO da aba contra vira veículo', A.r[7].veiculo === 'Carro G');
prova('juntar LM: arquivo registrado', A.arquivos.length === 1 && A.arquivos[0].layout === 'LM' && A.arquivos[0].comitente === 'LM');

const J2 = roda('juntar-respostas.js', nosJ({ 'Ler Acumulado': [item(A)] }))[0].json;
prova('juntar: reprocessar não duplica', Object.keys(J2.acumulado.r).length === 8 && J2.acumulado.arquivos.length === 1 && J2.resumo.reprocessado);
prova('juntar: reprocessar mantém igual', JSON.stringify(J2.acumulado.r) === JSON.stringify(A.r));
const copiaA = JSON.stringify(A);

const J3 = roda('juntar-respostas.js', {
  'Ler Planilha': planilha([{ 'DATA DO EVENTO': '09/12/2026', PLACA: 'AAA1B23', 'RAZÃO SOCIAL': 'X', CNPJ: '1', 'ID CARS2YOU': 1, 'APROVAÇÃO LM': 'RETIRAR ANUNCIO' }]),
  'Ler Contraproposta': comPar([{ 'DATA DO EVENTO': '09/12/2026', 'VALOR DA CONTRAPROPOSTA LM': 54600, 'RETORNO CLIENTE': 52000, 'APROVAÇÃO LM': 'REPROVADO', 'ID DO ANUNCIO': 2 }], 0),
  'Dados do E-mail': [item({ arquivo: 'teste2.xlsx', recebido_em: '2026-12-10 10:00' })], 'Ler Acumulado': [item(A)]
})[0].json.acumulado;
prova('juntar LM: desfecho não apaga a resposta', J3.r[2].aprov === 'CONTRA' && J3.r[2].vcontra === 54517.56 && J3.r[2].aprov_final === 'REPROVADO');
prova('juntar LM: resposta mais nova sobrescreve', J3.r[1].aprov === 'RETIRAR ANUNCIO' && J3.r[1].rp === 'Recusado');
prova('juntar: dois arquivos', J3.arquivos.length === 2);
const J4 = roda('juntar-respostas.js', {
  'Ler Planilha': planilha([{ 'DATA DO EVENTO': '09/12/2026', PLACA: 'A', 'RAZÃO SOCIAL': 'X', CNPJ: '1', EVENTO: 'E', 'ID CARS2YOU': 1, 'APROVAÇÃO LM': 'APROVADO' }]),
  'Dados do E-mail': [item({ arquivo: 'velho.xlsx', recebido_em: '2026-12-09 08:00' })], 'Ler Acumulado': [item(J3)]
})[0].json.acumulado;
prova('juntar: e-mail mais velho não sobrescreve', J4.r[1].aprov === 'RETIRAR ANUNCIO');
prova('juntar: não mexe no acumulado anterior', JSON.stringify(A) === copiaA);
const umaLm = (ap) => planilha([{ 'DATA DO EVENTO': '09/12/2026', PLACA: 'A', 'RAZÃO SOCIAL': 'X', CNPJ: '1', EVENTO: 'E', 'ID CARS2YOU': 9, 'APROVAÇÃO LM': ap }]);
prova('juntar LM: aprovação desconhecida falha alto', (lanca(() => roda('juntar-respostas.js', nosJ({ 'Ler Planilha': umaLm('TALVEZ') }))) || '').indexOf('TALVEZ') >= 0);
prova('juntar: sem data do e-mail falha alto', !!lanca(() => roda('juntar-respostas.js', nosJ({ 'Dados do E-mail': [item({ arquivo: 'x' })] }))));
prova('juntar: linha do Extract que não é lista falha alto (Header Row ligado)',
  (lanca(() => roda('juntar-respostas.js', nosJ({ 'Ler Planilha': comPar(resp, 0) }))) || '').indexOf('Header Row') >= 0);
const JK = roda('juntar-respostas.js', nosJ({ 'Ler Planilha': planilha(resp).map((it) => ({ json: Object.assign({}, it.json.row), pairedItem: it.pairedItem })) }))[0].json;
prova('juntar: linha como objeto de chaves 0, 1, 2 também serve', JSON.stringify(JK.acumulado.r) === JSON.stringify(A.r));

/* vários anexos num disparo: cada linha volta ao seu anexo pelo pairedItem */
const JM = roda('juntar-respostas.js', {
  'Dados do E-mail': [item({ arquivo: 'novo.xlsx', recebido_em: '2026-12-11 09:00' }), item({ arquivo: 'velho.xlsx', recebido_em: '2026-12-10 09:00' })],
  'Ler Planilha': planilha([{ 'DATA DO EVENTO': '10/12/2026', PLACA: 'A', 'RAZÃO SOCIAL': 'X', CNPJ: '1', EVENTO: 'E', 'ID CARS2YOU': 50, 'APROVAÇÃO LM': 'RETIRAR ANUNCIO' }], 0)
    .concat(planilha([{ 'DATA DO EVENTO': '10/12/2026', PLACA: 'A', 'RAZÃO SOCIAL': 'X', CNPJ: '1', EVENTO: 'E', 'ID CARS2YOU': 50, 'APROVAÇÃO LM': 'APROVADO' },
      { 'DATA DO EVENTO': '10/12/2026', PLACA: 'B', 'RAZÃO SOCIAL': 'X', CNPJ: '1', EVENTO: 'E', 'ID CARS2YOU': 51, 'APROVAÇÃO LM': 'APROVADO' }], 1)),
  'Ler Contraproposta': [semAba(0), { json: {}, pairedItem: { item: 1 } }]
})[0].json;
prova('juntar: lote, o mais novo vence', JM.acumulado.r[50].aprov === 'RETIRAR ANUNCIO' && JM.acumulado.r[50].resp_arq === 'novo.xlsx', JM.acumulado.r[50]);
prova('juntar: lote, linha do anexo velho entra', JM.acumulado.r[51].resp_arq === 'velho.xlsx');
prova('juntar: lote, arquivos em ordem', JM.acumulado.arquivos.map((x) => x.arquivo).join() === 'velho.xlsx,novo.xlsx' && JM.resumo.anexos.length === 2);
prova('juntar: lote, atualizado_em', JM.resumo.modo === 'email' && JM.acumulado.atualizado_em === '2026-12-11 09:00', JM.resumo);

/* ── Juntar Respostas: os outros comitentes ───────────────────────────── */
const c6 = [
  { EVENTO: 'Evento Exclusivo C6 Auto – 11/12/26', CANAL: 'CARS2YOU', 'DATA EVENTO': 46367, LOTE: 101, PLACA: 'CCC-6A01', CHASSI: '9BWAAAAAAAAAAAA01',
    MODELO: 'CITROEN C4 LOUNGE', 'ANO MODELO': '2017/2018', FIPE: 'R$    56.073,00', STATUS: 'Vendido', LOJA: 'LOJA C6 LTDA', 'CNPJ LOJA': '10.101.010/0001-01' },
  { EVENTO: 'Evento Exclusivo C6 Auto – 11/12/26', CANAL: 'CARS2YOU', 'DATA EVENTO': 46367, LOTE: 102, PLACA: 'CCC-6A02', CHASSI: '9BWAAAAAAAAAAAA02',
    MODELO: 'FIAT ARGO', 'ANO MODELO': '2020/2021', FIPE: 60000, STATUS: 'Sem Ofertas' }
];
const vw = (lote, chassi, tipo, cond, lance) => ({ 'Data Leilão': 46368, Produto: 'CDC', Contrato: 5000 + lote, Chassi: chassi, Bem: 'CAMINHAO ' + lote,
  Ano: 2022, Mod: 2023, Placa: 'VVV' + lote, 'Tipo de Bem': tipo, Lote: lote, 'Vlr.Lance': lance, 'Situação': cond, Condicional: cond });
const pesados = [vw(201, '9536E723XPR000201', 'PESADO', 'vendido', 100000), vw(201, 'SERIE-201', 'PESADO', 'vendido', 50000),
  vw(202, '9536E723XPR000202', 'LEVE', 's/ lance', 0), vw(203, '9536E723XPR000203', 'PESADO', 'negado', 90000),
  vw(204, '9536E723XPR000204', 'PESADO', 'condicional', 80000), vw(204, 'SERIE-204', 'PESADO', 's/ lance', 0)];
const nosso = [
  { ID: 301, Anunciante: 'BB Consórcios', Placa: 'BBB-3A01', Chassi: '93XAAAAAAAAAAA301', Marca: 'Mitsubishi', Modelo: 'L200', 'Versão': 'Triton',
    'Ano fabricação': 2022, 'Ano Modelo': 2023, 'Data fim ofertas': '11/12/2026 17:01:15', 'Situação': 'Em análise' },
  { ID: 302, Anunciante: 'BB Consórcios', Placa: 'BBB-3A02', Chassi: '93XAAAAAAAAAAA302', Marca: 'Fiat', Modelo: 'Toro', 'Versão': 'Volcano',
    'Ano fabricação': 2021, 'Ano Modelo': 2021, 'Data fim ofertas': '11/12/2026 17:01:15', 'Situação': 'Sem ofertas' },
  { ID: 204, Anunciante: 'Banco Volkswagen S.A.', Placa: 'VVV204', Chassi: '9536E723XPR000204', Marca: 'VW', Modelo: 'Constellation', 'Situação': 'Em análise' }
];
const nosO = {
  'Dados do E-mail': [item({ arquivo: 'Resultado C6 lojistas.xlsx', recebido_em: '2026-12-14 12:16' }), item({ arquivo: 'Resultado_t2y_1212.xlsx', recebido_em: '2026-12-14 16:55' }),
    item({ arquivo: 'Resultado Banco do Brasil.xlsx', recebido_em: '2026-12-14 16:56' }), item({ arquivo: 'planilha qualquer.xlsx', recebido_em: '2026-12-14 16:57' })],
  'Ler Planilha': planilha(c6, 0).concat(planilha(pesados, 1, [[]])).concat(planilha(nosso, 2, [['LEVES']]))
    .concat(planilha([{ Nome: 'a', Valor: 1, Mais: 2, Outra: 3, Coluna: 4, Sexta: 5 }], 3)),
  'Ler Contraproposta': [semAba(0), semAba(1), semAba(2), semAba(3)],
  'Ler Acumulado': [item(A)]
};
const JO = roda('juntar-respostas.js', nosO)[0].json;
const R = JO.acumulado.r;
prova('juntar C6: Vendido = Aprovado, Sem Ofertas = Sem lance', R[101].rp === 'Aprovado' && R[101].ro === 'Vendido' && R[102].rp === 'Sem lance' && R[101].cm === 'C6');
prova('juntar C6: data serial, placa, CNPJ, modelo', R[101].data === '2026-12-11' && R[101].placa === 'CCC6A01' && R[101].cnpj === '10101010000101' &&
  R[101].veiculo === 'Citroen C4 Lounge' && R[101].fipe === 56073, R[101]);
prova('juntar VWFS: cabeçalho na 2ª linha, lote com 2 linhas vira 1', R[201] && R[201].bens === 2 && R[201].rp === 'Aprovado' && R[201].lance === 150000, R[201]);
prova('juntar VWFS: pesados pelo arquivo, mesmo com uma linha LEVE', R[202].cm === 'VWFS Pesados' && R[201].cm === 'VWFS Pesados');
prova('juntar VWFS: negado = Recusado, condicional = Aguardando (forte)', R[203].rp === 'Recusado' && R[204].rp === 'Aguardando o comitente' && R[204].forte);
prova('juntar VWFS: lote com respostas diferentes vira observação e aviso', R[204].nt.length >= 1 && R[204].ro === 'condicional' &&
  JO.resumo.avisos.some((a) => a.indexOf('lote 204') >= 0), R[204]);
prova('juntar VWFS: contrato', R[201].contrato === '5201');
prova('juntar nosso: BB pelo anunciante, cabeçalho na 2ª linha', R[301].cm === 'Banco do Brasil' && R[301].rp === 'Aguardando o comitente' && !R[301].forte && R[302].rp === 'Sem lance');
prova('juntar nosso: não passa por cima da resposta do banco', R[204].resp_arq === 'Resultado_t2y_1212.xlsx' && R[204].ro === 'condicional');
prova('juntar: planilha desconhecida fica de fora com aviso', JO.resumo.ignorados.join() === 'planilha qualquer.xlsx' && JO.resumo.avisos.some((a) => a.indexOf('planilha qualquer') >= 0));
prova('juntar: a LM anterior segue no acumulado', R[1].aprov === 'APROVADO' && Object.keys(R).length === 8 + 2 + 4 + 2);
const arqO = {};
JO.acumulado.arquivos.forEach((a) => { arqO[a.arquivo] = a; });
prova('juntar: situação dos arquivos', arqO['Resultado C6 lojistas.xlsx'].situacao === 'Resposta recebida' &&
  arqO['Resultado_t2y_1212.xlsx'].situacao === 'Resposta parcial' && arqO['Resultado Banco do Brasil.xlsx'].situacao === 'Sem resposta' &&
  arqO['Resultado Banco do Brasil.xlsx'].comitente === 'Banco do Brasil', JO.acumulado.arquivos);
/* a resposta do comitente chega depois do nosso arquivo: a forte vence; e a fraca mais nova não volta */
const JO2 = roda('juntar-respostas.js', {
  'Dados do E-mail': [item({ arquivo: 'Resultado BB resposta.xlsx', recebido_em: '2026-12-15 10:00' }), item({ arquivo: 'nosso de novo.xlsx', recebido_em: '2026-12-15 11:00' })],
  'Ler Planilha': planilha([{ EVENTO: 'E', LOTE: 301, PLACA: 'BBB3A01', STATUS: 'Recusado', MODELO: 'L200', 'DATA EVENTO': 46367 }], 0).concat(planilha(nosso.slice(0, 1), 1)),
  'Ler Contraproposta': [semAba(0), semAba(1)], 'Ler Acumulado': [item(JO.acumulado)]
})[0].json.acumulado.r;
prova('juntar: resposta do comitente substitui a fraca', JO2[301].rp === 'Recusado' && JO2[301].forte);
prova('juntar: fraca mais nova não volta por cima', JO2[301].rp === 'Recusado' && JO2[301].resp_arq === 'Resultado BB resposta.xlsx');
prova('juntar C6: STATUS desconhecido falha alto', (lanca(() => roda('juntar-respostas.js', Object.assign({}, nosO, {
  'Ler Planilha': planilha([Object.assign({}, c6[0], { STATUS: 'Talvez' })], 0) }))) || '').indexOf('TALVEZ') >= 0);
prova('juntar VWFS: Condicional desconhecido falha alto', (lanca(() => roda('juntar-respostas.js', Object.assign({}, nosO, {
  'Ler Planilha': planilha([vw(205, '9536E723XPR000205', 'PESADO', 'reavaliar', 1)], 1) }))) || '').indexOf('REAVALIAR') >= 0);
prova('juntar: lote só com planilhas desconhecidas para quieto', roda('juntar-respostas.js', {
  'Dados do E-mail': [item({ arquivo: 'x.xlsx', recebido_em: '2026-12-14 10:00' })],
  'Ler Planilha': planilha([{ Nome: 'a', Valor: 1, Mais: 2, Outra: 3, Coluna: 4, Sexta: 5 }], 0), 'Ler Contraproposta': [semAba(0)] }).length === 0);

/* modo agenda */
const JA = roda('juntar-respostas.js', { 'Ler Acumulado': [item(A)] });
prova('agenda: acumulado passa igual', JA.length === 1 && JA[0].json.resumo.modo === 'agenda' && JSON.stringify(JA[0].json.acumulado.r) === JSON.stringify(A.r));
prova('agenda: sem acumulado ainda, para quieto', roda('juntar-respostas.js', { 'Ler Acumulado': [item({ error: { message: '404 - itemNotFound' } })] }).length === 0);
prova('acumulado 404 no e-mail começa vazio', Object.keys(roda('juntar-respostas.js', nosJ({ 'Ler Acumulado': [item({ error: { message: 'The resource could not be found', httpCode: '404' } })] }))[0].json.acumulado.r).length === 8);
prova('acumulado com outro erro falha alto', (lanca(() => roda('juntar-respostas.js', nosJ({ 'Ler Acumulado': [item({ error: { message: '503 Service Unavailable' } })] }))) || '').indexOf('503') >= 0);

/* Acumulado em Arquivo: grava só no modo e-mail */
prova('acumulado em arquivo: agenda não grava', roda('acumulado-em-arquivo.js', { 'Juntar Respostas': JA }).length === 0);
const AF = roda('acumulado-em-arquivo.js', { 'Juntar Respostas': [item(J)] })[0];
prova('acumulado em arquivo: caminho e conteúdo', AF.json.caminho === 'Painel%20de%20Resultados/_dados/acumulado-resultados.json' &&
  JSON.stringify(JSON.parse(Buffer.from(AF.binary.data.data, 'base64').toString('utf8')).r) === JSON.stringify(A.r));

/* ── Dados do E-mail: todo .xlsx, um item por anexo, hora de Brasília, em ordem ── */
const bin = (nome) => ({ fileName: nome, mimeType: 'x', data: 'eA==' });
const DE = roda('dados-do-email.js', {}, [
  { json: { id: 'm2', subject: 'ENC: VWFS', receivedDateTime: '2026-12-09T18:50:00Z', from: { emailAddress: { address: 'Fulano@LM.com.br' } } },
    binary: { attachment_0: bin('logo.png'), attachment_1: bin('Resultado_C2Y_1212.xlsx'), attachment_2: bin('Resultado Parcial Banco VWFS.xlsx') } },
  { json: { id: 'm1', subject: 'Mercado Pago', receivedDateTime: '2026-12-08T12:00:00Z' }, binary: { attachment_0: bin('Evento Mercado Pago 10.12.26.XLSX') } },
  { json: { id: 'm3', subject: 'Relatório', receivedDateTime: '2026-12-09T19:00:00Z' }, binary: { attachment_0: bin('relatorio.pdf') } },
  { json: { id: 'm4', subject: 'Sem anexo', receivedDateTime: '2026-12-09T19:00:00Z' } }
]);
prova('e-mail: todo .xlsx entra, um item por anexo', DE.length === 3, DE.map((d) => d.json.arquivo));
prova('e-mail: do mais velho para o mais novo', DE[0].json.message_id === 'm1' && DE[1].json.message_id === 'm2' && DE[2].json.anexo === 1);
prova('e-mail: hora de Brasília', DE[1].json.recebido_em === '2026-12-09 15:50', DE[1].json.recebido_em);
prova('e-mail: o .xlsx vira binary.data', DE[1].binary.data.fileName === 'Resultado_C2Y_1212.xlsx' && DE[1].json.de === 'fulano@lm.com.br');
prova('anexo de novo: mesma ordem e binário', roda('anexo-de-novo.js', { 'Dados do E-mail': DE }).map((d) => d.binary.data.fileName).join() === DE.map((d) => d.binary.data.fileName).join());

/* ── Montar Consultas ─────────────────────────────────────────────────── */
const nosC = { 'Juntar Respostas': [item({ acumulado: A })] };
const Q = roda('montar-consultas.js', nosC);
prova('consultas: uma parte para 8 ids', Q.length === 1 && Q[0].json.sql.indexOf('IN (1,2,3,4,5,6,7,8)') > 0);
prova('consultas: só SELECT', /^SELECT /.test(Q[0].json.sql) && !/\b(INSERT|UPDATE|DELETE|DROP|ROW_NUMBER)\b/i.test(Q[0].json.sql));
prova('consultas: o chassi vem por último', Q[0].json.cols[Q[0].json.cols.length - 1] === 'chassi' && Q[0].json.sql.indexOf('v.chassi') > 0);
const muitos = { r: {} };
for (let i = 1; i <= 901; i++) muitos.r[i] = { id: i };
prova('consultas: partes de 400', roda('montar-consultas.js', { 'Juntar Respostas': [item({ acumulado: muitos })] }).length === 3);

/* ── Cruzar Respostas: uma negociação sintética por caso ──────────────── */
const COLS = Q[0].json.cols;
const neg = (o) => COLS.map((c) => (o[c] === undefined ? null : o[c]));
const base = { evento_fim: '2026-12-09 18:00', evento_nome: 'Evento X - 09/12/26', loja_vendedora: 9830 };
const bOut = { evento_fim: '2026-12-11 17:00', evento_nome: 'Evento Exclusivo C6 Auto - 11/12/26', loja_vendedora: 77 };
const bVw = { evento_fim: '2026-12-12 11:00', evento_nome: 'Pesados VWFS - 12/12/26', loja_vendedora: 78 };
const negs = [
  neg(Object.assign({}, base, { anuncio: 1, neg: 11, status: 2, oferta: 101, valor: 70000, loja: 1, cnpj: '11.111.111/0001-11', t_sit: 1 })),
  neg(Object.assign({}, base, { anuncio: 2, neg: 12, status: 2, oferta: 102, valor: 54600, loja: 9830, cnpj: '00.389.481/0010-60',
    loja_comprador: 2, cnpj_comprador: '22.222.222/0001-22', contra_sis: 54600, contras: 1, t_pago: '2026-12-11 10:00' })),
  neg(Object.assign({}, base, { anuncio: 3, neg: 13, status: 7, oferta: 103, valor: 30000, loja: 3, cnpj: '33333333000133' })),
  neg(Object.assign({}, base, { anuncio: 4, neg: 14, status: 14, oferta: 104, valor: 30000, loja: 4, cnpj: '44444444000144' })),
  neg(Object.assign({}, base, { anuncio: 5, neg: 15, status: 13, oferta: 105, valor: 30000, loja: 5, cnpj: '55555555000155' })),
  neg(Object.assign({}, base, { anuncio: 6, neg: 16, status: 15, oferta: 106, valor: 40300, loja: 6, cnpj: '66666666000166', contra_sis: 40400, contras: 1 })),
  neg(Object.assign({}, base, { anuncio: 6, neg: 6, status: 7, evento_fim: '2026-11-20 18:00', valor: 1 })),
  neg(Object.assign({}, base, { anuncio: 7, neg: 17, status: 18, evento_fim: '2026-12-04 18:00', oferta: 107, valor: 34000, loja: 7, cnpj: '77777777000177',
    t_cancelada: '2026-12-08 09:00', contras: 2, contra_sis: 36800 })),
  /* os outros comitentes */
  neg(Object.assign({}, bOut, { anuncio: 101, neg: 1101, status: 3, oferta: 1, valor: 40000, loja: 10, cnpj: '10101010000101', loja_nome: 'LOJA C6', placa: 'CCC6A01', chassi: '9BWAAAAAAAAAAAA01' })),
  neg(Object.assign({}, bOut, { anuncio: 102, neg: 1102, status: 11, placa: 'CCC6A02' })),
  neg(Object.assign({}, bVw, { anuncio: 201, neg: 1201, status: 2, oferta: 2, valor: 150000, loja: 2, cnpj: '22222222000122', loja_nome: 'LOJA DOIS', placa: 'VVV201', chassi: '9536E723XPR000201' })),
  neg(Object.assign({}, bVw, { anuncio: 202, neg: 1202, status: 2, oferta: 3, valor: 1000, loja: 3, cnpj: '33333333000133', placa: 'XXX9999' })),
  neg(Object.assign({}, bVw, { anuncio: 203, neg: 1203, status: 14, placa: 'VVV203', chassi: 'OUTROCHASSI000203' })),
  neg(Object.assign({}, bVw, { anuncio: 204, neg: 1204, status: 13, oferta: 4, valor: 80000, loja: 4, cnpj: '44444444000144', placa: 'VVV204' })),
  neg(Object.assign({}, bOut, { anuncio: 301, neg: 1301, status: 13, evento_nome: 'Novidades Banco do Brasil - 11/12/26', placa: 'BBB3A01' }))
];
const carteira = { gerado_em: '2026-12-14 06:00:17', consultores: ['Ana', 'Bia'], cnpj: { '11111111000111': 0, '22222222000122': 1 },
  nome: { 'LOJA SETE': 1 } };
const QO = roda('montar-consultas.js', { 'Juntar Respostas': [item(JO)] });
const nosP = {
  'Juntar Respostas': [item(JO)], 'Montar Consultas': QO,
  'MCP Consultas': [item({ structuredContent: { columns: ['total', 'linhas'], rows: [[negs.length, JSON.stringify(negs)]] } })],
  'Ler Carteira': [item(carteira)]
};
const CR = roda('cruzar-respostas.js', nosP)[0].json;
const L = {};
CR.dados.linhas.forEach((l) => { L[l.id] = l; });
prova('cruzar LM: aprovado e aguardando pagamento confere', L[1].cf === 'Confere' && L[1].pg === 'Aguardando pagamento' && L[1].ds === 'Vendido' && L[1].cn === 'Ana');
prova('cruzar LM: vencedora da loja vendedora usa o comprador do lance', L[2].nt.length === 0 && L[2].cn === 'Bia', L[2].nt);
prova('cruzar LM: pagamento confirmado na transação = Pago', L[2].pg === 'Pago' && L[2].ds === 'Vendido na contraproposta');
prova('cruzar LM: contra na centena confere', L[2].cf === 'Confere');
prova('cruzar LM: retirado e vendido diverge', L[3].cf === 'Divergente' && L[3].pg === 'Pago', L[3]);
prova('cruzar LM: aprovado e rejeitado no sistema diverge', L[4].cf === 'Divergente' && L[4].ds === 'Recusado pela LM');
prova('cruzar LM: retirado e ainda em análise do vendedor = pendente', L[5].cf === 'Pendente' && L[5].ds === 'Aguardando a LM no sistema');
prova('cruzar LM: contra com valor diferente no sistema diverge', L[6].cf === 'Divergente' && L[6].nt[0].indexOf('40400') >= 0, L[6].nt);
prova('cruzar LM: escolhe a negociação do evento respondido', L[6].st === 15);
prova('cruzar LM: venda cancelada', L[7].pg === 'Cancelada' && L[7].ds === 'Venda cancelada' && L[7].cf === 'Confere');
prova('cruzar LM: consultor pela razão social', L[7].cn === 'Bia');
prova('cruzar LM: sem negociação = não encontrado', L[8].cf === 'Não encontrado' && L[8].pg === 'Sem venda');
prova('cruzar LM: evento sem a data do banco', L[1].ev === 'Evento X');
prova('cruzar LM: sem consultor = vazio', L[3].cn === '');
prova('cruzar C6: aprovado e em confirmação confere', L[101].cf === 'Confere' && L[101].pg === 'Em confirmação' && L[101].la === 40000 && L[101].vv === 40000);
prova('cruzar C6: sem lance e sem ofertas confere', L[102].cf === 'Confere' && L[102].vv === null && L[102].ev === 'Evento Exclusivo C6 Auto');
prova('cruzar VWFS: comprador do sistema e consultor', L[201].rz === 'LOJA DOIS' && L[201].cn === 'Bia' && L[201].ct === '5201' && L[201].cf === 'Confere');
prova('cruzar VWFS: sem lance e vendido diverge, placa diferente vira nota', L[202].cf === 'Divergente' && L[202].nt.some((n) => n.indexOf('XXX9999') >= 0), L[202].nt);
prova('cruzar VWFS: recusado e rejeitado confere; chassi fora do arquivo vira nota', L[203].cf === 'Confere' && L[203].nt.some((n) => n.indexOf('OUTROCHASSI') >= 0), L[203].nt);
prova('cruzar VWFS: condicional em 13 = pendente', L[204].cf === 'Pendente' && L[204].ds === 'Aguardando o comitente no sistema');
prova('cruzar BB: aguardando em 13 = pendente', L[301].cf === 'Pendente' && L[301].cm === 'Banco do Brasil' && L[301].ev === 'Novidades Banco do Brasil');
prova('cruzar BB: sem negociação = não encontrado', L[302].cf === 'Não encontrado');
const arqC = {};
CR.dados.arquivos.forEach((a) => { arqC[a.comitente] = a; });
prova('cruzar: cartão com um arquivo por comitente', Object.keys(arqC).sort().join() === 'Banco do Brasil,C6,LM,VWFS Pesados', Object.keys(arqC));
prova('cruzar: no cartão, a resposta do banco e não o nosso arquivo', arqC['VWFS Pesados'].arquivo === 'Resultado_t2y_1212.xlsx');
prova('cruzar: pacote incompleto falha alto', !!lanca(() => roda('cruzar-respostas.js', Object.assign({}, nosP, {
  'MCP Consultas': [item({ structuredContent: { columns: ['total', 'linhas'], rows: [[negs.length + 1, JSON.stringify(negs)]] } })] }))));
prova('cruzar: sem carteira falha alto', !!lanca(() => roda('cruzar-respostas.js', Object.assign({}, nosP, { 'Ler Carteira': [item({})] }))));

/* ── Montar Painel ────────────────────────────────────────────────────── */
const pecas = roda(path.join('n8n', 'pecas-tema.js'), {});
const nosM = Object.assign({ 'Cruzar Respostas': [item(CR)], 'Peças do Tema': pecas }, nosP);
const out = roda('montar-painel.js', nosM)[0].json;
const html = out.html;
const k = out.resumo.kpi;
prova('painel: KPI vendidos (2,3,7)', k.vendidos === 6 && k.valor === 70000 + 54600 + 30000 + 40000 + 150000 + 1000, k);
prova('painel: KPI pagos e em aberto', k.pagos === 2 && k.abertos === 4, k);
prova('painel: com lance tira o Sem lance', k.lance === k.n - 3, k);
prova('painel: funil contido', out.resumo.funil.every((f, i, a) => !i || f[1] <= a[i - 1][1]), out.resumo.funil);
prova('painel: divergentes + não encontrado', k.divergentes === 6 && k.pendentes === 3, k);
prova('painel: dados no HTML', JSON.parse(html.slice(html.lastIndexOf('APP(') + 4, html.lastIndexOf(');</script>'))).linhas.length === CR.dados.linhas.length);
prova('painel: sem Cruzar Respostas falha alto', !!lanca(() => roda('montar-painel.js', Object.assign({}, nosM, { 'Cruzar Respostas': [item({})] }))));
const V = roda('virar-arquivo.js', {}, [item(out)])[0];
prova('virar arquivo: caminho e BOM', V.json.caminho === 'Painel%20de%20Resultados/painel-resultados.html' &&
  Buffer.from(V.binary.data.data, 'base64').toString('utf8').charCodeAt(0) === 0xFEFF);

/* ── a cadeia de n8n/ dá o mesmo resultado da fonte ───────────────────── */
const n8n = (f) => path.join('n8n', f);
const pagina = (h) => [h.slice(0, h.indexOf('<script>')), h.slice(h.lastIndexOf('APP('))];
if (fs.existsSync(path.join(__dirname, 'n8n', 'cruzar-respostas.js'))) {
  [['juntar-respostas.js', nosJ()], ['juntar-respostas.js', nosO], ['montar-consultas.js', nosC], ['cruzar-respostas.js', nosP]].forEach((p) => {
    prova('n8n/' + p[0] + ' = fonte', JSON.stringify(roda(n8n(p[0]), p[1])) === JSON.stringify(roda(p[0], p[1])));
  });
  const ev = [{ json: { id: 'm', receivedDateTime: '2026-12-09T18:50:00Z' }, binary: { attachment_0: bin('a.xlsx'), attachment_1: bin('b.xlsx') } }];
  prova('n8n/dados-do-email.js = fonte', JSON.stringify(roda(n8n('dados-do-email.js'), {}, ev)) === JSON.stringify(roda('dados-do-email.js', {}, ev)));
  const dv = roda(n8n('montar-painel.js'), Object.assign({}, nosM, { 'Cruzar Respostas': [item(roda(n8n('cruzar-respostas.js'), nosP)[0].json)] }))[0].json;
  prova('n8n/montar-painel.js = fonte (página e dados)', JSON.stringify(pagina(dv.html)) === JSON.stringify(pagina(html)) &&
    JSON.stringify(dv.resumo.kpi) === JSON.stringify(out.resumo.kpi));
  prova('n8n/virar-arquivo.js = fonte', roda(n8n('virar-arquivo.js'), {}, [item(out)])[0].binary.data.data === V.binary.data.data);
  prova('n8n/acumulado-em-arquivo.js = fonte', roda(n8n('acumulado-em-arquivo.js'), { 'Juntar Respostas': [item(J)] })[0].binary.data.data === AF.binary.data.data);
} else {
  prova('n8n/ gerado (node _prepara-n8n.js)', false);
}

/* ── forma dos arquivos ───────────────────────────────────────────────── */
const fonte = fs.readFileSync(path.join(__dirname, 'montar-painel.js'), 'utf8');
const corpo = (nome) => { const i = fonte.indexOf('function ' + nome + '('); const j = fonte.indexOf('\n}\n', i); return fonte.slice(i, j); };
['calcula', 'APP'].forEach((f) => {
  const c = corpo(f);
  prova(f + ': existe', c.length > 500);
  prova(f + ': sem barra invertida', c.indexOf(String.fromCharCode(92)) < 0);
  prova(f + ': sem template literal', c.indexOf(String.fromCharCode(96)) < 0);
});
prova('html: sem requisição de rede', !/(src|href)="https?:/.test(html) && html.indexOf('@import') < 0 && html.indexOf('url(http') < 0);
prova('html: abre no escuro', html.indexOf('data-tema="escuro"') > 0);
prova('html: sem e-mail nem telefone de comprador', html.indexOf('"em":') < 0 && html.indexOf('a@x') < 0);
const bloco = (s) => s.slice(s.indexOf('function normNome'), s.indexOf('/* NORMNOME:FIM */'));
const norm = (s) => s.split(String.fromCharCode(13)).join('');
const daCarteira = norm(fs.readFileSync(path.join(__dirname, '..', 'carteira-comercial', 'tratar-carteira.js'), 'utf8'));
prova('normNome idêntica à da Carteira Comercial', bloco(norm(fs.readFileSync(path.join(__dirname, 'cruzar-respostas.js'), 'utf8'))) === bloco(daCarteira));
fs.readdirSync(path.join(__dirname, 'n8n')).forEach((f) => {
  const kb = Buffer.byteLength(fs.readFileSync(path.join(__dirname, 'n8n', f), 'utf8')) / 1024;
  prova('n8n/' + f + ' cabe num nó (≤ 56 KB)', kb <= 56, Math.round(kb) + ' KB');
});

console.log((falhas ? '✗ ' : '✓ ') + ok + ' provas passaram' + (falhas ? ', ' + falhas + ' falharam' : ''));
process.exit(falhas ? 1 : 0);
