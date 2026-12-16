# LM — Histórico

> Linha do tempo. Base pra detectar contradição entre o que foi dito antes e agora.

## 2026-09-03
- Frente criada no onboarding do work-brain.
- Classificada como **parada** (fora do radar).

## 2026-09-03 (tarde)
- ⚠️ **Reclassificada: parada → rodando em produção.** Havia automação 🟩 ativa e
  estoque com movimento até 25/08 — "parada" era falta de informação.
- **O que é a frente:** a LM manda quase diariamente uma planilha de estoque ativo para
  a operação. Isso vira **Lista LM (HTML)** distribuída aos lojistas + **Proposta LM**.
- 4 workflows: Estoque LM (`noemX4AA7FFxafYZ`), Lista LM HTML (`8YnGmVUvl6BmrKKb`),
  Proposta LM (`BvqnJZoex3Y7ekL6`), + 1 `TEMP`.
- **Não é agendado de propósito:** dispara o time de montagem, depois de subir os carros
  no evento do dia (decisão do Caio, 25/08).
- **Decisão de 25/08:** o "Enviar proposta" deixou de apontar pro formulário n8n e passa a
  abrir o anúncio na plataforma — lojista loga uma vez, lance fica registrado, sem
  redigitar CNPJ/WhatsApp por carro.
- ❓ **A sigla "LM" segue não decifrada.** Sabemos o que a frente faz, não o nome.
- Doc completo: `automations/n8n-flows/lista-lm-propostas.md`.

## 2026-12-14/15
- **Painel de Resultados** (`automations/n8n-sdk/painel-resultados/`): a resposta da LM ao resultado do evento
  (anexo "Resultado cars2you <data>.xlsx") cruzada com o banco e a carteira. Workflow `BSoBFxGpwc35YF4N` criado
  **inativo** em 14/12 (run 74311 ✅). Em 15/12, preparado (só local) para todos os comitentes num painel só;
  atualizar o n8n e ativar esperam o ok do Thomas.

## 2026-12-16
- **Painel de Resultados refeito só com o banco** (sem as planilhas dos e-mails), para todos os comitentes: aprovação,
  pagamento e cancelamento. Na LM, a venda aprovada fica "sem baixa": a LM não registra pagamento na plataforma.
  Workflow `BSoBFxGpwc35YF4N` versão `376ae79d`, run 74615 ✅, **ativo de hora em hora das 9h às 18h** desde 16/12.
