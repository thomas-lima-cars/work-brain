# Campanha de Audiência Cars2You

> Pedido do Thomas em **2026-12-07**: "uma campanha de audiência da cars2you onde cada lojista acumula pontos de
> acordo com sua atividade na plataforma", com relatório em HTML: funil de cadastros, distribuição de pontos e
> tabela analítica de cada lojista que logou ou se cadastrou entre 07/12 e 31/12 (era 30/12 até 09/12), com dados de contato e pontos,
> exportável.

## As regras

| | |
|---|---|
| **Pontos** (Thomas) | novo cadastro 8 · login diário 1 por dia · lance 3 **cada** · compra 8 **cada** |
| **Período** (Thomas) | tudo de **07/12/2026 00:00 a 31/12/2026 23:59**, o cadastro também (`INI`, `FIM` exclusivo em 01/01/2027). Até 09/12 ia até 30/12; o Thomas estendeu "até o final do ano" |
| **Canais** (Thomas) | **Marketplace Cars2You (7) e Trucks2you (4)**. Até 07/12 à tarde eram os seis do Painel de Eventos (4, 7, 43, 48, 62, 65); o Thomas pediu "só os whitelabels da Cars2You e Trucks2you" (C6 e BTB fora) |
| **Lojista** | loja de um dos dois canais com cadastro, acesso ou lance na janela. Fora: nome com "teste" e **comitentes** (lojas de `event_shops`, as donas de evento) — **(minha)**: acessam para operar e somariam login sem ser comprador |
| **Login diário** | qualquer linha de `access_logs` da loja no dia (`dominios.md`: o `/bem-vindo` pega 96%). Vários acessos no dia = 1 pt |
| **Lance** | `offers` não apagada, `price > 0`, com loja compradora, numa negociação não apagada; fora anúncio de loja de teste e evento com teste/treinamento/demonstração no nome |
| **Compra** | o lance é o `offer_actual_id` da negociação e ela está em 2, 3 ou 7 (`definicoes.md`). **(minha)**: conta no dia do lance vencedor; lance de antes de 07/12 que venceu na campanha não conta; venda cancelada depois sai |
| **Funil** | só os novos cadastros do canal: cadastrados → aprovados (`situation = 3`, hoje) → logaram → deram lance → compraram, **cada etapa contida na anterior** (minha). O filtro de tipo não mexe nele |
| **Contato** | (Thomas, 21/12) entre os usuários da loja com e-mail, o **exclusivo do CNPJ** (todas as lojas dele têm o mesmo CNPJ; a da Cars2You e a da Trucks2you do mesmo CNPJ contam como uma; **CNPJ inteiro**, matriz e filial contam como CNPJs diferentes — Thomas, 21/12, no caso da JC Intermediação 0001/0003); empate, o de **acesso mais recente na campanha**; depois, o de menor id. **Internos fora:** `@cars2you.com.br`, `@itau`, `@c6bank`, `@lmseminovos.com.br` (21/12), "teste", `internal_user` e **quem está em mais de 10 lojas** (21/12). O CNPJ do usuário não serve de chave: `user_profiles.document` é sempre CPF e `shops.partner_cpf` está vazio (medido em 21/12). Sem janela no MCP, a escolha é o `MAX` de uma chave texto (exclusivo + último acesso + id invertido). Telefone do `user_profiles`; mais os telefones e o e-mail comercial da loja (`shops`). Até 20/12 era o usuário de menor id |
| **Fim** | a rodada das 9h de 01/01 ainda publica (pega a noite de 31/12); de `TRAVA = 01/01/2027 10:00` em diante o Montar Consultas devolve nada e o fluxo para calado. **Despublicar depois** |

🚨 **PII:** o HTML e o CSV levam nome, e-mail e telefone de loja real (é o pedido). Vai para o SharePoint interno,
como o Radar. `dados-local.json` e `saida-local.html` ficam fora do git.

## A página

Tema escuro ao abrir (regra 7), identidade Cars2You (`tema.css` sem camada, logo extensa e curta inline).
- **Topo:** Canal e Tipo (Todos · Novos cadastros · Base), tema. Os dois filtros valem para a página inteira (o funil só segue o canal).
- **KPIs:** lojistas pontuando (novos, já cadastrados) · pontos distribuídos (média, mediana) · dias de login (lojistas que logaram, dias por lojista) · lances (lojistas com lance, compras).
- **Funil de cadastros** (regra 3b) e **Distribuição de pontos** (lojistas por faixa: 1–5, 6–10, 11–20, 21–50, 51–100, 101+).
- **Pontos por dia** (colunas empilhadas pelas quatro origens, a campanha inteira, dias futuros vazios) e **De onde vêm os pontos**.
  Paleta das origens validada com o `validate_palette.js` da skill dataviz nos dois temas (cadastro coral, login azul, lances âmbar, compras verde).
