# Portal de páginas — login por conta para páginas servidas pelo n8n (opção B)

Decisão: `memory/decisions/2026-12-17-acesso-paginas-n8n.md`. Primeira página que usa: **Carteira de Clientes**; a segunda (no ar desde 22/12): **Painel de Resultados** (página `resultados`, liberada para as 8 contas em 22/12; o admin já tinha `*`)
(`../carteira-clientes/`), em 17/12/2026.

> **Tela de login própria, no ar nas duas páginas desde 22/12** (Resultados `622bddf9`, Carteira `4df3d9a3`), no lugar da
> janela de login do navegador. O GET do endereço devolve só a tela (`tela-login.js`), sem dado;
> ela manda o `Authorization` ao POST `paineis/<pagina>-abrir`, que devolve a página. O login fica só na memória
> (`window.__AUTH__`): recarregar volta à tela. Nenhum 401 leva `WWW-Authenticate`. Abrir = 2 execuções. O login não
> passa de uma página para a outra. **Por que era preciso:** o n8n serve tudo com `content-security-policy: sandbox`
> sem `allow-same-origin`; a página fica com origem `null` e o navegador não anexa o login guardado ao `fetch`. Com a
> janela do navegador, abrir funciona, mas Salvar, Recarregar os dados e Trocar a senha voltam 401 (reproduzido no Edge
> em 22/12). Prova: `prova-navegador.py` (29 checagens nas duas páginas, com o mesmo CSP).

A página é servida pelo próprio webhook do n8n. A tela de login manda usuário e senha no cabeçalho
`Authorization` (formato Basic), e o workflow confere numa Data Table. O Basic Auth pronto do Webhook não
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
| `pode_trocar_consultor` | `sim` / `nao`: troca o consultor na Carteira de Clientes; nela e nos Resultados (desde 24/12), solta o filtro Consultor e libera o CSV |
| `consultor` | se preenchido (e sem `pode_trocar_consultor`), o filtro Consultor fica travado nele (Carteira desde 21/12, Resultados desde 24/12); vazio = vê todos |
| `ativo` | `nao` bloqueia sem apagar |

**Contas em 17/12/2026:** os 7 consultores (bianca, gabriela, isabella, larissa, patricia, renata, vitor; `consultor` =
o próprio nome), `donizeti` (o único com `pode_trocar_consultor = sim`) e `admin` (`paginas = *`). Todos com
`pode_gravar = sim` e a mesma **senha provisória**, decidida pelo Thomas, a trocar depois.

**Desde 22/12/2026, 12 contas:** entraram `thais.martins`, `ana.luz` e `carlos.mattera`, com o mesmo acesso do `donizeti`
(carteira e resultados, gravam, trocam o consultor, sem consultor fixo), cada uma com senha provisória própria.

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
2. O GET `/webhook/paineis/<pagina>` responde só a tela (`telaLogin({ titulo, abrir })`); a página sai do POST `<pagina>-abrir`.
   Todo `fetch` da página leva `Authorization: window.__AUTH__` e `credentials: 'omit'`.
3. Em cada webhook, menos o da tela: Ler Usuarios (Data Table Acesso Paineis) → Conferir Acesso (texto deste `conferir-acesso.js`, com
   `__PAGINA__` = o nome da página) → Liberado? → resposta ou Negado (401 ou 403 em JSON, sem `WWW-Authenticate`).
4. Execuções de produção **não guardadas** (`saveDataSuccessExecution` e `saveDataErrorExecution` = `none`): elas levam o
   cabeçalho com usuário e senha.

## Limites

- A sessão termina ao recarregar, trocar de usuário ou fechar a aba.
- Não há limite de tentativas. Com a mesma senha provisória para todos, quem souber o endereço e um primeiro nome entra.
- A tela de login conta uma execução a mais no n8n a cada abertura.
