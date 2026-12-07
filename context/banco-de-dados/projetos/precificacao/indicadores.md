# Indicadores — os números medidos, em um lugar só

> 🔴 **Fonte única.** Número medido sobre as bases mora AQUI. Os outros
> arquivos **linkam**, não repetem.
>
> A regra existe por causa de 17/09: escrevi "a Dealers é um superconjunto com
> versão mais nova" em **cinco arquivos**. Quando a medição mostrou que estava
> errado, corrigir exigiu caçar com `grep` — e teria bastado esquecer um para o
> brain seguir afirmando o falso.
>
> **Toda linha traz a data e como foi medida.** Número sem data não serve:
> a base se move.

## Tamanho das bases — 2026-09-18

| | Cars2You | Dealers |
|---|---:|---:|
| Tabelas | **193** | **193** |
| Colunas | 2.075 | 2.074 |
| Veículos (não deletados) | 118.669 | 54.070 |
| Anúncios | 252.566 | 125.133 |
| Ofertas | 754.334 | 979.185 |
| Lojas | 21.873 | 13.451 |
| Usuários | 48.107 | 16.864 |
| Whitelabels | 73 | 4 |
| **Vendas** (status 2/3/7, última linha) | **47.415** | **21.405** |
| Registros em `models` | 2.876 | 3.099 |
| Nomes distintos em `models` | 2.390 | 2.568 |

Medido por `COUNT(*)` com `deleted_at IS NULL`, via `automations/bancos/`.
Definição de venda em [`definicoes.md`](definicoes.md).

**As duas bases são o mesmo esquema.** 192 tabelas em comum; só
`base_cars2you` × `base_dealersclub` diferem. Das 192, apenas `notifications`
tem colunas diferentes (`resent_by_id` e `resent_from_id`, só na Cars2You).

⚠️ A Dealers tem **menos da metade** dos veículos da Cars2You e **mais**
ofertas. Não é erro: são operações com dinâmica de disputa diferente.

## Estudo de precificação — extração de 2026-09-17

Amostra: 20 modelos mais vendidos de cada base, 12 meses, sem motos e pesados,
razão entre 0,20 e 1,20.

| | Cars2You | Dealers | Juntas |
|---|---:|---:|---:|
| Vendas na amostra | 4.596 | 4.771 | **9.367** |
| **Deságio médio** | **31,1%** | **29,6%** | **30,4%** |
| Elegíveis antes do top-20 | 9.149 | 8.944 | — |
| Cobertura do top-20 | 50,2% | 53,3% | — |
| FIPE do anúncio preenchida | 85,6% | 73,8% | — |

### Amplitude do efeito, dentro do mesmo modelo

| dimensão | Cars2You | Dealers | Juntas |
|---|---:|---:|---:|
| Quilometragem | 15,2 p.p. | 14,8 p.p. | **15,0 p.p.** |
| Idade | 9,1 p.p. | **13,7 p.p.** | 10,5 p.p. |
| Laudo cautelar | 5,2 p.p. | 7,8 p.p. | 7,2 p.p. |
| UF do pátio | 7,8 p.p. | 5,4 p.p. | 5,7 p.p. |

### Os maiores sinais do texto livre (juntas)

| sinal | vendas | efeito |
|---|---:|---:|
| Motor não funciona | 748 | +5,8 p.p. |
| Chave ausente ou não funciona | 907 | +4,7 p.p. |
| Sem estepe | 472 | +4,5 p.p. |
| Faróis avariados | 111 | +7,0 p.p. |

**24 de 51 sinais** passam no corte de Bonferroni. Dicionário em
[`palavras-chave.md`](palavras-chave.md).

## Laudo cautelar lido do PDF — 2026-10-14

Sorteio de 1.500 vendas por base (semente 20261014) dentro da amostra de
17/09. Texto extraído com `pdftotext`, indicadores por dicionário
(`automations/precificacao/laudo_sinais.py`). Efeito = p.p. de deságio contra
a média do (base, modelo), comparando "o laudo aponta" com as **outras vendas
de laudo lido**. `*` = |t| ≥ 3,3. Entre parênteses, vendas.

| | Cars2You | Dealers |
|---|---:|---:|
| Laudos lidos | 1.498 | 1.500 |
| Com texto | 1.335 (89%) | 1.190 (79%) |
| Escaneados (precisam de OCR) | 163 | 310 |

| o laudo aponta | Juntas | Cars2You | Dealers |
|---|---:|---:|---:|
| Coluna | +5,6* (95) | +6,4* (61) | +4,0 (34) |
| Ar-condicionado não funciona | +5,5* (100) | +5,8* (94) | < 30 |
| Motor não funciona / não liga | +5,0* (210) | +5,9* (191) | < 30 |
| Farol, lanterna ou vidro elétrico não funciona | +5,0* (231) | +5,4* (231) | < 30 |
| Gravação de vidro não original | +4,3* (153) | +4,4* (115) | +4,1 (38) |
| Assoalho / painel / corta-fogo | +4,0* (695) | +5,0* (496) | +2,7* (199) |
| Longarina | +4,0* (356) | +3,8* (201) | +4,2* (155) |
| Dano estrutural (qualquer peça) | +3,8* (1.071) | +4,2* (678) | +3,4* (393) |
| Sem chave | +3,5* (147) | +3,9* (123) | < 30 |
| Caixa de ar | +3,5* (503) | +4,2* (364) | +2,3 (139) |
| Interior ruim ou sujo | +2,9* (411) | +4,4* (305) | −0,3 (106) |
| Pneus para trocar | +1,5* (839) | +2,5* (688) | −0,3 (151) |
| Repintura com massa | +0,7 (123) | −0,5 (71) | +2,3 (52) |

Peças de lataria com dano (juntas): nenhuma −1,0* (1.313) · 1 a 2 0,0 (452) ·
3 a 5 +1,6* (597) · 6 a 9 +4,3* (163).

### Laudo item a item — 2026-10-14

`laudo_itens.py`: 26 itens, cada um em **presente / ausente / danificado**,
mesmas 2.525 vendas de laudo legível. Efeito contra as outras vendas de laudo
lido, resíduo do (base, modelo). Confiança: alta = |t| ≥ 3,3 · média = |t| ≥ 2.
Juntas; entre parênteses, vendas.

| item | presente | ausente | danificado |
|---|---:|---:|---:|
| Rodas | −2,9 alta (134) | +2,5 baixa (33) | **+5,8 alta** (39) |
| Motor (funcionamento) | −0,8 baixa (672) | poucos | **+5,5 alta** (188) |
| Ar-condicionado | −0,7 baixa (592) | poucos | **+5,4 alta** (101) |
| Vidros elétricos | −0,5 baixa (401) | +0,6 baixa (332) | **+5,2 alta** (132) |
| Faróis | 0,0 baixa (495) | poucos | **+4,7 alta** (250) |
| Lanternas | −0,2 baixa (498) | poucos | **+4,7 alta** (226) |
| Chave de roda | +0,1 baixa (757) | **+4,2 alta** (152) | — |
| Chave principal | +0,2 baixa (707) | **+4,1 alta** (128) | poucos |
| Macaco | +0,1 baixa (796) | **+4,0 alta** (140) | poucos |
| Documento (CRLV) | **−4,1 alta** (125) | −0,2 baixa (127) | — |
| Capô | −2,0 alta (458) | poucos | +3,6 alta (441) |
| Portas | **−3,6 alta** (306) | poucos | +2,6 alta (784) |
| Estepe | −1,5 alta (511) | +2,9 média (94) | +3,2 alta (344) |
| Pneus | −2,1 alta (422) | poucos | +2,6 alta (556) |

Tabela completa no painel (aba "Laudo item a item"). Na Dealers, só 3 estados
com confiança alta: menos laudos, e o da Natus sai embaralhado.

⚠️ Os sinais de **funcionamento** quase não aparecem na Dealers: os laudos de
lá raramente testam o carro, e o da Natus vem em grade que o `pdftotext`
embaralha. "Não consta" ali é falta de leitura, não carro bom.

## Modelo preditivo de preço — 2026-10-14

`automations/precificacao/preditivo/modelo-preco.py`. Prevê a razão venda/FIPE;
re-treinado mês a mês e cobrado em julho, agosto e setembro de 2026.
Erro = (previsto − vendido) ÷ vendido. Trecho gerado por `resumo-indicadores.py`.

**Amostra:** os 100 modelos mais vendidos de cada base em 12 meses (`roda-estudo.py
--top 100 --sufixo amplo`), mais a amostra do estudo (20 modelos). 99 modelos na
Cars2You e 101 na Dealers.

