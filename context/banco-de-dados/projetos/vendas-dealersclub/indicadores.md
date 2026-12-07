# Vendas do banco `dealersclub` — indicadores medidos

> **Fonte única** dos números de venda do banco `dealersclub` (o sistema de operação,
> ver [`dealersclub/README.md`](../../dealersclub/README.md) para as definições).

## Vendas por mês — consulta de 2026-11-24, 18h (conector do Claude)

Venda = `events_vehicles.status` em `PAGO` ou `AGUARDANDO_PAGAMENTO`; mês = fim do evento;
valor = `value_finish`; sem linhas apagadas. Conversão = veículos vendidos ÷ veículos em
evento que terminou no mês. **Nov/26 incompleto** (consulta de 24/11; 185 aguardando pagamento).

| mês | vendidos | valor (R$ mi) | ticket (R$ mil) | conversão |
|---|---:|---:|---:|---:|
| jan/24 | 582 | 29,3 | 50 | 66% |
| fev/24 | 566 | 27,1 | 48 | 74% |
| mar/24 | 775 | 41,3 | 53 | 77% |
| abr/24 | 817 | 48,3 | 59 | 78% |
| mai/24 | 791 | 51,8 | 65 | 73% |
| jun/24 | 864 | 59,5 | 69 | 73% |
| jul/24 | 895 | 57,5 | 64 | 74% |
| ago/24 | 984 | 76,7 | 78 | 85% |
| set/24 | 910 | 69,4 | 76 | 82% |
| out/24 | 1.023 | 70,5 | 69 | 86% |
| nov/24 | 939 | 73,9 | 79 | 80% |
| dez/24 | 855 | 71,6 | 84 | 76% |
| jan/25 | 849 | 66,7 | 79 | 84% |
| fev/25 | 787 | 65,5 | 83 | 74% |
| mar/25 | 924 | 74,5 | 81 | 78% |
| abr/25 | 1.175 | 82,5 | 70 | 81% |
| mai/25 | 1.290 | 95,7 | 74 | 79% |
| jun/25 | 1.468 | 114,8 | 78 | 79% |
| jul/25 | 1.690 | 132,2 | 78 | 74% |
| ago/25 | 1.446 | 104,5 | 72 | 71% |
| set/25 | 1.693 | 119,7 | 71 | 64% |
| out/25 | 2.311 | 154,6 | 67 | 70% |
| nov/25 | 1.748 | 123,0 | 70 | 64% |
| dez/25 | 1.699 | 113,1 | 67 | 63% |
| jan/26 | 1.557 | 109,9 | 71 | 65% |
| fev/26 | 1.209 | 76,8 | 64 | 60% |
| mar/26 | 1.935 | 127,9 | 66 | 73% |
| abr/26 | 1.601 | 102,4 | 64 | 71% |
| mai/26 | 1.920 | 113,1 | 59 | 67% |
| jun/26 | 2.058 | 129,8 | 63 | 65% |
| jul/26 | 2.377 | 141,1 | 59 | 65% |
| ago/26 | 2.297 | 137,9 | 60 | 64% |
| set/26 | 2.207 | 121,9 | 55 | 59% |
| out/26 | 2.161 | 133,6 | 62 | 54% |
| nov/26 | 1.394 | 73,6 | 53 | 44% |

| ano | vendidos | valor (R$ mi) | ticket (R$ mil) |
|---|---:|---:|---:|
| 2024 | 11.795 | 822,5 | 70 |
| 2025 | 20.527 | 1.482,9 | 72 |
| 2026 (jan–nov, parcial) | 22.110 | 1.341,6 | 61 |
| jan–out/25 | 13.633 | 1.010,9 | 74 |
| jan–out/26 | 19.322 | 1.194,3 | 62 |

Venda ÷ FIPE (ponderada, só entre 20% e 120%) ficou entre 61% e 72% até mar/26; de abr/26
em diante o `value_fipe` quase sumiu (ver qualidade no README do banco) e o número não vale.
