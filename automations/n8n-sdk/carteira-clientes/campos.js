/* Os campos da Carteira de Clientes: fonte ÚNICA para a importação, a gravação e a página.
   O monta_wf.js injeta CAMPOS e LISTAS como constantes nos nós Code (marcador /*__CAMPOS__*\/).

   col      coluna na Data Table "Carteira Clientes" (todas texto, menos `versao`)
   rot      rótulo na página
   planilha cabeçalhos aceitos na planilha (comparados sem acento, caixa e espaço)
   edit     campo editável na página (13 + consultor, PLANO seção 2)
   lista    nome da lista fechada (LISTAS); sug = lista de sugestões (texto livre)
   max      tamanho máximo do texto editável · data: AAAA-MM-DD · num: número guardado como texto */

const LISTAS = {
  canal: ['WhatsApp', 'Ligação', 'WhatsApp e Ligação', 'Lista', 'E-mail', 'Visita', 'Outro'],
  resultado_contato: ['Atendeu', 'Não atendeu', 'Aguardando retorno', 'Retornar depois', 'Número errado',
    'Venda concretizada', 'Atento à plataforma', 'Outro'],
  motivo_nao_comprar: ['Ainda avaliando', 'Preço acima do esperado', 'Comprando no concorrente',
    'Não tem o perfil que procura', 'Problema de pós-venda anterior', 'Sem capital no momento',
    'Não está comprando no momento', 'Já está comprando', 'Outro'],
  pendencia_financeira: ['Não', 'Sim - em aberto', 'Sim - documentação', 'Sim - placa a pagar'],
  situacao_cliente: ['A trabalhar', 'Em contato', 'Em negociação', 'Comprou', 'Sem retorno', 'Sem interesse'],
  cadastro_confere: ['Sim', 'Telefone errado', 'Sem telefone', 'Outro dado errado'],
  /* sugestões (texto livre) */
  o_que_procura: ['Oportunidades Banco e LM', 'Oportunidades LM', 'Oportunidades Banco', 'Leves', 'Pesados',
    'Leves e utilitários'],
  proxima_acao: ['Fomentar ofertas para os eventos ativos', 'Apresentar eventos vigentes', 'Acompanhar a trajetória',
    'Tentar novo contato', 'Efetuar a compra']
};

/* grafias da planilha que querem dizer o mesmo valor da lista mas não batem pela chave (sem acento e pontuação) */
const APELIDOS = {
  canal: { whatsappligacao: 'WhatsApp e Ligação', whatsappeligacao: 'WhatsApp e Ligação', ligacao: 'Ligação' },
  resultado_contato: {},
  pendencia_financeira: {},
  situacao_cliente: {},
  cadastro_confere: {},
  motivo_nao_comprar: {}
};

