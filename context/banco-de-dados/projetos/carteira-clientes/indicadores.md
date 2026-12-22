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
