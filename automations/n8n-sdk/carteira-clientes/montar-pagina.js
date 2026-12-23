/* Monta o HTML da Carteira de Clientes (Parte 5 do PLANO): tema.css + pagina.css + logos em data URI + marcação +
   pagina.js, com o marcador __DADOS__ onde o n8n (nó Montar Página) põe o JSON do Montar Dados.

   node montar-pagina.js [saida.html] [dados.json]   → grava uma prévia (sem argumento: só confere que monta)
   require('./montar-pagina').html()                → o texto, usado pelo monta_carteira.js e pelo servidor-teste.js */
const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..', '..', '..');
const ler = (p) => fs.readFileSync(path.join(RAIZ, p), 'utf8').split('\r\n').join('\n');
const svgUri = (p) => 'data:image/svg+xml;base64,' + Buffer.from(ler(p), 'utf8').toString('base64');
const MARCADOR = '__DADOS__';

const ICONE = {
  hist: '<path d="M3 12a9 9 0 109-9 9 9 0 00-7 3.3L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>',
  loja: '<path d="M3 21V10l9-7 9 7v11"/><path d="M9 21v-6h6v6"/>',
  fone: '<path d="M22 16.9v3a2 2 0 01-2.2 2 19.8 19.8 0 01-8.6-3.1 19.5 19.5 0 01-6-6A19.8 19.8 0 012.1 4.2 2 2 0 014.1 2h3a2 2 0 012 1.7c.1.9.4 1.8.7 2.7a2 2 0 01-.5 2.1L8 9.8a16 16 0 006 6l1.3-1.3a2 2 0 012.1-.5c.9.3 1.8.6 2.7.7a2 2 0 011.7 2z"/>',
  relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  aperto: '<path d="M12 2v20"/><path d="M17 6H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"/>',
  gente: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0113 0"/><path d="M16 4.5a3.5 3.5 0 010 7"/><path d="M18 14a6 6 0 013.5 6"/>',
  lista: '<path d="M4 6h16"/><path d="M4 12h11"/><path d="M4 18h6"/>',
  linha: '<path d="M3 3v18h18"/><path d="M7 14l4-4 3 3 5-6"/>',
  calor: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  tabela: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 10v10"/>',
  gloss: '<path d="M4 19V5a2 2 0 012-2h13v18H6a2 2 0 01-2-2z"/><path d="M4 19a2 2 0 012-2h13"/>',
  filtro: '<path d="M3 4h18l-7 8v6l-4 2v-8z"/>',
  baixar: '<path d="M12 4v11"/><path d="M7 10l5 5 5-5"/><path d="M4 20h16"/>',
  recarregar: '<path d="M21 12a9 9 0 11-2.6-6.4"/><path d="M21 4v5h-5"/>',
  lapis: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/>',
  chave: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="M10.7 12.3L20 3"/><path d="M16 7l3 3"/><path d="M18 5l2 2"/>'
};
const chip = (k) => '<span class="chip" aria-hidden="true"><svg viewBox="0 0 24 24">' + ICONE[k] + '</svg></span>';
const ico = (k) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONE[k] + '</svg>';
const kpi = (ic, rot, id) => '<article class="cartao"><div class="cartao-topo">' + chip(ic) + '<span class="kpi-rot">' + rot +
  '</span></div><p class="kpi-val num" id="k-' + id + '">—</p><dl class="kpi-pe" id="p-' + id + '"></dl></article>';
const sel = (id, rot) => '<label class="fg">' + rot + '<select class="ctrl" id="' + id + '"></select></label>';

/* enxuga sem mudar o sentido: tira comentário de bloco e recuo (a página viaja dentro do workflow, em peças) */
const enxugaCss = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').map((l) => l.trim()).filter(Boolean).join('\n');
const enxugaJs = (t) => t.replace(/^\s*\/\*[\s\S]*?\*\/\s*$/gm, '').split('\n').map((l) => l.trim()).filter(Boolean).join('\n');

