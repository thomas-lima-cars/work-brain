/* A tela de login das páginas servidas pelo n8n (22/12), no lugar da janela de login do navegador.

   telaLogin({ titulo, abrir }) → o HTML inteiro, sem dado nenhum. `abrir` é o webhook POST que devolve a página.

   Como funciona: o GET do endereço devolve só esta tela. Ela manda usuário e senha no cabeçalho Authorization para o
   webhook `abrir`; se o n8n liberar, o HTML da página toma o lugar da tela no mesmo endereço (document.write). O login
   fica só em window.__AUTH__, na memória: recarregar a página apaga tudo e volta a esta tela.

   Por que não a janela do navegador (Basic Auth, até 22/12):
   - o navegador guardava a senha e o F5 entrava direto;
   - o n8n serve tudo com CSP sandbox sem allow-same-origin, a página fica com origem "null" e o navegador NÃO anexa o
     login guardado às chamadas fetch: Salvar, Recarregar e Trocar a senha voltavam 401. Com o Authorization posto pela
     página, passam (o n8n responde sozinho a consulta prévia OPTIONS e devolve Access-Control-Allow-Origin: null). */
const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..', '..', '..');
const ler = (p) => fs.readFileSync(path.join(RAIZ, p), 'utf8').split('\r\n').join('\n');
const enxugaCss = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').map((l) => l.trim()).filter(Boolean).join('\n');

const CSS = `
.entrada{min-height:100vh;display:grid;place-items:center;padding:24px;box-sizing:border-box}
.entrada form{width:100%;max-width:360px;box-sizing:border-box;padding:28px;display:flex;flex-direction:column;gap:14px}
.entrada .logo{height:26px;width:auto;align-self:flex-start}
.entrada h1{font-size:18px;margin:6px 0 0}
.entrada label{display:flex;flex-direction:column;gap:5px;font-size:12px;font-weight:600;color:var(--texto-2)}
.entrada .ctrl{width:100%;box-sizing:border-box;font-size:14px;padding:9px 10px}
.entrada button{font:inherit;font-size:13.5px;font-weight:600;cursor:pointer;padding:10px 14px;border-radius:8px;
border:1px solid var(--acento-cheio);background:var(--acento-cheio);color:#fff}
.entrada button:focus-visible{outline:2px solid var(--acento);outline-offset:2px}
.entrada button:disabled{opacity:.6;cursor:default}
.entrada .msg{margin:0;min-height:18px;font-size:12.5px;line-height:1.45;color:var(--negativo)}
`;

/* roda no navegador (por isso ES5 e sem nada de fora) */
function LOGIN(ABRIR) {
  var f = document.getElementById('login');
  var u = document.getElementById('l-usuario');
  var s = document.getElementById('l-senha');
  var b = document.getElementById('l-entrar');
  var m = document.getElementById('l-msg');
  function erro(t) { m.textContent = t; b.disabled = false; b.textContent = 'Entrar'; }
  window.__AUTH__ = null;
  /* voltar pelo histórico não pode trazer a tela com a senha digitada */
  window.addEventListener('pageshow', function () { s.value = ''; });
  f.addEventListener('submit', function (e) {
    e.preventDefault();
    var usuario = u.value.trim();
    if (!usuario || !s.value) { erro('Preencha o usuário e a senha.'); return; }
    var auth = 'Basic ' + btoa(unescape(encodeURIComponent(usuario + ':' + s.value)));
    b.disabled = true; b.textContent = 'Entrando…'; m.textContent = '';
    fetch(ABRIR, { method: 'POST', credentials: 'omit', cache: 'no-store', headers: { Authorization: auth } })
      .then(function (r) { return r.text().then(function (t) { return { st: r.status, t: t }; }); })
      .then(function (x) {
        if (x.st === 200 && /^\s*<!doctype html/i.test(x.t)) {
          window.__AUTH__ = auth;
          document.open(); document.write(x.t); document.close();
          return;
        }
        var j = null; try { j = JSON.parse(x.t); } catch (z) { j = null; }
        s.value = ''; s.focus();
        erro(x.st === 401 ? 'Usuário ou senha incorretos.' : x.st === 403 ? 'A sua conta não tem acesso a esta página.' :
          (j && j.mensagem) || ('O n8n não abriu a página (erro ' + x.st + '). Tente de novo.'));
      })
      .catch(function () { erro('Sem conexão com o n8n. Tente de novo.'); });
  });
  u.focus();
}

function telaLogin(cfg) {
  const logo = 'data:image/svg+xml;base64,' + Buffer.from(ler('design/marca/cars2you/logo-cars2you-branco.svg'), 'utf8').toString('base64');
  return '<!doctype html>\n<html lang="pt-BR" data-tema="escuro">\n<head>\n<meta charset="utf-8">\n' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">\n<meta name="robots" content="noindex">\n' +
    '<title>' + cfg.titulo + ' · Entrar</title>\n<style>' + enxugaCss(ler('design/tokens/tema.css')) + CSS + '</style>\n</head>\n<body>\n' +
    '<main class="entrada"><form class="cartao" id="login" autocomplete="on" novalidate>' +
    '<img class="logo" src="' + logo + '" alt="Cars2You"><h1>' + cfg.titulo + '</h1>' +
    '<label>Usuário<input class="ctrl" id="l-usuario" name="username" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" required></label>' +
    '<label>Senha<input class="ctrl" id="l-senha" name="password" type="password" autocomplete="current-password" maxlength="64" required></label>' +
    '<button id="l-entrar" type="submit">Entrar</button><p class="msg" id="l-msg" role="alert"></p>' +
    '</form></main>\n<script>(' + LOGIN.toString().split('\r\n').join('\n') + ')(' + JSON.stringify(cfg.abrir) + ');</script>\n</body>\n</html>\n';
}

module.exports = { telaLogin };
