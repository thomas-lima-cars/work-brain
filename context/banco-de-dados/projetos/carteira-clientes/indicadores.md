# Carteira de Clientes — indicadores medidos

> Fonte única dos números do projeto `automations/n8n-sdk/carteira-clientes/`. Todo número com
> data e método.

## Importação da planilha para a Data Table (17/12/2026)

**Método:** workflow Importar Carteira `sdjnLRvfqoBjchxg`, execução manual 74923 (17/12, 01:58), contagem pelo
nó Relatório; segunda rodada 74924 para provar que repetir não duplica.

| | valor |
|---|---:|
| lojas na Data Table Carteira Clientes | **2.307** (uma por CNPJ) |
| abas lidas | 7 (Bianca, Gabriela, Isabella, Larissa, Patricia, Renata, Vitor) |
| tempo da 1ª importação (insert) | 13 s |
| tempo da 2ª rodada (upsert linha a linha, 2.307 atualizações) | 4 min 10 s, e a contagem seguiu 2.307 |

**Lojas por consultor (17/12):** Bianca 407 · Gabriela 409 · Isabella 397 · Larissa 399 · Patricia 210 · Renata 378 ·
Vitor 107. É a mesma contagem do `carteira-comercial.json` de 16/12.

Valores fora das listas fechadas, vindos da planilha, ficaram como estavam (a página marca "fora da lista").
Contagem nas 2.307 lojas lidas pelo n8n (execução 74928, 17/12):

| campo | lojas fora da lista | valores distintos |
|---|---:|---:|
| Resultado do contato | 165 | 62 |
| Motivo de não comprar | 157 | 136 |
| Cadastro confere | 59 | 30 |
| Pendência financeira | 19 | 19 |
| Canal | 7 | 6 |
| Situação do cliente | 1 | 1 |

## Página servida pelo n8n (17/12/2026)

**Método:** workflow Carteira Clientes `WxstHxfcUJzJmp3Y`, execução de teste 74928 com o acesso fixado (Bianca),
lendo a Data Table real; `curl` sem login nos endereços de produção depois de publicar.

| | valor |
|---|---:|
| HTML entregue ao abrir (página + 2.307 lojas dentro) | 1.053 KB |
| tempo da execução ao abrir | 2,3 s (o nó que junta a página: 118 ms) |
| resposta sem login, produção | 401 em 2,35 s (página) e 0,83 s (dados) |
| JSON da carteira, estimado antes no PC | 924 KB para 2.307 lojas (medido 642 KB com as 1.603 da reserva) |

Execuções por ação (D17 do PLANO): abrir = 1 (mais 1 do 401 na primeira abertura com o navegador recém-aberto),
Recarregar = 1, Salvar uma loja = 1. **Uso real por dia: a medir depois de uma semana** (Parte 6, passo 3).


## Distribuição automática (21/12/2026)

- **Consultas** (conexão direta, 21/12): lojas novas dos últimos 30 dias + as acompanhadas pelo CNPJ **2,8 s**; CNPJ da carteira (2.303) com acesso em 6 meses **3,4 s** com o piso de id no EXISTS (11,6 s sem ele). No n8n, a rodada inteira levou ~5 s (runs 75751 e 75752).
- **Simulação** (carteira-comercial.json de 01/12 + banco de 21/12, como se ligasse em 01/12): 166 lojas novas (151 Cars2You e 10 Trucks2you; o resto, CNPJ com loja nas duas), 151 ficariam no Marketing e 15 seriam distribuídas (Renata 7, Isabella 4, Vitor 3, Larissa 1), sem aviso.
- **1ª rodada real** (21/12 09:50, run 75751): 1 cadastro de 21/12 entrou com o Marketing. Carteira por consultor nessa hora (lojas / com acesso em 6 meses): Bianca 407/336, Gabriela 409/345, Isabella 397/324, Larissa 399/342, Renata 378/301, Patricia 210/199, Vitor 107/75.

## Simulação das regras de 23/12/2026 (cenários A, B e C, não aplicados)

