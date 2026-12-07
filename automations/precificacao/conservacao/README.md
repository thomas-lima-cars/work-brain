# Estudo de conservação — classe de conservação × deságio esperado

Pedido de 03/12/2026. Medir quais elementos do estado de conservação (laudo cautelar e
texto do anúncio) aumentam o deságio, descontado o que modelo, idade, km e contexto
explicam, e montar uma tabela de classes (A a E) com a faixa de deságio esperada.

**Escopo decidido pelo Thomas (03/12):** sem o datalake; os laudos dos bancos; **só vendas
disputadas** (3 ou mais lojas distintas deram lance); leves sem moto; últimos 3 anos.

Definições de venda, deságio e FIPE: `context/banco-de-dados/projetos/precificacao/definicoes.md`.
Números medidos: `context/banco-de-dados/projetos/precificacao/indicadores.md`, seção
"Estudo de conservação". Reaproveita `../laudo_sinais.py`, `../laudo_itens.py` e `../laudos/`.

## Fases

| fase | o que | estado |
|---|---|---|
| 0 | Inventário: vendas disputadas de leves com laudo, por base e mês; link e tamanho por HEAD | ✅ 03/12 (21.391 PDFs) |
| 1 | Coleta: PDF → texto (`fase1_coleta.py`), OCR nos escaneados (`fase1_ocr.py` + `ocr-pdf.ps1`, OCR do Windows pt-BR), PDF apagado; vistoriadora | ✅ 03/12 (99,5% com texto; estoque e vendas de 2026 pelo `--entrada alvo`) |
| 2 | Extração: dicionários + situation + sinais do anúncio; auditoria por vistoriadora | v1 03/12 (`clusters_sinais.py` + `estados_laudo.py`: confirmado, descartado, não consta; descartado auditado por vistoriadora; sem os sinais do anúncio) |
| 3 | Efeito de cada elemento com controles (grupo, idade, km, mês, UF, canal, vendedor, REPASSE/TRADICIONAL, vistoriadora) | v1 03/12 (`clusters.py`: ridge com base × mês, idade, km, modelo, vistoriadora, OCR) |
| 4 | Índice de conservação e classes A–E; cluster só para nomear perfis de dano | v1 03/12 |
| 5 | Tabela classe × idade × km: mediana, p25–p75, p10–p90, n | v1 03/12 |
| 6 | Validação fora do tempo (últimos 3 meses) e ganho sobre o modelo preditivo G | ordem das classes ✅ 03/12; cascata × aditivo ✅ 03/12 (`cascata.py`); contra o G ✅ 03/12 (`compara_g.py`) |

## Fase 0

```bash
python automations/precificacao/conservacao/fase0_inventario.py            # as duas bases, ~40 s cada
python automations/precificacao/conservacao/fase0_inventario.py --base dealers --sem-head
```

Precisa de VPN. Grava `dados/fase0-<base>.json` com o funil por mês e a lista dos
elegíveis (id da negociação e do veículo, lojas, situation, link do laudo), que é a
entrada da Fase 1. `dados/` fica fora do git.

## Escolhas e achados

- (minha) Janela de 36 meses fechados pela data de fim da oferta da venda (hoje, 01/12/2023 a 30/11/2026).
- O laudo de venda antiga existe: a tabela começa no dia da migração (Cars2You 31/08/2025,
  Dealers 02/09/2025), e os laudos anteriores foram gravados com essa data (`dominios.md`).
- A categoria "Não informada" é de leves e fica; Máquina e Equipamentos saem.
- **Bradesco (VEIC)**: sem caminho de acesso no brain e sem lances de veículo no banco. A
  disputa não é mensurável lá; fica fora até haver acesso e outra régua.
- **FIPE do veículo como reserva** (Thomas, 03/12): só quando a FIPE do anúncio falta; anúncio
  com FIPE fora do corte não é trocado. Marcada em `fipe_origem` nos elegíveis. Rende 2.203
  laudos a mais (Cars2You 699, Dealers 1.504); total 21.391.
- Máquina e Equipamentos saem junto com motos e pesados.

## Clusters (pedido de 03/12): a página

Pedido do Thomas: "visão em HTML dos clusters", com todos os vendidos do ano e o estoque
classificados, a faixa de deságio comparada com a venda (e com o VMV no estoque), e a
justificativa de cada cluster.

