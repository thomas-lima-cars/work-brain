# Regras de negócio do painel "Acompanhamento Financeiro"

> Decididas pelo Everton com o time de dados entre 2026-10-20 e 2026-12-03. Estão codificadas em
> `gerar_dashboard.py` e `atualizar_comitentes.py`. Mudar qualquer uma pede OK do Everton ou do
> Caio Ledesma (PO do time de dados).

## Fonte

- Relatório **"Exibir todas"** do Contas a Receber do Omie (`li[data-slug="listar-todas-contas-receber"]`).
  O antigo "Contas a receber em aberto" tinha a **fonte errada** e foi abandonado em 2026-10-21.
- Excel com 36 colunas; cabeçalho na **linha 3**, dados da linha 4; **sem linha de totais**.

## Recorte comum (todas as abas)

- Só dados de **2026 em diante**, exigidos **no Vencimento E na Inclusão** (data em que o título entrou no
  Omie). Remove títulos com vencimento em 2026 mas lançados antes (`ANO_MIN = 2026`).
- Mês dos gráficos = mês do **vencimento**.

## Aba "Carteira em aberto"

- Categoria **"Clientes - Serviços Prestados"**.
- Situações: Atrasado, Atrasado (boleto gerado), Atrasado (bloqueado), A vencer, A vencer (boleto gerado),
  Vence hoje (boleto gerado).
- Valor a receber > 0.
- Só documentos com **placa válida** (descarta notas "RPS", "TOYOTA" e afins).

## Aba "Funil de recebimento"

- Mesma categoria. Títulos **recebidos**, classificados pelo **atraso em dias úteis** entre o vencimento e
  o recebimento (feriados nacionais considerados):
  - **Dentro do prazo**: pago até o vencimento.
  - **D3**: 1 a 3 dias úteis de atraso.
  - **D4–D7**: 4 a 7.
  - **D8+**: 8 ou mais.
- Cancelados ficam num balde à parte; multa é ignorada.
- No fim da aba há um analítico dos casos recebidos (exclui cancelados).

## Aba "Taxa de Cancelamento"

- Categoria própria do Omie **"TAXA DE CANCELAMENTO"**: cada título é a taxa cobrada de uma placa cuja venda
  foi cancelada.
- Status vem da situação (recebido / a vencer / atrasado).
- Os títulos "Cancelado" usam documento RPS (sem placa) e não cruzam com as taxas; por isso a aba se
  baseia só nessa categoria.
- **Comitente nesta aba = texto do Omie** (coluna Vendedor), não o anunciante do banco.

## Quem é o comitente (abas Carteira e Funil)

- Comitente = **loja anunciante do veículo no sistema**: `placa → vehicles.shop_id → shops.name` em
  `cars2you_production`, pegando o veículo mais recente da placa (preferindo não-deletado).
  O campo "Vendedor" do Omie é texto livre e sujo (VW / VW LEVE / WV, ITAU / BANCO ITAU, rótulos trocados).
- **Não consolidar** nomes: cada loja aparece com o nome exato do sistema (ex.: "Banco Volkswagen S.A." e
  "Banco Volkswagen" ficam separados; idem as lojas do Itaú).
- **Multifrota (shop 3192)** é agregadora e fica **fora do cache** de propósito; lojas de teste (620,
  111269) também. Essas placas, e as que não existem no banco, mostram o comitente como está no Omie.
- O cache (`downloads/comitentes-cache.json`) envelhece: rode `atualizar_comitentes.py` a cada atualização,
  com VPN, antes do gerador.

## Consultor ("vendedor" da Cars2You)

- Vem da planilha da área comercial (aba "Todos os Clientes"), cruzando pelo **CNPJ** do cliente. Sem a
  planilha, ou com uma desatualizada, o título aparece como "Sem vendedor".
- **Desde 11/12/2026 a planilha chega pelo `carteira-comercial.json`** que o workflow n8n Carteira Comercial
  (`ksZI8cqSbexqLOre`) publica todo dia às 6h em `Radar de Estoque/_dados` (o mesmo arquivo do Radar e do Painel
  de Eventos Cars2You) e copia em `Acompanhamento financeiro/_dados`, de onde o PC lê. A regra não mudou, só a entrega: antes era uma cópia `carteiras-cars2you-*.xlsx` em
  Downloads, que fica como reserva quando o JSON não está na máquina.

## Categoria do veículo

- `placa → vehicles → categories → category_groups`: **Leve** / **Pesado** / Não informada / Não cadastrado.
  Sem banco (fora da VPN) → **N/D**.

## Decisões em aberto (não implementar sem OK)

- Filtrar também os títulos "Não cadastrado" (placa fora do banco)?
- Estender o comitente do Omie (texto cru) para o painel todo? Reverteria a regra acima.
- Manter a aba Taxa de Cancelamento publicada no SharePoint? Hoje está publicada.
