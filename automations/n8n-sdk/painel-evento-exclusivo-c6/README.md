# Evento exclusivo C6

> Cópia do [Eventos Fenauto C6](../painel-eventos-fenauto-c6/README.md), pedida
> pelo Thomas em **2026-12-02**: "uma nova dash de evento igual à da Fenauto com
> os eventos 24575, 24592 e 24594 (substitua a logo da Fenauto pela logo do C6),
> considere novos cadastros a partir do dia 01/12", com o nome **"Evento
> exclusivo C6"**. No mesmo dia: "retire a logo do C6 da direita e adicione a
> logo da Cars2You". O código e as regras são os do Eventos Fenauto C6. O README
> de lá explica cada regra; aqui fica só o que mudou.

## No n8n (02/12)

Workflow **`Uz7RWNV8z4S97w5c`** "Campanha Pós Black Friday" (antes "Evento exclusivo C6"), projeto Cars2You (`yAo7DiqDfz6XfXyv`), fuso
America/Sao_Paulo. Criado com o ok do Thomas ("Criar no n8n").

**Agenda (02/12, tarde):** "de hora em hora das 9h às 18h até o fim do último evento". Gatilho `0 9-18 * * *`
("De hora em hora, 9h às 18h") ao lado do Rodar, **publicado e ativo** (versão `32692bfe`). O fim mora no Montar
Consultas: `FIM_ULTIMO = '2026-12-07 16:00'` (fim do 24594). Depois disso o nó devolve nada e o fluxo para em
silêncio, sem consultar nem publicar; a rodada das 16:00 de 07/12 ainda publica, e é a foto do fechamento. O gatilho
segue disparando à toa depois disso: **despublicar em 08/12**. Lances e vendas confirmados depois das 16h de 07/12
não entram no painel publicado.

**No mesmo pedido:** "cadastros depois do fim do evento também não devem aparecer". O novo e o reativado passam a ser
cortados **no minuto do fim** (`l.fenauto <= wFim`), não mais no dia do fim. Antes, quem entrava às 23:59 do último
dia contava. Glossário ajustado ("vale a hora do cadastro"). Provas: 302, sendo 4 novas (entrada no minuto do fim
entra; um minuto depois não entra; 23:59 do último dia não entra; a trava às 16:00, 16:01, 17:00 e em 08/12).
`_confere_n8n.py`: os 5 nós iguais por md5. **Rodada manual 72296** (02/12, 15h28, 11 s, sem erro): 207 KB no
mesmo arquivo.

```
De hora em hora, 9h às 18h ─┐
Rodar ──────────────────────┴→ Peças do Tema → Peças da Página → Montar Consultas → MCP Consultas
      → Montar Painel → Virar Arquivo → Subir no SharePoint
```

- O Montar Painel enxuto tem ~98 KB e a API do n8n não leva isso inline. Por isso ele vai dividido em três nós
  (`_divide.js` → `n8n/divididos/`), como na Rotina Fenauto: 32, 27,5 e 39 KB. O `prova-divide.js` passa nas 19
  provas: mesmo HTML e mesmo resumo do nó inteiro, nas duas coletas.
- Envio: o esqueleto (`evento-exclusivo-c6.esqueleto.wf.ts`) entrou pelo `create_workflow_from_code`, e cada nó Code
  num `update_workflow` próprio, um de cada vez. `_confere_n8n.py`: **os 5 nós iguais ao local por md5**, no rascunho
  `6032c6db`. As credenciais do MCP e do SharePoint estão ligadas.
- **Rodada manual 72294** (02/12, 15h18, 12,5 s, sem erro): `Evento Exclusivo C6/evento-exclusivo-c6.html`, 207 KB,
  no site N8N (`Documentos Compartilhados/Evento Exclusivo C6/`). Ela deu 3 eventos, 82 veículos, 17 com oferta,
  68 lances, 115 novos e 64 reativados, sem aviso. Ainda não foi vista no SharePoint: daqui o acesso cai no
  Conditional Access.
- **03/12:** nome trocado para "Campanha Pós Black Friday" (título, aba e workflow; endereço no SharePoint mantido),
  versão `6c75f829`. Desde as 9h todas as rodadas caem no MCP Consultas, item 3 (lojas), com "context deadline
  exceeded" (72418 a 72490). A volta dos reativados passou a ler só os ids de `access_logs` acima de 3943094 (o
  último antes de 01/12): na conexão direta, lojas de 3,7 s para 1,9 s e as sete consultas em 4,5 s, com o mesmo
  resultado linha a linha. Versão `3eb05683`, publicada, mas a rodada 72490 caiu igual: o MCP está lento para
  outras automações também (análise de base geral e mais quatro às 8h, mesmo erro). Coletas local e de prova
  refeitas em 03/12.
- **09/12:** "a campanha acabou, mas atualize o status dos veículos até o dia 15". `FIM_ULTIMO` passou para
  `2026-12-15 18:00`; eventos, janela (até 08/12 00:00), novos e reativados seguem cortados em 07/12 16:00. Só o
  status, as ofertas e as vendas dos veículos voltam a ser lidos de hora em hora. 304 provas; os 5 nós iguais por md5;
  versão `97bcd78b`, publicada. **Despublicar em 16/12.**
- Mudou o painel? Rode o ciclo abaixo, depois `node _divide.js && node prova-divide.js` e `python build_wf.py`. Mande
  só os nós que mudaram, cada um num `update_workflow`, e confira com `_confere_n8n.py`. **Feche a aba do workflow no
  editor antes de enviar.**

