import { workflow, node, trigger, ifElse, expr, newCredential } from '@n8n/workflow-sdk';

/* Importar Carteira (Parte 3 do PLANO da Carteira de Clientes): lê a planilha de carteiras do SharePoint (a mesma do
   Carteira Comercial), junta a aba "Todos os Clientes" com as abas de cada consultor e grava na Data Table
   "Carteira Clientes". Manual. Rodar de novo é seguro: atualiza pelo CNPJ e não apaga o que foi editado no painel.
   Gerado por carteira-clientes/monta_wf.js. Não editar à mão. */

const rodar = trigger({ type: 'n8n-nodes-base.manualTrigger', version: 1, config: { name: 'Rodar', position: [0, 0] } });

const baixar = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.2,
  config: {
    name: 'Baixar Planilha',
    position: [224, 0],
    parameters: { url: "https://automakers.sharepoint.com/sites/N8N/_api/v2.0/shares/u!aHR0cHM6Ly9hdXRvbWFrZXJzLW15LnNoYXJlcG9pbnQuY29tLzp4Oi9nL3BlcnNvbmFsL2Rvbml6ZXRpX2p1bmlvcl9jYXJzMnlvdV9jb21fYnIvSVFBWkktQXJTb2xJUXA3TDdRbFBSOGJCQWMzckFWbWQ0UllBSGFlSnR6ZnNjbHM_ZT11RDBLYXA/driveItem/content", authentication: 'predefinedCredentialType', nodeCredentialType: 'microsoftSharePointOAuth2Api', options: { response: { response: { responseFormat: 'file' } } } },
    credentials: { microsoftSharePointOAuth2Api: newCredential('Microsoft SharePoint Conta PowerBI/Automações', 'AOTm9J6pFcF0DS6g') }
  }
});

const lerTodos = node({
  type: 'n8n-nodes-base.extractFromFile',
  version: 1.1,
  config: {
    name: 'Ler Todos',
    position: [448, 0],
    parameters: { operation: 'xlsx', options: { headerRow: true, readAsString: true, sheetName: 'Todos os Clientes' } }
  }
});

const abas = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Abas",
    position: [672,0],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "const b = $('Baixar Planilha').first().binary;\nconst nomes = [];\n$('Ler Todos').all().forEach((i) => { const c = String(i.json['Consultor Responsavel'] || '').trim(); if (c && nomes.indexOf(c) < 0) nomes.push(c); });\nif (nomes.length < 2) throw new Error('Abas: só ' + nomes.length + ' consultor(es) em Todos os Clientes.');\nreturn nomes.sort().map((n) => ({ json: { aba: n }, binary: b }));\n" }
  }
});

const lerAbas = node({
  type: 'n8n-nodes-base.extractFromFile',
  version: 1.1,
  config: {
    name: 'Ler Abas',
    position: [896, 0],
    onError: 'continueRegularOutput',
    parameters: { operation: 'xlsx', options: { headerRow: true, rawData: true, sheetName: expr('{{ $json.aba }}') } }
  }
});

const existentes = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: "Ler Existentes",
    position: [1120,0],
    executeOnce: true,
    alwaysOutputData: true,
    parameters: { resource: 'row', operation: 'get', dataTableId: { __rl: true, mode: 'id', value: "4BhRj8bWFZyaPG9N", cachedResultName: "Carteira Clientes" }, returnAll: true }
  }
});