🔴 **Só vendas disputadas — 3 ou mais lojas distintas deram lance** (Thomas, 14/10:
"o VMV impacta diretamente no valor da venda"). Medido na Cars2You, % de vendas que
fecharam a até 2% do VMV: 1 loja **67%** · 2 lojas **33%** · 3 lojas 10% · 4+ lojas 5 a 6%.
Saíram 4.543 da Cars2You e 1.770 da Dealers; ficam **10.388**, das quais **2.007** no teste.

| modelo | erro mediano | ±10% | erro médio R$ | viés |
|---|---:|---:|---:|---:|
| A · Só a média da base | 9,3% | 53% | 5.460 | +5,1% |
| B · + modelo do carro | 8,4% | 60% | 4.722 | +4,8% |
| C · + km, idade, UF, canal, categoria, FIPE e laudo do banco | 6,6% | 68% | 4.025 | +4,2% |
| D · + sinais do texto do anúncio | 6,5% | 69% | 3.894 | +3,1% |
| E · + indicadores do laudo em PDF | 6,5% | 69% | 3.891 | +3,1% |
| F · Mesmo conjunto do E, com gradient boosting | 6,3% | 70% | 3.732 | +2,8% |
| **G · + calendário do evento, acabamento (cor, câmbio, combustível, carroceria), vendedor (gradient boosting)** | **6,0%** | **72%** | **3.566** | **+2,7%** |

Por base (G): Cars2You 5,8% (745 vendas) · Dealers 6,1% (1.262 vendas). Por mês: julho 6,0% (viés +2,8%), agosto 5,9% (viés +3,1%), setembro 5,9% (viés +2,0%).

**Blocos do G**, escolhidos em três janelas de validação (jan–fev, mar–abr, mai–jun),
cada um só entra se reduzir o erro médio em mais de 0,05 p.p.: calendário do evento (9,00% → 8,87%), acabamento (8,87% → 8,75%), vendedor (8,75% → 8,69%).
Testados e recusados: os demais de `CANDIDATOS` (versão, itens do laudo, pátio, Molicar,
idade contínua, tamanho e alcance do evento...).

**Antes × depois, nas mesmas 1.091 vendas do teste anterior** (20 modelos): erro mediano
5,9% → **5,6%** · ±10% 73,2% → **74,2%** · erro médio por carro R$ 3.350 → **R$ 3.153**. No teste
ampliado (2.007 vendas), o modelo anterior fazia 6,6%, 68,0% e R$ 4.011.

**Índice de confiança** (chance de ficar a até 10% do previsto; calibrado em maio–junho):

| confiança | vendas | anunciado | observado | erro mediano | dentro da faixa provável |
|---|---:|---:|---:|---:|---:|
| baixa (< 70%) | 815 | 62% | 60% | 8,0% | 79% |
| média (70–80%) | 709 | 75% | 78% | 5,5% | 82% |
| alta (≥ 80%) | 483 | 86% | 85% | 4,9% | 75% |

### Ofensores dos outliers — 2026-10-14

`preditivo/outliers.py`. Outlier = previsto mais de 20% acima do vendido: **121 de 2.007**
(6,0%). O lado oposto tem 15. Comparação contra as 1.455 bem previstas (erro ≤ 10%).

| indicador | nos outliers | nas bem previstas | vezes mais comum | vira outlier |
|---|---:|---:|---:|---:|
| vendedor: BANCO C6 S.A. | 50% | 20% | 2,6× | 12% |
| idade: 10 a 14 anos (Dealers) | 38% | 16% | 2,4× | 12% |
| laudo no banco: reprovado | 37% | 16% | 2,3× | 12% |
| anúncio: Motor não funciona | 22% | 8% | 2,7× | 13% |
| anúncio: Chave ausente ou não funciona | 23% | 10% | 2,3× | 12% |
| km: não informado | 12% | 4% | 3,3× | 14% |
| idade: 8 a 9 anos (Dealers) | 17% | 7% | 2,4× | 12% |
| anúncio: Retrovisor | 23% | 12% | 2,0× | 11% |

Perfil ofensor (retomado por banco, sem chave/motor, sem km lido, laudo reprovado):
**83%** dos outliers, 45% dos bem previstos.

### Modelo × VMV × venda — 2026-10-14

🔴 **Regra do projeto (Thomas, 14/10): VMV e valor da venda nunca entram no modelo** —
ele existe para ser confrontado com os dois. Há trava (`PROIBIDO`) no `modelo-preco.py`.

VMV válido = 20% a 150% da FIPE. Teste: **761 vendas disputadas com VMV** (Cars2You 741, Dealers 20). Erro mediano:
modelo **5,7%**, VMV **8,9%**. O modelo chega mais perto da venda em **65%**.

| VMV, comparado ao modelo | vendas | venda ÷ modelo | venda ÷ VMV | modelo mais perto | vendeu abaixo do VMV |
|---|---:|---:|---:|---:|---:|
| mais de 15% abaixo | 158 | 0,948 | 1,188 | 75% | 1% |
| 5% a 15% abaixo | 266 | 0,981 | 1,079 | 65% | 12% |
| dentro de ±5% | 250 | 0,996 | 1,006 | 57% | 47% |
| 5% a 15% acima | 66 | 1,003 | 0,922 | 65% | 77% |
| mais de 15% acima | 21 | 0,991 | 0,788 | 95% | 100% |

⚠️ Com todas as vendas (sem o corte de disputa) a conclusão era outra — VMV 5,7% contra
modelo 6,0%, quase empate. Era artefato: sem disputa a venda **é** o VMV.

## Estudo de conservação, Fase 0 (inventário de laudos) — 2026-12-03

`automations/precificacao/conservacao/fase0_inventario.py`, conexão direta, rodado
em 03/12. Janela: vendas com fim de oferta de **01/12/2023 a 30/11/2026** (36 meses
fechados). Leves = sem Motocicleta, Caminhão, Ônibus, Reboque e Semirreboque, por
linha (e, na segunda passada, sem Máquina e Equipamentos). Venda e corte 0,20–1,20 pelas
[`definicoes.md`](definicoes.md). **FIPE do anúncio; a do veículo é reserva só quando a do
anúncio falta** (Thomas, 03/12) — anúncio com FIPE fora do corte não é trocado.
Disputada = **3 ou mais lojas distintas** com lance não apagado na negociação da venda.
Laudo = última linha não apagada de `vehicle_precautionary_reports` do veículo.

| | Cars2You | Dealers |
|---|---:|---:|
| Vendas de leves | 26.944 | 21.014 |
| No corte com a FIPE do anúncio | 22.269 | 14.979 |
| No corte com a FIPE do veículo (anúncio sem FIPE) | 3.487 | 2.532 |
| **Disputadas (3+ lojas)** | **9.810** (38% das no corte) | **13.012** (74%) |
| Disputadas com laudo | 8.433 | 13.002 |
| **Laudo em PDF** | **8.409** (699 pela FIPE do veículo) | **12.982** (1.504 pela FIPE do veículo) |
| Situation `nao_informado` (disputadas com laudo) | 4.033 (48%) | 37 (0,3%) |
| `aprovado` · `aprovado_com_apontamento` · `reprovado` | 2.692 · 1.243 · 451 | 5.875 · 3.919 · 3.144 |
| Link responde (HEAD em 50, sorteio com os mais antigos) | 50 de 50 | 50 de 50 |
| Tamanho do PDF (HEAD): mediana · média · máximo | 2,4 · 2,8 · 8,0 MB | 0,2 · 0,4 · 2,0 MB |

- **Total: 21.391 laudos em PDF de vendas disputadas de leves** (19.188 só com a FIPE do anúncio),
  sete vezes os 3.000 lidos em 14/10.
- A reserva pesa onde a FIPE do anúncio falta: Cars2You 2024–2025 (679 de 699) e Dealers 2026 (696 de 1.504).
- Download medido na Fase 1: **~2 PDFs e ~6 MB por segundo** na Cars2You (média de 3,1 MB por PDF).
- Lojas distintas com lance, vendas no corte só com a FIPE do anúncio (0 · 1 · 2 · 3 · 4 · 5 · 6+): Cars2You 223 ·
  8.997 · 4.192 · 3.100 · 2.191 · 1.458 · 2.108; Dealers 391 · 1.605 · 1.479 · 1.748 · 1.790 · 1.726 · 6.240.
