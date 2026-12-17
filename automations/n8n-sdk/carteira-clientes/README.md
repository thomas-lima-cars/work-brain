# Carteira de Clientes — página servida pelo n8n, com login e edição

Pedido do Thomas em 17/12/2026: uma cópia da carteira comercial no n8n, um painel em HTML com os dados lidos do n8n,
13 campos de contato editáveis e a troca de consultor só para algumas contas. **No ar desde 17/12/2026.**
É a primeira aplicação da opção B (`memory/decisions/2026-12-17-acesso-paginas-n8n.md`); o login vem de
`../portal-paginas/`. O passo a passo e as decisões D1–D17 estão em `PLANO.md`.

**Endereço:** https://cars2you.app.n8n.cloud/webhook/paineis/carteira (o navegador pede usuário e senha).

## O que existe no n8n (projeto Cars2You)

| objeto | id | o que é |
|---|---|---|
| Data Table **Acesso Paineis** | `yYnCUsiEcGeQf8lX` | As contas (ver `../portal-paginas/README.md`) |
| Data Table **Carteira Clientes** | `4BhRj8bWFZyaPG9N` | 53 colunas, uma linha por CNPJ, mais `versao`, `alterado_em`, `alterado_por` e `importado_em` |
| Data Table **Carteira Historico** | `xRliizI7yGUqb7N0` | Uma linha por campo mudado: cnpj, razão social, campo, antes, depois, quem e quando |
| Workflow **Importar Carteira** | `sdjnLRvfqoBjchxg` | Manual, inativo. Lê a planilha das carteiras no SharePoint e faz o upsert por CNPJ. Rodou uma vez (74923) e não deve rodar de novo, senão desfaz o que foi editado (D1) |
| Workflow **Carteira Clientes** | `WxstHxfcUJzJmp3Y` | Publicado (versão `9a9be0ad`), 39 nós, três webhooks. Não guarda as execuções de produção |

### Os três webhooks

| endereço | método | faz | execuções |
|---|---|---|---|
| `/webhook/paineis/carteira` | GET | Conferir Acesso → lê a carteira → HTML com os dados dentro (6 peças + Montar Página) | 1 por abertura |
| `/webhook/paineis/carteira-dados` | GET | Conferir Acesso → só o JSON (botão Recarregar) | 1 |
| `/webhook/paineis/carteira-salvar` | POST `{cnpj, versao, mudancas}` | Conferir Acesso → Validar Salvar → grava só os campos mudados + histórico | 1 por loja salva |

Sem login: 401 com `WWW-Authenticate`. Página fora da conta: 403.

### Regras da gravação (`validar-salvar.js`)

- Só os 13 campos de contato e o consultor. O consultor só com `pode_trocar_consultor = sim` (hoje só o Donizeti); senão 403.
- Conta sem `pode_gravar` → 403.
- Listas fechadas (canal, resultado, situação etc.) aceitam só valores da lista, e o valor antigo fica como está.
  Datas no formato AAAA-MM-DD ou vazias. Fora disso, 400.
- **Versão:** a página manda a `versao` que leu. Se outra pessoa salvou a loja depois, a resposta é 409 com a linha
  atual, e a página mostra o que está gravado sem apagar a alteração da outra pessoa.
- Cada gravação soma 1 na `versao` e grava `alterado_por` (nome da conta) e `alterado_em` (hora de Brasília, UTC−3).

## Formato do JSON (`montar-dados.js`)

```
{ ok, campos: [{col, rot, edit, lista, sug, max, data, num, ...}], linhas: [[valor por campo, na ordem de campos]],
  listas: {consultores, canal, situacao_cliente, ...}, eu: {usuario, nome, pode_gravar, pode_trocar_consultor, consultor},
  lido_em, importado_em }
```

As linhas vão como listas, sem repetir o nome da coluna. Com as 2.307 lojas, o HTML entregue tem cerca de 1 MB
(`context/banco-de-dados/projetos/carteira-clientes/indicadores.md`).

## Arquivos

| arquivo | o que faz |
|---|---|
| `campos.js` | As 53 colunas (rótulo, se edita, lista, data), as listas fechadas e os apelidos de coluna da planilha |
| `normalizar-carteira.js` | Nó da importação: as abas da planilha → uma linha por CNPJ |
| `montar-dados.js` | Nó que monta o JSON (usado nos webhooks Dados e Página) |
| `validar-salvar.js` | Nó que valida e prepara a gravação |
| `nos.js` | Trechos comuns dos nós e `rodar()` para executar um nó fora do n8n |
| `pagina.css`, `pagina.js`, `montar-pagina.js` | A página: tema escuro de saída, filtros na gaveta, quatro KPIs, lojas por consultor, situação, último contato por semana, prioridade × temperatura, tabela com edição, CSV e glossário. `montar-pagina.js` junta tudo com o `design/tokens/tema.css`, sem nenhum pedido de rede |
| `monta_carteira.js` | Divide a página em peças de até 11 KB (cada nó Code fica abaixo do limite da API) |
| `monta_wf.js` | Gera `importar.wf.ts` e `carteira.wf.ts`. Com `--envio`, gera `*.envio.wf.ts` com o SAL (no `.gitignore`; apagar depois de enviar) |
| `servidor-teste.js` | Imita os três webhooks no PC com o mesmo texto dos nós e uma tabela em `dados/` (`.claude/launch.json`, "teste-carteira"); contas de teste com sal de teste |
| `prova-local.js` | 57 provas: campos, importação, acesso, dados, gravação (400, 403, 409, histórico), página e peças |
| `xlsx_para_json.py` | Lê a planilha de carteiras baixada como o n8n lê, para `dados/planilha.json` (só para provar a importação no PC) |

`dados/` fica fora do git: tem telefone e contato das lojas.

## Mudar a página ou as regras

1. Editar os `.js`/`.css`, rodar `node prova-local.js` (e `node ../portal-paginas/prova-local.js` se mexer no login).
2. Ver no PC: `servidor-teste.js` (preview "teste-carteira").
3. `node monta_wf.js --envio` e enviar ao n8n só os nós Code que mudaram (`update_workflow`, `setNodeParameter` em
   `/jsCode`). **Fechar a aba do workflow no editor antes.** Conferir o texto de cada nó contra o arquivo, publicar e
   apagar os `*.envio.wf.ts`.

## Testes de 17/12/2026

- Os 15 nós Code no n8n iguais ao arquivo de envio, conferidos texto a texto.
- Sem login: 401 nos três endereços, pelo n8n (74925–74927) e por `curl` em produção.
- Com o acesso fixado (sem senha): página com as 2.307 lojas em 2,3 s (74928), aberta no navegador sem erro;
  gravação de um campo (74929, versão 1 → 2, histórico gravado); versão velha → 409 com a linha atual (74930);
  volta do valor original (74931, versão 3). Esses testes deixaram **duas linhas na Carteira Historico** (loja
  12893391000108, campo feedback_cliente, por "Bianca").
- O login com senha real no n8n fica para o Thomas, que tem as senhas.