const normalizar = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Normalizar",
    position: [1344,0],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "/* Nó Code \"Normalizar\" do workflow Importar Carteira (Parte 3 do PLANO).\n\n   Entra (pelo nome dos nós):\n     Ler Todos       linhas da aba \"Todos os Clientes\" (lida como texto): a BASE. Uma loja por CNPJ, com o consultor.\n     Abas            um item por aba de consultor ({ aba })\n     Ler Abas        as linhas das abas de consultor (dados crus: data vem como número do Excel)\n     Ler Existentes  o que já está na Data Table \"Carteira Clientes\" (vazio na 1ª importação)\n   Sai: uma linha por loja com todas as colunas da tabela, mais `_acao` = inserir | atualizar.\n\n   Regras (PLANO, D6 e D10): chave = CNPJ com 14 dígitos (sem CNPJ válido: SEM-CNPJ-<n>); consultor = o da aba\n   \"Todos os Clientes\"; os dados de contato e as métricas vêm da aba do consultor (casada pelo CNPJ); nenhum texto se\n   perde: lista fechada só junta grafias do MESMO valor, o resto fica como veio. Linha já editada no painel\n   (versao > 1) mantém os 13 campos e o consultor; só os de leitura são atualizados. */\nconst CAMPOS = [{\"col\":\"cnpj\",\"rot\":\"CNPJ\",\"planilha\":[\"CNPJ\"]},{\"col\":\"razao_social\",\"rot\":\"Razão social\",\"planilha\":[\"Razao Social\"]},{\"col\":\"uf\",\"rot\":\"UF\",\"planilha\":[\"UF\"]},{\"col\":\"cidade\",\"rot\":\"Cidade\",\"planilha\":[\"Cidade\"]},{\"col\":\"telefone\",\"rot\":\"Telefone\",\"planilha\":[\"Telefone\"]},{\"col\":\"contato\",\"rot\":\"Contato\",\"planilha\":[\"Contato\"]},{\"col\":\"segmento\",\"rot\":\"Segmento\",\"planilha\":[\"Segmento\"]},{\"col\":\"carteira\",\"rot\":\"Carteira\"},{\"col\":\"consultor\",\"rot\":\"Consultor\",\"planilha\":[\"Consultor Responsavel\"],\"edit\":true,\"lista\":\"consultores\"},{\"col\":\"aba_origem\",\"rot\":\"Aba de origem\"},{\"col\":\"prioridade\",\"rot\":\"Prioridade\",\"planilha\":[\"Prioridade\"]},{\"col\":\"temperatura\",\"rot\":\"Temperatura\",\"planilha\":[\"Temperatura\"]},{\"col\":\"potencial\",\"rot\":\"Potencial\",\"planilha\":[\"Potencial\"]},{\"col\":\"score\",\"rot\":\"Score\",\"planilha\":[\"Score\"],\"num\":true},{\"col\":\"ultima_compra\",\"rot\":\"Última compra\",\"planilha\":[\"Ultima Compra\"],\"data\":true},{\"col\":\"meses_sem_comprar\",\"rot\":\"Meses sem comprar\",\"planilha\":[\"Meses sem comprar\"],\"num\":true},{\"col\":\"veiculos\",\"rot\":\"Veículos comprados\",\"planilha\":[\"Veiculos\"],\"num\":true},{\"col\":\"volume_total\",\"rot\":\"Volume total (R$)\",\"planilha\":[\"Volume Total (R$)\"],\"num\":true},{\"col\":\"ticket_medio\",\"rot\":\"Ticket médio (R$)\",\"planilha\":[\"Ticket Medio (R$)\"],\"num\":true},{\"col\":\"veiculos_mes\",\"rot\":\"Veículos/mês\",\"planilha\":[\"Veiculos/mes\"],\"num\":true},{\"col\":\"volume_medio_mensal\",\"rot\":\"Volume médio mensal (R$)\",\"planilha\":[\"Volume Medio Mensal (R$)\"],\"num\":true},{\"col\":\"perfil_produto\",\"rot\":\"Perfil de produto\",\"planilha\":[\"Perfil de Produto\"]},{\"col\":\"perfil_predominante\",\"rot\":\"Perfil predominante\",\"planilha\":[\"Perfil Predominante\"]},{\"col\":\"pct_seminovos\",\"rot\":\"% Seminovos\",\"planilha\":[\"% Seminovos\"],\"num\":true},{\"col\":\"pct_usados_jovens\",\"rot\":\"% Usados jovens\",\"planilha\":[\"% Usados Jovens\"],\"num\":true},{\"col\":\"pct_usados_maduros\",\"rot\":\"% Usados maduros\",\"planilha\":[\"% Usados Maduros\"],\"num\":true},{\"col\":\"pct_usados_velhos\",\"rot\":\"% Usados velhos\",\"planilha\":[\"% Usados Velhos\"],\"num\":true},{\"col\":\"compra_caminhao\",\"rot\":\"Compra caminhão\",\"planilha\":[\"Compra Caminhao\"]},{\"col\":\"compra_implemento\",\"rot\":\"Compra implemento\",\"planilha\":[\"Compra Implemento\"]},{\"col\":\"compra_onibus\",\"rot\":\"Compra ônibus\",\"planilha\":[\"Compra Onibus\"]},{\"col\":\"compra_equip_guindaste\",\"rot\":\"Compra equip./guindaste\",\"planilha\":[\"Compra Equip./Guindaste\"]},{\"col\":\"compra_leves_tambem\",\"rot\":\"Compra leves também\",\"planilha\":[\"Compra Leves Tambem\"]},{\"col\":\"primeira_compra\",\"rot\":\"1ª compra\",\"planilha\":[\"1a Compra\"],\"data\":true},{\"col\":\"relacionamento_meses\",\"rot\":\"Relacionamento (meses)\",\"planilha\":[\"Relacionamento (meses)\"],\"num\":true},{\"col\":\"origem_carteira\",\"rot\":\"Origem da carteira\",\"planilha\":[\"Origem da Carteira\"]},{\"col\":\"observacao\",\"rot\":\"Observação\",\"planilha\":[\"Observacao\"]},{\"col\":\"data_ultimo_contato\",\"rot\":\"Data do último contato\",\"planilha\":[\"Data do Ultimo Contato\"],\"edit\":true,\"data\":true},{\"col\":\"canal\",\"rot\":\"Canal\",\"planilha\":[\"Canal\"],\"edit\":true,\"lista\":\"canal\"},{\"col\":\"falei_com\",\"rot\":\"Falei com\",\"planilha\":[\"Falei Com\"],\"edit\":true,\"max\":80},{\"col\":\"resultado_contato\",\"rot\":\"Resultado do contato\",\"planilha\":[\"Resultado do Contato\"],\"edit\":true,\"lista\":\"resultado_contato\"},{\"col\":\"o_que_procura\",\"rot\":\"O que o cliente procura\",\"planilha\":[\"O Que o Cliente Procura\"],\"edit\":true,\"sug\":\"o_que_procura\",\"max\":200},{\"col\":\"motivo_nao_comprar\",\"rot\":\"Motivo de não comprar\",\"planilha\":[\"Motivo de Nao Comprar\"],\"edit\":true,\"lista\":\"motivo_nao_comprar\"},{\"col\":\"feedback_cliente\",\"rot\":\"Feedback do cliente\",\"planilha\":[\"Feedback do Cliente\"],\"edit\":true,\"max\":500,\"longo\":true},{\"col\":\"pendencia_financeira\",\"rot\":\"Pendência financeira\",\"planilha\":[\"Pendencia Financeira\"],\"edit\":true,\"lista\":\"pendencia_financeira\"},{\"col\":\"detalhe_pendencia\",\"rot\":\"Detalhe da pendência\",\"planilha\":[\"Detalhe da Pendencia\"],\"edit\":true,\"max\":200},{\"col\":\"proxima_acao\",\"rot\":\"Próxima ação\",\"planilha\":[\"Proxima Acao\"],\"edit\":true,\"sug\":\"proxima_acao\",\"max\":200},{\"col\":\"data_proxima_acao\",\"rot\":\"Data da próxima ação\",\"planilha\":[\"Data da Proxima Acao\"],\"edit\":true,\"data\":true},{\"col\":\"situacao_cliente\",\"rot\":\"Situação do cliente\",\"planilha\":[\"Situacao do Cliente\"],\"edit\":true,\"lista\":\"situacao_cliente\"},{\"col\":\"cadastro_confere\",\"rot\":\"Cadastro confere\",\"planilha\":[\"Cadastro Confere\"],\"edit\":true,\"lista\":\"cadastro_confere\"},{\"col\":\"plataforma\",\"rot\":\"Plataforma\",\"dist\":true},{\"col\":\"shop_id\",\"rot\":\"Loja na plataforma (id)\",\"dist\":true},{\"col\":\"origem_consultor\",\"rot\":\"Origem do consultor\",\"dist\":true},{\"col\":\"marketing_desde\",\"rot\":\"No Marketing desde\",\"data\":true,\"dist\":true},{\"col\":\"distribuido_em\",\"rot\":\"Distribuída em\",\"data\":true,\"dist\":true},{\"col\":\"ultima_oferta\",\"rot\":\"Última oferta\",\"data\":true,\"dist\":true},{\"col\":\"ultimo_acesso\",\"rot\":\"Último acesso\",\"data\":true,\"dist\":true},{\"col\":\"versao\",\"rot\":\"Versão\",\"controle\":true},{\"col\":\"alterado_em\",\"rot\":\"Alterado em\",\"controle\":true},{\"col\":\"alterado_por\",\"rot\":\"Alterado por\",\"controle\":true},{\"col\":\"importado_em\",\"rot\":\"Importado em\",\"controle\":true}];\nconst LISTAS = {\"canal\":[\"WhatsApp\",\"Ligação\",\"WhatsApp e Ligação\",\"Lista\",\"E-mail\",\"Visita\",\"Outro\"],\"resultado_contato\":[\"Atendeu\",\"Não atendeu\",\"Aguardando retorno\",\"Retornar depois\",\"Número errado\",\"Venda concretizada\",\"Atento à plataforma\",\"Outro\"],\"motivo_nao_comprar\":[\"Ainda avaliando\",\"Preço acima do esperado\",\"Comprando no concorrente\",\"Não tem o perfil que procura\",\"Problema de pós-venda anterior\",\"Sem capital no momento\",\"Não está comprando no momento\",\"Já está comprando\",\"Outro\"],\"pendencia_financeira\":[\"Não\",\"Sim - em aberto\",\"Sim - documentação\",\"Sim - placa a pagar\"],\"situacao_cliente\":[\"A trabalhar\",\"Em contato\",\"Em negociação\",\"Comprou\",\"Sem retorno\",\"Sem interesse\"],\"cadastro_confere\":[\"Sim\",\"Telefone errado\",\"Sem telefone\",\"Outro dado errado\"],\"o_que_procura\":[\"Oportunidades Banco e LM\",\"Oportunidades LM\",\"Oportunidades Banco\",\"Leves\",\"Pesados\",\"Leves e utilitários\"],\"proxima_acao\":[\"Fomentar ofertas para os eventos ativos\",\"Apresentar eventos vigentes\",\"Acompanhar a trajetória\",\"Tentar novo contato\",\"Efetuar a compra\"]};\nconst APELIDOS = {\"canal\":{\"whatsappligacao\":\"WhatsApp e Ligação\",\"whatsappeligacao\":\"WhatsApp e Ligação\",\"ligacao\":\"Ligação\"},\"resultado_contato\":{},\"pendencia_financeira\":{},\"situacao_cliente\":{},\"cadastro_confere\":{},\"motivo_nao_comprar\":{}};\nconst SEM_CONSULTOR = \"Sem consultor\";\nconst MARKETING = \"Marketing\";\nconst txt = (x) => String(x === null || x === undefined ? '' : x).trim();\nconst DE = 'aaaaaaaceeeeiiiinoooooouuuuy';\nconst PA = 'àáâãäåāçèéêëìíîïñòóôõöøùúûüý';\nconst chave = (s) => txt(s).toLowerCase().split('').map((c) => { const p = PA.indexOf(c); return p >= 0 ? DE.charAt(p) : c; }).join('').replace(/[^a-z0-9]/g, '');\nconst agoraBr = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 16).replace('T', ' ');\n\nfunction soDigitos(v) { return txt(v).replace(/[^0-9]/g, ''); }\nfunction cnpjDe(v) {\n  if (typeof v === 'number') v = Math.round(v).toString();\n  const d = soDigitos(v);\n  if (!d) return '';\n  if (d.length < 14 && d.length >= 11) return ('00000000000000' + d).slice(-14);\n  return d.length === 14 ? d : '';\n}\nfunction dataDe(v) {\n  if (v === null || v === undefined || v === '') return '';\n  if (typeof v === 'number' && v > 20000 && v < 80000) {\n    return new Date(Math.round((v - 25569) * 86400000)).toISOString().slice(0, 10);\n  }\n  const s = txt(v);\n  let m = s.match(/^(\\d{4})-(\\d{2})-(\\d{2})/);\n  if (m) return m[1] + '-' + m[2] + '-' + m[3];\n  m = s.match(/^(\\d{1,2})\\/(\\d{1,2})\\/(\\d{4})$/);\n  if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);\n  if (/^\\d+(\\.\\d+)?$/.test(s) && Number(s) > 20000 && Number(s) < 80000) return dataDe(Number(s));\n  return s;\n}\nfunction numDe(v) {\n  if (typeof v === 'number') return String(Math.round(v * 10000) / 10000);\n  return txt(v);\n}\nfunction listaDe(col, v) {\n  const s = txt(v);\n  const lista = LISTAS[col];\n  if (!s || !lista) return s;\n  const k = chave(s);\n  const achou = lista.find((o) => chave(o) === k);\n  if (achou) return achou;\n  const ap = (APELIDOS[col] || {})[k];\n  return ap || s;\n}\n\n/* cabeçalho da planilha → campo */\nconst PORCAB = {};\nCAMPOS.forEach((c) => (c.planilha || []).forEach((p) => { PORCAB[chave(p)] = c; }));\nfunction lerLinha(l) {\n  const r = {};\n  Object.keys(l || {}).forEach((h) => {\n    const c = PORCAB[chave(h)];\n    if (!c) return;\n    const v = l[h];\n    if (c.col === 'cnpj') r.cnpj = cnpjDe(v);\n    else if (c.data) r[c.col] = dataDe(v);\n    else if (c.num) r[c.col] = numDe(v);\n    else if (c.lista && c.lista !== 'consultores') r[c.col] = listaDe(c.lista, v);\n    else r[c.col] = txt(v);\n  });\n  return r;\n}\n\nconst EDIT = CAMPOS.filter((c) => c.edit).map((c) => c.col);\nconst COLS = CAMPOS.map((c) => c.col);\nconst vazio = () => { const r = {}; COLS.forEach((c) => { r[c] = c === 'versao' ? 1 : ''; }); return r; };\n\n/* ── base: Todos os Clientes ── */\nconst todos = $('Ler Todos').all().map((i) => i.json).filter((l) => l && l.error === undefined);\nif (todos.length < 500) throw new Error('Normalizar: só ' + todos.length + ' linhas em \"Todos os Clientes\" (piso 500).');\n\n/* ── abas: casadas pelo CNPJ; a aba de cada linha vem do pairedItem quando o n8n entrega ── */\nconst abas = $('Abas').all().map((i) => txt(i.json.aba));\nconst porCnpjAba = {};\nlet linhasAba = 0, abaSemCnpj = 0;\n$('Ler Abas').all().forEach((it) => {\n  const l = it.json;\n  if (!l || l.error !== undefined) return;\n  const r = lerLinha(l);\n  const pi = it.pairedItem;\n  const idx = pi && typeof pi === 'object' ? (Array.isArray(pi) ? pi[0] && pi[0].item : pi.item) : undefined;\n  r.aba_origem = idx !== undefined && abas[idx] !== undefined ? abas[idx] : '';\n  r.carteira = Object.keys(l).some((h) => chave(h) === 'compracaminhao') ? 'pesados' : 'leves';\n  if (!r.razao_social && !r.cnpj) return;\n  linhasAba++;\n  if (!r.cnpj) { abaSemCnpj++; return; }\n  if (!porCnpjAba[r.cnpj]) porCnpjAba[r.cnpj] = r;\n});\n\n/* ── existentes ── */\nconst existentes = {};\n$('Ler Existentes').all().forEach((i) => { const r = i.json; if (r && r.cnpj) existentes[txt(r.cnpj)] = r; });\n\nconst saida = [];\nconst vistos = {};\nlet semCnpj = 0, repetidos = 0;\nconst agora = agoraBr();\ntodos.forEach((l) => {\n  const base = lerLinha(l);\n  let cnpj = base.cnpj;\n  if (!cnpj) { semCnpj++; cnpj = 'SEM-CNPJ-' + semCnpj; }\n  if (vistos[cnpj]) { repetidos++; return; }\n  vistos[cnpj] = true;\n  const r = vazio();\n  const aba = porCnpjAba[cnpj] || {};\n  Object.keys(aba).forEach((k) => { if (aba[k] !== '' && aba[k] !== undefined) r[k] = aba[k]; });\n  /* da aba \"Todos\": identificação, consultor e o que a aba do consultor não tem */\n  ['razao_social', 'uf', 'cidade', 'telefone', 'segmento', 'temperatura', 'prioridade', 'observacao'].forEach((k) => {\n    if (base[k] && !r[k]) r[k] = base[k];\n  });\n  if (base.razao_social) r.razao_social = base.razao_social;\n  r.cnpj = cnpj;\n  r.consultor = base.consultor || r.aba_origem || SEM_CONSULTOR;\n  if (!r.aba_origem && aba.cnpj) r.aba_origem = r.consultor;\n  if (!aba.cnpj) r.carteira = r.carteira || '';\n  r.importado_em = agora;\n  const ex = existentes[cnpj];\n  if (ex) {\n    const v = Number(ex.versao) || 1;\n    if (v > 1) {\n      EDIT.forEach((k) => { r[k] = txt(ex[k]); });\n      r.alterado_em = txt(ex.alterado_em);\n      r.alterado_por = txt(ex.alterado_por);\n    }\n    r.versao = v;\n    r._acao = 'atualizar';\n  } else {\n    r._acao = 'inserir';\n  }\n  saida.push(r);\n});\n\n/* o resumo vai no 1º item, para o nó Relatório */\nconst fora = {};\nEDIT.forEach((k) => {\n  const c = CAMPOS.find((x) => x.col === k);\n  if (!c.lista || c.lista === 'consultores') return;\n  const n = {};\n  saida.forEach((r) => { if (r[k] && LISTAS[c.lista].indexOf(r[k]) < 0) n[r[k]] = (n[r[k]] || 0) + 1; });\n  fora[k] = n;\n});\nconst porConsultor = {};\nsaida.forEach((r) => { porConsultor[r.consultor] = (porConsultor[r.consultor] || 0) + 1; });\nif (saida.length) {\n  saida[0]._resumo = {\n    linhas_todos: todos.length, lojas: saida.length, abas: abas, linhas_abas: linhasAba,\n    linhas_aba_sem_cnpj: abaSemCnpj, todos_sem_cnpj: semCnpj, cnpj_repetido: repetidos,\n    com_dados_da_aba: saida.filter((r) => porCnpjAba[r.cnpj]).length,\n    inserir: saida.filter((r) => r._acao === 'inserir').length,\n    atualizar: saida.filter((r) => r._acao === 'atualizar').length,\n    editadas_preservadas: saida.filter((r) => Number(r.versao) > 1).length,\n    por_consultor: porConsultor, fora_da_lista: fora\n  };\n}\nreturn saida.map((r) => ({ json: r }));\n" }
  }
});

