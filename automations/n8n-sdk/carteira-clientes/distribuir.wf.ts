import { workflow, node, trigger, expr, newCredential } from '@n8n/workflow-sdk';

/* Distribuir Carteira (pedido de 21/12/2026): todo dia 5h30, as lojas novas da Cars2You e da Trucks2you entram na
   Carteira Clientes com o consultor Marketing; com oferta, vão para o consultor do segmento com menos lojas; as
   distribuídas sem acesso em 6 meses voltam ao Marketing. Cada troca vai para a Carteira Historico.
   Gerado por carteira-clientes/monta_wf.js (monta_distribuir.js). Não editar à mão. */

const agenda = trigger({
  type: 'n8n-nodes-base.scheduleTrigger',
  version: 1.3,
  config: { name: 'Todo dia 5h30', position: [0, 0], parameters: { rule: { interval: [{ field: 'cronExpression', expression: "30 5 * * *" }] } } }
});

const rodar = trigger({ type: 'n8n-nodes-base.manualTrigger', version: 1, config: { name: 'Rodar', position: [0, 224] } });

const lerCart = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: "Ler Carteira",
    position: [224,96],
    executeOnce: true,
    alwaysOutputData: true,
    parameters: { resource: 'row', operation: 'get', dataTableId: { __rl: true, mode: 'id', value: "4BhRj8bWFZyaPG9N", cachedResultName: "Carteira Clientes" }, returnAll: true }
  }
});

const lerContas = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: "Ler Contas",
    position: [448,96],
    executeOnce: true,
    alwaysOutputData: true,
    parameters: { resource: 'row', operation: 'get', dataTableId: { __rl: true, mode: 'id', value: "yYnCUsiEcGeQf8lX", cachedResultName: "Acesso Paineis" }, returnAll: true }
  }
});