function html() {
  const tema = enxugaCss(ler('design/tokens/tema.css'));
  const css = enxugaCss(fs.readFileSync(path.join(__dirname, 'pagina.css'), 'utf8').split('\r\n').join('\n'));
  const js = enxugaJs(fs.readFileSync(path.join(__dirname, 'pagina.js'), 'utf8').split('\r\n').join('\n'));
  const logos = {
    claro: { extensa: svgUri('design/marca/cars2you/logo-cars2you-preto.svg'), curta: svgUri('design/marca/cars2you/logo-c2y-preto.svg') },
    escuro: { extensa: svgUri('design/marca/cars2you/logo-cars2you-branco.svg'), curta: svgUri('design/marca/cars2you/logo-c2y-branco.svg') }
  };
  [tema, css, js].forEach((t) => { if (t.indexOf(MARCADOR) >= 0) throw new Error('o marcador ' + MARCADOR + ' não pode aparecer fora do lugar dos dados'); });
  if (/<\/script/i.test(js)) throw new Error('pagina.js não pode conter </script');

  return '<!doctype html>\n<html lang="pt-BR" data-tema="escuro">\n<head>\n<meta charset="utf-8">\n' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">\n<meta name="robots" content="noindex">\n' +
    '<title>Carteira de Clientes</title>\n<style>' + tema + '\n' + css + '</style>\n</head>\n<body>\n' +

    '<header class="topo"><div class="topo-in">' +
    '<span class="marca"><img class="logo logo-extensa" id="logo" src="" alt="Cars2You"><img class="logo logo-curta" id="logo-curta" src="" alt="Cars2You"></span>' +
    '<div class="topo-tit"><h1>Carteira de Clientes</h1><p class="sub">lido às <span id="lido">—</span> · <span id="quem"></span></p></div>' +
    '<div class="topo-acoes">' +
    '<button class="ctrl so-icone" id="b-recarregar" type="button" aria-label="Recarregar a carteira" title="Recarregar a carteira do n8n (conta 1 execução)">' + ico('recarregar') + '</button>' +
    '<button class="ctrl so-icone" id="b-senha" type="button" aria-label="Trocar a senha" title="Trocar a sua senha">' + ico('chave') + '</button>' +
    '<button class="ctrl so-icone" id="b-tema" type="button" aria-label="Mudar o tema"></button>' +
    '</div></div></header>\n' +

    '<button id="aba" class="aba" type="button" aria-expanded="false" aria-controls="gaveta">' + ico('filtro') +
    '<span>Filtros</span><b class="cont" id="aba-n" hidden>0</b></button>' +
    '<div id="veu" class="veu" hidden></div>' +
    '<aside id="gaveta" class="gaveta" aria-label="Filtros"><div class="cartao">' +
    '<div class="cartao-topo">' + chip('filtro') + '<h2>Filtros</h2><button class="fechar" id="fecha-filtros" type="button" aria-label="Fechar os filtros">×</button></div>' +
    '<div class="filtros">' +
    '<label class="fg">Busca<input class="ctrl" id="f-busca" type="search" placeholder="Nome, cidade, contato ou CNPJ" autocomplete="off"></label>' +
    sel('f-consultor', 'Consultor') + sel('f-carteira', 'Carteira') + sel('f-uf', 'UF') + sel('f-temperatura', 'Temperatura') +
    sel('f-prioridade', 'Prioridade') + sel('f-situacao', 'Situação do cliente') + sel('f-origem', 'Distribuição') +
    '<label class="fg">Próxima ação<select class="ctrl" id="f-prox"><option value="__todos__">Todas</option>' +
    '<option value="vencida">Vencida</option><option value="hoje">Para hoje</option><option value="7d">Até 7 dias</option>' +
    '<option value="sem">Sem data</option></select></label>' +
    '<button class="botao" id="f-limpar" type="button">Limpar filtros</button>' +
    '</div></div></aside>\n' +

    '<aside id="edicao" class="edicao" aria-label="Editar loja"><div class="cartao">' +
    '<div class="cartao-topo">' + chip('lapis') + '<h2 id="ed-tit">Loja</h2><button class="fechar" id="fecha-edicao" type="button" aria-label="Fechar">×</button></div>' +
    '<dl class="ed-info" id="ed-info"></dl>' +
    '<div class="ed-form" id="ed-form"></div>' +
    '<div class="ed-acoes"><button class="botao prim" id="ed-salvar" type="button" disabled>Salvar</button>' +
    '<button class="botao" id="ed-cancelar" type="button">Fechar</button>' +
    '<button class="botao" id="ed-tempo" type="button">' + ico('hist') + 'Histórico</button>' +
    '<span class="msg dim" id="ed-ro" hidden>Sua conta só lê esta página.</span><span class="msg" id="ed-msg" role="status"></span></div>' +
    '<p class="ed-hist" id="ed-hist"></p>' +
    '</div></aside>\n' +

    '<aside id="tempo" class="tempo" role="dialog" aria-label="Histórico da loja"><div class="cartao">' +
    '<div class="cartao-topo">' + chip('hist') + '<h2 id="tp-tit">Histórico</h2><button class="fechar" id="fecha-tempo" type="button" aria-label="Fechar o histórico">×</button></div>' +
    '<p class="sub2 tp-sub" id="tp-sub"></p>' +
    '<div class="rolo"><table class="dens tp-tab" id="tp-tab" hidden><thead><tr><th>Quando</th><th>Quem</th><th>Campo</th><th>Antes</th><th>Depois</th></tr></thead>' +
    '<tbody id="tp-corpo"></tbody></table></div><p class="msg" id="tp-msg" role="status"></p>' +
    '</div></aside>\n' +

    '<aside id="senha" class="senha" aria-label="Trocar a senha"><div class="cartao">' +
    '<div class="cartao-topo">' + chip('chave') + '<h2>Trocar a senha</h2><button class="fechar" id="fecha-senha" type="button" aria-label="Fechar">×</button></div>' +
    '<form class="senha-form" id="senha-form" autocomplete="on" novalidate>' +
    '<label class="fg">Usuário<input class="ctrl" id="s-usuario" type="text" name="username" autocomplete="username" readonly tabindex="-1"></label>' +
    '<p class="s-trocar dim">Não é você? <button class="link" id="s-trocar" type="button">Trocar de usuário</button></p>' +
    '<label class="fg">Senha atual<input class="ctrl" id="s-atual" type="password" autocomplete="current-password" maxlength="64" required></label>' +
    '<label class="fg">Senha nova<input class="ctrl" id="s-nova" type="password" autocomplete="new-password" maxlength="64" required></label>' +
    '<label class="fg">Repita a senha nova<input class="ctrl" id="s-confirma" type="password" autocomplete="new-password" maxlength="64" required></label>' +
    '<label class="s-mostrar"><input type="checkbox" id="s-mostrar"> Mostrar as senhas</label>' +
    '<ul class="s-regras" id="s-regras">' +
    '<li data-r="tam">De 8 a 64 caracteres</li><li data-r="mix">Letras e números</li>' +
    '<li data-r="usu">Sem o seu usuário</li><li data-r="dif">Diferente da atual</li><li data-r="igual">As duas senhas novas iguais</li></ul>' +
    '<div class="ed-acoes"><button class="botao prim" id="s-salvar" type="submit">Trocar a senha</button>' +
    '<button class="botao" id="s-cancelar" type="button">Fechar</button></div>' +
    '<p class="msg" id="s-msg" role="status"></p>' +
    '</form>' +
    '<div class="s-feito" id="s-feito" hidden><p class="msg pos">Senha trocada.</p>' +
    '<p class="dim">Entre de novo com o seu usuário e a senha nova.</p>' +
    '<div class="ed-acoes"><button class="botao prim" id="s-entrar" type="button">Entrar de novo</button></div></div>' +
    '</div></aside>\n' +

    '<main class="area">' +
    '<section class="g4" aria-label="Indicadores">' +
    kpi('loja', 'Lojas', 'lojas') + kpi('fone', 'Contatadas em 30 dias', 'c30') + kpi('relogio', 'Próximas ações vencidas', 'venc') +
    kpi('aperto', 'Em negociação', 'neg') + '</section>' +

    '<section class="g2">' +
    '<article class="cartao"><div class="cartao-topo">' + chip('gente') + '<h2>Lojas por consultor</h2><span class="dir"><span class="tag" id="n-cons">—</span></span></div>' +
    '<div class="legenda"><span><span class="amostra c30"></span>Contatadas em 30 dias</span><span><span class="amostra resto"></span>Demais</span></div>' +
    '<ol class="rank alto" id="r-cons"></ol></article>' +
    '<article class="cartao"><div class="cartao-topo">' + chip('lista') + '<h2>Situação do cliente</h2></div><ol class="rank alto" id="r-sit"></ol></article>' +
    '</section>' +

    '<section class="g2">' +
    '<article class="cartao"><div class="cartao-topo">' + chip('linha') + '<h2>Último contato por semana</h2><span class="dir"><span class="tag">12 semanas</span></span></div>' +
    '<svg class="graf" id="g-sem" viewBox="0 0 800 260" role="img" aria-label="Lojas por semana do último contato"></svg></article>' +
    '<article class="cartao"><div class="cartao-topo">' + chip('calor') + '<h2>Prioridade × temperatura</h2></div>' +
    '<div class="rolo"><table class="calor" id="t-calor"></table></div></article>' +
    '</section>' +

    '<section class="cartao"><div class="cartao-topo">' + chip('tabela') + '<h2>Lojistas</h2><span class="dir"><span class="tag" id="n-tab">—</span></span></div>' +
    '<div class="barra-tab"><span class="dim">Clique numa loja para ver e editar.</span><span style="flex:1"></span>' +
    '<button class="botao" id="b-csv" type="button">' + ico('baixar') + 'Exportar CSV</button></div>' +
    '<div class="rolo alto"><table class="dens"><thead id="tab-cab"></thead><tbody id="tab-corpo"></tbody></table></div>' +
    '<div class="pagin"><span id="pg-info"></span><button class="botao" id="pg-ant" type="button">Anterior</button>' +
    '<button class="botao" id="pg-prox" type="button">Próxima</button></div></section>' +

    '<details class="cartao gloss" id="gloss"><summary class="cartao-topo">' + chip('gloss') + '<h2>Glossário</h2>' +
    '<span class="dir"><span class="tag" id="gloss-n">—</span><span class="seta" aria-hidden="true">▾</span></span></summary>' +
    '<dl id="gloss-lista"></dl></details>' +

    '<p class="rodape">Lido em <span id="rod-lido">—</span> · Data Table Carteira Clientes no n8n, copiada da planilha de carteiras em <span id="rod-imp">—</span></p>' +
    '</main>\n' +

    '<script>window.__LOGO__ = ' + JSON.stringify(logos) + ';\nwindow.__CARTEIRA__ = ' + MARCADOR + ';</script>\n' +
    '<script>\n' + js + '</script>\n</body>\n</html>\n';
}

if (require.main === module) {
  const h = html();
  console.log('HTML ' + (Buffer.byteLength(h) / 1024).toFixed(1) + ' KB, marcador ' + (h.split(MARCADOR).length - 1) + 'x');
  if (process.argv[2]) {
    const dados = process.argv[3] ? fs.readFileSync(process.argv[3], 'utf8') : 'null';
    fs.writeFileSync(process.argv[2], h.replace(MARCADOR, () => dados));
    console.log('gravado em ' + process.argv[2]);
  }
}
module.exports = { html, MARCADOR };
