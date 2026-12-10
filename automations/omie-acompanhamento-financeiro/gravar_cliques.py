"""
Gravador de cliques no Omie — mapeia uma NOVA extração (método diferente).

- Reutiliza o perfil persistente `.perfil` (sessão já confiável -> sem 2FA e
  sem conflito de sessão única: é o mesmo perfil do extrair_contas_receber.py).
- Abre o Omie e vai até a tela pós-login. Se cair no /login, o Everton digita
  a senha NA JANELA (o Claude nunca digita a senha de produção).
- Grava os cliques em `cliques.jsonl` SOMENTE enquanto o arquivo-sinal
  `.rec_on` existir (criado quando o Everton sinalizar "pode gravar").

Uso:
    ./.venv/Scripts/python.exe gravar_cliques.py      (rodar em segundo plano)
Controle (arquivos-sinal, criados/apagados de fora):
    .rec_on    -> liga a gravação
    .rec_stop  -> encerra o gravador e fecha a janela
Saída:
    cliques.jsonl  (um clique por linha: tag, id, data-slug, texto, path, url...)
"""

from __future__ import annotations

import json
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

BASE = Path(__file__).resolve().parent
PERFIL = BASE / ".perfil"
SAIDA = BASE / "cliques.jsonl"
FLAG_ON = BASE / ".rec_on"
FLAG_STOP = BASE / ".rec_stop"
URL = "https://app.omie.com.br/gestao/cars2you-34c3o80f/"

# Recorder injetado na página: escuta cliques (fase de captura) e manda os dados
# pro Python via window.__rec. Guarda contra injeção dupla.
JS = r"""
(() => {
  if (window.__recInstalado) return;
  window.__recInstalado = true;
  function cssPath(el){
    const parts=[]; let e=el, depth=0;
    while(e && e.nodeType===1 && depth<6){
      let s=e.tagName.toLowerCase();
      if(e.id){ s+='#'+e.id; parts.unshift(s); break; }
      const cls=(typeof e.className==='string'?e.className:'').trim().split(/\s+/).filter(Boolean).slice(0,2);
      if(cls.length) s+='.'+cls.join('.');
      const par=e.parentElement;
      if(par){
        const same=[...par.children].filter(c=>c.tagName===e.tagName);
        if(same.length>1) s+=':nth-of-type('+(same.indexOf(e)+1)+')';
      }
      parts.unshift(s); e=e.parentElement; depth++;
    }
    return parts.join(' > ');
  }
  function info(el, kind){
    const g=n=>el.getAttribute?el.getAttribute(n):null;
    return {
      ts:new Date().toISOString(), kind:kind, tag:el.tagName, id:el.id||null,
      cls:(typeof el.className==='string')?el.className:null,
      slug:g('data-slug'), dataId:g('data-id'), role:g('role'),
      href:g('href'), name:g('name'), type:g('type'),
      value:(el.value!==undefined&&el.value!==null)?String(el.value).slice(0,80):null,
      text:((el.innerText||el.textContent||'').trim().slice(0,100)),
      path:cssPath(el), url:location.href, frame:location.href
    };
  }
  function send(el, kind){ try{ if(window.__rec) window.__rec(info(el,kind)); }catch(e){} }
  document.addEventListener('click', ev=>send(ev.target,'click'), true);
  document.addEventListener('change', ev=>send(ev.target,'change'), true);
})();
"""


def main() -> int:
    if FLAG_STOP.exists():
        FLAG_STOP.unlink()

    def on_rec(source, data):  # noqa: ANN001
        ref = data.get("slug") or data.get("id") or (data.get("path") or "")[:70]
        gravando = FLAG_ON.exists()
        marca = "rec" if gravando else "capt"
        print(f"[{marca}:{data.get('kind')}] {data.get('text','')[:45]!r}  <-  {ref}", flush=True)
        if gravando:
            with SAIDA.open("a", encoding="utf-8") as fh:
                fh.write(json.dumps(data, ensure_ascii=False) + "\n")

    with sync_playwright() as p:
        ctx = p.chromium.launch_persistent_context(
            user_data_dir=str(PERFIL),
            headless=False,
            accept_downloads=True,
            args=["--disable-blink-features=AutomationControlled"],
            viewport={"width": 1440, "height": 900},
        )
        ctx.expose_binding("__rec", on_rec)
        ctx.add_init_script(JS)

        page = ctx.pages[0] if ctx.pages else ctx.new_page()

        def reinjeta(*_):  # noqa: ANN002
            try:
                page.evaluate(JS)
            except Exception:  # noqa: BLE001
                pass

        page.on("load", reinjeta)

        def preparar_pagina(pg):  # novas abas / popups abertos pela extração
            try:
                print(f"[nova-pagina] {pg.url}", flush=True)
                pg.on("load", lambda: (None if pg.is_closed() else _safe_eval(pg)))
            except Exception:  # noqa: BLE001
                pass

        def _safe_eval(pg):
            try:
                pg.evaluate(JS)
            except Exception:  # noqa: BLE001
                pass

        ctx.on("page", preparar_pagina)

        print("Abrindo Omie (reusando .perfil)...", flush=True)
        page.goto(URL, wait_until="domcontentloaded", timeout=60_000)

        # aguarda sair do /login (o Everton loga na janela, se preciso) — até 10 min
        for _ in range(600):
            if page.is_closed() or "/login" not in page.url:
                break
            time.sleep(1)

        # recarrega uma vez pra evitar SPA em branco; garante o recorder na página
        try:
            page.reload(wait_until="domcontentloaded", timeout=60_000)
            page.wait_for_timeout(2_500)
            reinjeta()
        except Exception:  # noqa: BLE001
            pass

        estado = (page.url if not page.is_closed() else "janela fechada")
        nframes = len(page.frames) if not page.is_closed() else 0
        print(f"PRONTO: tela pos-login ({estado}). frames={nframes}", flush=True)
        print("Aguardando sinal de gravacao (.rec_on). Encerra com .rec_stop.", flush=True)

        # IMPORTANTE: usar wait_for_timeout (e nao time.sleep) — ele bombeia o loop
        # do Playwright sync, sem o qual os callbacks do binding __rec nao disparam.
        while not FLAG_STOP.exists():
            if page.is_closed():
                print("Janela fechada pelo usuario.", flush=True)
                break
            try:
                page.wait_for_timeout(800)
            except Exception:  # noqa: BLE001
                break

        print("Encerrando.", flush=True)
        try:
            ctx.close()
        except Exception:  # noqa: BLE001
            pass
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