## O que mudou em relação ao Eventos Fenauto C6

| | Eventos Fenauto C6 | Evento exclusivo C6 |
|---|---|---|
| Recorte | WL 43, "fenauto" no nome, semana corrente (congelada em 09 a 13/11) | **os eventos 24575, 24592 e 24594, pelo id** (`EVENTOS_IDS`), no WL 43, numa janela fixa de 30/11 00:00 a 08/12 00:00 que só serve de cerca. O "agora" é o de verdade |
| Lojista novo | grupos 69 e 146, entrada desde 10/11/2026 | **mesma regra, desde 01/12/2026** (`INICIO_CAMPANHA`): cadastro de 01/12 em diante = novo; loja antiga sem compra entre 01/06 e 01/12/2026 que acessou de 01/12 em diante = reativada. Os três eventos alvejam os grupos 69 e 146 (medido em 02/12) |
| Topo | C6 Auto · "Mega evento Fenauto" · logo da Fenauto | C6 Auto · **"Campanha Pós Black Friday"** (até 03/12, "Evento exclusivo C6") · **Cars2You** (a extensa, `design/marca/cars2you/logo-cars2you-preto.svg`, inline, 22 px; 13 px no telefone). A cor é a tinta do C6 (`#242424` no claro, branco no escuro), não o `#3A4552` da marca: as duas logos ficam da mesma cor. O monograma C6 ocupou esse lugar por algumas horas em 02/12 e saiu a pedido |
| Subtítulo | "C6 · N eventos da Fenauto na semana de …" | "C6 Auto · N eventos exclusivos · período" |
| Glossário e rodapé | "com Fenauto no nome, aberto na semana" | os eventos escolhidos, pelo número |
| Aviso novo | — | um id da lista que não volta do banco (apagado, fora do 43 ou fora da janela) aparece em Pontos de atenção |
| Aba do navegador | Eventos Fenauto C6 | Campanha Pós Black Friday |
| CSV | `novos-lojistas-fenauto-c6-*.csv` | `novos-lojistas-evento-exclusivo-c6-*.csv` |
| SharePoint | `Eventos Fenauto C6/eventos-fenauto-c6.html` | `Evento Exclusivo C6/evento-exclusivo-c6.html` (site N8N) |

Ficaram os nomes internos de antes, para não mexer no cálculo: a coluna
`fenauto` da consulta de lojas (a data de entrada do lojista) e a chave
`semana` do meta (aqui, a janela fixa). Nenhum dos dois aparece na tela.

## Coleta de 2026-12-02, ~14h50 (conexão direta)

Números em [`projetos/c6/indicadores.md`](../../../context/banco-de-dados/projetos/c6/indicadores.md#evento-exclusivo-c6--coleta-de-2026-12-02).
As consultas custam pouco: a de lojas levou 3,5 s, e as outras menos de 0,5 s.
O maior pacote tem 21 KB.

## Ciclo

```bash
python coleta_local.py               # os três eventos (VPN) -> dados-local.json
python coleta_local.py --prova       # 01/09 a 27/10/2026 SEM os ids, campanha de 01/12/2025 -> dados-prova.json
node _aplica-modelo.js               # tema + C6 Auto + Cars2You inline para dentro do Montar Painel
for f in montar-consultas.js montar-painel.js virar-arquivo.js; do node _enxuga.js $f; done
node prova-local.js                  # 302 provas
node monta_local.js                  # saida-local.html
node _divide.js && node prova-divide.js   # os três pedaços do Montar Painel (19 provas)
python build_wf.py                   # evento-exclusivo-c6.wf.ts (9 nós, agenda 9h-18h) e o esqueleto
python _confere_n8n.py <dump>        # md5 dos 5 nós Code no n8n contra n8n/divididos/
```

Para ver: `previa-radar` em `.claude/launch.json`, em
`http://localhost:8777/automations/n8n-sdk/painel-evento-exclusivo-c6/saida-local.html`.

**Nada vai ao n8n sem a aprovação final do Thomas.** Depois de criar, antes de
rodar: `python _confere_transcricao.py <dump-do-get_workflow_details>`.

## Provas (298)

São as 295 do Eventos Fenauto C6, adaptadas: a trava do nome deu lugar à lista
de ids; a semana, à janela fixa; o 10/11, ao 01/12. As da logo da Fenauto
viraram provas da Cars2You: a arte do design, sem tinta própria, com o recorte de id próprio, e nenhum monograma C6 sobrando. Provas novas:
- nada da Fenauto no que se lê na tela;
- as negociações por evento iguais às medidas à parte em 02/12 (40, 42 e 0);
- o aviso de id faltando, que some com os três e aparece quando um sai da resposta.

## Pendências

- ✅ Workflow criado e rodado (02/12, run 72294). ❓ **Sem agenda**: o arquivo só se atualiza quando alguém roda à mão.
  Se for para andar sozinho enquanto os eventos estão abertos (até 07/12 16h), falta escolher o horário e publicar.
- ❓ Abrir o arquivo no SharePoint e mandar o link a quem vai usar.
- ❓ O 24594 (fim 07/12) ainda não tinha veículo em 02/12: ele aparece no filtro de evento com zero até ser carregado.
- ❓ Evento novo do C6 depois de 07/12 não entra sozinho: a lista é fixa (`EVENTOS_IDS` e a `JANELA` no
  `montar-consultas.js`, e `TRAVA_IDS` no `coleta_local.py`).