- Cars2You **antes de set/2025**: a FIPE do anúncio falta em muitas vendas (até 435 por mês
  fora do corte só por ela); de set/2025 em diante, quase nunca.
- **nov/2024 é um buraco nas duas bases** (67 e 89 vendas de leves, contra 500+ e 300+ nos
  meses vizinhos). Causa não apurada.
- Categorias das disputadas com laudo (primeira passada, só FIPE do anúncio): Cars2You Automóvel 5.270, Utilitário 1.164, Não informada
  1.294; Dealers 8.212, 1.800, 1.482. **A "Não informada" é de leves** (Onix, Gol, HB20, Argo,
  Civic; nenhuma moto). Na Dealers há 6 vendas em Máquina e Equipamentos: saem.
- O PDF da Cars2You pesa bem menos que os ~17 MB medidos em 14/10 (README de `laudos/`).
  A diferença não foi apurada; vale o HEAD de hoje para estimar o download.
- **Bradesco (VEIC) fora desta fase:** o brain não tem caminho de acesso ao `db-veic-production`,
  e o banco não tem tabela de lances de veículo (só `ex_use_asset_bids`, de bens fora de uso):
  a disputa por 3+ lojas não é mensurável lá. O laudo de lá é estruturado (`condition_reports`).

## Estudo de conservação, Fase 1 (coleta e OCR) — 2026-12-03

`fase1_coleta.py` (PDF → `pdftotext`, PDF apagado) e `fase1_ocr.py` (OCR do Windows pt-BR nos
escaneados), resumo em `dados/fase1-resumo.log`, fechado em 03/12 à noite. Universo = as
vendas disputadas com laudo da Fase 0.

| status | Cars2You | Dealers |
|---|---:|---:|
| No índice | 8.433 | 13.002 |
| Texto do PDF | 7.103 | 9.479 |
| OCR (escaneado) | 672 | 2.476 |
| Texto reaproveitado da coleta de 14/10 | 611 | 997 |
| Sem texto (sem link, download, não PDF, 403, pdftotext) | 47 | 50 |

- **99,5% dos laudos viraram texto.** O OCR pesa na Dealers: 19% dos laudos são escaneados, contra 8% na Cars2You.
- O OCR do Windows leva ~4 s por laudo (Dealers, 2.505 em 10.074 s).
- Vistoriadora identificada nos laudos lidos pelo texto do PDF (os novos e os reaproveitados; no OCR ela não é lida): Cars2You — Plenaver 2.853,
  Alesca 1.634, Natus 1.223, Carvist 520, Auditec 381, Plena Visão 351, não identificada 750;
  Dealers — Alesca 4.319, Natus 2.110, Plenaver 2.022, Plena Visão 1.164, Carvist 152, Auditec
  15, não identificada 694.

## Estudo de conservação: clusters e cascata — 2026-12-03

`automations/precificacao/conservacao/clusters.py` e `cascata.py`, rodados em 03/12 à noite
com a coleta e o OCR completos. Treino = vendas disputadas de leves com laudo lido e venda
entre 20% e 120% da FIPE, dez/2023 a nov/2026: **21.338** (Cars2You 8.386, Dealers 12.952).
Teste fora do tempo = set a nov/26, **2.394 vendas**. Método no README da pasta.

**Índice aditivo (o de `clusters.py`).** Entram no índice 27 dos 83 sinais (efeito > 0 em 95% de
40 reamostragens). Os mais fortes:
- alagamento +7,0 p.p. (37 vendas);
- reprovado +5,7 (3.582);
- lataria com 6 a 9 peças +3,2 (697);
- vidros danificados +2,4 (212).

O índice fica em zero em 28% das vendas. Percentis 50/80/95: 1,9 · 6,0 · 9,1.

Classes no treino: A 7.623 · B 5.793 · C 3.676 · D 3.527 · E 719.

Validação fora do tempo (ajuste até ago/26): deságio médio a mais sobre a A, descontados os
controles do próprio ajuste: **B +1,9 · C +4,0 · D +6,1 · E +9,1 p.p.** O índice previa +1,6 ·
+4,6 · +7,1 · +12,9. Sem inversão.

**Classificação (página `dados/clusters-conservacao.html`).**

| | Vendas de 2026 | Estoque (oferta aberta em 03/12) |
|---|---:|---:|
| Veículos | 21.346 | 2.970 |
| Com laudo lido | 95,7% | 96,7% |
| A · B · C · D · E · sem leitura | 6.803 · 4.779 · 3.635 · 3.893 · 1.317 · 919 | 818 · 628 · 459 · 532 · 435 · 98 |
| Comparados com a faixa (valor no corte) | 18.294 vendas | 2.271 VMV |
| Abaixo · na faixa · acima | 36% · 45% · 19% (venda) | 12% · 57% · 31% (VMV) |

Só 43 veículos do estoque tinham oferta comparável com a faixa (17 na faixa ou acima).

**Cascata de detratores (pedido de 03/12).** Candidatos: 49 detratores, cada um com 50 ou mais
vendas em que o problema foi confirmado. A ordem foi escolhida em 4 janelas de validação de 3 meses
(set/25 a ago/26). Entram 3, todos baixando o erro nas 4 janelas:

| etapa | estados (incremento sobre o nível anterior, vendas no treino) |
|---|---|
| 0 · Nível 0 | controles ajustados junto com o laudo e aplicados sem ele |
| 1 · Veredito do laudo (ganho 0,298 p.p.) | aprovado +0,5 (8.532) · com apontamento +2,3 (5.137) · reprovado +7,3 (3.582) · não consta +0,2 (4.087) |
| 2 · Lataria (0,027) | 1–2 peças −0,2 (4.669) · 3–5 +1,4 (2.984) · 6–9 +3,2 (697) · descartada −1,9 (1.190) · não consta −0,2 (11.798) |
| 3 · Lanternas (0,018) | danificada +1,7 (1.101) · ausente −0,6 (139) · descartada −1,4 (3.029) · não consta +0,1 (17.069) |

O próximo seria o estepe, com ganho de 0,010 p.p.: abaixo do corte de 0,01 (o valor exato é 0,0096).

**Comparação no teste** (2.394 vendas disputadas, fora de todo ajuste). Intervalo de 90% em 500
reamostragens:

| medida | aditivo | aditivo + descartado | cascata |
|---|---:|---:|---:|
| Erro do deságio previsto, média · mediana | 5,88 · 4,75 | 5,87 · 4,75 | 5,88 · 4,75 |
| Inversões A → E | 0 | 0 | 0 |
| E − A (sobra depois do nível 0) | +6,8 | +11,9 | +11,8 |
| Vendas na faixa p25–p75 da classe | 51% | 50% | 51% |
| Vendas na classe E | 125 | 46 | 46 |

| diferença (90%) | erro médio | E − A | na faixa |
|---|---|---|---|
| aditivo + descartado − aditivo | −0,05 a +0,01 (empate) | +2,4 a +7,2 | −1,3 a +0,7 (empate) |
| cascata − aditivo | −0,04 a +0,04 (empate) | +2,0 a +6,2 | −1,1 a +0,9 (empate) |
| cascata − aditivo + descartado | −0,02 a +0,07 (empate) | −3,0 a +1,6 (empate) | −0,7 a +1,2 (empate) |

- **Os três empatam no erro.** Sem nada do laudo o erro é 6,25 p.p., então o laudo vale cerca de 0,37 p.p.
- **O que separa as classes é o estado descartado, não a forma em cascata.** Parte da
  separação maior vem de a classe E ser mais estreita (46 vendas, contra 125).
- **Fica a cascata pela regra do empate**: 3 etapas, contra 27 sinais de problema e 12 descartados.
- **O nível 0 decide.** Se ele é ajustado sem o laudo (o desenho inicial), idade e km levam parte do efeito do
  estado. Aí só passam o veredito e as lanternas, e a cascata erra 6,04 p.p., de +0,11 a +0,20 a mais que o aditivo.
- Sem parada, com os 49 detratores na ordem gulosa, o erro no teste vai a 5,91 p.p.
- No desenho do prompt (uma janela só de validação e corte de 0,05 p.p.), só o veredito passava.

**Descartados no aditivo + descartado.** Entra só o descartado com efeito abaixo de zero em 95% das
reamostragens. São 12:
- CRLV presente −1,9 (459 vendas);
- longarina −1,5 (2.632);
- estepe −1,2 (3.494);
- caixa de ar −1,0 (3.247);
- pneus −0,9 (3.011);
- macaco −0,8;
- gravação de vidro −0,8;
- faróis −0,8;
- vidros elétricos −0,6;
- assoalho e corta-fogo −0,6 (5.087);
- portas −0,6;
- rodas −0,5.

