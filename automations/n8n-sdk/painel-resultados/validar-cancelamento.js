/* Nó Code "Validar Cancelamento" — a gravação do cancelamento lançado à mão (POST paineis/resultados-cancelar, 24/12).

   Entra: a conta (Conferir Acesso (Cancelar)), o pedido (Webhook Cancelar → body, abaixo) e, no $input, a linha que a
   Data Table "Resultados Cancelamentos" já tem para a negociação (sem linha, um item vazio).
     body { neg, placa, veiculo, anuncio, comitente, comprador, cnpj, consultor, valor, data, solicitante, segmento, taxa,
            motivo, descricao, manter: [ids dos anexos que ficam], novos: [{ nome, b64 }], pg_antes, mc_antes, pg_banco }
     ou   { neg, desfazer: true, pg_antes, mc_antes, pg_depois, mc_depois }
   Sai: UM item
     acao = 'gravar'    → gravar (a linha, upsert pelo neg), historico (uma linha para "Resultados Historico"), arquivos
                          (os anexos novos, que o SharePoint recebe ANTES da linha) e resposta { ok, neg, registro }
     acao = 'responder' → status 400/403 e resposta { ok: false, mensagem }

   Regras: grava quem tem pode_gravar; data, solicitante, segmento e motivo obrigatórios; Outros pede a descrição; a data
   não passa de hoje; taxa em branco ou de zero para cima. Anexos: PDF, imagem ou e-mail (.eml, .msg), conferidos pelo
   começo do arquivo, até 8 MB por gravação e 10 por negociação. Desfazer marca ativo = nao e guarda o resto da linha. Tirar um
   anexo tira da linha; o arquivo fica no SharePoint. Quem e quando vêm da conta e do relógio do n8n, não do pedido. */
const MOTIVOS = ['Falta de pagamento do cliente', 'Desistência do comprador', 'Comitente retirou a placa',
  'Veículo com problema não informado', 'Erro no anúncio', 'Duplicidade', 'Outros'];
const SEGMENTOS = ['Cars2You', 'Trucks2you'];
const MIMES = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp',
  eml: 'message/rfc822', msg: 'application/vnd.ms-outlook' };
const MAX_BYTES = 8 * 1024 * 1024;
const MAX_ANEXOS = 10;
const PASTA = ['Painel de Resultados', '_dados', 'cancelamentos'];
const txt = (x) => String(x === null || x === undefined ? '' : x).trim();
const eu = $('Conferir Acesso (Cancelar)').first().json;
let pedido = $('Webhook Cancelar').first().json.body;
if (typeof pedido === 'string') { try { pedido = JSON.parse(pedido); } catch (e) { pedido = null; } }
pedido = pedido && typeof pedido === 'object' ? pedido : {};
const neg = txt(pedido.neg);
const atual = $input.all().map((i) => i.json).find((r) => r && neg && txt(r.neg) === neg) || null;
const ativo = !!atual && txt(atual.ativo) === 'sim';

