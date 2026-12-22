# Portal de páginas — login por conta para páginas servidas pelo n8n (opção B)

Decisão: `memory/decisions/2026-12-17-acesso-paginas-n8n.md`. Primeira página que usa: **Carteira de Clientes**; a segunda (no ar desde 22/12): **Painel de Resultados** (página `resultados`, liberada para as 8 contas em 22/12; o admin já tinha `*`)
(`../carteira-clientes/`), em 17/12/2026.

A página é servida pelo próprio webhook do n8n. O navegador mostra a caixa de login (Basic Auth: o webhook responde
401 com `WWW-Authenticate`), e o workflow confere usuário e senha numa Data Table. O Basic Auth pronto do Webhook não
serve aqui: ele aceita um usuário e uma senha por endereço, sem conta por pessoa.

## A tabela de contas

Data Table **Acesso Paineis** `yYnCUsiEcGeQf8lX` (projeto Cars2You).

| coluna | o que é |
|---|---|
| `usuario` | login, em minúsculas (primeiro nome: `bianca`, `donizeti`, `admin`) |
| `nome` | como aparece na página e no histórico ("alterado por") |
| `senha_hash` | `sha256(SAL + usuario + ':' + senha)`, em hexadecimal |
| `paginas` | páginas liberadas, separadas por vírgula (`carteira`), ou `*` para todas |
| `pode_gravar` | `sim` / `nao`: grava nas páginas que gravam |
| `pode_trocar_consultor` | `sim` / `nao`: só na Carteira de Clientes |
| `consultor` | se preenchido (e sem `pode_trocar_consultor`), o filtro Consultor fica travado nele (desde 21/12); vazio = vê todos |
| `ativo` | `nao` bloqueia sem apagar |

**Contas em 17/12/2026:** os 7 consultores (bianca, gabriela, isabella, larissa, patricia, renata, vitor; `consultor` =
o próprio nome), `donizeti` (o único com `pode_trocar_consultor = sim`) e `admin` (`paginas = *`). Todos com
`pode_gravar = sim` e a mesma **senha provisória**, decidida pelo Thomas, a trocar depois.

## Arquivos

| arquivo | o que faz |
|---|---|
| `conferir-acesso.js` | O nó Code "Conferir Acesso": lê o `Authorization`, confere na tabela e devolve um item `{liberado, status 200/401/403, mensagem, usuario, nome, pode_gravar, pode_trocar_consultor, consultor}`. Usuário inexistente, inativo ou senha errada dão a mesma mensagem |
| `trocar-senha.js` | O nó Code "Validar Senha" (21/12): a conta troca a própria senha. Confere a senha atual digitada contra a tabela, aplica as regras (8 a 64 caracteres, letra e número, sem o usuário, diferente da atual, confirmação igual) e devolve o `senha_hash` novo para um update na Acesso Paineis pelo `usuario`. Primeira página: Carteira de Clientes (`paineis/carteira-senha`) |
| `sha256.js` | SHA-256 em JS puro (o nó Code do n8n Cloud não tem `crypto`), embutido no Conferir Acesso |
| `gera-conta.js` | Gera a linha de uma conta (ou de um lote) com o hash. O SAL vem de `~/.paineis-n8n.env`; a senha não é impressa |
| `no-code.js` | `montar()` troca `__PAGINA__`, `__SAL__` e `__SHA256__` no texto do nó; `rodar()` executa um nó Code fora do n8n, para as provas |
| `prova-local.js` | 25 provas: hash conhecido, 401 sem login, senha errada, inativo, página não liberada (403), `*`, acentos no usuário |

## Trocar uma senha ou criar uma conta

Desde 21/12 a própria pessoa troca a senha pela página (botão da chave, na Carteira de Clientes). O caminho abaixo
fica para conta nova e para quem esqueceu a senha.

```powershell
node automations/n8n-sdk/portal-paginas/gera-conta.js --usuario fulano --nome Fulano --senha "<nova>" --paginas carteira --gravar sim --trocar nao --consultor Fulano
```

A saída é a linha para a Data Table: inserir (conta nova) ou trocar só o `senha_hash` (senha nova) na Acesso Paineis.
Para uma página nova, acrescentar o nome dela em `paginas` de quem pode ver.

## O SAL

Mora em `~/.paineis-n8n.env` (`SAL=...`), **fora do repositório**. O `monta_wf.js` de cada página troca `__SAL__` só
no arquivo `*.envio.wf.ts` (no `.gitignore`), que se apaga depois de enviar. Trocar o SAL invalida todas as senhas.

## Página nova com login

1. Um workflow por página, com endereços fixos `/webhook/paineis/<pagina>` (e `-dados`, `-salvar` se precisar).
2. Em cada webhook: Ler Usuarios (Data Table Acesso Paineis) → Conferir Acesso (texto deste `conferir-acesso.js`, com
   `__PAGINA__` = o nome da página) → Liberado? → resposta ou Negado (401 com `WWW-Authenticate`, ou 403).
3. Execuções de produção **não guardadas** (`saveDataSuccessExecution` e `saveDataErrorExecution` = `none`): elas levam o
   cabeçalho com usuário e senha.

## Limites

- Basic Auth não tem "sair": a sessão termina ao fechar o navegador.
- Não há limite de tentativas. Com a mesma senha provisória para todos, quem souber o endereço e um primeiro nome entra.
- O 401 da primeira abertura conta uma execução a mais no n8n.
