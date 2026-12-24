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
| Workflow **Carteira Clientes** | `WxstHxfcUJzJmp3Y` | Publicado (versão `e1e3e101` desde 23/12), 63 nós, seis webhooks. Não guarda as execuções de produção |

### Os webhooks

| endereço | método | faz | execuções |
|---|---|---|---|
| `/webhook/paineis/carteira` | GET | Conferir Acesso → lê a carteira → HTML com os dados dentro (7 peças desde 21/12 + Montar Página) | 1 por abertura |
| `/webhook/paineis/carteira-dados` | GET | Conferir Acesso → só o JSON (botão Recarregar) | 1 |
| `/webhook/paineis/carteira-salvar` | POST `{cnpj, versao, mudancas}` | Conferir Acesso → Validar Salvar → grava só os campos mudados + histórico | 1 por loja salva |
| `/webhook/paineis/carteira-senha` | POST `{atual, nova, confirma}` | Conferir Acesso → Validar Senha (`../portal-paginas/trocar-senha.js`) → troca o `senha_hash` da própria conta na Acesso Paineis (no ar desde 21/12) | 1 por troca |
| `/webhook/paineis/carteira-historico` | POST `{cnpj}` | Conferir Acesso → lê a Carteira Historico da loja → `montar-historico.js` (mais nova primeiro; no ar desde 23/12) | 1 por abertura |

**Trocar a senha (pedido de 21/12/2026):** botão da chave no topo. Pede a senha atual e a nova duas vezes; a nova tem
de 8 a 64 caracteres, letras e números, sem o usuário e diferente da atual (a página marca as regras enquanto se
digita, o n8n confere de novo). Vale para toda conta, inclusive a que só lê. Depois de trocar, o navegador ainda guarda
a senha antiga: a página manda entrar de novo e o navegador pede o login. A janela mostra o usuário da conta logada
no topo, só para leitura (pedido de 21/12).

**Trocar de usuário (pedido de 21/12/2026):** link abaixo do usuário, na janela da chave. O login é Basic Auth e o
navegador guarda a senha até fechar; não há "sair" de verdade. A página manda um GET a `./carteira-dados` com um
usuário falso (`sair`) por XHR; o 401 faz o navegador esquecer o login guardado, e a página recarrega e o navegador
pede usuário e senha de novo (1 execução do n8n). Provado no navegador do app com o servidor de teste sem `--como`
(porta 5682): bianca → Trocar de usuário → 401 → vitor entra e vê a carteira dele. Quem cancela a janela de login vê
o Negado (Página), que agora manda recarregar a página. No ar na versão `f5d1fbe8` (Peças 2 a 7 e Negado conferidos
por md5).