- **Lojistas:** posição, lojista (razão social, CNPJ), canal, UF, tipo, contato (e-mail, telefone), dias de login, lances, compras, pontos (balão com a conta).
  Ordenável, busca, 100 por vez. **Exportar CSV**: todas as linhas do recorte (filtros e busca). Desde 18/12 (pedido do Thomas), no formato de importação numa ferramenta: `Nome,E-mail,Telefone,Empresa,Cidade,Estado,Acessos,Ofertas,Compras,Tags`, vírgula, UTF-8 **com BOM** (sem ele os acentos abriam trocados, "SÃ£o"; Thomas escolheu o BOM em 18/12, versão `b91fbe1e`). Nome = contato (sem contato, o nome da loja); e-mail e telefone como na tabela; Acessos = dias com login na campanha; Ofertas = lances. **Uma tag por lojista**, nesta ordem: `score_comprador` (comprou), `score_oferta_sem_compra` (lance sem compra), `score_so_acessa` (só acessou), `score_inativo` (sem acesso nos últimos 6 meses — Thomas; como a tabela só tem quem teve atividade na campanha, é o novo cadastro que nunca entrou nem deu lance; a base inativa de fora da campanha **não** entra, Thomas). Antes eram 27 colunas com `;` e BOM para o Excel. O botão tem balão (08/12, pedido do Thomas): para baixar, salvar o HTML no computador e abrir no navegador, porque aberto direto no SharePoint não baixa.
- Glossário com a regra vigente.

## Ciclo

```bash
python coleta_local.py      # as três consultas pela conexão direta (VPN) -> dados-local.json
node _ficticio.js           # coleta FICTÍCIA (sem VPN), semente fixa -> dados-ficticios.json
node _aplica-modelo.js      # tema + logos para dentro do Montar Painel
for f in montar-consultas.js montar-painel.js virar-arquivo.js; do node _enxuga.js $f; done
node prova-local.js         # 97 provas (fictícia; e a real, se houver dados-local.json)
node monta_local.js         # saida-local.html (real se houver, senão a fictícia)
python lista_contatos.py    # contatos-escolha.html: lojas com mais de um usuário, candidatos e a escolha da regra (fora do git)
python build_wf.py          # campanha-audiencia-cars2you.wf.ts e o esqueleto
```

Ver: `previa-radar` (`.claude/launch.json`) em
`http://localhost:8777/automations/n8n-sdk/campanha-audiencia-cars2you/saida-local.html`.

## No n8n (07/12)

Workflow **`mu6glw8kZ0hKi5oB`** "Campanha de Audiência Cars2You", projeto Cars2You (`yAo7DiqDfz6XfXyv`), fuso
America/Sao_Paulo, só guarda execução com erro (as manuais ficam). Criado com o ok do Thomas ("Criar no n8n").

```
De hora em hora, 9h às 18h ─┐
Rodar ──────────────────────┴→ Montar Consultas → MCP Consultas → Montar Painel → Virar Arquivo → Subir no SharePoint
```

- Envio: o esqueleto pelo `create_workflow_from_code`; cada nó Code num `update_workflow` (o Montar Painel, 53 KB, por
  subagente). `python _confere_n8n.py <dump do get_workflow_details>`: **os 3 nós iguais ao local por md5**.
- **Rodada manual 73010** (07/12, 13h33, 6 s, sem erro): 515 lojistas, 799 pts, 217 KB em
  `Campanha de Audiencia Cars2You/campanha-audiencia-cars2you.html` (site N8N, Documentos Compartilhados).
- **Publicado e ativo** (versão `341e1596`; desde 07/12 15h11 a `27fcb3e7`, só Cars2You e Trucks2you; desde 08/12 14h13 a `3f7a1fc4`, com a dica no Exportar CSV; desde 09/12 10h46 a `8f477cbb`, até 31/12 e cabeçalho centralizado; desde 18/12 14h40 a `fb1d7284`, CSV no formato de importação; desde 18/12 15h03 a `b91fbe1e`, CSV com BOM; desde 21/12 11h16 a `3b037d0a`, contato exclusivo do CNPJ), gatilho `0 9-18 * * *`. Depois de 01/01/2027 10:00 o Montar Consultas devolve
  nada e o fluxo para sem publicar: **despublicar em 01/01** (ou depois).
