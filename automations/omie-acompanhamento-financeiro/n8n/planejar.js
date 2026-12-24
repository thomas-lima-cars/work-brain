/* Nó "Planejar": a 1ª chamada do laço. Os recortes moram aqui. */
const INICIO = '2026-01-01';        // só títulos incluídos de 2026 em diante (regra do painel)
const CONTA = 'Omie.CASH';          // a única conta que o relatório da tela traz (24/12/2026)
const hoje = new Date(Date.now() - 180 * 60000).toISOString().slice(0, 10);   // Brasília
return [{ json: {
  passo: 'contas', servico: 'geral/contacorrente', metodo: 'ListarContasCorrentes',
  filtros: { pagina: 1, registros_por_pagina: 100 }, tentativa: 1, espera: 0,
  ctx: { inicio: INICIO, conta: CONTA, hoje: hoje, lidos: 0 }
} }];