**Sem sessão, sem dados (pedido de 22/12/2026,** "Sem sessão logada não devem aparecer os dados, ao clicar em trocar usuário a
página deve recarregar"): no Chrome e no Edge a janela de login abre por cima da página que estava aberta, e os dados
ficavam à vista atrás dela. Agora o Trocar de usuário, o Entrar de novo e qualquer 401 (Recarregar, Salvar, Trocar a
senha) chamam `sairDaTela`: a página troca todo o conteúdo por um aviso, esvazia os dados e só então recarrega
(`location.replace`, com reserva de 5 s). O XHR do usuário falso passou a ir à própria página (`./carteira?sair=`), e
só o Negado (Página) leva `WWW-Authenticate`: dados, gravar e senha devolvem 401 limpo, para o fetch não abrir a
janela de login por cima dos dados. 111 provas; provado no navegador do app com o servidor de teste. **No ar na versão
`73333e07`** (22/12, Peças 1 a 7 e Montar Página conferidas por md5; sem login, só `paineis/carteira` responde com
`WWW-Authenticate`).

**Tela de login própria, no ar na versão `4df3d9a3`** (22/12, 55 nós, md5 conferido): o GET `paineis/carteira` devolve só a tela de login e a
página sai do POST `paineis/carteira-abrir`; recarregar volta ao login. Conserta também Salvar, Recarregar e Trocar a
senha, que antes voltavam 401 (motivo em `../portal-paginas/README.md`). Em 22/12 o Carteira Historico só tinha
o teste de 17/12. 114 provas.

Sem login: 401. Página fora da conta: 403.

### Filtro Consultor por conta (pedido de 21/12/2026)

Conta com `consultor` preenchido e sem `pode_trocar_consultor` (os 7 consultores) abre com o filtro Consultor
**travado** na própria carteira: a lista só tem o nome dela, o "Limpar filtros" não solta, e o recorte usa o consultor
da conta mesmo se o select mudar. Conta sem `consultor` (Donizeti e admin, conferido na Acesso Paineis em 21/12) abre
em Todos e troca à vontade. A trava é só da página: o JSON ainda traz todas as lojas, e o Salvar aceita qualquer loja. No ar desde 21/12 (versão `4f0b3e03`).

### Regras da gravação (`validar-salvar.js`)

- Só os 13 campos de contato e o consultor. O consultor só com `pode_trocar_consultor = sim` (hoje só o Donizeti); senão 403.
- Conta sem `pode_gravar` → 403.
- Listas fechadas (canal, resultado, situação etc.) aceitam só valores da lista, e o valor antigo fica como está.
  Datas no formato AAAA-MM-DD ou vazias. Fora disso, 400.
- **Versão:** a página manda a `versao` que leu. Se outra pessoa salvou a loja depois, a resposta é 409 com a linha
  atual, e a página mostra o que está gravado sem apagar a alteração da outra pessoa.
- Cada gravação soma 1 na `versao` e grava `alterado_por` (nome da conta) e `alterado_em` (hora de Brasília, UTC−3).

## Histórico da loja, filtros cruzados e CSV (pedido de 23/12/2026) — no ar

- **Histórico (timeline):** botão no painel da loja e em cada linha da tabela; tabela Quando, Quem, Campo, Antes, Depois, da mais nova para a
  mais antiga. Endereço novo, POST `/webhook/paineis/carteira-historico` `{cnpj}` (`montar-historico.js`), com o mesmo login; lê só o CNPJ
  pedido da Carteira Historico, 1 execução por abertura. A gravação do histórico já existia desde 17/12 (Salvar) e 21/12 (distribuição). As
  mudanças diárias de temperatura, potencial e prioridade não entram.
- **Filtros cruzados:** clicar em consultor, situação, semana ou prioridade × temperatura filtra o resto da página; o gráfico clicado ignora
  o próprio filtro e apaga as outras opções; clicar de novo solta. Etiquetas dos filtros ativos no topo, que também soltam. Usam os mesmos
  selects da gaveta; a semana só existe no gráfico.
- **CSV:** o botão sai das contas travadas na própria carteira (`trava()`: conta com `consultor` e sem `pode_trocar_consultor`). É uma trava da
  página: o HTML ainda traz todas as lojas para toda conta.
- No ar na versão `e1e3e101` (63 nós, md5 conferido; testes 76365, histórico real em ordem decrescente, e 76366, sem senha → 401).
- Provas: 152 em `prova-local.js` e 18 em `prova-filtros.py` (Edge de verdade, com o isolamento do n8n).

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
| `servidor-teste.js` | Imita os webhooks no PC com o mesmo texto dos nós e uma tabela em `dados/` (`.claude/launch.json`, "teste-carteira"); contas de teste com sal de teste |
| `prova-local.js` | 152 provas (23/12): campos, importação, acesso, dados, gravação (400, 403, 409, histórico), troca de senha, distribuição, página e peças |
| `prova-filtros.py` | 18 provas no Edge: filtros cruzados, histórico e CSV por conta |
| `manual/` | Manual de uso em PDF e rascunho do e-mail (23/12): `telas.py` (telas com dados fictícios) → `gera_pdf.py` → `gera_email.py` |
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

## Envio de 21/12/2026 (trava do consultor e troca de senha)

- Sete lotes de `update_workflow` montados por script a partir do `carteira.envio.wf.ts` (sem cópia à mão): a cadeia da senha (12 nós), a Peça da Página 7 religada, o Montar Página e as Peças 2 a 6. Workflow de 39 para 53 nós.
- Conferência nó a nó contra o arquivo (jsCode por md5, outros por parâmetro, ligações novas e a velha removida): tudo igual. Os três Conferir Acesso de 17/12 diferem do arquivo só pelo CR no fim das linhas da função SHA-256 (o `sha256.js` sai com CRLF do checkout); o `portal-paginas/no-code.js` passou a tirar o CR. O Conferir Acesso (Senha) e o Validar Senha foram com CR nessas linhas: mesmo código.
- Publicado como `4f0b3e03` (os 4 webhooks ativos). Sem login, os quatro endereços respondem 401 com `WWW-Authenticate`.
- **Não testado com senha real** (as senhas são do Thomas): falta entrar com uma conta de consultor (filtro travado), com o Donizeti (livre) e trocar uma senha pelo botão da chave.

## Distribuição automática (pedido de 21/12/2026) — no ar desde 21/12

Workflow **Distribuir Carteira** `FKW8vjUSekKTiSQ3` (projeto Cars2You, **ativo**, versão `bc237130` desde 23/12; `distribuir.wf.ts`, gerado por `monta_distribuir.js` pelo `monta_wf.js`), todo
dia **5h30** (antes da Carteira Comercial das 6h), 13 nós, esqueleto validado pelo n8n em 21/12:
Ler Carteira → Ler Contas → Montar Consultas (`montar-consultas-dist.js`) → MCP Distribuição (4 consultas desde 23/12) →
Distribuir (`distribuir.js`) → Inserir / Atualizar (pelo CNPJ) / Inserir Histórico.

Regras (decididas com o Thomas em 21/12):

| regra | como |
|---|---|
| Segmento da loja | Cars2You (WL 7) = Leves, Trucks2you (WL 4) = Pesados. Teste, apagada e comitente fora, como nos painéis |
| Segmento do consultor | coluna nova `segmento` na Acesso Paineis: Patricia e Vitor = Pesados; Bianca, Gabriela, Isabella, Larissa e Renata = Leves |
| Cadastro novo | só **daqui pra frente** (`INICIO_DISTRIBUICAO` no `monta_distribuir.js`); CNPJ fora da tabela entra com o consultor **Marketing** |
| Distribuir | Marketing com oferta depois de entrar no Marketing e acesso em 6 meses → consultor do segmento com **menos lojas**; empate: menos lojas com acesso em 6 meses; empate: nome. A contagem anda dentro da rodada |
| Voltar ao Marketing | **só as distribuídas** (`origem_consultor = distribuicao`) sem acesso em 6 meses. As 2.307 da planilha não mudam |
| Troca à mão | respeitada: o Salvar marca `origem_consultor = manual`; trocar para Marketing põe a loja na fila |
| CNPJ com várias lojas | uma linha; última oferta e último acesso de qualquer uma; plataforma da loja com a oferta mais recente |

Colunas novas na Carteira Clientes (texto): `plataforma`, `shop_id`, `origem_consultor`, `marketing_desde`,
`distribuido_em`, `ultima_oferta`, `ultimo_acesso` (em `campos.js` com `dist: true`; a página mostra no detalhe só
quando preenchidas, sem editar). Marketing entra na lista de consultores (filtro e troca).

Tempos das consultas e simulação: `context/banco-de-dados/projetos/carteira-clientes/indicadores.md`. 107 provas em
`prova-local.js`. A consulta de ativos usa o piso de id `2397202` do access_logs (21/06/2026): só estreita a busca,
a data é que vale; revisar o piso se a consulta passar de ~10 s.

**Envio de 21/12 (ok do Thomas: "Pode ligar"):** 7 colunas na Carteira Clientes e `segmento` na Acesso Paineis
(gravado pelo workflow de uso único `VLl66WJ04LSLqryU`, run 75742, arquivado — o conector não edita linhas);
`WxstHxfcUJzJmp3Y` com 11 nós Code novos em 3 lotes, conferido nó a nó (só CR em Conferir Acesso (Senha) e Validar
Senha, já antes) e publicado em `0bca68b7`, 401 nos 4 endpoints sem login (depois, usuário à vista na janela de senha: Peças 2 a 7 com md5 conferido, versão `67b1ca30`); Distribuir Carteira criado pelo esqueleto
e o código aplicado do arquivo (md5 conferido), fuso America/Sao_Paulo, `INICIO_DISTRIBUICAO = 2026-12-21`; rodadas à
mão 75751 (1 cadastro de hoje entrou com o Marketing) e 75752 (nada duplicado); publicado em `067d39a1`.
**Limite (D1):** até a Carteira Comercial ler a Data Table, o Radar,
o Painel de Eventos e o Omie não veem a distribuição.

## Regras de 23/12/2026 — no ar

Pedido do Thomas em 23/12. **Substituem as regras de 21/12** (seção acima). Decidido em
23/12: mantém o consultor atual (opção A), só WL 7 e 4. Publicado em 23/12, com o ok dele: Distribuir Carteira `bc237130` (4 consultas)
e Carteira Clientes `f2bbbbe6`, nós conferidos por md5. Carga à mão 76311, igual à simulação; conferência 76312, tabela sem divergência.
Backup de antes: `dados/copia-carteira-2026-12-23.json` (fora do git). Números em `context/banco-de-dados/projetos/carteira-clientes/indicadores.md`.

| regra | como (`distribuir.js`, `classificar.js`) |
|---|---|
| Base | entra toda loja da plataforma (`WLS` no `monta_distribuir.js`: 7 e 4) com acesso em 6 meses, e o cadastro dos últimos 30 dias; uma linha por CNPJ; teste, "Cars2you Automatizado", apagada e comitente não entram |
| Com oferta em 6 meses | fica com um consultor: quem tem segue com o seu; Marketing e sem consultor vão para o do segmento com menos lojas |
| Sem oferta e sem contato em 6 meses | Marketing (decisão do Thomas em 23/12). Contato = Data do último contato, lida também como "23/09" ou "27/10/26"; texto, data impossível ou canal/resultado/falei com sem data seguram a loja com o consultor. Exceção: a trocada à mão na página (`origem_consultor = manual`) |
| Selo | "Distribuição automática" na tabela e no painel da loja quando `origem_consultor = distribuicao`; filtro Distribuição na gaveta |
| Temperatura, potencial, prioridade | todas as lojas, a cada rodada, pelo documento de 22/12 (`classificar.js`). Compra: última negociação do veículo em 2, 3 ou 7; CNPJ que o banco conhece usa só o banco (a planilha guardou vendas depois canceladas) |
| Origem da carteira | quem troca de consultor recebe "Transferida de <Nome> em DD/MM" (na regra e na troca à mão) |
| Trava | rodada agendada com mais de 100 lojas indo ao Marketing para sem gravar; a feita à mão passa (primeira carga) |

`simula.js` roda os mesmos nós no PC, só leitura (`--coleta` pede a VPN), e grava `dados/simulacao-tabela.json`, que o
`servidor-teste.js --tabela` abre. Cópia da carteira antes da carga: `dados/copia-carteira-2026-12-23.json` (fora do git).
