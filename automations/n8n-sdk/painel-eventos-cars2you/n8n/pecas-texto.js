const ICONE = $('Peças do Tema').first().json.ICONE;
const GLOSSARIO_TXT = [
['Evento no painel', 'Evento que alveja algum dos canais {canais}, que já abriu as ofertas e termina a partir de {dias} dias atrás: os ativos e os encerrados recentes. Agendado, com as ofertas ainda fechadas, não entra.'],
['Filtros', 'Na aba lateral. Whitelabel, comitente, categoria, mês de referência, evento e as datas de início e de fim do evento. Whitelabel e as datas, com a situação do topo, escolhem os eventos; comitente e categoria recortam os veículos; evento mostra os veículos do evento escolhido. Categoria: Leves (motos inclusive), Pesados, Equipamentos ou Não informada, a do cadastro do veículo; os lojistas não a seguem.'],
['Comitente', 'A loja que anuncia o veículo no evento — o banco, a locadora ou a frota que está vendendo.'],
['Responsável', 'O consultor comercial dono da loja na carteira comercial, pelo CNPJ. Recorta as lojas: acessos, ofertas e vendas de quem é da carteira dele. Os veículos não têm responsável, então os cartões e as barras de veículos ativos não mudam com ele. Não distribuído: loja fora da carteira.'],
['Data', 'De e Até escolhem os dias dos dois gráficos e da tabela de veículos. Os cartões mostram os eventos ativos no dia do Até — hoje, sem filtro.'],
['Eventos ativos', 'Eventos abertos no dia: do dia do início das ofertas ao dia do fim. Embaixo, os veículos distintos desses eventos e os comitentes deles.'],
['Status nos cartões', 'De cada veículo dos eventos ativos no dia, vale a negociação no evento mais recente. Os status formam um funil: Com oferta conta todo veículo que recebeu lance até o dia, inclusive os que depois atingiram o VMV, venderam ou foram removidos; VMV atingido conta os que alcançaram o VMV e os vendidos; Vendidos cabe em VMV atingido, que cabe em Com oferta. Removidos fica à parte. O mesmo carro num feirão que fecha e noutro que abre no mesmo dia conta uma vez. O percentual é sobre os veículos dos eventos ativos. Num dia passado, lances e vendas contam só até aquele dia — Com oferta e Vendidos são os do gráfico no mesmo dia —, mas removido e a fase (aberto, em análise, encerrado) são os de hoje: o banco não guarda o status de cada dia.'],
['Indicador e Todos/Novos', 'Os botões no topo da página. Indicador: com acesso, com oferta ou vendidos. Veículos: todos ou só os novos do dia. Valem juntos para a rosca dos cartões, o termômetro da lista de eventos e o gráfico de veículos ativos por dia — os três mostram a mesma conta: dos veículos ativos no dia (com Novos, dos que estrearam no dia), quantos já tiveram o anúncio aberto, receberam lance ou foram vendidos no evento, do começo dele até aquele dia.'],
['Cartões por comitente', 'Logo abaixo dos números do dia, três por linha, um cartão por comitente com evento ativo no dia. À esquerda, sob o nome do indicador, dois gráficos do indicador do topo para os veículos do comitente: a rosca, com o percentual do dia no centro, e a linha dos últimos 7 dias, um ponto por dia (preenchimento transparente embaixo, o ponto de hoje marcado, o valor de cada dia no balão), com a linha de referência tracejada na meta — a mesma do título do cartão e do traço da rosca. Embaixo deles, na mesma linha, quantos de quantos e a diferença em pontos percentuais (p.p.) para o dia anterior, com a seta e sem cor. À direita, os status: veículos dos eventos ativos, com oferta, VMV atingido, vendidos e removidos. A base da rosca são os veículos ativos no dia. A luz do cartão, no canto, e a cor dos dois gráficos olham para a META: verdes com o indicador do dia na meta ou acima, vermelhas abaixo; sem meta (Com acesso, ou comitente fora da planilha), azul. A mesma cor vale para cada linha da lista de eventos. Clicar num cartão filtra o painel inteiro por aquele comitente; clicar de novo tira o filtro. Os cartões seguem os outros filtros (canal, evento, responsável, data), mas não o de comitente: o escolhido fica marcado e os demais, apagados.'],
['Lista de eventos', 'Abaixo dos cartões, uma linha por evento ativo no dia: os mesmos status e o termômetro do indicador do topo, com a diferença em p.p. para o dia anterior; a linha acende verde quando o indicador subiu e vermelha quando caiu, e o termômetro ganha a mesma cor, como os cartões. Clicar numa linha filtra pelo evento; clicar de novo tira. Ela segue o comitente escolhido: com um cartão marcado, só os eventos dele. Nasce fechada; abre ao escolher um comitente ou ao clicar no título.'],
['Com oferta', 'Recebeu lance de alguma loja até o dia, ou foi vendido — em qualquer status: inclui os que atingiram o VMV, os vendidos e os removidos que tinham lance. Hoje, é o mesmo número do gráfico com o indicador Com oferta. Abertos: ainda recebendo lance. Em análise: a decisão está com o comprador ou com o vendedor. Encerrados: o resto (rejeitados, vendidos, removidos, fechados).'],
['VMV atingido', 'O maior lance alcançou o valor mínimo de venda (VMV), ou o veículo foi vendido — em qualquer status. Abertos, em análise e encerrados como em Com oferta.'],
['Vendidos', 'Aguardando pagamento, aguardando confirmação de pagamento ou vendido. O valor é a soma das ofertas vencedoras.'],
['Removidos', 'Tirados do evento sem chegar à venda: cancelados ou suspensos. Os que tinham lance contam também em Com oferta.'],
['Meta', 'Do % vendidos (a meta do % com oferta não aparece por enquanto), por whitelabel, comitente e categoria — só Leves (motos inclusive) e Pesados; Equipamentos e Não informada não têm meta —, da planilha de metas no SharePoint, que tem uma aba por mês (2026-11) com a meta mensal. O veículo leva a meta do whitelabel do evento dele; evento de mais de um whitelabel leva a média das metas deles. Vale a meta do mês de referência: no Mensal, a aba de cada mês; no Diário, a meta mensal do mês de cada dia. A meta de um recorte é a média das metas dos veículos dele. Com acesso e com oferta não mostram meta.'],
['Veículos ativos por dia', 'Veículos distintos com negociação num evento aberto no dia. A barra separa os que já estavam em evento dos novos do dia.'],
['Novo', 'Veículo que estreou no dia: o dia de início das ofertas do primeiro evento da vida dele, em qualquer canal. O carro que volta num feirão seguinte não é novo de novo. Na tabela, a data da estreia fica embaixo do veículo.'],
['% com acesso, com oferta, vendidos', 'A linha do gráfico, escolhida nos botões do indicador, no topo da página: dos veículos ativos no dia, quantos já tiveram o anúncio aberto por alguma loja, receberam lance ou foram vendidos (pela data da oferta vencedora) no evento, do começo dele até aquele dia — a negociação do evento mais recente ativo no dia, a mesma dos cartões. Vendido conta como com oferta. No dia de hoje, com oferta e vendidos fecham com os cartões. Com Novos, a conta é só dos novos do dia.'],
['Lojistas por dia', 'Lojas distintas por dia, com o número de cada dia no ponto. Acessaram: abriram algum anúncio dos eventos filtrados. Ofertaram: deram lance. Compraram: têm a oferta vencedora de uma venda, no dia dela. Embaixo, as lojas distintas do período inteiro.'],
['Acessos (tabela)', 'Lojas distintas que abriram o anúncio do veículo no período. Uma loja que abriu dez vezes conta uma.'],
['Ofertas', 'Lances nas negociações do veículo no período e, embaixo, quantas lojas deram lance.'],
['Maior oferta', 'O maior lance do veículo nas negociações do período.'],
['% FIPE e % VMV', 'A maior oferta dividida pela FIPE do anúncio e pelo valor mínimo de venda (VMV) que o comitente aceita. 100% ou mais no VMV = VMV atingido.'],
['Evento e resultado', 'Na tabela, o evento mais recente do veículo no período e o status da negociação nele. Quando vendeu, a loja compradora e o valor.'],
['Farol', 'A bolinha antes do veículo. Vermelho: sem oferta. Amarelo: há oferta, mas nenhuma chegou ao VMV (ou o VMV não foi informado). Verde: alguma oferta alcançou o VMV.'],
['Link do anúncio', 'Abre o anúncio mais recente do veículo — na vitrine do C6 quando o evento é só dos canais do C6, no cars2you.com.br nos demais.'],
['Visão Mensal', 'O painel mostra os últimos 12 meses: o mês corrente, até hoje, e os 11 anteriores. Os cartões com os status do sistema, os cartões por comitente, a tabela de eventos do mês, os dois gráficos (em meses ou nos dias do mês de referência) e a tabela de veículos do mês. A visão diária ficou escondida em 24/11.'],
['Evento no mensal', 'O mesmo recorte de canais, ativo em algum dia do mês, aberto ou já finalizado. Evento com mais de {dias_max} dias de ofertas fica fora: é depósito de anúncios, não evento. Os testes ficam fora: loja com "teste" no nome, como comitente ou lojista, e evento com "teste", "treinamento" ou "demonstração" no nome, ou só com veículos de comitente de teste.'],
['Situação do evento', 'Os botões Eventos, no canto do topo: Ativos, Finalizados ou Todos (o painel abre nele). Finalizado: o sistema encerrou o evento e o horário de fim já passou — as duas coisas. Ativo: o resto (aberto, em prorrogação ou ainda não encerrado). Com Ativos, cada veículo conta se o evento mais recente dele no mês ainda está ativo, e a meta dos cartões passa a ser a meta do evento. Num mês fechado não há evento ativo.'],
['Início e fim do evento', 'Dois filtros de data no Mensal, cada um com De e Até: o dia em que o evento abriu as ofertas e o dia em que termina. Escolhem os eventos; o veículo conta pelo evento mais recente dele no mês.'],
['Veículo no mês', 'Veículo distinto com negociação num evento ativo no mês. Novo no mês: estreou no mês. O status é o da negociação no evento mais recente dele no mês — o dono dele no mês —; nos meses fechados, é o desfecho. Se essa negociação foi removida (suspensa ou cancelada), o veículo sai do mês. O comitente é o dessa negociação. Com um evento escolhido, contam os veículos do evento, cada um pela negociação dele no evento.'],
['Status no mês', 'Os status do sistema, da negociação mais recente de cada veículo no mês. Os cinco grupos não se cruzam e somam os veículos do mês. Ativos: negociação ativa, ainda recebendo lance. Em análise: a oferta está na mesa, com o comprador ou com o vendedor. Vendidos: aguardando pagamento, aguardando confirmação de pagamento ou vendido. Não vendidos: o evento passou e não vendeu — sem ofertas, vendedor ou comprador rejeitou, ou a venda foi cancelada depois de fechada. Os removidos (suspensos ou cancelados) não entram no Mensal: não contam nos veículos, nos percentuais, nos gráficos, nos lojistas, nas tabelas nem nas metas.'],
['Valor vendido', 'No mensal, cartão próprio ao lado dos Vendidos: a soma das ofertas vencedoras dos veículos vendidos no mês. Embaixo, a variação em % e a diferença em reais contra o mês anterior.'],
['% no mês', 'Dos veículos ativos no mês, quantos já tiveram o anúncio aberto, receberam lance ou foram vendidos no evento — a negociação do evento mais recente dele no mês, como nos cartões. Vendidos é o mesmo número do cartão do mês.'],
['Cartões por comitente no mês', 'Como no diário, para o mês escolhido no filtro Mês: a rosca é o indicador no mês, a área mostra os 12 meses até ele e a diferença em p.p. é contra o mês anterior. À direita, os veículos e os status do sistema; a quantidade do indicador fica embaixo da rosca ("44 de 1.800").'],
['Lojistas por mês', 'Lojas distintas que abriram anúncio, deram lance ou compraram nos eventos do recorte — no mês, ou em cada dia do mês de referência. Uma loja ativa no mês inteiro conta uma vez. Seguem canal, evento, situação, datas e comitente (pelos eventos do comitente); não seguem a categoria. Embaixo, os números do mês escolhido.'],
['Tabela de eventos do mês', 'Abaixo dos cartões por comitente, uma linha por evento ativo em algum dia do mês de referência: o fim do evento, os veículos e os status do sistema, o termômetro do indicador do topo com a meta do mês, e a meta do evento — verde quando o evento já está nela ou acima, vermelha abaixo; no finalizado, traço. Clicar no título de uma coluna ordena por ela; de novo, inverte. Clicar numa linha filtra pelo evento; clicar de novo solta.'],
['Meta do evento', 'O % que os eventos ativos precisam atingir para o mês fechar na meta, considerando o volume do mês e o que os eventos finalizados já fizeram: (meta do mês × veículos do mês − realizado nos finalizados) ÷ veículos dos eventos ativos, entre 0% e 100% — 0% quando a meta do mês já está garantida, 100% com aviso quando não dá mais para chegar. É calculada por whitelabel, comitente e categoria, com cada veículo pelo evento mais recente dele no mês; a de um evento, de um comitente ou dos cartões é a média dos grupos dos veículos ativos deles. Os filtros não a mudam. Conta só os veículos que já estão em eventos do mês: um evento que abre depois muda a meta dos ativos. Aparece na tabela de eventos e, com Ativos, nos cartões. Só com o indicador Vendidos.'],
['Faltam', 'Quantos veículos ainda precisam ser vendidos para chegar à meta: meta × veículos − realizado, arredondado para cima. Nos cartões, ao lado da meta que eles mostram; na tabela de eventos, contra a meta do evento. Num mês fechado, faltaram.'],
['Dias do mês', 'Os botões 12 meses e Dias do mês nos dois gráficos do Mensal: os dias do mês de referência (até hoje no mês corrente), com os mesmos filtros. Veículo ativo no dia e o percentual acumulado no evento até o dia, como no Diário. Os lojistas são os dos eventos do mês: quem abriu no dia o anúncio de um evento que fechou no mês anterior conta no Diário e não aqui.'],
['Tabela de veículos do mês', 'No fim da página, um veículo por linha, como a tabela de veículos do Diário, com os mesmos filtros do painel: sem evento escolhido, cada veículo vem pelo evento mais recente dele no mês; com um evento, os veículos dele, cada um pela negociação naquele evento. Os doze meses têm a tabela. Acessos, ofertas, maior oferta e resultado são os do evento da linha. Exportar CSV baixa as linhas da tabela — todas, com a busca e na ordem escolhida — num arquivo que abre no Excel.'],
['Aba Clientes', 'Os lojistas dos canais {canais} no mês de referência: os novos cadastros, os reativados e o que fizeram nos eventos do painel, com os mesmos filtros da aba Eventos (a gaveta e Ativos, Finalizados ou Todos). Lojas com "teste" no nome ficam fora. A categoria não recorta lojistas: a loja age no evento, não na categoria do veículo (as ofertas por anúncio contam os veículos da categoria e todos os lances). O registro de acessos começa em 31/08/2025 e não tem os dias de 06/02 a 11/03/2026: nos primeiros meses e perto desse buraco, reativados e novos de acesso podem sair a mais.'],
['Novo cadastro', 'Loja cadastrada no mês de referência, pelo canal do cadastro. O Whitelabel da gaveta recorta também o canal da loja.'],
['Reativado', 'Loja cadastrada antes do mês que acessou a plataforma no mês e não tinha acessado nos 6 meses anteriores (qualquer acesso, de qualquer canal). O registro de acessos começa em 31/08/2025 e não tem os dias de 06/02 a 11/03/2026: nos primeiros meses e nos que olham para esse buraco, a reativação pode sair a mais.'],
['Acessaram, ofertaram, compraram', 'Na aba Clientes: abriram anúncio, deram lance ou têm a oferta vencedora de uma venda nos eventos do mês que passam nos filtros — a regra dos Lojistas por mês. Comitente recorta pelo anúncio: a loja conta para o comitente cujo anúncio abriu. A categoria não recorta lojistas.'],
['Indicador e Clientes', 'Os botões da aba Clientes. Indicador: acessaram, ofertaram ou compraram, em volume de lojistas, nos cartões por comitente. Clientes: todos os lojistas, só os novos cadastros ou só os reativados do mês; vale para os cartões por comitente, as regiões, os acessos por dia e por hora e os novos vs recorrentes.'],
['Cartões por comitente (Clientes)', 'Um por comitente com lojista no mês, do maior para o menor no indicador. A rosca mostra quantos lojistas acessaram (ou ofertaram, ou compraram) nos anúncios do comitente, e o arco é a parte dele no total do painel no mês; a linha, o mesmo volume nos 12 meses; embaixo, a diferença em lojistas contra o mês anterior. À direita, acessaram, ofertaram, compraram e, deles, quantos são novos e reativados. Uma loja conta em todo comitente cujo anúncio abriu: os cartões não somam o total. Clicar filtra a aba pelo comitente.'],
['Funil de ativação', 'Os novos cadastros do mês, etapa por etapa: cadastrados, aprovados (a situação de loja operante), abriram anúncio, deram lance e compraram nos eventos do mês. À direita, o percentual sobre os cadastrados; entre as faixas, a passagem de uma etapa para a seguinte.'],
['Novos e reativados por região', 'Os novos cadastros e os reativados do mês pela UF do endereço do cadastro da loja. Uma barra por região, um pedaço por UF; o balão separa novos e reativados e diz quantos acessaram, ofertaram e compraram. Sem UF válida no cadastro: Não identificada.'],
['Acessos únicos por dia e por hora', 'Lojas distintas que abriram anúncio nos eventos do recorte em cada dia do mês, e em cada hora do dia ao longo do mês (hora de Brasília). A linha é o total de lojistas, no eixo da direita; as barras, os novos cadastros e os reativados do mês entre eles. Clicar num dia do gráfico por dia mostra nas horas só aquele dia; clicar de novo volta ao mês inteiro.'],
['Velocidade de ativação', 'Os novos cadastros de cada um dos 12 meses e em que faixa de dias, contada do cadastro, a loja abriu o primeiro anúncio, deu o primeiro lance e fez a primeira compra — em qualquer evento, não só nos do painel. As faixas são exclusivas. Asterisco: a coorte ainda não completou a faixa, o número só pode subir. Não muda com comitente, evento, datas nem situação.'],
['Média de ofertas por anúncio', 'Por mês, os veículos dos eventos do recorte (os do Mensal, cada um uma vez no mês), os vendidos e os lances por veículo: todos os lances dados no mês nos eventos do recorte, divididos pelos veículos.'],
['Lojistas por consultor', 'Na aba Clientes, os lojistas de cada consultor da carteira comercial (a planilha da área comercial no SharePoint, pelo CNPJ da loja) que abriram anúncio, deram lance e compraram nos eventos do mês, com os mesmos filtros e o botão Clientes. Fora da carteira: loja sem consultor. Clicar num consultor (ou escolher Consultor na gaveta) recorta a rosca da carteira, os três gráficos de novos vs recorrentes e o ranking de lojistas; clicar de novo solta.'],
['Carteira com acesso', 'O % das lojas da carteira (do consultor escolhido, ou de todas) que abriram anúncio nos eventos do recorte no mês de referência. O total é toda loja da carteira nos canais do painel, com ou sem ação nos 12 meses (o Whitelabel da gaveta recorta o canal da loja). Não segue o botão Clientes. Fora da carteira não tem total: a rosca mostra um traço.'],
['Ranking de lojistas', 'Na aba Clientes, cada loja que abriu anúncio, deu lance ou comprou nos eventos do mês de referência, com os filtros da aba, o botão Clientes e o consultor escolhido. A posição (#) é pelo valor comprado, depois compras, lances e dias com acesso. Clique no título de uma coluna para ordenar por ela; clique de novo para inverter. Cliente: novo cadastro ou reativado no mês (traço para as demais). Dias com acesso: dias do mês em que a loja abriu algum anúncio. Lances, compras e valor comprado: nos eventos do recorte.'],
['Novos vs recorrentes', 'Por mês, os lojistas que abriram anúncio, deram lance e compraram, separados em novos (a primeira vez na vida foi naquele mês) e recorrentes (já tinham feito antes). É outro "novo" que o do novo cadastro. O primeiro anúncio aberto só enxerga a partir de 31/08/2025.']
];
const TEXTO_AVISO = {
evento_fim_antes: 'evento(s) com fim antes do início das ofertas',
veiculo_sem_estreia: 'veículo(s) sem data de estreia — nunca contam como novos',
neg_sem_evento: 'negociação(ões) fora dos eventos do recorte',
neg_sem_veiculo: 'negociação(ões) sem o veículo na consulta de veículos',
neg_sem_comitente: 'negociação(ões) de comitente fora da lista de comitentes',
oferta_sem_neg: 'oferta(s) de negociação fora do recorte',
oferta_sem_loja: 'oferta(s) de loja fora da tabela de lojas',
acesso_sem_neg: 'acesso(s) de negociação fora do recorte',
acesso_sem_loja: 'acesso(s) de loja fora da tabela de lojas',
venda_sem_neg: 'venda(s) de negociação fora do recorte',
venda_sem_loja: 'venda(s) de loja fora da tabela de lojas',
venda_sem_loja_compradora: 'venda(s) com a oferta vencedora sem loja — contam como venda do veículo, fora dos lojistas que compraram',
venda_fora_da_janela: 'venda(s) com a oferta vencedora fora dos 31 dias — não entram nos gráficos',
login_sem_loja: 'loja(s) com acesso ao canal fora da tabela de lojas',
mes_comitente_fora: 'linha(s) do mensal com comitente fora da lista de comitentes dos 12 meses',
mes_sem_canal: 'evento(s) do mensal sem canal — não aparecem com filtro de canal',
mes_ev_fora: 'linha(s) do mensal de evento fora da lista de eventos dos 12 meses',
metas_sem_canal: 'aba(s) da planilha de metas sem a coluna Whitelabel — a meta vale para todos os canais',
veiculo_sem_categoria: 'veículo(s) com categoria fora da lista — contam como Não informada',
mes_sem_categoria: 'linha(s) do mensal com categoria fora da lista — contam como Não informada',
mes_status_fora: 'veículo(s)-mês do mensal com status fora do domínio conhecido — contam em Não vendidos, como "outros"',
mes_par_sem_veiculo: 'veículo(s) da tabela do mensal fora da consulta de veículos — ficam fora da tabela',
mes_par_difere: 'evento(s)-mês com a tabela de veículos do mensal diferente do cartão (as consultas rodam em momentos diferentes)',
cli_loja_repetida: 'loja(s) repetida(s) na consulta de lojas da aba Clientes — vale a primeira'
};
function calculaCli(D, F) {
F = F || {};
const M = D.mes;
const C = M.cli;
const N = M.meses.length;
const vazio = (x) => x === undefined || x === null || x === '';
const ref = vazio(F.mes) ? N - 1 : Number(F.mes);
const comit = vazio(F.comit) ? -1 : Number(F.comit);
const ev = vazio(F.ev) ? -1 : Number(F.ev);
const wl = vazio(F.wl) ? 0 : Number(F.wl);
const grupo = vazio(F.grupo) ? 'todos' : String(F.grupo);
const resp = vazio(F.resp) ? '' : String(F.resp);
const diaSel = vazio(F.dia) ? -1 : Number(F.dia);
const E = M.eventos;
const DIA = 86400000;
const U0 = Date.UTC(Number(C.dia0.slice(0, 4)), Number(C.dia0.slice(5, 7)) - 1, Number(C.dia0.slice(8, 10)));
const diaDe = (a, mm, d) => Math.round((Date.UTC(a, mm - 1, d) - U0) / DIA);
const INI = M.meses.map((r) => diaDe(Number(r.slice(0, 4)), Number(r.slice(5, 7)), 1));
const ult = M.meses[N - 1];
INI.push(diaDe(Number(ult.slice(0, 4)), Number(ult.slice(5, 7)) + 1, 1));
const HOJE = diaDe(Number(D.agora.slice(0, 4)), Number(D.agora.slice(5, 7)), Number(D.agora.slice(8, 10)));
const mesDoDia = (d) => {
if (d === null || d < INI[0]) return -1;
for (let m = 0; m < N; m++) if (d < INI[m + 1]) return m;
return N;
};
const base = Number(C.base);
const desloc = (Number(M.meses[0].slice(0, 4)) * 12 + Number(M.meses[0].slice(5, 7))) - (Math.floor(base / 100) * 12 + base % 100);
if (!M._cli) {
const NL = C.lojas.length;
const L = { wl: [], cad: [], sit: [], uf: [], novoM: [], reat: [], faM: [], foM: [], fcM: [], resp: [], pnl: [] };
const b = (x) => (x === '' || x === undefined ? null : parseInt(x, 36));
for (let l = 0; l < NL; l++) {
const q = String(C.lojas[l] || '').split('.');
if (q.length < 8) {
L.wl.push(0); L.cad.push(null); L.sit.push(0); L.uf.push(''); L.novoM.push(-9); L.reat.push(0);
L.faM.push(-9); L.foM.push(-9); L.fcM.push(-9); L.resp.push(-1); L.pnl.push(false);
continue;
}
const w = Number(q[0]) || 0;
const cad = b(q[1]);
const am = b(q[4]) || 0;
const doPainel = M.wls.indexOf(w) >= 0;
const cadM = cad === null ? -1 : mesDoDia(cad);
let reat = 0;
for (let m = 0; m < N; m++) {
const k = m + desloc;
const voltou = ((am >>> k) & 1) === 1 && ((am >>> (k - 6)) & 63) === 0;
if (doPainel && voltou && (cad === null || cad < INI[m])) reat |= 1 << m;
}
L.wl.push(w); L.cad.push(cad); L.sit.push(Number(q[2]) || 0); L.uf.push(q[3] || '');
L.novoM.push(doPainel && cadM >= 0 && cadM < N ? cadM : -9);
L.reat.push(reat);
L.resp.push(q[8] === undefined || q[8] === '' ? -1 : Number(q[8]));
L.pnl.push(doPainel);
[['faM', 5], ['foM', 6], ['fcM', 7]].forEach((p) => { const d = b(q[p[1]]); L[p[0]].push(d === null ? -9 : mesDoDia(d)); });
}
const loj = M.lojd.map((lst) => lst.map((x) => {
const a = [];
const hh = [];
String(x[2]).split(',').forEach((t) => {
if (!t) return;
const q = t.split('.');
a.push(parseInt(q[0], 36), parseInt(q[1] || '0', 36), hh.length);
String(q[2] || '').split('-').forEach((h) => { if (h) hh.push(parseInt(h, 36)); });
for (let j = 3; j < 8; j++) a.push(parseInt(q[j] || '0', 36));
});
return [x[0], x[1], a, hh];
}));
M._cli = { L: L, loj: loj };
}
const L = M._cli.L;
const LOJ = M._cli.loj;
const evBase = E.map((e) => evPassaF(e, F));
const evOk = E.map((e, i) => evBase[i] && (ev < 0 || i === ev));
const wlOk = (l) => !wl || L.wl[l] === wl;
const ehNovo = (l, m) => L.novoM[l] === m && wlOk(l);
const ehReat = (l, m) => ((L.reat[l] >>> m) & 1) === 1 && wlOk(l);
const noGrupo = (l, m) => grupo === 'todos' || (grupo === 'novos' ? ehNovo(l, m) : ehReat(l, m));
const respOk = (l) => resp === '' || (resp === 'nd' ? L.resp[l] < 0 : L.resp[l] === Number(resp));
const junta = (m, pega) => {
const u = {};
LOJ[m].forEach((x) => {
if (!evOk[x[0]] || !pega(x[1])) return;
const a = x[2];
const hh = x[3];
for (let j = 0; j < a.length; j += 8) {
const o = u[a[j]] || (u[a[j]] = [0, null, 0, 0, 0, 0, 0]);
const mac = a[j + 1];
if (mac) {
if (!o[1]) { o[1] = []; for (let d = 0; d < 31; d++) o[1].push(0); }
let k = a[j + 2];
for (let d = 0; d < 31; d++) if (((mac >>> d) & 1) === 1) o[1][d] |= hh[k++] || 0;
}
o[0] |= mac; o[2] |= a[j + 3]; o[3] |= a[j + 4];
o[4] += a[j + 5]; o[5] += a[j + 6]; o[6] += a[j + 7];
}
});
return u;
};
const conta = (u, m, comGrupo, pega) => {
const r = { ac: 0, of: 0, co: 0, lances: 0, compras: 0, valor: 0, nov: 0, rea: 0, ac1: 0, of1: 0, co1: 0 };
Object.keys(u).forEach((k) => {
const l = Number(k);
if (comGrupo && !noGrupo(l, m)) return;
if (pega && !pega(l)) return;
const o = u[k];
if (o[0]) { r.ac++; if (ehNovo(l, m)) r.nov++; if (ehReat(l, m)) r.rea++; if (L.faM[l] === m) r.ac1++; }
if (o[2]) { r.of++; if (L.foM[l] === m) r.of1++; }
if (o[3]) { r.co++; if (L.fcM[l] === m) r.co1++; }
r.lances += o[4]; r.compras += o[5]; r.valor += o[6];
});
return r;
};
const doComit = (c) => comit < 0 || c === comit;
const UNI = [];
const meses = [];
const total = [];
const mesesR = [];
const Rm = calculaMes(D, F);
for (let m = 0; m < N; m++) {
const u = junta(m, doComit);
UNI.push(u);
const r = conta(u, m, true);
const todos = conta(u, m, false);
r.lances_todos = todos.lances;
r.veiculos = Rm.meses[m].veiculos;
r.vendidos = Rm.meses[m].vendidos;
meses.push(r);
mesesR.push(resp === '' ? r : conta(u, m, true, respOk));
total.push(comit < 0 ? r : conta(junta(m, () => true), m, true));
}
const u = UNI[ref];
const tem = (l, i) => !!(u[l] && u[l][i]);
const kpi = { novos: 0, aprovados: 0, n_ac: 0, n_of: 0, n_co: 0, reat: 0, r_ac: 0, r_of: 0, r_co: 0,
nr_of: 0, nr_co: 0, nr_lances: 0, nr_compras: 0, nr_valor: 0 };
const REGIAO = { SP: 'Sudeste', MG: 'Sudeste', RJ: 'Sudeste', ES: 'Sudeste', PR: 'Sul', SC: 'Sul', RS: 'Sul',
BA: 'Nordeste', PE: 'Nordeste', CE: 'Nordeste', MA: 'Nordeste', PB: 'Nordeste', RN: 'Nordeste', AL: 'Nordeste', PI: 'Nordeste', SE: 'Nordeste',
GO: 'Centro-Oeste', MT: 'Centro-Oeste', MS: 'Centro-Oeste', DF: 'Centro-Oeste',
PA: 'Norte', AM: 'Norte', TO: 'Norte', RO: 'Norte', AP: 'Norte', AC: 'Norte', RR: 'Norte' };
const reg = {};
for (let l = 0; l < L.wl.length; l++) {
const nv = ehNovo(l, ref);
const rt = ehReat(l, ref);
if (!nv && !rt) continue;
const ac = tem(l, 0);
const of = tem(l, 2);
const co = tem(l, 3);
if (nv) {
kpi.novos++; if (L.sit[l] === 3) kpi.aprovados++;
if (ac) kpi.n_ac++; if (of) kpi.n_of++; if (co) kpi.n_co++;
} else {
kpi.reat++;
if (ac) kpi.r_ac++; if (of) kpi.r_of++; if (co) kpi.r_co++;
}
if (of) kpi.nr_of++;
if (co) kpi.nr_co++;
if (u[l]) { kpi.nr_lances += u[l][4]; kpi.nr_compras += u[l][5]; kpi.nr_valor += u[l][6]; }
if ((grupo === 'novos' && !nv) || (grupo === 'reat' && !rt)) continue;
const uf = L.uf[l] || '';
const rg = REGIAO[uf] || 'Não identificada';
const g = reg[rg] || (reg[rg] = { reg: rg, t: 0, ufs: {} });
const x = g.ufs[uf || '—'] || (g.ufs[uf || '—'] = { uf: uf || '—', n: 0, r: 0, ac: 0, of: 0, co: 0 });
g.t++;
if (nv) x.n++; else x.r++;
if (ac) x.ac++; if (of) x.of++; if (co) x.co++;
}
const regioes = Object.keys(reg).map((k) => {
const g = reg[k];
return { reg: g.reg, t: g.t, ufs: Object.keys(g.ufs).map((q) => g.ufs[q]).sort((a, b) => (b.n + b.r) - (a.n + a.r) || (a.uf < b.uf ? -1 : 1)) };
}).sort((a, b) => (a.reg === 'Não identificada') - (b.reg === 'Não identificada') || b.t - a.t);
const funil = [['Cadastrados', kpi.novos], ['Aprovados', kpi.aprovados], ['Acessaram', kpi.n_ac], ['Ofertaram', kpi.n_of], ['Compraram', kpi.n_co]];
const nDias = Number(String(M.ult[ref] || '').slice(8, 10)) || 0;
const dias = [];
for (let k = 0; k < nDias; k++) dias.push({ k: k, tot: 0, nov: 0, rea: 0 });
const horas = [];
for (let h = 0; h < 24; h++) horas.push({ h: h, tot: 0, nov: 0, rea: 0 });
Object.keys(u).forEach((k) => {
const l = Number(k);
const o = u[k];
if (!o[0]) return;
const nv = ehNovo(l, ref) && grupo !== 'reat';
const rt = ehReat(l, ref) && grupo !== 'novos';
for (let d = 0; d < nDias; d++) {
if (((o[0] >>> d) & 1) === 0) continue;
dias[d].tot++; if (nv) dias[d].nov++; if (rt) dias[d].rea++;
}
let hm = 0;
if (diaSel >= 0) hm = o[1] ? o[1][diaSel] : 0;
else if (o[1]) o[1].forEach((x) => { hm |= x; });
for (let h = 0; h < 24; h++) {
if (((hm >>> h) & 1) === 0) continue;
horas[h].tot++; if (nv) horas[h].nov++; if (rt) horas[h].rea++;
}
});
const porC = {};
for (let m = 0; m <= ref; m++) {
const linhasC = {};
LOJ[m].forEach((x) => { if (x[1] >= 0 && evOk[x[0]]) (linhasC[x[1]] = linhasC[x[1]] || []).push(x); });
Object.keys(linhasC).forEach((c) => {
const uc = {};
linhasC[c].forEach((x) => {
const a = x[2];
for (let j = 0; j < a.length; j += 8) {
const o = uc[a[j]] || (uc[a[j]] = [0, null, 0, 0, 0, 0, 0]);
o[0] |= a[j + 1]; o[2] |= a[j + 3]; o[3] |= a[j + 4]; o[6] += a[j + 7];
}
});
(porC[c] = porC[c] || [])[m] = conta(uc, m, true);
});
}
const porComit = Object.keys(porC).map(Number).filter((c) => {
const r = porC[c][ref];
return r && (r.ac || r.of || r.co);
}).map((c) => {
let eventos = 0;
E.forEach((e, i) => { if (evOk[i] && e[3] <= ref && e[4] >= ref && e[6].indexOf(c) >= 0) eventos++; });
const hist = [];
for (let j = 11; j >= 0; j--) {
const m = ref - j;
hist.push(m < 0 ? null : Object.assign({ m: m }, porC[c][m] || conta({}, m, true)));
}
return Object.assign({ comit: c, eventos: eventos, hist: hist }, porC[c][ref]);
});
const LIM = [30, 60, 90, 180];
const coorte = M.meses.map((r, m) => ({ m: m, cad: 0, f: [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]],
inc: LIM.map((x) => HOJE - (Math.min(INI[m + 1], HOJE + 1) - 1) < x) }));
for (let l = 0; l < L.wl.length; l++) {
const m = L.novoM[l];
if (m < 0 || m >= N || !wlOk(l)) continue;
const g = coorte[m];
g.cad++;
const q = String(C.lojas[l]).split('.');
[5, 6, 7].forEach((p, i) => {
if (q[p] === '' || q[p] === undefined) return;
const dd = parseInt(q[p], 36) - L.cad[l];
const fx = dd <= 30 ? 0 : dd <= 60 ? 1 : dd <= 90 ? 2 : dd <= 180 ? 3 : -1;
if (fx >= 0) g.f[i][fx]++;
});
}
const NC = (D.consultores || []).length;
const consult = [];
for (let i = 0; i <= NC; i++) consult.push({ r: i < NC ? i : -1, ac: 0, of: 0, co: 0, cart: 0, cart_ac: 0 });
const ci = (l) => (L.resp[l] >= 0 && L.resp[l] < NC ? L.resp[l] : NC);
Object.keys(u).forEach((k) => {
const l = Number(k);
if (!noGrupo(l, ref)) return;
const o = u[k];
const c = consult[ci(l)];
if (o[0]) c.ac++;
if (o[2]) c.of++;
if (o[3]) c.co++;
});
for (let l = 0; l < L.wl.length; l++) {
if (L.resp[l] < 0 || L.resp[l] >= NC || !L.pnl[l] || !wlOk(l)) continue;
const c = consult[L.resp[l]];
c.cart++;
if (u[l] && u[l][0]) c.cart_ac++;
}
const ranking = [];
Object.keys(u).forEach((k) => {
const l = Number(k);
const o = u[k];
if (!(o[0] || o[2] || o[3]) || !noGrupo(l, ref) || !respOk(l)) return;
let dias = 0;
for (let d = 0; d < 31; d++) if (((o[0] >>> d) & 1) === 1) dias++;
ranking.push({ l: l, wl: L.wl[l], uf: L.uf[l], resp: L.resp[l], tipo: ehNovo(l, ref) ? 'n' : ehReat(l, ref) ? 'r' : '',
dias: dias, lances: o[4], compras: o[5], valor: o[6] });
});
ranking.sort((a, b) => b.valor - a.valor || b.compras - a.compras || b.lances - a.lances || b.dias - a.dias || a.l - b.l);
ranking.forEach((x, i) => { x.pos = i + 1; });
return { ref: ref, dia: diaSel >= 0 && diaSel < nDias ? diaSel : -1, kpi: kpi, funil: funil, regioes: regioes, dias: dias, horas: horas, meses: meses, total: total,
meses_r: mesesR, consult: consult, ranking: ranking, por_comit: porComit, coorte: coorte, dias_acesso: M.dias_acesso };
}
const chip = (k) => '<span class="chip" aria-hidden="true"><svg viewBox="0 0 24 24">' + ICONE[k] + '</svg></span>';
const kpiCard = (ic, rot, idVal, meio, pe, idRot) =>
'<article class="cartao"><div class="cartao-topo">' + chip(ic) + '<span class="kpi-rot"' + (idRot ? ' id="' + idRot + '"' : '') + '>' + rot + '</span></div>' +
(meio.indexOf('id="' + idVal + '-meta"') >= 0 ? '<div class="kpi-duo"><p class="kpi-val num" id="' + idVal + '">—</p>' +
'<p class="kpi-val num kpi-meta" id="' + idVal + '-mv" hidden></p></div>' : '<p class="kpi-val num" id="' + idVal + '">—</p>') + meio +
'<dl class="kpi-pe">' + pe.map((p) => '<div><dt>' + p[0] + '</dt><dd class="num" id="' + p[1] + '">—</dd></div>').join('') +
'</dl></article>';
const meioPc = (idTxt, idBar, idMeta) => '<div class="kpi-pc">' + (idMeta ? '<div class="kpi-linha">' : '') +
'<span class="txt num" id="' + idTxt + '">—</span>' +
(idMeta ? '<span class="meta-txt" id="' + idMeta + '" hidden></span></div>' : '') + '<span id="' + idBar + '"></span></div>';
const topoCartao = (ic, titulo, idN, extra) => '<div class="cartao-topo">' + chip(ic) + '<h2>' + titulo + '</h2>' +
'<span class="dir">' + (extra || '') + '<span class="tag" id="' + idN + '">—</span></span></div>';
const seg = (id, rot, opcoes, ativo) => '<span class="seg" id="' + id + '" role="group" aria-label="' + rot + '">' +
opcoes.map((o) => '<button type="button" data-v="' + o[0] + '" aria-pressed="' + (o[0] === ativo) + '">' + o[1] + '</button>').join('') +
'</span>';
const filtro = (id, rotulo) => '<div class="fg"><label for="' + id + '">' + rotulo + '</label>' +
'<select class="ctrl" id="' + id + '"></select></div>';
const data = (id, rotulo) => '<div class="fg"><label for="' + id + '">' + rotulo + '</label>' +
'<input class="ctrl" type="date" id="' + id + '"></div>';
const CORPO =
'<header class="topo"><div class="topo-in">' +
'<span class="marca"><img class="logo logo-extensa" id="logo" src="" alt="Cars2You">' +
'<img class="logo logo-curta" id="logo-curta" src="" alt="Cars2You"></span>' +
'<div class="topo-tit"><h1>Painel de Eventos</h1></div>' +
'<div class="topo-acoes"><span class="grupo-ind">' +
seg('seg-aba', 'Aba', [['mes', 'Eventos'], ['cli', 'Clientes']], 'mes') + '</span>' +
'</div></div></header><div id="dica-g" hidden></div><div id="dica-lk" hidden></div>' +
'<button id="aba" class="aba" type="button" aria-expanded="false" aria-controls="gaveta">' +
'<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONE.filtros + '</svg><span class="rot">Filtros</span>' +
'<span class="n" id="aba-n" hidden></span></button>' +
'<div id="veu" class="veu" hidden></div>' +
'<aside id="gaveta" class="gaveta" aria-label="Filtros"><div class="cartao">' +
'<div class="cartao-topo">' + chip('filtros') + '<h2>Filtros</h2>' +
'<button id="fecha" class="fechar" type="button" aria-label="Fechar filtros">×</button></div>' +
'<div class="filtros" id="fil-dia" hidden>' +
filtro('f-wl', 'Whitelabel') +
filtro('f-comit', 'Comitente') +
filtro('f-cat', 'Categoria') +
filtro('f-ev', 'Evento') +
filtro('f-resp', 'Responsável da carteira comercial') +
'<div class="fg2">' + filtro('f-de', 'Data: de') + filtro('f-ate', 'até') + '</div>' +
'<p class="nota"><b>Whitelabel</b>, <b>comitente</b> e <b>evento</b> recortam os veículos, e tudo que nasce deles acompanha. ' +
'<b>Responsável</b> recorta as lojas: os cartões e as barras de veículos não mudam com ele. ' +
'<b>Data</b> escolhe os dias dos gráficos e da tabela; os cartões mostram o dia do Até.</p>' +
'</div>' +
'<div class="filtros" id="fil-mes">' +
filtro('f-m-wl', 'Whitelabel') +
filtro('f-m-comit', 'Comitente') +
filtro('f-m-cat', 'Categoria') +
filtro('f-m-mes', 'Mês de referência') +
filtro('f-m-ev', 'Evento') +
filtro('f-m-resp', 'Consultor (carteira comercial)') +
'<div class="fg2">' + data('f-m-ini-de', 'Início do evento: de') + data('f-m-ini-ate', 'até') + '</div>' +
'<div class="fg2">' + data('f-m-fim-de', 'Fim do evento: de') + data('f-m-fim-ate', 'até') + '</div>' +
'<p class="nota"><b>Whitelabel</b> e as <b>datas</b>, com a situação escolhida no topo (Ativos, Finalizados ou Todos), escolhem os eventos: cada veículo conta pelo evento mais recente dele no mês. ' +
'<b>Evento</b> mostra os veículos do evento escolhido. <b>Comitente</b> e <b>categoria</b> recortam os veículos. <b>Mês de referência</b> escolhe o mês dos cartões, ' +
'das tabelas e dos gráficos dia a dia. Finalizado = o sistema encerrou o evento e o fim já passou.</p>' +
'</div>' +
'<div class="filtros"><div class="fg"><button class="ctrl" id="limpar" type="button">Limpar filtros</button></div></div>' +
'</div></aside>' +
'<main class="area">' +
'<div class="barra-ind"><span class="grupo-ind" id="g-kpi"><span class="rot-ind" id="seg-kpi-rot">Indicador</span>' +
seg('seg-kpi', 'Indicador', [['acesso', 'Com acesso'], ['oferta', 'Com oferta'], ['venda', 'Vendidos']], 'venda') + '</span>' +
'<span class="grupo-ind" id="g-kpi-c" hidden><span class="rot-ind">Indicador</span>' +
seg('seg-kpi-c', 'Indicador dos clientes', [['acesso', 'Acessaram'], ['oferta', 'Ofertaram'], ['compra', 'Compraram']], 'acesso') + '</span>' +
'<span class="grupo-ind"><span class="rot-ind">Eventos</span>' +
seg('seg-sit', 'Situação dos eventos', [['at', 'Ativos'], ['fin', 'Finalizados'], ['', 'Todos']], '') + '</span>' +
'<span class="grupo-ind" id="g-modo"><span class="rot-ind" id="seg-modo-rot">Veículos</span>' +
seg('seg-modo', 'Veículos', [['todos', 'Todos'], ['novos', 'Novos']], 'todos') + '</span>' +
'<span class="grupo-ind" id="g-cli" hidden><span class="rot-ind">Clientes</span>' +
seg('seg-cli', 'Clientes', [['todos', 'Todos'], ['novos', 'Novos'], ['reat', 'Reativados']], 'todos') + '</span>' +
'<span class="grupo-ind canto-tema">' +
'<button class="ctrl so-icone" id="b-tema" type="button" aria-label="Mudar o tema"></button></span></div>' +
'<div id="v-dia" hidden>' +
'<section class="g4 g5" aria-label="Eventos ativos no dia">' +
kpiCard('evento', 'Eventos ativos hoje', 'k-ev', '<div class="kpi-pc"><span class="txt" id="k-ev-dia">—</span></div>',
[['Veículos', 'k-ev-veic'], ['Comitentes', 'k-ev-com']], 'k-ev-rot') +
kpiCard('oferta', 'Com oferta', 'k-co', meioPc('k-co-pc', 'k-co-bar', 'k-co-meta'),
[['Abertos', 'k-co-ab'], ['Em análise', 'k-co-an'], ['Encerrados', 'k-co-en']]) +
kpiCard('alvo', 'VMV atingido', 'k-vm', meioPc('k-vm-pc', 'k-vm-bar'),
[['Abertos', 'k-vm-ab'], ['Em análise', 'k-vm-an'], ['Encerrados', 'k-vm-en']]) +
kpiCard('vendido', 'Vendidos', 'k-vd', meioPc('k-vd-pc', 'k-vd-bar', 'k-vd-meta'),
[['Aguardando pgto.', 'k-vd-ag'], ['Vendido', 'k-vd-vd'], ['Valor', 'k-vd-rs']]) +
kpiCard('removido', 'Removidos', 'k-rm', meioPc('k-rm-pc', 'k-rm-bar'),
[['Cancelados', 'k-rm-can'], ['Suspensos', 'k-rm-sus']]) +
'</section>' +
'<section class="comitentes" aria-labelledby="comit-rot">' +
'<div class="barra-comit"><span class="rot-comit" id="comit-rot">Comitentes com evento ativo hoje</span>' +
'<span class="nota-comit" id="comit-nota"></span></div>' +
'<div class="g-comit" id="g-comit"></div></section>' +
'<details class="cartao gloss lista-ev" id="dobra-ev"><summary class="cartao-topo">' + chip('evento') + '<h2 id="ev-rot">Eventos ativos hoje</h2>' +
'<span class="dir"><span class="dim clique">clique numa linha para filtrar</span><span class="tag" id="n-evlista">—</span>' +
'<span class="seta" aria-hidden="true">▾</span></span></summary>' +
'<div class="rolo-ev"><div class="lin cab" id="cab-ev"></div><div id="g-ev"></div></div></details>' +
'<article class="cartao">' + topoCartao('grafico', 'Veículos ativos por dia', 'n-ativos') +
'<div class="legenda"><span id="leg-a"><span class="amostra serie-b"></span>Já em evento</span>' +
'<span><span class="amostra serie-a"></span>Novos no dia</span>' +
'<span><span class="amostra traco linha-kpi"></span><span id="leg-linha">% com oferta</span> (eixo da direita)</span>' +
'<span id="leg-meta" hidden><span class="amostra traco linha-meta"></span>Meta</span></div>' +
'<div class="caixa-g" id="g-ativos" data-rot="Veículos ativos por dia, já em evento e novos, com o percentual do indicador escolhido"></div></article>' +
'<article class="cartao">' + topoCartao('pessoa', 'Lojistas por dia', 'n-lojistas') +
'<div class="legenda">' +
'<span><span class="amostra traco s-ac"></span>Acessaram</span>' +
'<span><span class="amostra traco s-of"></span>Ofertaram</span>' +
'<span><span class="amostra traco s-co"></span>Compraram</span></div>' +
'<div class="caixa-g" id="g-lojistas" data-rot="Lojas distintas por dia que acessaram, ofertaram e compraram"></div>' +
'<div class="tot" id="tot-lojistas"></div></article>' +
'<section class="cartao">' + topoCartao('lista', 'Veículos', 'n-veic',
'<input class="ctrl busca" id="busca" type="search" placeholder="Buscar veículo, evento ou comitente" aria-label="Buscar veículo, evento ou comitente">') +
'<div class="rolo alto"><table class="dens"><thead><tr id="th-veic"></tr></thead><tbody id="tb-veic"></tbody></table></div>' +
'<button class="ctrl mais" id="mais-veic" type="button" hidden></button></section>' +
'</div>' +
'<div id="v-mes">' +
'<section class="g4 g6" aria-label="Eventos e status no mês">' +
kpiCard('evento', 'Eventos no mês', 'km-ev', '<div class="kpi-pc"><span class="txt" id="km-ev-mes">—</span></div>',
[['Veículos', 'km-ev-veic'], ['Comitentes', 'km-ev-com']], 'km-ev-rot') +
kpiCard('veiculo', 'Ativos', 'km-at', meioPc('km-at-pc', 'km-at-bar'), []) +
kpiCard('relogio', 'Em análise', 'km-an', meioPc('km-an-pc', 'km-an-bar'),
[['Comprador', 'km-an-comp'], ['Vendedor', 'km-an-vend']]) +
kpiCard('vendido', 'Vendidos', 'km-vd', meioPc('km-vd-pc', 'km-vd-bar', 'km-vd-meta'),
[['Aguardando pgto.', 'km-vd-ag'], ['Vendido', 'km-vd-vd']]) +
kpiCard('oferta', 'Valor vendido', 'km-vr', '<div class="kpi-pc"><span class="txt num" id="km-vr-pc">—</span></div>',
[['Diferença', 'km-vr-dif']]) +
kpiCard('naovendido', 'Não vendidos', 'km-nv', meioPc('km-nv-pc', 'km-nv-bar'),
[['Sem ofertas', 'km-nv-sem'], ['Rejeitados', 'km-nv-rej'], ['Venda cancelada', 'km-nv-vc'], ['Outros', 'km-nv-out']]) +
'</section>' +
'<section class="comitentes" aria-labelledby="comit-rot-m">' +
'<div class="barra-comit"><span class="rot-comit" id="comit-rot-m">Comitentes com evento no mês</span>' +
'<span class="nota-comit" id="comit-nota-m"></span></div>' +
'<div class="g-comit" id="g-comit-m"></div></section>' +
'<details class="cartao gloss lista-ev" id="dobra-ev-m"><summary class="cartao-topo">' + chip('evento') + '<h2 id="ev-rot-m">Eventos no mês</h2>' +
'<span class="dir"><span class="tag tag-aj" id="aj-m" hidden></span><span class="dim clique">clique numa linha para filtrar</span><span class="tag" id="n-evlista-m">—</span>' +
'<span class="seta" aria-hidden="true">▾</span></span></summary>' +
'<div class="rolo-ev"><div class="lin lin-m cab" id="cab-ev-m"></div><div id="g-ev-m"></div></div></details>' +
'<article class="cartao">' + topoCartao('grafico', '<span id="tit-at-m">Veículos ativos por mês</span>', 'n-ativos-m',
seg('seg-vis-at', 'Escala do gráfico', [['mes', '12 meses'], ['dia', 'Dias do mês']], 'mes')) +
'<div class="legenda"><span id="leg-a-m"><span class="amostra serie-b"></span>Já em evento antes</span>' +
'<span id="leg-b-m"><span class="amostra serie-a"></span>Novos no mês</span>' +
'<span><span class="amostra traco linha-kpi"></span><span id="leg-linha-m">% com oferta</span> (eixo da direita)</span>' +
'<span id="leg-meta-m" hidden><span class="amostra traco linha-meta"></span>Meta</span></div>' +
'<div class="caixa-g" id="g-ativos-m" data-rot="Veículos ativos por mês, já em evento e novos, com o percentual do indicador escolhido"></div>' +
'<p class="nota-ac" id="nota-ac-m" hidden></p></article>' +
'<article class="cartao">' + topoCartao('pessoa', '<span id="tit-lj-m">Lojistas por mês</span>', 'n-lojistas-m',
seg('seg-vis-lj', 'Escala do gráfico', [['mes', '12 meses'], ['dia', 'Dias do mês']], 'mes')) +
'<div class="legenda">' +
'<span><span class="amostra traco s-ac"></span>Acessaram</span>' +
'<span><span class="amostra traco s-of"></span>Ofertaram</span>' +
'<span><span class="amostra traco s-co"></span>Compraram</span></div>' +
'<div class="caixa-g" id="g-lojistas-m" data-rot="Lojas distintas por mês que acessaram, ofertaram e compraram"></div>' +
'<div class="tot" id="tot-lojistas-m"></div><p class="nota-ac" id="nota-ac-lm" hidden></p></article>' +
'<section class="cartao">' + topoCartao('lista', '<span id="tit-veic-m">Veículos</span>', 'n-veic-m',
'<input class="ctrl busca" id="busca-m" type="search" placeholder="Buscar veículo, evento ou comitente" aria-label="Buscar veículo, evento ou comitente">' +
'<button class="ctrl" id="exporta-m" type="button" title="Baixa as linhas da tabela (com a busca, na ordem dela) num CSV que abre no Excel">Exportar CSV</button>') +
'<p class="nota-ac" id="nota-veic-m" hidden></p>' +
'<div class="rolo alto"><table class="dens"><thead><tr id="th-veic-m"></tr></thead><tbody id="tb-veic-m"></tbody></table></div>' +
'<button class="ctrl mais" id="mais-veic-m" type="button" hidden></button></section>' +
'</div>' +
'<div id="v-cli" hidden>' +
'<section class="g4" aria-label="Clientes no mês">' +
kpiCard('pessoa', 'Novos cadastros', 'kc-nov', meioPc('kc-nov-pc', 'kc-nov-bar'),
[['Acessaram', 'kc-nov-ac'], ['Ofertaram', 'kc-nov-of'], ['Compraram', 'kc-nov-co']]) +
kpiCard('volta', 'Reativados', 'kc-rea', meioPc('kc-rea-pc', 'kc-rea-bar'),
[['Acessaram', 'kc-rea-ac'], ['Ofertaram', 'kc-rea-of'], ['Compraram', 'kc-rea-co']]) +
kpiCard('oferta', 'Ofertaram (novos + reativados)', 'kc-of', meioPc('kc-of-pc', 'kc-of-bar'),
[['Lances', 'kc-of-l'], ['Lances por lojista', 'kc-of-ll']]) +
kpiCard('vendido', 'Compraram (novos + reativados)', 'kc-co', meioPc('kc-co-pc', 'kc-co-bar'),
[['Veículos', 'kc-co-v'], ['Valor comprado', 'kc-co-r']]) +
'</section>' +
'<section class="comitentes" aria-labelledby="comit-rot-c">' +
'<div class="barra-comit"><span class="rot-comit" id="comit-rot-c">Comitentes</span></div>' +
'<div class="g-comit" id="g-comit-c"></div></section>' +
'<section class="g2i">' +
'<article class="cartao c-flex">' + topoCartao('funil', 'Funil de ativação dos novos cadastros', 'n-funil-c') + '<div class="funil-g" id="funil-c"></div></article>' +
'<article class="cartao c-flex">' + topoCartao('mapa', 'Novos e reativados por região', 'n-reg-c') + '<div class="reg-lista" id="g-reg-c"></div></article>' +
'</section>' +
'<article class="cartao">' + topoCartao('grafico', 'Acessos únicos por dia', 'n-dia-c') +
'<div class="legenda"><span><span class="amostra traco linha-kpi"></span>Total de lojistas (eixo da direita)</span>' +
'<span><span class="amostra bc-nov"></span>Novos</span><span><span class="amostra bc-rea"></span>Reativados</span></div>' +
'<div class="caixa-g" id="g-dia-c" data-rot="Lojistas que abriram anúncio por dia: novos e reativados nas barras, o total na linha"></div></article>' +
'<article class="cartao">' + topoCartao('relogio', 'Acessos por hora', 'n-hora-c') +
'<div class="legenda"><span><span class="amostra traco linha-kpi"></span>Total de lojistas (eixo da direita)</span>' +
'<span><span class="amostra bc-nov"></span>Novos</span><span><span class="amostra bc-rea"></span>Reativados</span></div>' +
'<div class="caixa-g" id="g-hora-c" data-rot="Lojistas que abriram anúncio em cada hora do dia, no mês"></div></article>' +
'<article class="cartao">' + topoCartao('raio', 'Velocidade de ativação por coorte', 'n-coorte-c') +
'<div class="coorte" id="coorte-c"></div></article>' +
'<article class="cartao">' + topoCartao('oferta', 'Média de ofertas por anúncio', 'n-ofan-c') +
'<div class="legenda"><span><span class="amostra bc-cin"></span>Veículos</span><span><span class="amostra bc-ven"></span>Vendidos</span>' +
'<span><span class="amostra traco linha-kpi"></span>Lances por veículo (eixo da direita)</span></div>' +
'<div class="caixa-g" id="g-ofan-c" data-rot="Veículos e vendidos por mês, com os lances por veículo"></div></article>' +
'<section class="g-cons" id="sec-cons-c">' +
'<article class="cartao">' + topoCartao('pessoa', 'Lojistas por consultor', 'n-cons-c') +
'<div class="legenda"><span><span class="amostra s-ac"></span>Acessaram</span><span><span class="amostra s-of"></span>Ofertaram</span>' +
'<span><span class="amostra s-co"></span>Compraram</span></div>' +
'<div class="cons-lista" id="g-cons-c"></div></article>' +
'<article class="cartao c-flex">' + topoCartao('alvo', 'Carteira com acesso', 'n-cart-c') +
'<p class="cart-quem" id="t-cart-c"></p><div class="cart-g" id="g-cart-c"></div><div class="cart-num" id="v-cart-c"></div></article>' +
'</section>' +
'<section class="g3c">' +
[['g-nr-ac-c', 'Acessos — novos vs recorrentes', 'Novos (1º anúncio)'], ['g-nr-of-c', 'Ofertas — novos vs recorrentes', 'Novos (1º lance)'],
['g-nr-co-c', 'Compras — novos vs recorrentes', 'Novos (1ª compra)']].map((p) => '<article class="cartao">' + topoCartao('pessoa', p[1], p[0] + '-n') +
'<div class="legenda"><span><span class="amostra bc-nov"></span>' + p[2] + '</span><span><span class="amostra bc-cin"></span>Recorrentes</span></div>' +
'<div class="caixa-g" id="' + p[0] + '" data-rot="' + p[1] + ', por mês"></div></article>').join('') +
'</section>' +
'<section class="cartao">' + topoCartao('lista', 'Ranking de lojistas', 'n-lj-c') +
'<div class="rolo alto"><table class="dens"><thead><tr id="th-lj-c"></tr></thead><tbody id="tb-lj-c"></tbody></table></div>' +
'<button class="ctrl mais" id="mais-lj-c" type="button" hidden></button></section>' +
'</div>' +
'<details class="cartao gloss" id="gloss"><summary class="cartao-topo">' + chip('gloss') + '<h2>Glossário</h2>' +
'<span class="dir"><span class="tag" id="gloss-n">—</span><span class="seta" aria-hidden="true">▾</span></span>' +
'</summary><dl id="gloss-lista"></dl></details>' +
'<p class="rodape">Atualizado em <span id="gerado">—</span> · <span id="base"></span></p>' +
'';
return [{ json: { GLOSSARIO_TXT: GLOSSARIO_TXT, TEXTO_AVISO: TEXTO_AVISO, CLI: calculaCli.toString(), CORPO: CORPO } }];