- Mudou o painel? Rode o ciclo, `node _enxuga.js` nos nós, mande só os que mudaram (cada um num `update_workflow`),
  confira com `_confere_n8n.py` e publique. **Feche a aba do workflow no editor antes de enviar.**

## Estado (07/12)

- ✅ Local: consultas, painel e **97 provas** (fictícia e real), tela conferida no navegador.
- ✅ **Coleta real de 07/12 13h25:** 508 lojistas, 785 pts, conferidos por SQL independente. Números em
  [`projetos/campanha-audiencia/indicadores.md`](../../../context/banco-de-dados/projetos/campanha-audiencia/indicadores.md).
  As três consultas levam menos de 1,3 s cada (folga larga para o prazo de ~16 s do MCP), com os pisos de id medidos
  (`AL_ID_PISO`, `OF_ID_PISO`).
- ✅ Contrapropostas: nenhuma entre as ofertas de 07/12; o lance conta sem olhar `counter_proposal`.
- ✅ **No ar desde 07/12 13h33** (run 73010); de hora em hora até 01/01 9h (até 31/12 9h antes de 09/12).
- ✅ **Só Cars2You (7) e Trucks2you (4)** (07/12 à tarde, pedido do Thomas): consultas, glossário e provas trocados (73 provas na fictícia; a coleta real local não rodou, VPN desligada). Montar Consultas e Montar Painel enviados com o ok ("Enviar ao n8n"), os 3 nós iguais por md5, **run manual 73032 ✅** (15h11, 6 s), **publicado (versão `27fcb3e7`)**.
- ✅ **Dica no Exportar CSV** (08/12): Montar Painel enviado com o ok, os 3 nós iguais por md5, **run manual 73305 ✅** (14h13, 7 s, 837 lojistas, 4.729 pts, sem aviso), **publicado (versão `3f7a1fc4`)**.
- ✅ **CSV no formato de importação** (18/12, pedido do Thomas): Montar Painel mudado (tag no `calcula`, exportação nova, glossário), **81 provas** na fictícia (a real não rodou, sem VPN), CSV conferido no navegador clicando no botão (420 linhas, 10 colunas em todas, sem BOM). Enviado com o ok ("Enviar ao n8n") por subagente, os 3 nós iguais por md5 (Montar Painel 53.335 caracteres); **run manual 75309 ✅** (18/12 14h40, 10 s; números em `indicadores.md`), **publicado (versão `fb1d7284`)**. No mesmo dia, **o BOM voltou** (acentos trocados sem ele): 81 provas, conferido no navegador (EF BB BF no começo), enviado com o ok por subagente, 3 nós iguais por md5 (53.365), **run manual 75316 ✅**, **publicado (versão `b91fbe1e`)**.
- ❓ Abrir o arquivo no SharePoint e mandar o link a quem vai usar (daqui o acesso cai no Conditional Access).
- ✅ **Até o fim do ano e cabeçalho centralizado** (09/12, pedido do Thomas): `FIM = 2027-01-01 00:00` (25 dias), `TRAVA = 01/01 10:00`, glossário e provas trocados; cabeçalho da tabela de lojistas centralizado (os números das células seguem à direita). **75 provas** na fictícia (a real não rodou, sem VPN), tela conferida na prévia. Enviados ao n8n com o ok ("Enviar ao n8n"): Montar Consultas por mim, Montar Painel por subagente (conferido igual ao local, 53.401 caracteres); **run manual 73451 ✅** (09/12 10h46, 9 s, 978 lojistas, 7.439 pts; o HTML saiu com 25 dias e o cabeçalho centralizado), **publicado (versão `8f477cbb`)**.
- 🟡 **Contato pelo exclusivo do CNPJ** (21/12, pedido do Thomas): regra nova no Montar Consultas (acima), glossário trocado, **120 provas** (fictícia e real). Coleta real de 21/12 11h: a consulta de lojas passou de ~1 s para **6,6 s** (folga para o prazo de ~16 s do MCP). Lista para o Thomas escolher: `python lista_contatos.py` → `contatos-escolha.html` (95 lojas, 212 candidatos; confere que a escolha calculada é a mesma da consulta). Enviado com o ok ("Enviar ao n8n"): Montar Consultas por mim, Montar Painel por subagente, os 3 nós iguais por md5 (7.240 / 53.488 / 1.547); **run manual 75766 ✅** (21/12 11h16, 8 s, HTML de 555 KB), **publicado (versão `3b037d0a`)**.