```bash
python automations/precificacao/conservacao/clusters_dados.py     # treino, vendas do ano, estoque (VPN)
python automations/precificacao/conservacao/fase1_coleta.py --entrada alvo   # laudos que faltam
python automations/precificacao/conservacao/fase1_ocr.py --entrada alvo      # escaneados
python automations/precificacao/conservacao/clusters_sinais.py    # le os textos (cache por tamanho)
python automations/precificacao/conservacao/clusters.py           # indice, classes, faixas, validacao
node   automations/precificacao/conservacao/monta-clusters.js     # dados/clusters-conservacao.html
```

- `--entrada alvo` le `dados/alvo-<base>.json` e grava `fase1-alvo-<base>.csv`; veiculo que a
  coleta da Fase 1 ja leu nao e baixado de novo. O estoque vai na frente da fila.
- **Indice** = soma dos efeitos (p.p. de desagio) dos sinais presentes; so entra o sinal com
  efeito > 0 em 95% de 40 reamostragens e 20+ vendas. Situacao "nao informado" e controle, nao
  sinal. VMV, venda, lances e lojas nunca entram (`PROIBIDO` derruba o script).
- **Classes por corte fixo** (A < 1, B 1–3, C 3–6, D 6–10, E ≥ 10 p.p.), escolhido olhando a
  distribuicao (28% em zero; p50 1,8, p80 6,1, p95 9,2).
- **Faixa** vem das vendas disputadas dos 12 ultimos meses fechados na celula base × classe ×
  idade × km (n ≥ 30, senao a classe na idade, senao a classe na base), nao do indice: na
  validacao o indice prometeu mais do que a venda entregou (E: +12,9 previsto × +9,5 medido).
- Comparacao so com valor entre 20% e 120% da FIPE. VMV acima de 2× a FIPE (o 999.000 da
  Dealers) fica como sem VMV.
- **Sem leitura** (S): sem laudo, laudo nao PDF ou escaneado ainda sem OCR; sem classe, faixa de
  todas as classes na mesma idade e km.
- A pagina fica em `dados/` (fora do git): tem id de veiculo e valor de venda.

## Cascata de detratores (pedido de 03/12)

Segundo modelo, comparado com o indice aditivo. Numeros em `indicadores.md`, secao
"Estudo de conservacao: clusters e cascata".

```bash
python automations/precificacao/conservacao/clusters_sinais.py         # grava tambem os descartados
python automations/precificacao/conservacao/cascata.py                 # dados/cascata.json
python automations/precificacao/conservacao/cascata.py --sem-parada    # diagnostico: todas as etapas
python automations/precificacao/conservacao/cascata.py --nivel0-separado  # diagnostico: nivel 0 sem o laudo
node   automations/precificacao/conservacao/monta-clusters.js          # secao 3 da pagina
```

- **Tres estados por detrator**: confirmado (laudo afirma o problema), descartado (afirma que a
  peca esta boa), nao consta. O descartado dos sinais sai de `estados_laudo.py`: peca + valor de
  "ok" no VALOR da clausula (depois do ":" ou "?"), sem palavra de dano; "nao" descarta pergunta
  de problema, "sim" descarta pergunta positiva; ressalva e gravacao nao contam. Os itens ja
  tinham "presente". Auditado por vistoriadora em 03/12: rotulo sem valor ("veiculo liga?")
  descartava pela palavra da pergunta, e "numero do motor: ok" passava como motor; corrigidos.
- **Nivel 0** = idade, km, modelo, base x mes, vistoriadora, leitura, origem da FIPE, **ajustados
  junto com os sinais do laudo e aplicados sem eles**. Ajustados sem o laudo, idade e km levam
  parte do efeito do estado, e a cascata perde do aditivo (medido: `--nivel0-separado`). Residuo
  do treino cruzado em 5 partes.
- **Etapa** = incremento por estado = media do que sobrou depois do nivel anterior, encolhida:
  soma / (n + 30). Nivel k = nivel k-1 + incremento.
- **Ordem gulosa sobre 4 janelas** de 3 meses antes do teste (cada uma treinada com todos os
  meses anteriores): entra o detrator de maior ganho medio no erro medio absoluto entre os que
  baixam o erro em 3 das 4 janelas; para abaixo de 0,01 p.p. **Mudanca sobre o prompt** (uma
  janela, 0,05 p.p.): so o veredito passava, e do 3o passo em diante o ganho de uma janela de
  2.108 vendas era ruido.