const CAMPOS = [
  { col: 'cnpj', rot: 'CNPJ', planilha: ['CNPJ'] },
  { col: 'razao_social', rot: 'Razão social', planilha: ['Razao Social'] },
  { col: 'uf', rot: 'UF', planilha: ['UF'] },
  { col: 'cidade', rot: 'Cidade', planilha: ['Cidade'] },
  { col: 'telefone', rot: 'Telefone', planilha: ['Telefone'] },
  { col: 'contato', rot: 'Contato', planilha: ['Contato'] },
  { col: 'segmento', rot: 'Segmento', planilha: ['Segmento'] },
  { col: 'carteira', rot: 'Carteira' },
  { col: 'consultor', rot: 'Consultor', planilha: ['Consultor Responsavel'], edit: true, lista: 'consultores' },
  { col: 'aba_origem', rot: 'Aba de origem' },
  { col: 'prioridade', rot: 'Prioridade', planilha: ['Prioridade'] },
  { col: 'temperatura', rot: 'Temperatura', planilha: ['Temperatura'] },
  { col: 'potencial', rot: 'Potencial', planilha: ['Potencial'] },
  { col: 'score', rot: 'Score', planilha: ['Score'], num: true },
  { col: 'ultima_compra', rot: 'Última compra', planilha: ['Ultima Compra'], data: true },
  { col: 'meses_sem_comprar', rot: 'Meses sem comprar', planilha: ['Meses sem comprar'], num: true },
  { col: 'veiculos', rot: 'Veículos comprados', planilha: ['Veiculos'], num: true },
  { col: 'volume_total', rot: 'Volume total (R$)', planilha: ['Volume Total (R$)'], num: true },
  { col: 'ticket_medio', rot: 'Ticket médio (R$)', planilha: ['Ticket Medio (R$)'], num: true },
  { col: 'veiculos_mes', rot: 'Veículos/mês', planilha: ['Veiculos/mes'], num: true },
  { col: 'volume_medio_mensal', rot: 'Volume médio mensal (R$)', planilha: ['Volume Medio Mensal (R$)'], num: true },
  { col: 'perfil_produto', rot: 'Perfil de produto', planilha: ['Perfil de Produto'] },
  { col: 'perfil_predominante', rot: 'Perfil predominante', planilha: ['Perfil Predominante'] },
  { col: 'pct_seminovos', rot: '% Seminovos', planilha: ['% Seminovos'], num: true },
  { col: 'pct_usados_jovens', rot: '% Usados jovens', planilha: ['% Usados Jovens'], num: true },
  { col: 'pct_usados_maduros', rot: '% Usados maduros', planilha: ['% Usados Maduros'], num: true },
  { col: 'pct_usados_velhos', rot: '% Usados velhos', planilha: ['% Usados Velhos'], num: true },
  { col: 'compra_caminhao', rot: 'Compra caminhão', planilha: ['Compra Caminhao'] },
  { col: 'compra_implemento', rot: 'Compra implemento', planilha: ['Compra Implemento'] },
  { col: 'compra_onibus', rot: 'Compra ônibus', planilha: ['Compra Onibus'] },
  { col: 'compra_equip_guindaste', rot: 'Compra equip./guindaste', planilha: ['Compra Equip./Guindaste'] },
  { col: 'compra_leves_tambem', rot: 'Compra leves também', planilha: ['Compra Leves Tambem'] },
  { col: 'primeira_compra', rot: '1ª compra', planilha: ['1a Compra'], data: true },
  { col: 'relacionamento_meses', rot: 'Relacionamento (meses)', planilha: ['Relacionamento (meses)'], num: true },
  { col: 'origem_carteira', rot: 'Origem da carteira', planilha: ['Origem da Carteira'] },
  { col: 'observacao', rot: 'Observação', planilha: ['Observacao'] },
  /* os 13 editáveis */
  { col: 'data_ultimo_contato', rot: 'Data do último contato', planilha: ['Data do Ultimo Contato'], edit: true, data: true },
  { col: 'canal', rot: 'Canal', planilha: ['Canal'], edit: true, lista: 'canal' },
  { col: 'falei_com', rot: 'Falei com', planilha: ['Falei Com'], edit: true, max: 80 },
  { col: 'resultado_contato', rot: 'Resultado do contato', planilha: ['Resultado do Contato'], edit: true, lista: 'resultado_contato' },
  { col: 'o_que_procura', rot: 'O que o cliente procura', planilha: ['O Que o Cliente Procura'], edit: true, sug: 'o_que_procura', max: 200 },
  { col: 'motivo_nao_comprar', rot: 'Motivo de não comprar', planilha: ['Motivo de Nao Comprar'], edit: true, lista: 'motivo_nao_comprar' },
  { col: 'feedback_cliente', rot: 'Feedback do cliente', planilha: ['Feedback do Cliente'], edit: true, max: 500, longo: true },
  { col: 'pendencia_financeira', rot: 'Pendência financeira', planilha: ['Pendencia Financeira'], edit: true, lista: 'pendencia_financeira' },
  { col: 'detalhe_pendencia', rot: 'Detalhe da pendência', planilha: ['Detalhe da Pendencia'], edit: true, max: 200 },
  { col: 'proxima_acao', rot: 'Próxima ação', planilha: ['Proxima Acao'], edit: true, sug: 'proxima_acao', max: 200 },
  { col: 'data_proxima_acao', rot: 'Data da próxima ação', planilha: ['Data da Proxima Acao'], edit: true, data: true },
  { col: 'situacao_cliente', rot: 'Situação do cliente', planilha: ['Situacao do Cliente'], edit: true, lista: 'situacao_cliente' },
  { col: 'cadastro_confere', rot: 'Cadastro confere', planilha: ['Cadastro Confere'], edit: true, lista: 'cadastro_confere' },
  /* distribuição automática (21/12): preenchidos pelo workflow Distribuir Carteira (distribuir.js), nunca pela página */
  { col: 'plataforma', rot: 'Plataforma', dist: true },
  { col: 'shop_id', rot: 'Loja na plataforma (id)', dist: true },
  { col: 'origem_consultor', rot: 'Origem do consultor', dist: true },
  { col: 'marketing_desde', rot: 'No Marketing desde', data: true, dist: true },
  { col: 'distribuido_em', rot: 'Distribuída em', data: true, dist: true },
  { col: 'ultima_oferta', rot: 'Última oferta', data: true, dist: true },
  { col: 'ultimo_acesso', rot: 'Último acesso', data: true, dist: true },
  /* controle */
  { col: 'versao', rot: 'Versão', controle: true },
  { col: 'alterado_em', rot: 'Alterado em', controle: true },
  { col: 'alterado_por', rot: 'Alterado por', controle: true },
  { col: 'importado_em', rot: 'Importado em', controle: true }
];

const SEM_CONSULTOR = 'Sem consultor';
/* consultor das lojas novas até a primeira oferta, e das que ficam 6 meses sem acesso (distribuição, 21/12) */
const MARKETING = 'Marketing';

if (typeof module !== 'undefined') module.exports = { CAMPOS, LISTAS, APELIDOS, SEM_CONSULTOR, MARKETING };