Alguns descartados têm efeito **positivo** estável e ficam de fora:
- "remarcação: normal" +1,8, quase todo da Alesca;
- estepe (item) +1,2;
- torre +1,1;
- vidro +1,1;
- estrutura com reparo +1,0;
- interior +0,9.

Nesses casos a frase de "ok" marca o modelo do laudo, não o carro.

**Quanto o laudo cala.** Média, por laudo do treino, dos 47 sinais e itens candidatos (não consta ·
descartado):

| vistoriadora ou leitura | não consta | descartado |
|---|---:|---:|
| Plena Visão | 95% | 1% |
| Carvist | 89% | 6% |
| Alesca | 88% | 7% |
| Natus | 82% | 15% |
| Auditec | 75% | 18% |
| Plenaver | 63% | 23% |
| Não identificada | 60% | 26% |
| Leitura por OCR | 95% | 2% |
| Leitura pelo texto do PDF | 77% | 15% |

## Estudo de conservação: cada detrator dentro do mesmo modelo — 2026-12-03

`automations/precificacao/conservacao/mesmo_modelo.py` (pedido do Thomas, 03/12 à noite), sobre o
mesmo treino da cascata: 21.338 vendas disputadas, 745 modelos (base + marca + modelo). Uma
regressão **por detrator**: efeito fixo do modelo (só compara carros do mesmo modelo) + um peso
por ano de idade + um efeito por estado. **Não desconta** km, mês, vistoriadora nem o veredito: é
a comparação crua dentro do modelo. Erro-padrão agrupado por modelo.

Colunas:
- **deságio médio**: média bruta das vendas no estado, com a média das vendas em "não consta"
  entre parênteses;
- **mesmo modelo**: o estado contra "não consta", em p.p.;
- **descartado**: o laudo diz que a peça está boa, contra "não consta";
- **estado − descartado**: o laudo que acusa contra o que diz que está bom, pela diferença dos
  dois efeitos acima (as vendas em "não consta" ficam na conta, como referência);
- **defeito − descartado, sem "não consta"** (pedido de 03/12): regressão refeita **só com as
  vendas em que o laudo fala da peça**, referência = descartado, mesmo modelo e idade à parte. Nos
  itens, **ausente e danificado somam** num "defeito presente"; a lataria segue por faixa; o
  veredito não tem descartado e fica sem a coluna. Entre parênteses: vendas com o defeito × vendas
  descartadas, só em modelos que têm os dois.

`~` marca intervalo de 90% que cruza o zero. Estados com menos de 20 vendas ficam fora.

| indicador | cascata | estado | n | deságio médio | mesmo modelo | descartado | estado − descartado | **defeito − descartado, sem "não consta"** |
|---|---|---|---:|---:|---:|---:|---:|---:|
| Veredito do laudo | **etapa 1** | aprovado | 8.532 | 25,1 (25,9) | +2,6 |  | — | — |
|  |  | aprovado com apontamento | 5.137 | 27,4 (25,9) | +4,4 |  | — | — |
|  |  | reprovado | 3.582 | 33,7 (25,9) | +9,8 |  | — | — |
| Lataria | **etapa 2** | 1 a 2 peças com dano | 4.669 | 27,4 (26,9) | +0,2 ~ | −3,3 | +3,4 | +3,3 (4.239 × 1.131) |
|  |  | 3 a 5 peças com dano | 2.984 | 28,8 (26,9) | +1,0 |  | +4,3 | +4,7 (2.726 × 1.101) |
|  |  | 6 a 9 peças com dano | 697 | 32,3 (26,9) | +3,8 |  | +7,1 | +7,4 (644 × 959) |
| Lanternas (item) | **etapa 3** | ausente | 139 | 26,0 (27,4) | −3,4 | −4,6 | +1,2 | +3,5 (ausente + danificado; 991 × 2.822) |
|  |  | danificado | 1.101 | 30,9 (27,4) | +0,6 ~ |  | +5,1 | ↑ |
| Dano estrutural (qualquer peça) | não entra | com o problema | 7.245 | 29,9 (26,8) | +2,0 | −1,6 | +3,7 | +3,6 (7.108 × 6.046) |
| Para-choques (item) | não entra | ausente | 212 | 24,9 (27,3) | −4,4 | −4,1 | −0,3 | +3,5 (ausente + danificado; 5.181 × 1.449) |
|  |  | danificado | 5.416 | 28,2 (27,3) | −0,1 ~ |  | +4,0 | ↑ |
| Pneus para trocar | não entra | com o problema | 4.847 | 27,4 (27,5) | −1,0 | −2,9 | +1,9 | +2,3 (4.443 × 1.476) |
| Assoalho / painel / corta-fogo | não entra | com o problema | 4.370 | 30,3 (26,8) | +2,1 | −0,9 | +3,1 | +3,0 (4.285 × 5.441) |
| Portas (item) | não entra | ausente | 38 | 27,7 (27,4) | −0,4 ~ | −3,1 | +2,7 | +3,5 (ausente + danificado; 4.055 × 2.209) |
|  |  | danificado | 4.225 | 28,6 (27,4) | +0,3 ~ |  | +3,4 | ↑ |
| Pneus (item) | não entra | danificado | 3.613 | 27,4 (27,7) | −1,4 | −3,2 | +1,8 | +1,7 (3.474 × 2.994) |
| Chave reserva (item) | não entra | ausente | 3.574 | 27,5 (27,2) | −0,2 ~ | −0,2 ~ | −0,1 | −0,7 ~ (2.720 × 355) |
| Caixa de ar | não entra | com o problema | 2.785 | 29,9 (27,2) | +1,3 | −2,3 | +3,6 | +3,3 (2.672 × 3.181) |
| Longarina | não entra | com o problema | 2.532 | 31,8 (27,0) | +3,3 | −2,8 | +6,0 | +4,8 (2.369 × 2.609) |
| Manual (item) | não entra | ausente | 2.424 | 28,2 (27,1) | +0,3 ~ | −0,4 ~ | +0,7 | +0,8 (2.254 × 985) |
| Capô (item) | não entra | danificado | 2.149 | 29,6 (27,3) | +1,1 | −2,6 | +3,7 | +3,3 (2.036 × 2.399) |
| Interior ruim ou sujo | não entra | com o problema | 1.768 | 30,9 (27,1) | +2,5 | −1,8 | +4,3 | +4,2 (1.644 × 2.315) |
| Estepe (item) | não entra | ausente | 551 | 29,1 (27,3) | +0,9 | −1,7 | +2,7 | +3,0 (ausente + danificado; 1.685 × 2.649) |
|  |  | danificado | 1.209 | 30,3 (27,3) | +1,1 |  | +2,8 | ↑ |
| Vidros elétricos (item) | não entra | ausente | 1.025 | 28,1 (27,2) | −1,0 | −0,9 | −0,2 | +2,1 (ausente + danificado; 1.368 × 1.843) |
|  |  | danificado | 420 | 32,5 (27,2) | +2,9 |  | +3,8 | ↑ |
| Faróis (item) | não entra | ausente | 47 | 24,2 (27,4) | −3,5 | −4,4 | +0,9 | +2,8 (ausente + danificado; 1.088 × 2.660) |
|  |  | danificado | 1.298 | 30,3 (27,4) | −0,1 ~ |  | +4,3 | ↑ |
| Estrutura com reparo (solda, recuperada, substituída) | não entra | com o problema | 1.243 | 30,6 (27,7) | +1,8 | −1,4 | +3,2 | +3,1 (1.227 × 8.620) |
| Farol ou lanterna quebrado | não entra | com o problema | 1.154 | 29,1 (27,6) | −0,6 ~ | −3,5 | +3,0 | +2,3 (1.093 × 3.326) |
| Vidro trincado ou quebrado | não entra | com o problema | 971 | 28,8 (27,2) | +1,0 | −0,2 ~ | +1,2 | +1,1 (903 × 1.861) |
| Repintura com massa | não entra | com o problema | 936 | 29,3 (27,1) | +3,6 |  | — | — |
| Retrovisores (item) | não entra | ausente | 294 | 24,4 (27,2) | −3,2 | −0,5 | −2,8 | +1,3 (ausente + danificado; 809 × 1.943) |
|  |  | danificado | 580 | 31,0 (27,2) | +2,4 |  | +2,9 | ↑ |
| Gravação de vidro não original | não entra | com o problema | 860 | 30,1 (27,4) | +1,6 | −3,3 | +4,9 | +4,0 (528 × 1.175) |
| Motor não funciona / não liga | não entra | com o problema | 854 | 31,3 (27,2) | +2,5 | −0,8 | +3,2 | +3,2 (820 × 2.687) |
| Farol, lanterna ou vidro elétrico não funciona | não entra | com o problema | 853 | 30,8 (27,5) | +1,1 | −2,2 | +3,3 | +3,8 (841 × 3.251) |
| Corrosão / ferrugem | não entra | com o problema | 832 | 32,5 (27,0) | +2,6 |  | — | +4,3 ~ (n pequeno) (43 × 3) |
| Para-brisa (item) | não entra | ausente | 156 | 29,2 (27,2) | +0,8 ~ | −2,3 | +3,2 | +3,9 (ausente + danificado; 630 × 713) |
|  |  | danificado | 671 | 29,9 (27,2) | +2,2 |  | +4,5 | ↑ |
| Chave de roda (item) | não entra | ausente | 691 | 30,2 (27,2) | +1,4 | −1,2 | +2,5 | +2,3 (ausente + danificado; 718 × 3.162) |
|  |  | danificado | 76 | 26,2 (27,2) | −1,6 ~ |  | −0,4 | ↑ |
| Coluna | não entra | com o problema | 765 | 31,7 (27,4) | +2,9 | −1,8 | +4,7 | +3,9 (735 × 4.474) |
| Bateria (item) | não entra | ausente | 346 | 24,3 (27,2) | −3,0 | −2,0 | −0,9 | +2,7 (ausente + danificado; 609 × 564) |
|  |  | danificado | 406 | 32,9 (27,2) | +4,4 |  | +6,4 | ↑ |
| Motor (funcionamento) (item) | não entra | danificado | 714 | 31,4 (27,2) | +2,4 | −0,9 | +3,3 | +3,5 (707 × 2.792) |
| Chave principal (item) | não entra | ausente | 653 | 30,3 (27,1) | +1,9 | −0,0 ~ | +1,9 | +1,5 (ausente + danificado; 695 × 2.675) |
|  |  | danificado | 64 | 31,3 (27,1) | +3,4 |  | +3,4 | ↑ |
| Sem chave | não entra | com o problema | 712 | 30,5 (27,1) | +1,9 | −0,1 ~ | +2,0 | +1,4 (695 × 2.655) |
| Documento (CRLV) (item) | não entra | ausente | 666 | 30,3 (27,1) | +3,4 | −0,2 ~ | +3,5 | +1,4 (532 × 456) |
| Macaco (item) | não entra | ausente | 613 | 29,5 (27,4) | +0,4 ~ | −2,0 | +2,4 | +2,3 (593 × 3.619) |
| Triângulo (item) | não entra | ausente | 568 | 30,2 (27,2) | +1,3 | −0,8 | +2,1 | +2,1 (549 × 2.773) |
| Sem estepe | não entra | com o problema | 563 | 29,2 (27,4) | +0,6 ~ | −1,5 | +2,1 | +1,7 (514 × 3.200) |
| Rodas (item) | não entra | ausente | 316 | 24,8 (27,4) | −2,6 | −1,4 | −1,2 | +2,3 (ausente + danificado; 489 × 1.070) |
|  |  | danificado | 225 | 31,4 (27,4) | +2,8 |  | +4,2 | ↑ |
| Vidros (item) | não entra | ausente | 300 | 24,2 (27,2) | −2,6 | +0,0 ~ | −2,6 | +0,8 ~ (ausente + danificado; 459 × 1.310) |
|  |  | danificado | 212 | 31,7 (27,2) | +3,5 |  | +3,5 | ↑ |
| Ar-condicionado (item) | não entra | ausente | 76 | 30,5 (27,2) | +0,5 ~ | −0,9 | +1,4 | +3,9 (ausente + danificado; 403 × 1.982) |
|  |  | danificado | 341 | 33,3 (27,2) | +3,4 |  | +4,3 | ↑ |
| Ar-condicionado não funciona | não entra | com o problema | 303 | 33,4 (27,1) | +3,4 | −0,2 ~ | +3,6 | +4,0 (292 × 1.552) |
| Bancos / estofado (item) | não entra | danificado | 273 | 31,5 (27,4) | +1,9 | −2,0 | +3,9 | +4,8 (234 × 1.171) |
| Câmbio (funcionamento) (item) | não entra | danificado | 223 | 28,1 (27,4) | −0,6 ~ | −2,1 | +1,5 | +1,3 ~ (229 × 3.202) |
| Chassi ou motor remarcado / divergente | não entra | com o problema | 171 | 33,2 (27,2) | +4,3 | +0,2 ~ | +4,1 | +4,4 (166 × 3.772) |
| Torre do amortecedor | não entra | com o problema | 164 | 30,1 (27,1) | +2,0 | +3,0 | −1,0 | +0,7 ~ (120 × 785) |
| Câmbio não funciona / não engata | não entra | com o problema | 123 | 31,1 (27,4) | +1,5 ~ | −2,0 | +3,5 | +3,5 (119 × 2.615) |
| Histórico de leilão | não entra | com o problema | 65 | 22,2 (27,3) | −2,5 | +2,2 | −4,7 | −3,0 (40 × 357) |
| Tapetes (item) | não entra | ausente | 58 | 31,6 (27,3) | +2,0 | −1,6 | +3,6 | +4,5 (56 × 1.070) |
| Alagamento / enchente | não candidato (n < 50) | com o problema | 37 | 34,5 (27,2) | +9,1 |  | — | — |

