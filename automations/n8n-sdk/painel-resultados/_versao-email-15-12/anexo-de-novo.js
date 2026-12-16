/* ══════════════════════════════════════════════════════════════════════
   NÓ "Anexo de Novo" — Painel de Resultados (todos os comitentes)

   O Ler Contraproposta devolve linhas, sem o arquivo. O Ler Planilha precisa
   do arquivo de novo: este nó reemite os itens do Dados do E-mail, na mesma
   ordem, para o índice do item (o pairedItem das linhas) continuar sendo o do
   anexo. Em série e não em ramos paralelos: a ordem dos ramos no n8n depende
   da posição na tela, e série não depende de nada.
   ══════════════════════════════════════════════════════════════════════ */

return $('Dados do E-mail').all().map((it) => ({ json: it.json, binary: it.binary }));
