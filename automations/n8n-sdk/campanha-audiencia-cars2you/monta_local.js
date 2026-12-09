/* Regera o painel de uma coleta já feita, sem n8n e sem banco.

     node monta_local.js [dados-local.json] [saida-local.html]

   Roda o próprio montar-painel.js com um $() de mentira alimentado pela
   coleta. Sem dados-local.json, usa a coleta fictícia (_ficticio.js), que
   serve só para ver a tela. */

const fs = require('fs');
const path = require('path');
const { roda } = require('./_roda_no');

const proprio = path.resolve(__dirname, 'dados-local.json');
const ficticio = path.resolve(__dirname, 'dados-ficticios.json');
const entrada = process.argv[2] ? path.resolve(__dirname, process.argv[2]) : (fs.existsSync(proprio) ? proprio : ficticio);
const saida = process.argv[3] || 'saida-local.html';
const d = JSON.parse(fs.readFileSync(entrada, 'utf8'));
const out = roda('montar-painel.js', { 'Montar Consultas': d.consultas, 'MCP Consultas': d.mcp });
fs.writeFileSync(path.resolve(__dirname, saida), out[0].json.html, 'utf8');
const r = out[0].json.resumo;
console.log('✓ %s · %d KB · %d lojistas (%d novos) · %d pts · %d dias de login · %d lances · %d compras · %d aviso(s) · coleta: %s',
  saida, Math.round(r.bytes_html / 1024), r.kpi.lojistas, r.kpi.novos, r.kpi.pontos, r.kpi.dias_login, r.kpi.lances,
  r.kpi.compras, r.avisos.length, path.relative(__dirname, entrada));