Com menos de 20 vendas, só como sinal: motor ausente +13,5 (15), airbag acionado ou ausente
+14,3 (19), luz de alerta no painel +5,9 (17), sinistro/monta +21,1 (4).

- **"Não consta" não é um carro limpo.** É o laudo que não fala da peça, e isso depende da
  vistoriadora: muda o patamar do deságio. Por isso aparecem valores negativos para "ausente"
  (para-choques −4,4, faróis −3,5, retrovisores −3,2) e para pneus a trocar (−1,0). A coluna
  **defeito − descartado, sem "não consta"** é a que compara só laudos que olharam a peça.
- **Sem "não consta", ficam em +4 p.p. ou mais:** lataria com 6 a 9 peças +7,4, longarina +4,9,
  bancos/estofado +4,8, lataria com 3 a 5 peças +4,7, tapetes +4,5, chassi ou motor remarcado
  +4,4, interior ruim +4,2, ar-condicionado não funciona +4,0, gravação de vidro +4,0. Airbag dá
  +12,1, mas com 16 vendas.
- **Quase nada contra o descartado:** chave reserva −0,7 ~, torre +0,7 ~, vidros (item) +0,8 ~, câmbio (item) +1,3 ~,
  manual +0,8, vidro trincado +1,1. Histórico de leilão sai −3,0 (40 vendas). Corrosão não tem
  com que comparar: só 3 laudos dizem "sem corrosão" nos mesmos modelos.
- **Motor com defeito: +2,4 a +2,5 contra "não consta"; contra o descartado, sem "não consta",
  +3,5 (item, ausente + danificado) e +3,2 ("não funciona / não liga").** No
  ridge do índice sobra +0,3. A diferença vem do que o ridge desconta e esta comparação não: km,
  mês, vistoriadora, veredito e os outros sinais do mesmo laudo, todos ao mesmo tempo. Não é o
  veredito sozinho: o laudo com motor com defeito é menos reprovado (12%) que o resto (17%).
- **Veredito dentro do modelo:** aprovado +2,6, com apontamento +4,4, reprovado +9,8 contra o
  laudo sem veredito: dentro do modelo, o laudo sem veredito tem deságio menor que o aprovado.
- Somar as colunas não dá o efeito conjunto: os detratores aparecem juntos no mesmo laudo.

## Estudo de conservação: cascata na ordem da tabela, cobrada nas vendas de 2026 — 2026-12-03

`automations/precificacao/conservacao/cascata_tabela.py` (pedido do Thomas, 03/12 à noite).

**Desenho:**
- **Ordem fixa:** a coluna "defeito − descartado, sem não consta" da seção anterior, da maior para a
  menor amplitude.
- **Entram 41 detratores:** os que têm amplitude acima de zero no intervalo de 90% e 20+ vendas de
  cada lado. Ficam fora chave reserva, corrosão, vidros (item), câmbio (item), torre, histórico de
  leilão, rádio, airbag, luz de alerta e sinistro.
