/* Nó Code "Validar Salvar" do workflow Carteira Clientes (Parte 4 do PLANO).

   Entra: a linha atual da loja ($input: Data Table get por CNPJ; vazio = loja não existe), o pedido
   (Webhook Salvar → body { cnpj, versao, mudancas: { campo: valor } }), o Conferir Acesso e os usuários.
   Sai: UM item
     acao = 'gravar'    → gravar: { colunas a mudar + versao + alterado_em + alterado_por }, cnpj, versao_lida,
                          historico: [{ cnpj, razao_social, campo, antes, depois, quem, em }], resposta (a de sucesso)
     acao = 'responder' → status (200 sem mudança · 400 · 403 · 404 · 409) e resposta { ok, mensagem, ... }

   Regras (PLANO, Parte 4 e D7): só quem tem pode_gravar; só os 13 campos e o consultor; consultor só com
   pode_trocar_consultor; lista fechada aceita valor da lista, vazio, ou o valor antigo "fora da lista" sem mexer;
   data AAAA-MM-DD válida ou vazia; tamanho da seção 2; versão lida = versão da tabela (senão 409 com a linha atual).
   A trava de verdade é o nó Gravar, que só altera a linha se a versão ainda for a lida. */
/*__CAMPOS__*/
/*__COMUM__*/
const eu = $('Conferir Acesso (Salvar)').first().json;
const usuarios = $('Ler Usuarios (Salvar)').all().map((i) => i.json);
let pedido = $('Webhook Salvar').first().json.body;
if (typeof pedido === 'string') { try { pedido = JSON.parse(pedido); } catch (e) { pedido = null; } }
pedido = pedido && typeof pedido === 'object' ? pedido : {};
const atual = $input.all().map((i) => i.json).find((r) => r && r.cnpj) || null;

function responder(status, mensagem, extra) {
  const r = Object.assign({ ok: status === 200, mensagem: mensagem }, extra || {});
  return [{ json: { acao: 'responder', status: status, resposta: r } }];
}
const linhaDe = (r) => ({ linha: paraLinha(r), alterado_por: txt(r.alterado_por), alterado_em: txt(r.alterado_em) });

function dataValida(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] && +m[1] >= 2000 && +m[1] <= 2100;
}

function validar() {
  if (!eu.pode_gravar) return responder(403, 'Sua conta não pode gravar nesta página.');
  const cnpj = txt(pedido.cnpj);
  if (!cnpj) return responder(400, 'Pedido sem CNPJ.');
  if (!atual || txt(atual.cnpj) !== cnpj) return responder(404, 'Loja não encontrada: ' + cnpj + '.');
  const mud = pedido.mudancas;
  if (!mud || typeof mud !== 'object' || Array.isArray(mud) || !Object.keys(mud).length) return responder(400, 'Nada para gravar.');
  const versaoLida = Number(pedido.versao);
  const versaoAtual = Number(atual.versao) || 1;

  const gravar = {};
  const historico = [];
  const quem = txt(eu.nome) || txt(eu.usuario);
  const em = agoraBr();
  const chaves = Object.keys(mud);
  for (let i = 0; i < chaves.length; i++) {
    const col = chaves[i];
    const c = CAMPOS.find((x) => x.col === col);
    if (!c || !c.edit) return responder(400, 'Campo não editável: ' + col + '.');
    const bruto = mud[col];
    if (bruto !== null && typeof bruto === 'object') return responder(400, 'Valor inválido em ' + c.rot + '.');
    const v = txt(bruto).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '');
    const antes = txt(atual[col]);
    if (v === antes) continue;
    if (col === 'consultor') {
      if (!eu.pode_trocar_consultor) return responder(403, 'Sua conta não pode trocar o consultor.');
      if (consultoresDe([atual], usuarios).indexOf(v) < 0) return responder(400, 'Consultor fora da lista: ' + v + '.');
    } else if (c.lista && v && LISTAS[c.lista].indexOf(v) < 0) {
      return responder(400, c.rot + ': "' + v + '" não está na lista.');
    }
    if (c.data && v && !dataValida(v)) return responder(400, c.rot + ': data inválida (use AAAA-MM-DD).');
    if (c.max && v.length > c.max) return responder(400, c.rot + ': no máximo ' + c.max + ' caracteres.');
    gravar[col] = v;
    historico.push({ cnpj: cnpj, razao_social: txt(atual.razao_social), campo: col, antes: antes, depois: v, quem: quem, em: em });
  }
  if (versaoLida !== versaoAtual) {
    return responder(409, 'Esta loja foi alterada por ' + (txt(atual.alterado_por) || 'outra pessoa') +
      (txt(atual.alterado_em) ? ' em ' + txt(atual.alterado_em) : '') + '. Confira e salve de novo.', linhaDe(atual));
  }
  if (!historico.length) return responder(200, 'Nada mudou.', linhaDe(atual));
  /* troca de consultor à mão (21/12): a distribuição automática deixa a loja em paz; para Marketing, a loja entra na fila.
     A origem e a data da troca (23/12) valem para a faixa 0 - Onboarding, refeita na rodada das 5h30 */
  if ('consultor' in gravar) {
    gravar.origem_consultor = gravar.consultor === MARKETING ? 'marketing' : 'manual';
    if (gravar.consultor === MARKETING) gravar.marketing_desde = em.slice(0, 10);
    gravar.distribuido_em = gravar.consultor === MARKETING || gravar.consultor === SEM_CONSULTOR ? '' : em.slice(0, 10);
    gravar.origem_carteira = 'Transferida de ' + (txt(atual.consultor) || SEM_CONSULTOR) + ' em ' + em.slice(8, 10) + '/' + em.slice(5, 7);
  }

  gravar.versao = versaoAtual + 1;
  gravar.alterado_em = em;
  gravar.alterado_por = quem;
  const nova = Object.assign({}, atual, gravar);
  return [{ json: {
    acao: 'gravar', status: 200, cnpj: cnpj, versao_lida: versaoAtual, gravar: gravar, historico: historico,
    resposta: Object.assign({ ok: true, mensagem: 'Salvo.' }, linhaDe(nova))
  } }];
}
return validar();