- Classe = soma dos incrementos, mesmos cortes A-E. Mes que o ajuste nao viu: patamar = mediana
  do residuo do proprio mes, por modelo (avaliacao); no veiculo novo, o ultimo mes da base.
- Comparacao nos 3 ultimos meses, fora de toda escolha; 500 reamostragens da diferenca.
  Empate no erro favorece a cascata. Resultado de 03/12: empate no erro, cascata separa mais
  as classes (com E mais estreita) -> **fica a cascata** (confirmado com o OCR completo, 03/12 a noite).
- **Terceiro modelo, aditivo + descartado** (`cons_d` e `efeitos_d` em `cascata.py`): os sinais
  do aditivo mais `d:<sinal>` (descartado), `d:Lataria` (sem dano e 3+ pecas citadas boas) e
  `d:Item: <item>` (presente). Descartado so entra com efeito NEGATIVO estavel: varios tem
  efeito positivo estavel porque a frase de "ok" e do modelo de laudo de uma vistoriadora.
  Resultado de 03/12: empata com a cascata no erro e na separacao; os dois separam mais que o
  aditivo puro. Fica a cascata pela regra do empate (3 etapas contra 27 sinais + 12 descartados). Intervalos
  dos tres pares em `comparacao.ic90` de `cascata.json`.
- **Cada detrator dentro do mesmo modelo** (`mesmo_modelo.py`, pedido de 03/12): uma regressao por
  detrator com efeito fixo do modelo e peso proprio da idade, sem os demais controles; grava
  `dados/mesmo-modelo.json`. Tabela em `indicadores.md`.
- **Cascata na ordem da tabela** (`cascata_tabela.py`, depois do `mesmo_modelo.py`): ordem fixa pela
  amplitude "defeito − descartado, sem nao consta"; variante com o veredito na frente. Todos os
  modelos ajustados ate dez do ano anterior e cobrados nas vendas do ano (`dados/cascata-tabela.json`).
  Resultado de 03/12: so a tabela perde do aditivo; tabela + veredito empata com ele e e a que da o
  **desagio sugerido** da pagina (no lugar da faixa, que fica como detalhe). `clusters.py` passou a
  gravar a media de cada celula e classe (`media`, `dm`).

```bash
python automations/precificacao/conservacao/mesmo_modelo.py      # amplitude de cada detrator
python automations/precificacao/conservacao/cascata_tabela.py    # cascata da tabela x modelos, vendas do ano
node   automations/precificacao/conservacao/monta-clusters.js    # secao 4 e desagio sugerido
node   automations/precificacao/conservacao/monta-resumo.js      # dados/clusters-resumo.html
```

- **Pagina resumida** (`resumo.template.html` + `monta-resumo.js`, pedido de 03/12): so a descricao
  dos clusters e o valor sugerido x valor da venda das vendas do ano, com a dispersao carro a carro
  (escala log, faixa de +-10%) e botao para trocar o modelo. O valor sugerido de cada modelo e o
  previsto fora do ajuste (`previsto_ano` do `cascata-tabela.json`: ajuste ate dezembro do ano
  anterior + nivel do mes), nao o ajuste final.

## Contra o modelo preditivo G (pedido de 03/12)

```bash
python automations/precificacao/conservacao/compara_g.py   # depois do cascata_tabela.py; dados/compara-g.json
```

- Cobra o G e os 6 modelos nas mesmas vendas do teste do G (`preditivo/resultado-modelo.json`, jul–set/26,
  disputadas, top 100), cruzadas pelo id do veiculo; erro relativo ao vendido, a regua do G.
- Refaz o aditivo em ridge passo a passo: re-treino todo mes, patamar (todas, so disputadas, nenhum) e as
  variaveis do G (`analitico-amplo-<base>.json` e `preditivo/evento.json`, pelo id da negociacao).
- Resultado de 03/12: o que derrubou os nossos foi o ajuste congelado em dez/25 e o patamar com as nao
  disputadas, nao o metodo; corrigidos, e com as variaveis do G, empata com o G, e o laudo soma por cima.
  Numeros em `indicadores.md`, secao "Estudo de conservacao contra o modelo preditivo G".