- **Estados por etapa:** defeito presente (ausente + danificado nos itens), descartado e não consta,
  cada um medido sobre o resíduo da etapa anterior.
- **Variante:** a mesma cascata com o veredito do laudo como primeira etapa.
- **Comparação:** todos os modelos ajustados com as 10.854 vendas disputadas até dez/2025 e cobrados
  nas **17.647 vendas de jan a dez/2026** com laudo lido (10.492 disputadas). O patamar de cada
  base × mês é a mediana do resíduo, como no `cascata.py`.

| modelo | erro médio | erro mediano | erro ≤ 5 p.p. | E − A |
|---|---:|---:|---:|---:|
| Nível 0 (sem laudo) | 7,09 | 5,60 | 45,3% | — |
| Aditivo | **6,73** | **5,32** | **47,5%** | +8,6 |
| Aditivo + descartado | 6,92 | 5,52 | 46,2% | +7,2 |
| Cascata gulosa (veredito, lataria, lanternas) | 6,80 | 5,36 | 47,3% | +10,3 |
| Cascata da tabela (41 etapas) | 6,94 | 5,54 | 45,6% | +9,4 |
| Tabela + veredito (42 etapas) | **6,73** | 5,33 | 47,3% | +8,4 |

Diferença no erro médio, intervalo de 90% em 500 reamostragens:

| comparação | todas | disputadas | até 2 lojas |
|---|---|---|---|
| tabela − aditivo | +0,18 a +0,24 | +0,21 a +0,27 | +0,12 a +0,22 |
| tabela + veredito − aditivo | −0,02 a +0,01 (empate) | +0,02 a +0,06 | −0,10 a −0,03 |
| tabela + veredito − cascata gulosa | −0,09 a −0,05 | −0,01 a +0,04 (empate) | −0,23 a −0,16 |
| tabela + veredito − aditivo + descartado | −0,22 a −0,17 | −0,10 a −0,05 | −0,41 a −0,31 |
| cascata gulosa − aditivo | +0,05 a +0,09 | +0,00 a +0,05 | +0,10 a +0,17 |

- **Só na ordem da tabela, a cascata perde do aditivo.** As primeiras etapas carregam o efeito do
  veredito, que não está nelas: a lataria "não consta" sai +1,9 p.p. E da 2ª etapa em diante quase
  nada soma: o erro vai de 7,04 para 6,94 p.p. ao longo de 40 etapas.
- **Com o veredito na frente, empata com o aditivo** em todas as vendas de 2026. Também erra menos
  que a cascata gulosa e que o aditivo + descartado. Nas disputadas, o aditivo fica 0,02 a 0,06 p.p.
  à frente; nas de até 2 lojas, a tabela + veredito fica à frente.
- **A cascata gulosa perde do aditivo em 2026 inteiro.** Ela empatava no teste de set a nov/26
  (seção "clusters e cascata"), mas aquele ajuste ia até ago/26.
- **Venda dentro de ±10% do valor sugerido** (FIPE × (1 − deságio previsto), mesmo ajuste até
  dez/2025, 17.647 vendas de 2026; página `dados/clusters-resumo.html`):

  | modelo | dentro de ±10% | acima | abaixo | erro mediano |
  |---|---:|---:|---:|---:|
  | Tabela + veredito | 60,9% | 18,3% | 20,8% | 7,8% |
  | Aditivo | 60,9% | 17,6% | 21,5% | 7,7% |
  | Cascata gulosa | 60,6% | 17,8% | 21,6% | 7,7% |
  | Aditivo + descartado | 59,7% | 18,3% | 22,0% | 8,0% |
  | Cascata da tabela | 59,3% | 18,8% | 21,8% | 8,0% |
  | Sem laudo (nível 0) | 59,0% | 18,8% | 22,2% | 8,1% |

  Na tabela + veredito, a soma vendida ÷ soma sugerida dá 0,993 (R$ 870,0 mi contra R$ 876,0 mi).
  O laudo põe só 2 p.p. a mais de vendas na faixa de ±10%.
- **O deságio sugerido da página vem da tabela + veredito**, ajustada com todas as vendas disputadas.
  A ordem da tabela foi medida com todos os anos, então a escolha da ordem viu 2026; os incrementos
  da comparação não viram.

## Estudo de conservação contra o modelo preditivo G — 2026-12-03