const consultas = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Montar Consultas",
    position: [672,96],
    executeOnce: true,
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "/* Nó Code \"Montar Consultas\" do workflow Distribuir Carteira (distribuição automática, pedido de 21/12/2026).\n\n   Entra: as linhas da Data Table \"Carteira Clientes\" ($('Ler Carteira')). Sai: dois itens para o MCP do banco, cada\n   um numa linha só (COUNT(*) + JSON_ARRAYAGG, o teto de 50 linhas do MCP):\n     lojas   as lojas acompanhadas pela distribuição: Cars2You (WL 7) e Trucks2you (WL 4) cadastradas desde INICIO,\n             mais os CNPJ que estão com o Marketing ou foram distribuídos (origem_consultor marketing/distribuicao),\n             com a última oferta e o último acesso de cada loja\n     ativos  os CNPJ da carteira com acesso nos últimos 6 meses (desempate da distribuição)\n   Lojas fora: apagadas, com \"teste\" no nome e as de comitente (event_shops), como nos painéis.\n   Medido em 21/12 pela conexão direta: lojas de um ano de cadastros (2.815) 7,6 s; ativos com 2.303 CNPJ 3,6 s\n   (com o piso de id no EXISTS; sem ele, 11,6 s). O MCP corta em ~16 s. */\nconst INICIO = '2026-12-21';          /* dia em que a distribuição ligou: só cadastro daqui pra frente (Thomas, 21/12) */\nconst PISO_ACESSO = 2397202;          /* id do access_logs em 21/06/2026: só estreita a busca; a data é que vale */\nconst DB = 'cars2you_production';\nconst txt = (x) => String(x === null || x === undefined ? '' : x).trim();\nconst so14 = (x) => { if (/[A-Za-z]/.test(txt(x))) return ''; const d = txt(x).replace(/\\D/g, ''); return d && d.length <= 14 ? d.padStart(14, '0') : ''; };\nconst linhas = $('Ler Carteira').all().map((i) => i.json).filter((r) => r && r.cnpj);\n\nconst acompanhados = {};\nconst daCarteira = {};\nlinhas.forEach((r) => {\n  const c = so14(r.cnpj);\n  if (!c) return;\n  const o = txt(r.origem_consultor);\n  if (o === 'marketing' || o === 'distribuicao') acompanhados[c] = 1;\n  else daCarteira[c] = 1;\n});\nconst lista = (o) => Object.keys(o).map((c) => \"'\" + c + \"'\").join(',');\nconst LOJA_OK = \"s.deleted_at IS NULL AND s.whitelabel_id IN (4, 7) AND s.name NOT LIKE '%teste%'\" +\n  \" AND s.id NOT IN (SELECT es.shop_id FROM event_shops es WHERE es.shop_id IS NOT NULL)\";\nconst UF = \"(SELECT MIN(CASE WHEN CHAR_LENGTH(TRIM(sa.state)) = 2 THEN UPPER(TRIM(sa.state)) END)\" +\n  \" FROM shop_addresses sa WHERE sa.shop_id = s.id AND sa.deleted_at IS NULL)\";\nconst CIDADE = \"(SELECT MIN(TRIM(sa.city)) FROM shop_addresses sa WHERE sa.shop_id = s.id AND sa.deleted_at IS NULL)\";\nconst ULT_OFERTA = \"(SELECT DATE_FORMAT(MAX(o.created_at), '%Y-%m-%d') FROM offers o\" +\n  \" WHERE o.buyer_shop_id = s.id AND o.deleted_at IS NULL AND o.price > 0)\";\nconst ULT_ACESSO = \"(SELECT DATE_FORMAT(MAX(al.created_at), '%Y-%m-%d') FROM access_logs al WHERE al.shop_id = s.id)\";\n/* cadastros dos últimos 30 dias (nunca antes do início): os mais antigos já estão na tabela e voltam pelo CNPJ */\nconst quem = \"s.created_at >= GREATEST('\" + INICIO + \"', DATE_SUB(CURDATE(), INTERVAL 30 DAY))\" + (Object.keys(acompanhados).length ? ' OR s.cnpj IN (' + lista(acompanhados) + ')' : '');\n\nconst sqlLojas = 'SELECT COUNT(*) AS total, JSON_ARRAYAGG(JSON_ARRAY(x.id, x.cnpj, x.nome, x.wl, x.cad, x.uf, x.cidade, x.tel, x.uo, x.ua)) AS linhas FROM (' +\n  \"SELECT s.id, s.cnpj, COALESCE(NULLIF(TRIM(s.corporate_name), ''), s.name) AS nome, s.whitelabel_id AS wl,\" +\n  \" DATE_FORMAT(s.created_at, '%Y-%m-%d') AS cad, \" + UF + ' AS uf, ' + CIDADE + ' AS cidade, s.whatsapp_number AS tel, ' +\n  ULT_OFERTA + ' AS uo, ' + ULT_ACESSO + ' AS ua FROM shops s WHERE ' + LOJA_OK + ' AND (' + quem + ')) x';\nconst sqlAtivos = Object.keys(daCarteira).length\n  ? 'SELECT COUNT(*) AS total, JSON_ARRAYAGG(x.c) AS linhas FROM (SELECT DISTINCT s.cnpj AS c FROM shops s' +\n    ' WHERE s.deleted_at IS NULL AND s.cnpj IN (' + lista(daCarteira) + ') AND EXISTS (SELECT 1 FROM access_logs al' +\n    ' WHERE al.shop_id = s.id AND al.id > ' + PISO_ACESSO + ' AND al.created_at >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH))) x'\n  : 'SELECT 0 AS total, JSON_ARRAY() AS linhas';\n\nreturn [\n  { json: { queryName: 'lojas', database: DB, sql: sqlLojas, cols: ['id', 'cnpj', 'nome', 'wl', 'cad', 'uf', 'cidade', 'tel', 'uo', 'ua'], inicio: INICIO } },\n  { json: { queryName: 'ativos', database: DB, sql: sqlAtivos, cols: null } }\n];\n" }
  }
});

const mcp = node({
  type: '@n8n/n8n-nodes-langchain.mcpClient',
  version: 1.1,
  config: {
    name: 'MCP Distribuição',
    position: [896, 96],
    parameters: {
      serverTransport: 'sse',
      endpointUrl: 'https://mcp-cars2you-readonly.cars2you.com.br/sse',
      authentication: 'bearerAuth',
      tool: { __rl: true, mode: 'id', value: 'run_query', cachedResultName: 'run_query' },
      inputMode: 'json',
      jsonInput: expr('{{ JSON.stringify({ sql: $json.sql, database: $json.database }) }}'),
      options: { timeout: 60000 }
    },
    credentials: { httpBearerAuth: newCredential('MCP Cars2You Readonly - BD SQL', 'Cc8CxzVDwvA3EysZ') }
  }
});

