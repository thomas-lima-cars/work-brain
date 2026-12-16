/* Regera o painel de uma coleta já feita, sem n8n e sem banco.

     node monta_local.js [dados-local.json] [saida-local.html]

   Roda o próprio montar-painel.js com um $() de mentira alimentado pela coleta
   (coleta_local.py grava as saídas de todos os nós anteriores). */

const fs = require('fs');
const path = require('path');
const { roda } = require('./_roda_no');

const entrada = path.resolve(__dirname, process.argv[2] || 'dados-local.json');
const saida = process.argv[3] || 'saida-local.html';
const d = JSON.parse(fs.readFileSync(entrada, 'utf8'));
const out = roda('montar-painel.js', d);
fs.writeFileSync(path.resolve(__dirname, saida), out[0].json.html, 'utf8');
const r = out[0].json.resumo;
const k = r.kpi;
console.log('✓ %s · %d KB · %d anúncios · aprovados %d · contra %d · retirar %d · vendidos %d (R$ %d) · pagos %d · aguardando %d',
  saida, Math.round(r.bytes_html / 1024), r.anuncios, k.aprovado, k.contra, k.retirar, k.vendidos, k.valor, k.pagos, k.aguardando + k.confirmacao);
console.log('  pagamento', JSON.stringify(r.pagamento));
console.log('  conferência', JSON.stringify(r.conferencia));
console.log('  desfecho', JSON.stringify(r.desfecho));
console.log('  sem consultor %d · com observação %d · avisos: %s', r.sem_consultor, r.com_notas, r.avisos.join(' | ') || '—');