`automations/precificacao/conservacao/compara_g.py` (pedido do Thomas, 03/12 à noite: "compare com o
que tinha 72% de assertividade e identifique onde erramos").

**Mesma régua.** São as vendas do teste do G (seção "Modelo preditivo de preço"): disputadas, de jul a
set/2026, nos 100 modelos mais vendidos de cada base. Das 2.007, **1.975** têm previsão dos modelos de
conservação, cruzadas pelo id do veículo. A FIPE é igual em todas e a venda difere em 0,4%. O erro é
(previsto − vendido) ÷ vendido, a régua do G.

| modelo | erro mediano | ±10% | viés |
|---|---:|---:|---:|
| **G** (boosting, re-treino mensal) | **6,0%** | **72,4%** | +2,8% |
| Cascata gulosa | 7,1% | 65,5% | −1,3% |
| Aditivo | 7,0% | 64,9% | −1,3% |
| Tabela + veredito | 7,1% | 63,9% | −1,5% |
| Aditivo + descartado | 7,3% | 63,6% | −1,5% |
| Cascata da tabela | 7,5% | 62,4% | −1,2% |
| Nível 0 | 7,8% | 62,2% | −1,3% |

**Escada da amostra** (aditivo como publicado, na régua do G):

| amostra | vendas | ±10% |
|---|---:|---:|
| todas as vendas de 2026 com laudo lido | 17.647 | 61,7% |
| só as disputadas | 10.492 | 64,3% |
| disputadas de jul a set | 2.780 | 62,9% |
| nos 100 modelos do G | 1.966 | 64,9% |

Na página resumida, o aditivo mostra 60,9%. A diferença para 61,7% vem só da divisão: a página
divide pelo sugerido, o G pelo vendido.

**Onde a diferença nasce.** O aditivo foi refeito em ridge, com os mesmos controles e as mesmas 1.972
vendas, um passo de cada vez:

| passo | ±10% | mediano | viés |
|---|---:|---:|---:|
| como publicado: ajuste até dez/2025, patamar do mês com todas as vendas | 64,9% | 7,0% | −1,3% |
| re-treino todo mês, patamar com todas as vendas | 68,2% | 6,7% | −1,0% |
| re-treino todo mês, patamar só das disputadas | 70,5% | 6,4% | +1,3% |
| re-treino todo mês, sem patamar do mês (como o G) | 70,3% | 6,3% | +1,6% |
| + variáveis do G (UF, canal, vendedor, categoria, faixa de FIPE, acabamento, calendário), sem patamar | **72,1%** | **5,9%** | +1,8% |
| o mesmo, só com os 12 meses anteriores | 72,5% | 6,0% | +1,9% |
| as variáveis do G **sem o laudo**, sem patamar | 71,3% | 6,3% | +2,0% |
| re-treino todo mês, **sem o laudo** e sem as variáveis do G | 67,6% | 6,8% | +1,8% |

- **1. Ajuste congelado (+3,3 p.p.).** Os modelos de conservação foram ajustados até dez/2025 e
  cobrados no ano inteiro. O G é re-treinado todo mês.
- **2. Patamar com as não disputadas (+2,3 p.p.).** A mediana do resíduo do mês usava todas as vendas.
  As de 1 ou 2 lojas param no VMV e puxam o nível para baixo, o que explica o viés de −1,0%.
  - Sem patamar nenhum, como no G, rende o mesmo que o patamar só das disputadas (70,3% contra 70,5%).
  - O patamar do próprio mês, aliás, usa a venda do mês cobrado.
- **3. Variáveis que o G tem e os nossos não (+1,8 p.p.).** São UF, canal, vendedor, categoria, faixa
  de FIPE, acabamento e calendário do evento.
- **4. A amostra explica uma parte do número baixo, mas não do erro.**
  - O 60,9% da página mistura não disputadas, todos os modelos e o ano inteiro.
  - Nas vendas do G, o aditivo como publicado já fazia 64,9%.
- **Corrigidos 1 a 3, empata com o G:** 72,1% a 72,5% contra 72,4%, com erro mediano de 5,9% a 6,0%
  contra 6,0%. A diferença de 0,3 p.p. é ruído com 1.972 vendas. Isso mesmo em ridge, sem o texto
  do anúncio e sem o boosting que o G tem.
- **O laudo soma:**
  - Com as variáveis do G, +0,8 p.p. a ±10% (71,3% → 72,1%) e −0,4 p.p. de erro mediano.
  - Sem elas, +2,7 p.p. (67,6% → 70,3%).
- **O G erra mais quanto pior o laudo.** Na classe do aditivo:

  | classe | vendas | ±10% | erro mediano | viés |
  |---|---:|---:|---:|---:|
  | A | 759 | 79,3% | 5,2% | +2,0% |
  | B | 482 | 70,3% | 6,2% | +1,9% |
  | C | 267 | 72,3% | 5,8% | +3,6% |
  | D | 326 | 63,5% | 7,6% | +4,1% |
  | E | 141 | 63,1% | 7,4% | +4,9% |

  O G superestima carro de laudo ruim. Ele lê o laudo em PDF em ~1 de cada 8 vendas. O índice de
  conservação é justamente o que lhe falta.
- Só o aditivo foi refeito passo a passo. As cascatas partem do mesmo nível 0 e devem ter o mesmo
  ganho com 1 a 3, mas isso não foi medido.

## Modelo de deságio (do zero) — 2026-12-03

`automations/precificacao/desagio/modelo.py`. O Thomas pediu, em 03/12 à noite, "esqueça os modelos de
hoje" e um modelo do zero para o estoque, com o laudo e os dados do veículo. Desenho no README da pasta.

**Desenho:**
- **Algoritmo:** gradient boosting de histogramas com TargetEncoder.
- **Treino:** 21.346 vendas disputadas com laudo lido, de dez/23 a dez/26.
- **Parâmetros:** escolhidos em 72 combinações, só com 2025 (validação ±10% de 64,1%). Venceram erro
  quadrático sobre o deságio, 63 folhas, mínimo de 60 por folha, 400 árvores e sem peso de recência.
  O mínimo de 60 é a borda da grade.
- **Cobrança:** cada mês de 2026 foi previsto por um modelo treinado só com as vendas anteriores
  ao dia 1º.

| vendas de 2026 | n | modelo ±10% | erro mediano | viés | sem o laudo | mediana do mercado |
|---|---:|---:|---:|---:|---:|---:|
| **disputadas com laudo** | 10.492 | **70,3%** | **6,4%** | −1,1% | 67,7% | 53,1% |
| todas com laudo | 17.647 | 67,0% | 6,8% | +1,5% | 64,7% | 48,5% |
| todas (sem laudo lido: modelo sem o laudo) | 18.294 | 66,4% | 6,9% | +1,9% | 64,2% | 47,8% |
| até 2 lojas, com laudo | 7.155 | 62,2% | 7,5% | +5,3% | 60,4% | 41,8% |

- **Contra o VMV**, nas 3.696 disputadas com VMV válido: o modelo deixa 72,2% das vendas a ±10%, o VMV
  só 49,7%.
- **Faixa provável** (p10–p90 do erro por cluster, medida em jan–jun): cobriu 81,1% das disputadas de
  jul em diante, para um alvo de 80%.
- **Clusters de conservação:** k-médias sobre o efeito do laudo em 9 blocos, k = 4 (silhueta 0,55).
  O efeito é o deságio previsto menos o deságio com os defeitos consertados.

  | cluster | treino | efeito médio | disputadas 2026 | ±10% | deságio real |
  |---|---:|---:|---:|---:|---:|
  | A · Sem defeito que pese | 68% | +0,7 p.p. | 6.692 | 74,0% | 25,6% |
  | B · Moderado · Reprovado | 14% | +4,6 p.p. | 1.683 | 62,9% | 35,0% |
  | C · Pesado · Lataria + Estrutura | 10% | +5,6 p.p. | 967 | 73,2% | 31,1% |
  | D · Grave · Reprovado | 8% | +8,7 p.p. | 1.150 | 57,3% | 38,6% |

- **Importância** (permutação, disputadas de jul em diante, modelo treinado até jun), em aumento do
  erro médio quando o grupo é embaralhado:

  | grupo | aumento do erro médio |
  |---|---:|
  | idade e km | +2,74 p.p. |
  | modelo e versão | +1,63 |
  | veredito do laudo | +0,80 |
  | histórico do anúncio | +0,80 |
  | UF do pátio | +0,54 |
  | vendedor e canal | +0,51 |
  | texto do anúncio | +0,39 |
  | acabamento | +0,17 |
  | mercado de 60 dias | +0,04 |

- **Estoque em 03/12:** 2.500 veículos com FIPE (79 sem laudo lido). O deságio previsto tem mediana de
  37,2%, e o efeito do laudo, média de +1,9 p.p.

### Indicadores do veículo, com e sem — 2026-12-03

`automations/precificacao/desagio/indicadores_veiculo.py` (pedido do Thomas: "inclua idade,
quilometragem, quilometragem/idade, UF do pátio, depois compare a assertividade").

Os quatro já estavam no modelo. A medição usa as mesmas 10.492 vendas disputadas de 2026, o mesmo
re-treino mensal e os mesmos parâmetros. O intervalo de 90% vem de 500 reamostragens pareadas.

| variante | ±10% | ganho | intervalo de 90% | erro mediano |
|---|---:|---:|---|---:|
| sem indicadores do veículo | 64,4% | — | — | 7,3% |
| + idade | 65,1% | +0,7 | +0,2 a +1,1 | 7,2% |
| + quilometragem | 68,1% | **+3,0** | +2,3 a +3,6 | 6,7% |
| + km por ano de uso | 68,2% | +0,1 | −0,4 a +0,5 (empate) | 6,7% |
| + UF do pátio | 70,0% | **+1,8** | +1,3 a +2,3 | 6,5% |
| + ano de fabricação, portas, cor, câmbio, combustível, carroceria (completo) | 70,3% | +0,3 | −0,1 a +0,8 (empate) | 6,4% |
| completo sem idade | 69,7% | −0,6 | −1,0 a −0,2 | 6,4% |
| completo sem quilometragem | 69,5% | −0,8 | −1,2 a −0,2 | 6,5% |
| completo sem km por ano | 69,7% | −0,6 | −1,0 a −0,2 | 6,5% |
| completo sem UF do pátio | 69,1% | −1,2 | −1,8 a −0,7 | 6,5% |
| completo sem idade, km e km por ano | 65,4% | −4,9 | −5,5 a −4,2 | 7,1% |

Nas linhas que somam, o ganho é contra a linha de cima. Nas linhas "completo sem", é contra o completo.

- **Juntos, os indicadores do veículo somam +5,8 p.p.** no ±10% (+5,1 a +6,6) e tiram 0,9 p.p. do erro
  mediano. É mais que o laudo inteiro (+2,6).
- **A idade sozinha rende pouco** porque a versão e o valor FIPE já carregam a idade.
- **A quilometragem é o maior ganho isolado.** Idade, km e km/ano se substituem em parte: tirar um só
  custa de 0,6 a 0,8 p.p.; tirar os três, 4,9.
- **A UF do pátio rende +1,8 p.p.**, mais do que o acabamento todo junto.
- **O ganho é maior nos carros de 4 a 12 anos** (±10%, completo contra sem indicadores):

  | idade | vendas | completo | sem indicadores |
  |---|---:|---:|---:|
  | até 3 anos | 2.077 | 76,6% | 73,2% |
  | 4 a 7 anos | 3.429 | 74,3% | 67,1% |
  | 8 a 12 anos | 3.542 | 68,1% | 61,1% |
  | 13 anos ou mais | 1.435 | 57,2% | 53,7% |

## Relatório Estoque e precificação (modelo de deságio em produção) — 2026-12-04

Rodada completa de 04/12 00h07 (`automations/precificacao/desagio/roda-diaria.ps1 -SemEnvio`, 207 s),
`producao.py` com os parâmetros da busca de 03/12, k = 4. Leves sem moto, Cars2You e Dealers, lojas de
teste fora (249 negociações na Cars2You e 54 na Dealers).

**Treino:** 21.652 vendas disputadas com laudo lido, out/23 a dez/26.

**Avaliação nas vendas de jun/26 a 04/12/26**, cada mês previsto por um modelo treinado até o dia 1º:

| vendas | n | modelo ±10% | erro mediano | viés | sem o laudo ±10% | mediana do mercado ±10% |
|---|---:|---:|---:|---:|---:|---:|
| disputadas com laudo | 5.360 | 73,0% | 5,88% | +0,5% | 71,2% | 53,0% |
| disputadas | 5.364 | 73,0% | 5,88% | +0,5% | 71,3% | 53,0% |
| todas | 10.246 | 68,5% | 6,41% | +2,8% | 67,3% | 48,6% |
| não disputadas | 4.882 | 63,5% | 7,21% | +5,4% | 62,9% | 43,7% |

- Disputadas com VMV válido (1.946): modelo 77,9% a ±10%, VMV do cliente 54,7%.
- Faixa provável (p10–p90 por cluster, calibrada em dez/25–mai/26): cobriu 82,8% das disputadas da
  janela (alvo 80%).

**O laudo por cluster** (disputadas da janela; deságio médio real × previsto sem e com o laudo):

| cluster | % das vendas | deságio real | previsto sem laudo | previsto com laudo | ±10% sem → com | viés sem → com |
|---|---:|---:|---:|---:|---|---|
| A Sem defeito que pese | 64% | 27,0% | 28,8% | 28,2% | 77,3% → 78,5% | −1,9% → −1,0% |
| B Moderado · Reprovado | 18% | 36,8% | 36,0% | 36,7% | 63,6% → 64,2% | +2,6% → +1,5% |
| C Pesado · Estrutura + Lataria | 6% | 31,9% | 30,1% | 31,0% | 68,9% → 73,6% | +3,3% → +1,9% |
| D Grave · Reprovado | 12% | 40,5% | 35,0% | 38,2% | 51,3% → 56,2% | +11,8% → +6,4% |

Leitura: o ganho médio do laudo é pequeno (+1,8 p.p.) porque 64% dos carros não têm defeito que pese e
o modelo sem o laudo já capta parte da conservação (texto do anúncio, idade e km, vendedor, histórico do
anúncio). No cluster D o laudo corta o viés quase pela metade.

**Os 26 sinais e 26 itens por cluster** (`sinais_cluster.py` → `dados/sinais-cluster.json`, 9.762
vendas com laudo da janela, medido em 04/12 antes da rodada final): o veredito reprovado soma +5,6 p.p.
de deságio sozinho (+7,3 no D, 96% reprovado); cada sinal ou item isolado soma no máximo ~0,8 p.p.
(torre do amortecedor, estepe danificado, faróis e portas danificados). **O cluster C é 89% Itaú
Unibanco** (laudo que lista peça a peça: lataria em 99%, chave reserva ausente em 90%), quase nunca
reprovado, e com deságio real abaixo do B: mistura estado do carro com o formato do laudo. B e D vêm da
Dealers (C6 e VW).

**Estoque de 04/12 00h:** 2.516 veículos (2.412 publicados, 78 futuros, 26 só cadastrados); 2.339 com
valor sugerido (168 com a FIPE pelo código FIPE; 177 sem FIPE nenhuma); 209 sem laudo lido (cluster S).
Clusters: A 1.214, B 939, D 110, C 44. Deságio previsto mediano 37,5%; soma do sugerido R$ 112,9 mi
contra R$ 177,9 mi de FIPE. **VMV acima da faixa provável em 1.225 de 2.195 carros com VMV (56%)**,
abaixo em 48.

**Custo da rodada diária:** dados.py 20 s (vendas: só 60 dias relidos), coleta e OCR de laudos 4 s
(só os novos e os que deram erro), producao.py ~1 min num dia normal (só o mês corrente re-treina; em
04/12 foram 3 min porque a carga de laudos novos refez os 13 meses), HTML de 2,5 MB.

## Cluster do Itaú: engenharia reversa dos grupos G1–G17 — 2026-12-04

Pedido do Thomas (04/12): entender as regras do cluster que o Itaú já traz calculado. Semântica em
`plataforma/dominios.md` ("Cluster do Itaú"). Análise ad hoc, sem script no repo: conexão direta à
Cars2You (`consulta.py`), loja 594, `vehicles.deleted_at IS NULL`, cadastro desde 01/05/2025, cluster
G1–G17. Laudo lido de `automations/precificacao/conservacao/dados/textos/cars2you/`.

- **16.516 veículos** G. Laudo lido para 5.867; Status Itaú lido (laudo da Plenaver) para **4.913**.
- Maiores grupos: G17 2.108, G7 1.746, G15 1.535, G13 1.502, G6 1.430, G1 1.412, G12 1.325.
- **Árvore de decisão (validação cruzada de 5 partes), regime atual (cadastro mar–dez/26, 2.783 com
  Status):** só o Status 35%; Status + idade 69%; + km e km/ano 70%; com os 72 itens do laudo
  (boosting) 70%. Nas 17 células da matriz (Status × idade × km/ano alto), prever o grupo mais comum
  acerta **69,4%**. As células limpas: Ruim 12+ → G17 100%; Ótimo até 6 → G1 100%; Bom 7+ → G6 93–98%;
  Regular 2 de 7 a 11 → G15 90%; Bom até 6 → G1 86%.
- **Regime antigo (mai/25–jan/26, 1.667 com Status):** o mesmo método acerta 47,6%. O Ótimo e o Bom
  novos se repartem entre G1, G2 e G3, e o Regular 1 entre G7, G8 e G10.
- **Células sem regra** (regime atual): Regular 1 até 6 anos (233: G10 40%, G11 27%, G9 23%); Regular 1
  de 7 a 11 (395: G7 27%, G6 20%, G8 19%, G14 13%); Regular 2 de 12+ (490: G13 61%, G17 25%). Dentro
  delas, km, valor, marca, modelo, carroceria, UF, mês e itens do laudo levam o acerto a no máximo 52%.
- **km/ano dos carros de até 6 anos** (p10 / mediana / p90): G1 9 / 19 / 32 mil; G4 39 / 52 / 79 mil;
  G5 44 / 57 / 62 mil.
- **VMV da 1ª negociação ÷ FIPE (mediana)**, VMV de 100.000 fora: G1 0,83 · G2 0,82 · G3 0,80 · G4
  0,77 · G5 0,69 · G6 0,75 · G7 0,71 · G8 0,66 · G9 0,73 · G10 0,67 · G11 0,63 · G12 0,62 · G13 0,58 ·
  G14 0,60 · G15 0,57 · G16 0,56 · G17 0,53.

### Status Itaú como variável do modelo de deságio — 2026-12-07

`automations/precificacao/desagio/testa_status_itau.py`, com os dados de 04/12. A cobrança é a mesma da
produção (re-treino mensal, jun a dez/26, vendas com laudo lido), com os mesmos parâmetros. Foram
6.081 laudos com o Status lido, 2.729 deles no treino de dez. Erro = (sugerido − vendido) ÷ vendido.

| grupo | n | produção ±10% | + Status | + Status × faixa de idade |
|---|---:|---:|---:|---:|
| disputadas com laudo | 5.365 | 73,0% | 73,1% | 72,8% |
| Itaú, disputadas | 408 | 76,0% | 76,0% | 74,3% |
| Itaú, todas | 1.174 | 63,7% | 64,0% | 63,1% |

**Não melhora: o Status Itaú não entrou na produção.** O laudo que o modelo já lê (sinais, itens e
lataria) carrega a mesma informação. Nas vendas do Itaú, disputadas ou não, o erro cresce com o Status
e não muda com a variável nova. Viés mediano da produção (+ = sugerido acima da venda): Ótimo +1,7 (39
vendas), Bom +0,6 (163), Regular 1 +2,5 (360), **Regular 2 +8,1 (414), Ruim +11,4 (168)**. Nesses dois,
±10% fica em 53% e 42%, contra 81% no Bom.

## Medições mais antigas — conferir antes de usar

| número | quando | o que era |
|---|---|---|
| Conversão 46,8% | 14/09 | 47.165 vendas em 100.716 veículos, Cars2You. **A contagem de veículos mudou desde então** — ver a tabela do topo |
| Comprador explica 41,6% | 15/09 | R² controlado por modelo, só Cars2You, extração 51358 |
| `REPASSE` 35,7% × `TRADICIONAL` 28,7% | 15/09 | 7,0 p.p., t = 40,7. **Só existe na Cars2You** |
| 34% das vendas fecham abaixo do VMV | 15/09 | Cars2You. Ver [`qualidade.md`](qualidade.md) |

## Como atualizar

```bash
python automations/precificacao/roda-estudo.py --base cars2you
python automations/precificacao/roda-estudo.py --base dealers
python automations/precificacao/monta-painel-dados.py
```

⚠️ **A amostra se move durante o dia** — o status vira "vendido" horas depois
do fim das ofertas. Em 14/09, duas extrações com 35 minutos de diferença deram
1.302 e 1.306. Todo número aqui é o retrato de uma execução.