const dist = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Distribuir",
    position: [1120,96],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "/* Nó Code \"Distribuir\" do workflow Distribuir Carteira (distribuição automática, pedido de 21/12/2026).\n\n   Entra: a carteira ($('Ler Carteira')), as contas ($('Ler Contas'): consultor, segmento, ativo), os pedidos\n   ($('Montar Consultas')) e as respostas do banco ($('MCP Distribuição'), na mesma ordem).\n   Sai: UM item { inserir: [...], atualizar: [...], historico: [...], resumo }.\n\n   Regras (Thomas, 21/12):\n   - Plataforma da loja dá o segmento: Cars2You (WL 7) = Leves, Trucks2you (WL 4) = Pesados. Segmento do consultor:\n     coluna `segmento` da Acesso Paineis (Patricia e Vitor = Pesados; Bianca, Gabriela, Isabella, Larissa e Renata = Leves).\n   - Cadastro novo (desde INICIO, CNPJ fora da carteira) entra com o consultor Marketing.\n   - Loja do Marketing com oferta depois de entrar no Marketing (e acesso nos últimos 6 meses) vai para o consultor do\n     segmento com MENOS lojas na carteira; empate: menos lojas ativas (acesso em 6 meses); empate: ordem do nome.\n   - Loja distribuída sem acesso nos últimos 6 meses volta para o Marketing. Só a distribuída: as da planilha ficam.\n   - Troca à mão na página (origem_consultor = manual) não é mexida. Loja da planilha (origem vazia) também não.\n   - CNPJ com mais de uma loja: vale a última oferta e o último acesso de qualquer uma; a plataforma é a da loja com a\n     oferta mais recente (sem oferta, a do cadastro mais antigo). */\nconst CAMPOS = [{\"col\":\"cnpj\",\"rot\":\"CNPJ\",\"planilha\":[\"CNPJ\"]},{\"col\":\"razao_social\",\"rot\":\"Razão social\",\"planilha\":[\"Razao Social\"]},{\"col\":\"uf\",\"rot\":\"UF\",\"planilha\":[\"UF\"]},{\"col\":\"cidade\",\"rot\":\"Cidade\",\"planilha\":[\"Cidade\"]},{\"col\":\"telefone\",\"rot\":\"Telefone\",\"planilha\":[\"Telefone\"]},{\"col\":\"contato\",\"rot\":\"Contato\",\"planilha\":[\"Contato\"]},{\"col\":\"segmento\",\"rot\":\"Segmento\",\"planilha\":[\"Segmento\"]},{\"col\":\"carteira\",\"rot\":\"Carteira\"},{\"col\":\"consultor\",\"rot\":\"Consultor\",\"planilha\":[\"Consultor Responsavel\"],\"edit\":true,\"lista\":\"consultores\"},{\"col\":\"aba_origem\",\"rot\":\"Aba de origem\"},{\"col\":\"prioridade\",\"rot\":\"Prioridade\",\"planilha\":[\"Prioridade\"]},{\"col\":\"temperatura\",\"rot\":\"Temperatura\",\"planilha\":[\"Temperatura\"]},{\"col\":\"potencial\",\"rot\":\"Potencial\",\"planilha\":[\"Potencial\"]},{\"col\":\"score\",\"rot\":\"Score\",\"planilha\":[\"Score\"],\"num\":true},{\"col\":\"ultima_compra\",\"rot\":\"Última compra\",\"planilha\":[\"Ultima Compra\"],\"data\":true},{\"col\":\"meses_sem_comprar\",\"rot\":\"Meses sem comprar\",\"planilha\":[\"Meses sem comprar\"],\"num\":true},{\"col\":\"veiculos\",\"rot\":\"Veículos comprados\",\"planilha\":[\"Veiculos\"],\"num\":true},{\"col\":\"volume_total\",\"rot\":\"Volume total (R$)\",\"planilha\":[\"Volume Total (R$)\"],\"num\":true},{\"col\":\"ticket_medio\",\"rot\":\"Ticket médio (R$)\",\"planilha\":[\"Ticket Medio (R$)\"],\"num\":true},{\"col\":\"veiculos_mes\",\"rot\":\"Veículos/mês\",\"planilha\":[\"Veiculos/mes\"],\"num\":true},{\"col\":\"volume_medio_mensal\",\"rot\":\"Volume médio mensal (R$)\",\"planilha\":[\"Volume Medio Mensal (R$)\"],\"num\":true},{\"col\":\"perfil_produto\",\"rot\":\"Perfil de produto\",\"planilha\":[\"Perfil de Produto\"]},{\"col\":\"perfil_predominante\",\"rot\":\"Perfil predominante\",\"planilha\":[\"Perfil Predominante\"]},{\"col\":\"pct_seminovos\",\"rot\":\"% Seminovos\",\"planilha\":[\"% Seminovos\"],\"num\":true},{\"col\":\"pct_usados_jovens\",\"rot\":\"% Usados jovens\",\"planilha\":[\"% Usados Jovens\"],\"num\":true},{\"col\":\"pct_usados_maduros\",\"rot\":\"% Usados maduros\",\"planilha\":[\"% Usados Maduros\"],\"num\":true},{\"col\":\"pct_usados_velhos\",\"rot\":\"% Usados velhos\",\"planilha\":[\"% Usados Velhos\"],\"num\":true},{\"col\":\"compra_caminhao\",\"rot\":\"Compra caminhão\",\"planilha\":[\"Compra Caminhao\"]},{\"col\":\"compra_implemento\",\"rot\":\"Compra implemento\",\"planilha\":[\"Compra Implemento\"]},{\"col\":\"compra_onibus\",\"rot\":\"Compra ônibus\",\"planilha\":[\"Compra Onibus\"]},{\"col\":\"compra_equip_guindaste\",\"rot\":\"Compra equip./guindaste\",\"planilha\":[\"Compra Equip./Guindaste\"]},{\"col\":\"compra_leves_tambem\",\"rot\":\"Compra leves também\",\"planilha\":[\"Compra Leves Tambem\"]},{\"col\":\"primeira_compra\",\"rot\":\"1ª compra\",\"planilha\":[\"1a Compra\"],\"data\":true},{\"col\":\"relacionamento_meses\",\"rot\":\"Relacionamento (meses)\",\"planilha\":[\"Relacionamento (meses)\"],\"num\":true},{\"col\":\"origem_carteira\",\"rot\":\"Origem da carteira\",\"planilha\":[\"Origem da Carteira\"]},{\"col\":\"observacao\",\"rot\":\"Observação\",\"planilha\":[\"Observacao\"]},{\"col\":\"data_ultimo_contato\",\"rot\":\"Data do último contato\",\"planilha\":[\"Data do Ultimo Contato\"],\"edit\":true,\"data\":true},{\"col\":\"canal\",\"rot\":\"Canal\",\"planilha\":[\"Canal\"],\"edit\":true,\"lista\":\"canal\"},{\"col\":\"falei_com\",\"rot\":\"Falei com\",\"planilha\":[\"Falei Com\"],\"edit\":true,\"max\":80},{\"col\":\"resultado_contato\",\"rot\":\"Resultado do contato\",\"planilha\":[\"Resultado do Contato\"],\"edit\":true,\"lista\":\"resultado_contato\"},{\"col\":\"o_que_procura\",\"rot\":\"O que o cliente procura\",\"planilha\":[\"O Que o Cliente Procura\"],\"edit\":true,\"sug\":\"o_que_procura\",\"max\":200},{\"col\":\"motivo_nao_comprar\",\"rot\":\"Motivo de não comprar\",\"planilha\":[\"Motivo de Nao Comprar\"],\"edit\":true,\"lista\":\"motivo_nao_comprar\"},{\"col\":\"feedback_cliente\",\"rot\":\"Feedback do cliente\",\"planilha\":[\"Feedback do Cliente\"],\"edit\":true,\"max\":500,\"longo\":true},{\"col\":\"pendencia_financeira\",\"rot\":\"Pendência financeira\",\"planilha\":[\"Pendencia Financeira\"],\"edit\":true,\"lista\":\"pendencia_financeira\"},{\"col\":\"detalhe_pendencia\",\"rot\":\"Detalhe da pendência\",\"planilha\":[\"Detalhe da Pendencia\"],\"edit\":true,\"max\":200},{\"col\":\"proxima_acao\",\"rot\":\"Próxima ação\",\"planilha\":[\"Proxima Acao\"],\"edit\":true,\"sug\":\"proxima_acao\",\"max\":200},{\"col\":\"data_proxima_acao\",\"rot\":\"Data da próxima ação\",\"planilha\":[\"Data da Proxima Acao\"],\"edit\":true,\"data\":true},{\"col\":\"situacao_cliente\",\"rot\":\"Situação do cliente\",\"planilha\":[\"Situacao do Cliente\"],\"edit\":true,\"lista\":\"situacao_cliente\"},{\"col\":\"cadastro_confere\",\"rot\":\"Cadastro confere\",\"planilha\":[\"Cadastro Confere\"],\"edit\":true,\"lista\":\"cadastro_confere\"},{\"col\":\"plataforma\",\"rot\":\"Plataforma\",\"dist\":true},{\"col\":\"shop_id\",\"rot\":\"Loja na plataforma (id)\",\"dist\":true},{\"col\":\"origem_consultor\",\"rot\":\"Origem do consultor\",\"dist\":true},{\"col\":\"marketing_desde\",\"rot\":\"No Marketing desde\",\"data\":true,\"dist\":true},{\"col\":\"distribuido_em\",\"rot\":\"Distribuída em\",\"data\":true,\"dist\":true},{\"col\":\"ultima_oferta\",\"rot\":\"Última oferta\",\"data\":true,\"dist\":true},{\"col\":\"ultimo_acesso\",\"rot\":\"Último acesso\",\"data\":true,\"dist\":true},{\"col\":\"versao\",\"rot\":\"Versão\",\"controle\":true},{\"col\":\"alterado_em\",\"rot\":\"Alterado em\",\"controle\":true},{\"col\":\"alterado_por\",\"rot\":\"Alterado por\",\"controle\":true},{\"col\":\"importado_em\",\"rot\":\"Importado em\",\"controle\":true}];\nconst LISTAS = {\"canal\":[\"WhatsApp\",\"Ligação\",\"WhatsApp e Ligação\",\"Lista\",\"E-mail\",\"Visita\",\"Outro\"],\"resultado_contato\":[\"Atendeu\",\"Não atendeu\",\"Aguardando retorno\",\"Retornar depois\",\"Número errado\",\"Venda concretizada\",\"Atento à plataforma\",\"Outro\"],\"motivo_nao_comprar\":[\"Ainda avaliando\",\"Preço acima do esperado\",\"Comprando no concorrente\",\"Não tem o perfil que procura\",\"Problema de pós-venda anterior\",\"Sem capital no momento\",\"Não está comprando no momento\",\"Já está comprando\",\"Outro\"],\"pendencia_financeira\":[\"Não\",\"Sim - em aberto\",\"Sim - documentação\",\"Sim - placa a pagar\"],\"situacao_cliente\":[\"A trabalhar\",\"Em contato\",\"Em negociação\",\"Comprou\",\"Sem retorno\",\"Sem interesse\"],\"cadastro_confere\":[\"Sim\",\"Telefone errado\",\"Sem telefone\",\"Outro dado errado\"],\"o_que_procura\":[\"Oportunidades Banco e LM\",\"Oportunidades LM\",\"Oportunidades Banco\",\"Leves\",\"Pesados\",\"Leves e utilitários\"],\"proxima_acao\":[\"Fomentar ofertas para os eventos ativos\",\"Apresentar eventos vigentes\",\"Acompanhar a trajetória\",\"Tentar novo contato\",\"Efetuar a compra\"]};\nconst APELIDOS = {\"canal\":{\"whatsappligacao\":\"WhatsApp e Ligação\",\"whatsappeligacao\":\"WhatsApp e Ligação\",\"ligacao\":\"Ligação\"},\"resultado_contato\":{},\"pendencia_financeira\":{},\"situacao_cliente\":{},\"cadastro_confere\":{},\"motivo_nao_comprar\":{}};\nconst SEM_CONSULTOR = \"Sem consultor\";\nconst MARKETING = \"Marketing\";\nconst ENVIA = CAMPOS.filter((c) => c.col !== 'importado_em');\nconst txt = (x) => String(x === null || x === undefined ? '' : x).trim();\nconst paraLinha = (r) => ENVIA.map((c) => c.col === 'versao' ? (Number(r.versao) || 1) : txt(r[c.col]));\nconst agoraBr = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 16).replace('T', ' ');\nfunction consultoresDe(linhas, usuarios) {\n  const s = {};\n  (linhas || []).forEach((r) => { const c = txt(r.consultor); if (c) s[c] = 1; });\n  (usuarios || []).forEach((u) => { const c = txt(u.consultor); if (c && txt(u.ativo).toLowerCase() === 'sim') s[c] = 1; });\n  delete s[SEM_CONSULTOR]; delete s[MARKETING];\n  return Object.keys(s).sort((a, b) => a.localeCompare(b, 'pt-BR')).concat([MARKETING, SEM_CONSULTOR]);\n}\nconst QUEM = 'Distribuição automática';\nconst so14 = (x) => { if (/[A-Za-z]/.test(txt(x))) return ''; const d = txt(x).replace(/\\D/g, ''); return d && d.length <= 14 ? d.padStart(14, '0') : ''; };\nconst SEG = { 7: 'Leves', 4: 'Pesados' };\nconst PLAT = { 7: 'Cars2You', 4: 'Trucks2you' };\nconst maior = (a, b) => (txt(a) > txt(b) ? txt(a) : txt(b));\n\nfunction lerPacotes(pedidos, respostas) {\n  if (respostas.length !== pedidos.length) throw new Error('MCP Distribuição devolveu ' + respostas.length + ' respostas para ' + pedidos.length + ' consultas.');\n  const out = {};\n  pedidos.forEach((p, i) => {\n    const r = respostas[i];\n    const sc = r ? (r.structuredContent || r) : null;\n    if (!sc || !sc.rows || !sc.columns) throw new Error('A consulta ' + p.queryName + ' não voltou do MCP: ' + JSON.stringify(r).slice(0, 300));\n    const row = sc.rows[0] || [];\n    const total = Number(row[sc.columns.indexOf('total')]);\n    let l = row[sc.columns.indexOf('linhas')];\n    if (typeof l === 'string') l = JSON.parse(l);\n    if (l === null || l === undefined) l = [];\n    if (!Number.isFinite(total) || l.length !== total) throw new Error('Pacote incompleto em ' + p.queryName + ': o banco contou ' + total + ' e chegaram ' + l.length);\n    out[p.queryName] = p.cols ? l.map((a) => { const o = {}; p.cols.forEach((k, j) => { o[k] = a[j]; }); return o; }) : l;\n  });\n  return out;\n}\n\n/* 6 meses antes de hoje (AAAA-MM-DD), pelo calendário */\nfunction seisMesesAntes(hoje) {\n  const [a, m, d] = hoje.split('-').map(Number);\n  const x = new Date(Date.UTC(a, m - 1 - 6, 1));\n  const ult = new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate();\n  x.setUTCDate(Math.min(d, ult));\n  return x.toISOString().slice(0, 10);\n}\n\nfunction distribuir(linhas, contas, lojas, ativos, agora) {\n  const hoje = agora.slice(0, 10);\n  const corte = seisMesesAntes(hoje);\n  const resumo = { hoje: hoje, corte_6_meses: corte, lojas_do_banco: lojas.length, novas: 0, distribuidas: {}, voltaram: 0, rastreio: 0, avisos: [] };\n\n  /* consultores por segmento */\n  const segDe = {};\n  contas.forEach((u) => {\n    const c = txt(u.consultor), s = txt(u.segmento);\n    if (!c || txt(u.ativo).toLowerCase() !== 'sim') return;\n    if (s === 'Leves' || s === 'Pesados') segDe[c] = s;\n  });\n  const doSeg = (s) => Object.keys(segDe).filter((c) => segDe[c] === s).sort((a, b) => a.localeCompare(b, 'pt-BR'));\n  ['Leves', 'Pesados'].forEach((s) => { if (!doSeg(s).length) resumo.avisos.push('Nenhum consultor ativo com segmento ' + s + ' na Acesso Paineis.'); });\n\n  /* lojas do banco por CNPJ */\n  const banco = {};\n  lojas.forEach((l) => {\n    const c = so14(l.cnpj);\n    if (!c) return;\n    const b = banco[c];\n    if (!b) { banco[c] = { ref: l, uo: txt(l.uo), ua: txt(l.ua) }; return; }\n    const troca = txt(l.uo) > txt(b.ref.uo) || (!txt(l.uo) && !txt(b.ref.uo) && txt(l.cad) < txt(b.ref.cad));\n    b.uo = maior(b.uo, l.uo); b.ua = maior(b.ua, l.ua);\n    if (troca) b.ref = l;\n  });\n  const ativosSet = {}; ativos.forEach((c) => { const k = so14(c); if (k) ativosSet[k] = 1; });\n\n  /* a carteira como está; cada mudança desta rodada entra em `mud` */\n  const tab = {};\n  linhas.forEach((r) => { const c = so14(r.cnpj); if (c) tab[c] = Object.assign({}, r, { cnpj: c }); });\n  const inserir = [], historico = [], mud = {};\n  const muda = (r, campos) => { Object.assign(r, campos); mud[r.cnpj] = Object.assign(mud[r.cnpj] || { cnpj: r.cnpj }, campos); };\n\n  Object.keys(banco).sort().forEach((c) => {\n    const b = banco[c], l = b.ref, wl = Number(l.wl);\n    const r = tab[c];\n    if (!r) {\n      const nova = {};\n      CAMPOS.forEach((f) => { nova[f.col] = f.col === 'versao' ? 1 : ''; });\n      Object.assign(nova, {\n        cnpj: c, razao_social: txt(l.nome), uf: txt(l.uf), cidade: txt(l.cidade), telefone: txt(l.tel),\n        segmento: SEG[wl] || '', carteira: wl === 4 ? 'pesados' : 'leves', consultor: MARKETING,\n        origem_carteira: 'Cadastro novo', observacao: 'Cadastro na plataforma em ' + txt(l.cad),\n        plataforma: PLAT[wl] || '', shop_id: txt(l.id), origem_consultor: 'marketing', marketing_desde: txt(l.cad) || hoje,\n        ultima_oferta: b.uo, ultimo_acesso: b.ua, alterado_em: agora, alterado_por: QUEM\n      });\n      tab[c] = nova; inserir.push(nova); resumo.novas++;\n      return;\n    }\n    const o = txt(r.origem_consultor);\n    if (o !== 'marketing' && o !== 'distribuicao') return;\n    const rastro = {};\n    if (b.uo !== txt(r.ultima_oferta)) rastro.ultima_oferta = b.uo;\n    if (b.ua !== txt(r.ultimo_acesso)) rastro.ultimo_acesso = b.ua;\n    if (!txt(r.plataforma) && PLAT[wl]) { rastro.plataforma = PLAT[wl]; rastro.shop_id = txt(l.id); }\n    if (Object.keys(rastro).length) { muda(r, rastro); resumo.rastreio++; }\n  });\n\n  /* contagem por consultor: lojas e lojas ativas, sobre a carteira inteira */\n  const ativa = (r) => !!ativosSet[r.cnpj] || txt(r.ultimo_acesso) >= corte;\n  const conta = {};\n  const somar = (cons, r, n) => { if (!cons) return; const k = conta[cons] = conta[cons] || { t: 0, a: 0 }; k.t += n; if (ativa(r)) k.a += n; };\n  Object.keys(tab).forEach((c) => somar(txt(tab[c].consultor), tab[c], 1));\n\n  const trocar = (r, para, campos) => {\n    const antes = txt(r.consultor);\n    somar(antes, r, -1);\n    const novaVersao = (Number(r.versao) || 1) + (inserir.indexOf(r) >= 0 ? 0 : 1);\n    muda(r, Object.assign({ consultor: para, versao: novaVersao, alterado_em: agora, alterado_por: QUEM }, campos));\n    somar(para, r, 1);\n    historico.push({ cnpj: r.cnpj, razao_social: txt(r.razao_social), campo: 'consultor', antes: antes, depois: para, quem: QUEM, em: agora });\n  };\n\n  /* 1. distribuídas sem acesso em 6 meses voltam ao Marketing */\n  Object.keys(tab).sort().forEach((c) => {\n    const r = tab[c];\n    if (txt(r.origem_consultor) !== 'distribuicao' || txt(r.ultimo_acesso) >= corte) return;\n    trocar(r, MARKETING, { origem_consultor: 'marketing', marketing_desde: hoje });\n    resumo.voltaram++;\n  });\n\n  /* 2. Marketing com oferta depois de entrar, e acesso em 6 meses, vai para um consultor do segmento */\n  const fila = Object.keys(tab).map((c) => tab[c]).filter((r) => txt(r.origem_consultor) === 'marketing' &&\n    txt(r.ultima_oferta) && txt(r.ultima_oferta) >= txt(r.marketing_desde) && txt(r.ultimo_acesso) >= corte)\n    .sort((a, b) => (txt(a.ultima_oferta) + a.cnpj).localeCompare(txt(b.ultima_oferta) + b.cnpj));\n  fila.forEach((r) => {\n    const seg = txt(r.plataforma) === 'Trucks2you' ? 'Pesados' : txt(r.plataforma) === 'Cars2You' ? 'Leves' : txt(r.segmento);\n    const cands = doSeg(seg);\n    if (!cands.length) { resumo.avisos.push('Sem consultor de ' + (seg || 'segmento vazio') + ' para ' + r.cnpj + '; segue no Marketing.'); return; }\n    const k = (x) => conta[x] || { t: 0, a: 0 };\n    const para = cands.slice().sort((x, y) => (k(x).t - k(y).t) || (k(x).a - k(y).a) || x.localeCompare(y, 'pt-BR'))[0];\n    trocar(r, para, { origem_consultor: 'distribuicao', distribuido_em: hoje });\n    resumo.distribuidas[para] = (resumo.distribuidas[para] || 0) + 1;\n  });\n\n  /* o que vai à tabela: as novas inteiras (com o que mudou nelas), as outras só com os campos mudados */\n  const novas = {}; inserir.forEach((r) => { novas[r.cnpj] = 1; });\n  const atualizar = Object.keys(mud).filter((c) => !novas[c]).map((c) => mud[c]);\n  resumo.carteira_por_consultor = {};\n  Object.keys(conta).sort().forEach((c) => { if (conta[c].t) resumo.carteira_por_consultor[c] = conta[c]; });\n  return { inserir: inserir, atualizar: atualizar, historico: historico, resumo: resumo };\n}\n\n/*__FIM_FUNCOES__*/\nconst pacotes = lerPacotes($('Montar Consultas').all().map((i) => i.json), $('MCP Distribuição').all().map((i) => i.json));\nconst saida = distribuir(\n  $('Ler Carteira').all().map((i) => i.json).filter((r) => r && r.cnpj),\n  $('Ler Contas').all().map((i) => i.json),\n  pacotes.lojas, pacotes.ativos, agoraBr());\nreturn [{ json: saida }];\n" }
  }
});