function responder(status, mensagem) {
  return [{ json: { acao: 'responder', status: status, resposta: { ok: false, mensagem: mensagem } } }];
}
function lista(s) { try { const l = JSON.parse(txt(s) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
/* o começo do arquivo tem de ser o do tipo que o nome diz */
function confere(ext, buf) {
  const ini = buf.slice(0, 1024).toString('latin1');
  const hex = buf.slice(0, 8).toString('hex');
  if (ext === 'pdf') return ini.indexOf('%PDF') >= 0;
  if (ext === 'png') return hex.indexOf('89504e47') === 0;
  if (ext === 'jpg' || ext === 'jpeg') return hex.indexOf('ffd8ff') === 0;
  if (ext === 'gif') return ini.indexOf('GIF8') === 0;
  if (ext === 'webp') return ini.indexOf('RIFF') === 0 && ini.slice(8, 12) === 'WEBP';
  if (ext === 'msg') return hex === 'd0cf11e0a1b11ae1';
  return ext === 'eml' && ini.indexOf(String.fromCharCode(0)) < 0 && /^[A-Za-z0-9-]+:/m.test(ini);
}

if (!eu.pode_gravar) return responder(403, 'Sua conta só lê esta página: nada foi gravado.');
if (!/^[0-9]{1,12}$/.test(neg)) return responder(400, 'Negociação inválida.');
const agora = new Date(Date.now() - 3 * 3600000).toISOString();
const em = agora.slice(0, 16).split('T').join(' ');
const quem = txt(eu.nome) || txt(eu.usuario);
const COLS = ['neg', 'placa', 'veiculo', 'anuncio', 'comitente', 'comprador', 'cnpj', 'consultor', 'valor_venda', 'data_solicitacao',
  'solicitante', 'segmento', 'valor_taxa', 'motivo', 'descricao', 'anexos', 'ativo', 'quem', 'usuario', 'alterado_em'];
const hist = (acao, pgAntes, pg, mcAntes, mc, obs, g) => ({ neg: neg, placa: g.placa, comitente: g.comitente, acao: acao,
  pagamento_antes: pgAntes, pagamento: pg, motivo_antes: mcAntes, motivo: mc, obs: obs, quem: quem, usuario: txt(eu.usuario), em: em });

if (pedido.desfazer === true) {
  if (!ativo) return responder(400, 'Esta negociação não tem cancelamento lançado: nada a desfazer.');
  const g = {};
  COLS.forEach((c) => { g[c] = txt(atual[c]); });
  g.ativo = 'nao'; g.quem = quem; g.usuario = txt(eu.usuario); g.alterado_em = em;
  return [{ json: { acao: 'gravar', neg: neg, arquivos: [], gravar: g,
    historico: hist('desfez o cancelamento', 'Cancelada', txt(pedido.pg_depois), txt(atual.motivo), txt(pedido.mc_depois), '', g),
    resposta: { ok: true, neg: neg, registro: null } } }];
}

const data = txt(pedido.data);
const solicitante = txt(pedido.solicitante);
const segmento = txt(pedido.segmento);
const motivo = txt(pedido.motivo);
const descricao = txt(pedido.descricao);
const dia = /^20[0-9]{2}-[0-9]{2}-[0-9]{2}$/.test(data) ? new Date(data + 'T00:00:00Z') : null;
if (!dia || isNaN(dia.getTime()) || dia.toISOString().slice(0, 10) !== data) return responder(400, 'Informe a data da solicitação.');
if (data > agora.slice(0, 10)) return responder(400, 'A data da solicitação não pode passar de hoje.');
if (!solicitante) return responder(400, 'Informe o solicitante.');
if (solicitante.length > 80) return responder(400, 'O solicitante passa de 80 caracteres.');
if (SEGMENTOS.indexOf(segmento) < 0) return responder(400, 'Escolha o segmento: Cars2You ou Trucks2you.');
if (MOTIVOS.indexOf(motivo) < 0) return responder(400, 'Escolha o motivo do cancelamento.');
if (motivo === 'Outros' && !descricao) return responder(400, 'No motivo Outros, descreva o que aconteceu.');
if (descricao.length > 1000) return responder(400, 'A descrição passa de 1.000 caracteres.');
const numero = (x) => (txt(x) === '' ? '' : Number(x));
const taxa = numero(pedido.taxa);
const valor = numero(pedido.valor);
if (taxa !== '' && !(taxa >= 0 && taxa < 1e8)) return responder(400, 'Valor da taxa inválido.');
if (valor !== '' && !(valor >= 0 && valor < 1e10)) return responder(400, 'Valor da venda inválido.');

/* anexos: os que ficam (só ids que a linha já tem) e os novos */
const antigos = atual ? lista(atual.anexos) : [];
const manter = Array.isArray(pedido.manter) ? pedido.manter.map(txt) : [];
const ficam = ativo ? antigos.filter((a) => manter.indexOf(a.id) >= 0) : [];
const novos = Array.isArray(pedido.novos) ? pedido.novos : [];
if (ficam.length + novos.length > MAX_ANEXOS) return responder(400, 'São até 10 anexos por negociação.');
const arquivos = [];
let bytes = 0;
for (let i = 0; i < novos.length; i++) {
  const nome = txt(novos[i] && novos[i].nome).split('/').pop().slice(-120);
  const ext = nome.indexOf('.') > 0 ? nome.split('.').pop().toLowerCase() : '';
  if (!MIMES[ext]) return responder(400, 'Anexo fora da lista: ' + (nome || 'sem nome') + '. Vale PDF, imagem (PNG, JPG, GIF, WEBP) ou e-mail (EML, MSG).');
  const buf = Buffer.from(txt(novos[i].b64), 'base64');
  if (!buf.length) return responder(400, 'O anexo ' + nome + ' chegou vazio.');
  bytes += buf.length;
  if (bytes > MAX_BYTES) return responder(400, 'Os anexos novos passam de 8 MB. Envie em mais de uma gravação.');
  if (!confere(ext, buf)) return responder(400, 'O arquivo ' + nome + ' não parece ser do tipo ' + ext.toUpperCase() + '.');
  const id = Date.now().toString(36) + '-' + i + Math.random().toString(36).slice(2, 6);
  const arq = id + '-' + nome.normalize('NFD').replace(/[^A-Za-z0-9._-]+/g, '_').slice(-60);
  arquivos.push({ id: id, nome: nome, mime: MIMES[ext], tam: buf.length, arq: arq,
    caminho: PASTA.concat([neg, arq]).map((p) => encodeURIComponent(p)).join('/'), b64: buf.toString('base64') });
}
const anexos = ficam.concat(arquivos.map((a) => ({ id: a.id, nome: a.nome, mime: a.mime, tam: a.tam, arq: a.arq })));

const gravar = {
  neg: neg, placa: txt(pedido.placa).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8), veiculo: txt(pedido.veiculo).slice(0, 120),
  anuncio: txt(pedido.anuncio).replace(/[^0-9]/g, '').slice(0, 12), comitente: txt(pedido.comitente).slice(0, 80),
  comprador: txt(pedido.comprador).slice(0, 160), cnpj: txt(pedido.cnpj).replace(/[^0-9]/g, '').slice(0, 14),
  consultor: txt(pedido.consultor).slice(0, 80), valor_venda: txt(valor), data_solicitacao: data, solicitante: solicitante, segmento: segmento,
  valor_taxa: taxa === '' ? '' : String(Math.round(taxa * 100) / 100), motivo: motivo, descricao: descricao, anexos: JSON.stringify(anexos), ativo: 'sim',
  quem: quem, usuario: txt(eu.usuario), alterado_em: em
};
const ROT = { data_solicitacao: 'data', solicitante: 'solicitante', segmento: 'segmento', valor_taxa: 'taxa', motivo: 'motivo', descricao: 'descrição', anexos: 'anexos' };
const mudou = ativo ? Object.keys(ROT).filter((c) => txt(atual[c]) !== gravar[c]) : [];
if (ativo && !mudou.length) return responder(400, 'Nada mudou: o que está na tela já está gravado.');
const partes = [];
if (ativo) partes.push('Mudou: ' + mudou.map((c) => ROT[c]).join(', ') + '.');
if (descricao) partes.push(descricao);
if (anexos.length) partes.push('Anexos: ' + anexos.map((a) => a.nome).join(', ') + '.');
return [{ json: {
  acao: 'gravar', neg: neg, gravar: gravar, arquivos: arquivos,
  historico: hist(ativo ? 'alterou o cancelamento' : 'cancelou', ativo ? 'Cancelada' : txt(pedido.pg_antes), 'Cancelada',
    ativo ? txt(atual.motivo) : txt(pedido.mc_antes), motivo, partes.join(' '), gravar),
  resposta: { ok: true, neg: neg, registro: { dt: data, so: solicitante, sg: segmento, tx: taxa === '' ? null : Number(gravar.valor_taxa), mo: motivo,
    ds: descricao, ax: anexos.map((a) => ({ id: a.id, nome: a.nome, tam: a.tam })), quem: quem, em: em } }
} }];