**Método:** `simula.js` (os mesmos nós do workflow, no PC) sobre a cópia da Data Table de 23/12 (2.309 lojas) e o banco
lido em 23/12 às 3h40 pela conexão direta. Corte: oferta ou acesso desde 23/06/2026. Compra: última negociação do veículo
em 2, 3 ou 7.

| | A: Cars2You + Trucks2you, mantém o consultor | B: A, redistribuindo todas com oferta | C: os 6 canais, mantém o consultor |
|---|---:|---:|---:|
| lojas novas na base | 1.534 | 1.534 | 2.638 |
| total depois | 3.843 | 3.843 | 4.947 |
| saem do consultor para o Marketing | 1.142 | 1.142 | 956 |
| no Marketing depois | 2.656 | 2.655 | 3.570 |
| entregues pela regra (com o selo) | 22 | 1.188 | 26 |

- **Por consultor em A (antes → depois):** Bianca 407 → 159 · Gabriela 409 → 254 · Isabella 397 → 211 · Larissa 399 → 198 · Renata 378 → 159 · Patricia 210 → 167 · Vitor 107 → 39. Em B: 214 ou 215 nos Leves, 58 em cada um dos Pesados.
- **Temperatura (A e B):** QUENTE 674 · MORNO 389 · FRIO 475 · SEM HISTÓRICO 2.305.
- **Prioridade (A e B):** 0 - Onboarding 43 · 1 - Ativo estratégico 307 · 2 - Recuperar 205 · 3 - Manter ativo 367 · 4 - Desenvolver 2.529 · 5 - Reconquistar 392.
- **As 1.142 que iriam ao Marketing em A:** 624 nunca ofertaram nesses dois canais, 539 acessaram em 6 meses, 195 têm contato registrado nos últimos 30 dias, 86 compraram nos últimos 6 meses, 19 estão "Em negociação" e 181 ofertaram no C6 Auto (WL 43) em 6 meses.
- **Planilha × banco:** 32 lojas tinham compra na planilha e nenhuma venda no banco; em 23 delas há venda cancelada (status 18). 38 CNPJ da carteira não existem no banco.
- **Tempos (conexão direta):** acessos 3,3 s · lojas 4,7 s · ofertas 3,0 s · compras 10,6 s, depois de reescrever ofertas (era 14 s) e compras (era 16 s) com o mesmo resultado, loja a loja. O MCP corta em ~16 s.
- **Página com 3.843 lojas:** 1,9 MB.

### A regra escolhida pelo Thomas (gravada em 23/12)

Opção A, só Cars2You e Trucks2you, e ao Marketing só quem está sem oferta **e** sem contato em 6 meses. Mesmo método,
coleta repetida em 23/12.

| | valor |
|---|---:|
| lojas novas na base | 1.534 (1.512 no Marketing, 21 com a Bianca, 1 com o Vitor) |
| total depois | 3.843 |
| saem do consultor para o Marketing | 419 |
| sem oferta, mas seguem com o consultor pelo contato | 723 |
| no Marketing depois | 1.933 |

- **Por consultor (antes → depois):** Bianca 407 → 304 · Gabriela 409 → 344 · Isabella 397 → 346 · Larissa 399 → 310 · Renata 378 → 327 · Patricia 210 → 191 · Vitor 107 → 88.
- **Prioridade:** 0 - Onboarding 141 · 1 - Ativo estratégico 307 · 2 - Recuperar 205 · 3 - Manter ativo 367 · 4 - Desenvolver 2.431 · 5 - Reconquistar 392. Temperatura igual à da tabela acima.
- **As 419:** 224 nunca ofertaram, 195 acessaram em 6 meses, 15 compraram em 6 meses, 2 estão "Em negociação".
- **Gravado na execução 76311 (23/12, 3h53 a 3h57):** 1.534 inserções, 2.309 atualizações, 441 linhas de histórico, igual à simulação campo a campo. Tabela relida na 76312: 3.843 linhas, 3.843 CNPJ únicos, nenhuma divergência.