const itIns = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Itens Inserir",
    position: [1344,-96],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return ($input.first().json.inserir || []).map((r) => ({ json: r }));\n" }
  }
});

const itAtu = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Itens Atualizar",
    position: [1344,96],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return ($input.first().json.atualizar || []).map((r) => ({ json: r }));\n" }
  }
});

const itHist = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Itens Histórico",
    position: [1344,288],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return ($input.first().json.historico || []).map((r) => ({ json: r }));\n" }
  }
});

const inserir = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Inserir',
    position: [1568, -96],
    parameters: { resource: 'row', operation: 'insert', dataTableId: { __rl: true, mode: 'id', value: "4BhRj8bWFZyaPG9N", cachedResultName: "Carteira Clientes" }, columns: { mappingMode: 'autoMapInputData', value: {}, matchingColumns: [], schema: [] }, options: { optimizeBulk: true } }
  }
});

const atualizar = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Atualizar',
    position: [1568, 96],
    parameters: {
      resource: 'row', operation: 'update', dataTableId: { __rl: true, mode: 'id', value: "4BhRj8bWFZyaPG9N", cachedResultName: "Carteira Clientes" }, matchType: 'allConditions',
      filters: { conditions: [{ keyName: 'cnpj', condition: 'eq', keyValue: expr("{{ $json.cnpj }}") }] },
      columns: { mappingMode: 'autoMapInputData', value: {}, matchingColumns: [], schema: [] }
    }
  }
});

const insHist = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Inserir Histórico',
    position: [1568, 288],
    parameters: { resource: 'row', operation: 'insert', dataTableId: { __rl: true, mode: 'id', value: "xRliizI7yGUqb7N0", cachedResultName: "Carteira Historico" }, columns: { mappingMode: 'autoMapInputData', value: {}, matchingColumns: [], schema: [] }, options: { optimizeBulk: true } }
  }
});

export default workflow('distribuir-carteira', 'Distribuir Carteira')
  .add(agenda).to(lerCart)
  .add(rodar).to(lerCart)
  .add(lerCart).to(lerContas).to(consultas).to(mcp).to(dist)
  .add(dist).to(itIns).to(inserir)
  .add(dist).to(itAtu).to(atualizar)
  .add(dist).to(itHist).to(insHist);
