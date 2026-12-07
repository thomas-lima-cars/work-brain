# Banco `dealersclub` — o sistema de operação do veículo

> Achado em 2026-11-24 ao validar o conector **Dealersclub - Database** do Claude
> (`e34110a1…`). **Não é** a Cars2You (`cars2you_production`) nem a Dealers da
> plataforma de marketplace (`wl_dlc_prd`, a do Estudo de Republicações): é outro
> sistema, com esquema próprio. Números medidos em
> [`projetos/vendas-dealersclub/indicadores.md`](../projetos/vendas-dealersclub/indicadores.md).

## Acesso

- **Só pelo conector do Claude** (`mcp__e34110a1…`), usuário `claude_tuunelis@%`,
  MySQL 8.0.46 no RDS. Dado ao vivo (último cadastro de veículo minutos antes da consulta, 24/11).
- `query_database` (parâmetro `Query_Parameters`) e `list_tables` funcionam. A consulta
  devolve todas as linhas pedidas (120 provadas): **sem o teto de 50** do MCP do n8n.
- 🔴 **O n8n ainda não alcança este banco** (teste `QuW3VqIDyFm9SCum`, rodada 70793, 24/11):
  o servidor MCP da Cars2You (`mcp-cars2you-readonly…/sse`) com o token da Cars2You responde
  `Unknown database 'dealersclub'` (o MySQL dele é outro), e com a credencial
  **MCP Dealers Readonly** (`FXxCEZIQFFwgNgyf`) recusa a conexão: **401**. O servidor do
  conector do Claude não está entre os workflows deste n8n.
  Em 25/11 (rodada 70906), com o endereço da Dealers que o Thomas passou
  (`https://mcp-wl-dealers-readonly.cars2you.com.br/sse`), o servidor existe e responde, mas
  **também recusa a credencial MCP Dealers Readonly: 401**, antes de qualquer consulta.
  O token guardado nessa credencial não é o que esse servidor aceita: falta o token certo.
  Na rodada 70992 (25/11, 16h), depois de o Thomas trocar o token, **continuou 401**, e na
  71118 (26/11, token conferido) também. Os dois servidores (`mcp-cars2you-readonly` e
  `mcp-wl-dealers-readonly`) têm a mesma montagem (26/11, `curl` sem token): Cloudflare,
  `Bearer` no cabeçalho, metadado OAuth em `/.well-known/oauth-protected-resource`. O jeito
  de enviar está certo; é o valor do token que o servidor da Dealers não reconhece.
  **Confirmado fora do n8n** (26/11, `curl` do PC do Thomas com o mesmo token): 401. O token
  não é desse servidor; falta pedir o token do `mcp-wl-dealers-readonly` a quem administra
  os servidores MCP. Rodada 71411 (27/11, depois de nova troca de token): **ainda 401**.
- 🔴 `describe_table` e `get_sample_data` **não funcionam**: o nome da tabela não chega
  ao servidor (`SELECT * FROM undefined`). Estrutura: `information_schema.columns`.
  Amostra: `SELECT … LIMIT n`.

## O que tem

163 tabelas e views (24/11): remoção (`removals`, `advisory_vehicle_removals`),
despachante (`dispatch`, `dispatch_status_logs`), pátio (`courtyards`, `stays`),
custos (`costs_per_vehicles`), laudos (`condition_report`, `reports`), venda
(`events`, `events_vehicles`, `invoices`), comitentes (`principals`), compradores
(`clients`), e o histórico de etapa do veículo (`vehicles_status`, com a view
`current_vehicles_status`: etapas PÁTIO, EVENTO, VENDIDO, REMOÇÃO, TRANSPORTE, COMARCA).

## Venda (medido em 24/11)

- **Uma linha de `events_vehicles` = o veículo num evento.** `status` é um enum:
  `A_VENDA`, `SEM_OFERTA`, `PAGO`, `AGUARDANDO_PAGAMENTO`, `CONDICIONAL`,
  `CONDICIONAL_ACEITA`, `CONDICIONAL_NEGADA`, `VMV_ATINGIDO`, `DESISTENCIA`,
  `CONTRA_OFERTA*`, `PRONTO_PARA_VENDA`, `ANUNCIO_CANCELADO`, `REMOVIDO`.
- (minha) **Venda = `PAGO` + `AGUARDANDO_PAGAMENTO`**, a mesma régua da plataforma
  (vendido + aguardando). `CONDICIONAL_ACEITA` fica fora (aguarda o comitente).
- **Valor da venda = `value_finish`**; comprador = `client_id`; FIPE = `value_fipe`;
  também guarda `vmv`, `molicar`, `commission_value`, `taxes_value`, `costs_value`.
- (minha) **Mês da venda = mês do `events.event_end_date`** do evento. Não achei data
  de pagamento.
- Cada veículo vendido aparece uma vez por mês (vendidos = veículos vendidos, medido).
- Filtrar `deleted_at IS NULL` em `events_vehicles` e em `events`.

## Qualidade

- 🔴 **`events_vehicles.value_fipe` some a partir de abr/26**: tinha FIPE em ~90% dos
  vendidos até mar/26 (1.078 de 1.935) e só em ~6% depois (110 de 1.601 em abr/26).
  Venda ÷ FIPE desse banco **não serve de abr/26 em diante**. Procurar a FIPE em
  outra tabela antes de usar.
- O `status` traz `REMOVIDO` com `deleted_at` preenchido em 1.460 de 1.755 linhas.
