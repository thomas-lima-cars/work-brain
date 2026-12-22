# Campanha de Audiência Cars2You — indicadores

> Fonte única dos números da campanha (07/12 a 31/12/2026; até 09/12 ia a 30/12). Regras em
> [`automations/n8n-sdk/campanha-audiencia-cars2you/README.md`](../../../../automations/n8n-sdk/campanha-audiencia-cars2you/README.md).

> 🔴 **Os números abaixo são da primeira versão, nos seis canais (4, 7, 43, 48, 62, 65).** Em 07/12 à tarde a campanha
> ficou só com a Cars2You (7) e a Trucks2you (4): ver a rodada 73032 no fim.

## Coleta de 2026-12-07, 13h25 (conexão direta, 1º dia da campanha, seis canais)

| | |
|---:|---|
| lojistas pontuando | **508** (5 novos cadastros, 503 da base) |
| pontos | **785**: cadastro 40, login 504, lances 225, compras 16 |
| dias de login | 504 (504 lojas, 1 dia cada) |
| lances | 75, de 18 lojas · **0 contrapropostas** (`counter_proposal = 1`) entre as ofertas de 07/12 |
| compras | 2, de 1 loja (R$ 53.500), as duas em status 7 |
| funil dos novos | 5 cadastros → 1 aprovado → 1 logou → 0 lance → 0 compra (os 5 no WL 7) |
| por canal | WL 7: 356 · WL 43: 97 · WL 4: 55 · 48, 62 e 65 sem atividade |
| contato | as 508 com e-mail e telefone (do contato ou da loja) |
| recortes | 505 lojas acessaram, todas dos 6 canais; **1 comitente** saiu, nenhuma de teste |

Conferido por fora, com SQL independente no mesmo momento: 75 ofertas e 18 lojas desde 07/12; 2 compras (vencedora em
2/3/7); 5 cadastros nos 6 canais, 1 com acesso (504 + 5 − 1 = 508).

**Tempo das consultas** (conexão direta): acessos 0,4 s · lances 0,3 s · lojas 1,2 s; maior pacote 127 KB (lojas).
Pisos de id medidos (último antes de 07/12 00:00): `access_logs` 3.994.888, `offers` 2.111.170.

## Rodada 73010 no n8n (2026-12-07, 13h33)

515 lojistas (6 novos), 799 pts, 510 dias de login, 75 lances, 2 compras; HTML de 217 KB. Oito minutos depois da coleta
direta: +7 lojistas, +1 cadastro, +6 logins.

## Rodada 73032 do n8n, 2026-12-07 15h11 (só Cars2You 7 e Trucks2you 4)

Primeira rodada no recorte novo (resumo do Montar Painel, versão `27fcb3e7`):

| | |
|---:|---|
| lojistas pontuando | **486** (9 novos cadastros, 477 da base) |
| pontos | **862**: cadastro 72, login 480, lances 294, compras 16 |
| dias de login | 480 (480 lojas) |
| lances | 98, de 28 lojas; **2 compras** de 1 loja (R$ 53.500) |
| funil | 9 cadastros → 4 aprovados → 3 logaram → 0 lance → 0 compra |
| faixas | 1–5: 467 · 6–10: 15 · 11–20: 2 · 21–50: 1 · 101+: 1 (uma loja com 53 lances, 160 pts) |

Não conferido por SQL independente (VPN desligada na hora). HTML de 207 KB, sem avisos.

## Rodada 75309, 2026-12-18 14h39 (dia 12 de 25, só 7 e 4)

Rodada manual da versão do CSV no formato de importação (resumo do Montar Painel; a 75316, às 15h02, publicou a
mesma coisa com o BOM e não teve o resumo lido).

| | |
|---:|---|
| lojistas pontuando | **1.444** (97 novos cadastros, 1.347 da base) |
| pontos | **34.594**: cadastro 776, login 7.213, lances 22.437, compras 4.168 (média 24,0; mediana 6) |
| dias de login | 7.213 (1.402 lojas) |
| lances | 7.479, de 430 lojas; **521 compras** de 200 lojas (R$ 40.994.700) |
| funil | 97 cadastros → 67 aprovados → 56 logaram → 10 lance → 5 compra |
| tags do CSV | `score_comprador` 200 · `score_oferta_sem_compra` 230 (430 com lance − 200 que compraram) · `score_so_acessa` + `score_inativo` 1.014 (a divisão entre os dois não foi lida) |

Não conferido por SQL independente (VPN desligada). HTML de 539 KB no SharePoint.


## Contato das lojas com mais de um usuário (medido em 2026-12-21, 11h, conexão direta)

- Lojas da campanha (cadastro ou acesso desde 07/12, WL 4 e 7, sem comitente nem teste): **1.484**; com mais de um usuário externo pela regra antiga: **105**; desses, **11** com um usuário em mais de 10 lojas.
- Com a regra de 21/12 (fora também `@lmseminovos` e quem está em mais de 10 lojas), coleta de lojas = **1.485** linhas: **95** lojas com mais de um usuário elegível (75 com 2, 18 com 3, 2 com 4), **212** candidatos. Nas 95, o escolhido é exclusivo do CNPJ; **82** têm dois ou mais exclusivos (desempate pelo acesso).
- `user_profiles.document` nas lojas dos WL 4 e 7: 20.117 de 20.117 com 11 dígitos (CPF). `shops.partner_cpf`: vazio ou 1 caractere nas 14.657 lojas.
- Tempo da consulta `lojas` com a regra nova: **6,59 s** (antes, < 1,3 s); pacote de 372 KB.