const relatorio = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Relatório",
    position: [1568,-160],
    executeOnce: true,
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "const r = $input.first().json._resumo || {};\nreturn [{ json: r }];\n" }
  }
});

const nova = ifElse({
  version: 2.2,
  config: {
    name: "Loja nova?",
    position: [1568,64],
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' },
        conditions: [{ leftValue: expr("{{ $json._acao }}"), operator: { type: 'string', operation: 'equals' }, rightValue: "inserir" }],
        combinator: 'and'
      }
    }
  }
});

const soNovas = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Só colunas (novas)",
    position: [1792,-32],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return $input.all().map((i) => { const r = Object.assign({}, i.json); delete r._acao; delete r._resumo; return { json: r }; });\n" }
  }
});

const soExistentes = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: "Só colunas (existentes)",
    position: [1792,160],
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "return $input.all().map((i) => { const r = Object.assign({}, i.json); delete r._acao; delete r._resumo; return { json: r }; });\n" }
  }
});

const inserir = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Inserir',
    position: [2016, -32],
    parameters: {
      resource: 'row', operation: 'insert', dataTableId: { __rl: true, mode: 'id', value: "4BhRj8bWFZyaPG9N", cachedResultName: "Carteira Clientes" },
      columns: { mappingMode: 'autoMapInputData', value: {}, matchingColumns: [], schema: [] },
      options: { optimizeBulk: true }
    }
  }
});

const atualizar = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Atualizar',
    position: [2016, 160],
    parameters: {
      resource: 'row', operation: 'upsert', dataTableId: { __rl: true, mode: 'id', value: "4BhRj8bWFZyaPG9N", cachedResultName: "Carteira Clientes" }, matchType: 'allConditions',
      filters: { conditions: [{ keyName: 'cnpj', condition: 'eq', keyValue: expr('{{ $json.cnpj }}') }] },
      columns: { mappingMode: 'autoMapInputData', value: {}, matchingColumns: [], schema: [] }
    }
  }
});

export default workflow('importar-carteira', 'Importar Carteira (Carteira de Clientes)')
  .add(rodar)
  .to(baixar)
  .to(lerTodos)
  .to(abas)
  .to(lerAbas)
  .to(existentes)
  .to(normalizar)
  .to(relatorio)
  .add(normalizar)
  .to(nova.onTrue(soNovas.to(inserir)).onFalse(soExistentes.to(atualizar)));
