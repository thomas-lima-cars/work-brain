"""
Raspagem automatizada — Omie / Finanças / Contas a Receber.

MÉTODO ATUAL (2026-10-21): relatório **"Exibir todas"** (listar todas as contas
a receber). Substitui o método antigo ("Contas a receber em aberto" + Flexmonster
+ botão "Executar"), que estava com a fonte errada. Seletores mapeados com o
gravador de cliques — ver `novo-metodo-seletores.md`.

Fluxo:
  1. Login            #email -> #btn-continue -> senha -> entrar   (reusa .perfil)
  2. Finanças         tile da home (#tiles-redesign) / ícone sidebar (fallback)
  3. Relatório        li[data-slug="listar-todas-contas-receber"]  ("Exibir todas")
  4. Exportar         item "Exportar" (ul.dropdown-menu)
  5. Formato          .oReportOptions "Planilha do Excel (XLSX)"  -> baixa o .xlsx

Credenciais vêm do .env (OMIE_EMAIL / OMIE_SENHA) — NUNCA commitar o .env.
Uso:
    ./.venv/Scripts/python.exe extrair_contas_receber.py
Variáveis de ambiente opcionais:
    OMIE_HEADLESS=1   roda sem janela (padrão: 0, janela visível)
    OMIE_SLOWMO=300   atraso em ms entre ações (debug)
"""

from __future__ import annotations

import os
import sys
from datetime import datetime
from pathlib import Path

from dotenv import load_dotenv
from playwright.sync_api import sync_playwright, TimeoutError as PWTimeout, Page

# ---------------------------------------------------------------- configuracao
BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

URL = "https://app.omie.com.br/gestao/cars2you-34c3o80f/#FIN"
EMAIL = os.getenv("OMIE_EMAIL", "")
SENHA = os.getenv("OMIE_SENHA", "")
OTP = os.getenv("OMIE_OTP", "").strip()  # codigo 2FA, usado so quando exigido
HEADLESS = os.getenv("OMIE_HEADLESS", "0") == "1"
SLOWMO = int(os.getenv("OMIE_SLOWMO", "0"))

DOWNLOAD_DIR = BASE_DIR / "downloads"
DOWNLOAD_DIR.mkdir(exist_ok=True)
SHOT_DIR = BASE_DIR / "debug"
SHOT_DIR.mkdir(exist_ok=True)


def log(msg: str) -> None:
    print(f"[{datetime.now():%H:%M:%S}] {msg}", flush=True)


def shot(page: Page, nome: str) -> None:
    """Screenshot de diagnostico."""
    try:
        caminho = SHOT_DIR / f"{datetime.now():%Y%m%d_%H%M%S}_{nome}.png"
        page.screenshot(path=str(caminho), full_page=False)
        log(f"  screenshot -> {caminho.name}")
    except Exception as e:  # noqa: BLE001
        log(f"  (falha ao tirar screenshot: {e})")


# ----------------------------------------------------------------- login
def _em_login(page: Page) -> bool:
    return "/login" in page.url


def _tela_2fa(page: Page) -> bool:
    try:
        return page.get_by_text("código de segurança", exact=False).first.is_visible(
            timeout=1_500
        )
    except Exception:  # noqa: BLE001
        return False


def _tratar_2fa(page: Page) -> None:
    log("  >> 2FA: Omie pediu codigo de seguranca enviado ao e-mail")
    try:
        cb = page.locator("input[type=checkbox]").first
        if cb.is_visible(timeout=1_000) and not cb.is_checked():
            cb.check()
            log("  'Lembrar deste dispositivo' marcado")
    except Exception:  # noqa: BLE001
        log("  (nao consegui marcar o checkbox automaticamente)")

    if OTP:
        log("  preenchendo codigo via OMIE_OTP")
        campo = page.locator("input[type=number], input[type=tel], input[type=text]").first
        campo.fill(OTP)
        page.get_by_role("button", name="Validar").click()
        page.wait_for_url("**/gestao/**", timeout=60_000)
        return

    log("  >>> ACAO MANUAL: digite o codigo de 6 digitos (do e-mail) NA JANELA,")
    log("  >>> confirme 'Lembrar deste dispositivo' e clique Validar.")
    log("  >>> Aguardando concluir (ate 5 min)...")
    page.wait_for_url("**/gestao/**", timeout=300_000)


def _preencher_login(page: Page) -> None:
    page.wait_for_selector("#email", timeout=30_000)
    page.fill("#email", EMAIL)
    log("  e-mail preenchido, clicando Continuar")
    page.click("#btn-continue")

    page.wait_for_selector("#current-password", state="visible", timeout=30_000)
    page.fill("#current-password", SENHA)
    log("  senha preenchida, clicando Entrar")
    page.click("#btn-login")

    page.wait_for_timeout(3_000)
    if _tela_2fa(page):
        _tratar_2fa(page)


def fazer_login(page: Page) -> None:
    for tentativa in range(1, 4):
        log(f"1/5 Abrindo Omie (tentativa {tentativa})")
        page.goto(URL, wait_until="domcontentloaded", timeout=60_000)
        page.wait_for_timeout(3_000)

        if _em_login(page):
            log("  sem sessao valida -> fazendo login")
            _preencher_login(page)
        else:
            log("  sessao reaproveitada, ja autenticado")

        page.wait_for_timeout(4_000)
        if not _em_login(page):
            log("  ambiente autenticado, carregando")
            return
        if _tela_2fa(page):
            _tratar_2fa(page)
            if not _em_login(page):
                log("  ambiente autenticado, carregando")
                return
        log("  ainda no login, nova tentativa")
    raise RuntimeError("Nao autenticou (2FA pendente, sessao unica ou anti-bot)")


# ----------------------------------------------------------------- navegacao
def _abrir_financas(page: Page):
    """Retorna o ícone de Finanças na SIDEBAR (passar o mouse/clicar abre o
    flyout de relatórios, onde fica 'Exibir todas'). Recarrega se o SPA abrir
    em branco. O tile da home NÃO abre o flyout — abre só o módulo."""
    seletores = [
        'a.ui-sidebar-list-link.FIN',      # ícone da sidebar (abre o flyout)
        'a.tile__inner[data-id="FIN"]',    # fallback: tile/ícone do módulo
    ]
    for tentativa in range(1, 4):
        for sel in seletores:
            loc = page.locator(sel + ":visible").first
            try:
                loc.wait_for(state="visible", timeout=12_000)
                return loc
            except PWTimeout:
                continue
        log(f"  Financas nao apareceu (SPA em branco?) — recarregando (tentativa {tentativa})")
        page.reload(wait_until="domcontentloaded")
        try:
            page.wait_for_load_state("networkidle", timeout=20_000)
        except PWTimeout:
            pass
        page.wait_for_timeout(2_000)
    raise RuntimeError("Icone de Financas (sidebar) nao apareceu")


def abrir_relatorio(page: Page) -> None:
    try:
        page.wait_for_load_state("networkidle", timeout=30_000)
    except PWTimeout:
        pass
    page.wait_for_timeout(2_000)
    _fechar_popups_navegacao(page)   # notificacao + card Omie Cash, antes do relatorio abrir

    log("2/5 Abrindo 'Exibir todas' (contas a receber) pelo menu flutuante")
    # O menu de relatorios do Omie vem pre-renderizado OCULTO no DOM (um unico
    # <li data-slug="listar-todas-contas-receber">). O hover do icone $ da sidebar
    # deixou de abrir o flyout (a classe do icone mudou no layout novo), entao em
    # vez de depender do hover disparamos o CLIQUE DIRETO no item via JS — o
    # handler do SPA navega mesmo com o item escondido. Confirmado em 2026-11-06.
    sel = 'li[data-slug="listar-todas-contas-receber"]'
    # A SPA do Omie pode exibir um splash "Ajustando a performance do seu
    # aplicativo privado" (sobretudo ao REAPROVEITAR a sessao) e so monta o menu
    # flutuante oculto depois de terminar de inicializar. Espera o item aparecer
    # no DOM com paciencia, recarregando se demorar demais.
    montou = False
    for ronda in range(1, 4):              # ate 3 rondas (~30s cada), reload entre elas
        for _ in range(15):
            if page.locator(sel).count() > 0:
                montou = True
                break
            page.wait_for_timeout(2_000)
        if montou:
            break
        log(f"  menu nao montou (ronda {ronda}; splash de boot?) — recarregando")
        page.reload(wait_until="domcontentloaded")
        try:
            page.wait_for_load_state("networkidle", timeout=30_000)
        except PWTimeout:
            pass
        page.wait_for_timeout(3_000)
        _fechar_popups_navegacao(page)
    if not montou:
        raise RuntimeError("item 'listar-todas-contas-receber' nao apareceu no DOM")

    # grid pronto = existe um elemento VISIVEL com "... de N registros" (evita o
    # falso-positivo de casar com itens de menu ocultos).
    GRID_PRONTO = r"""() => [...document.querySelectorAll('*')].some(e => {
        const r = e.getBoundingClientRect();
        return r.width > 0 && r.height > 0 &&
               /\bde\s+[\d.]+\s+registros/i.test(e.textContent || '');
    })"""

    log("3/5 Clicando 'Exibir todas' e aguardando o grid")
    abriu = False
    for tentativa in range(1, 4):
        _fechar_popups(page)
        page.eval_on_selector(sel, "el => (el.querySelector('a') || el).click()")
        for _ in range(12):            # ate ~18s aguardando o grid montar
            page.wait_for_timeout(1_500)
            try:
                if page.evaluate(GRID_PRONTO):
                    abriu = True
                    break
            except Exception:  # noqa: BLE001
                pass
        if abriu:
            break
        log(f"  grid nao montou (tentativa {tentativa}) — repetindo clique")
    if not abriu:
        log("  (aviso: nao confirmei o rodape de registros; seguindo mesmo assim)")
    shot(page, "2_relatorio_aberto")


def _fechar_popups(page: Page) -> None:
    """Fecha SO o prompt de notificacoes do Omie ('Receba notificacoes...
    Eu quero!/Depois' -> clica 'Depois'/'Agora nao'). SEGURO para chamar com o
    relatorio e o dialogo de formato abertos: nao mexe em nenhum botao 'Fechar'
    de modal do Omie. Idempotente."""
    for txt in ("Depois", "Agora não", "Agora nao"):
        try:
            btn = page.get_by_text(txt, exact=False).first
            if btn.is_visible(timeout=1_000):
                btn.click()
                log(f"  popup fechado ('{txt}')")
                page.wait_for_timeout(500)
        except Exception:  # noqa: BLE001
            continue


def _fechar_popups_navegacao(page: Page) -> None:
    """Dispensa os popups promocionais sobrepostos LOGO APOS O LOGIN, ANTES de
    abrir o relatorio: o prompt de notificacoes + o card 'Omie Cash / Cartao
    Omie' (fecha num X). ATENCAO: os seletores de 'X'/'Fechar' tambem casam com
    o botao Fechar do modal do relatorio e do dialogo de formato, entao esta
    funcao so pode ser chamada enquanto NENHUM relatorio/dialogo do Omie esta
    aberto. Durante a exportacao, use _fechar_popups (so-notificacao)."""
    _fechar_popups(page)  # notificacao (seguro)
    # card promocional (Omie Cash / Cartao Omie): botao de fechar "X"
    for sel in (
        '[aria-label="Fechar"]', '[aria-label="fechar"]',
        '[aria-label="Close"]', '[aria-label="close"]',
        '.modal .close', '.oModal .close', 'button.close',
    ):
        try:
            btn = page.locator(sel + ":visible").first
            if btn.is_visible(timeout=800):
                btn.click()
                log(f"  card fechado ('{sel}')")
                page.wait_for_timeout(400)
        except Exception:  # noqa: BLE001
            continue


def exportar_excel(page: Page) -> Path:
    log("4/5 Aguardando o relatorio 'Exibir todas' carregar")
    try:
        page.wait_for_load_state("networkidle", timeout=90_000)
    except PWTimeout:
        pass
    # networkidle sozinho retorna cedo demais; ancora no rodape do grid
    # ("1 - 50 de N registros") pra garantir que a tabela montou de fato.
    try:
        page.get_by_text("registros", exact=False).first.wait_for(
            state="visible", timeout=90_000
        )
    except PWTimeout:
        log("  (aviso: rodape 'registros' nao apareceu no prazo; seguindo)")
    page.wait_for_timeout(2_500)
    _fechar_popups(page)
    shot(page, "3_antes_exportar")

    log("5/5 Exportar -> Planilha do Excel (XLSX)")
    _fechar_popups(page)
    # O item 'Exportar' vive num dropdown OCULTO (anexado ao body), aberto por um
    # icone que muda de posicao. Em vez de depender do toggle, disparamos o clique
    # direto no <a data-option="export"> via JS — o handler roda mesmo oculto.
    xlsx = page.locator(
        ".oReportOptions a.list-group-item", has_text="Planilha do Excel (XLSX)"
    ).first

    aberto = False
    for tentativa in range(1, 5):
        _fechar_popups(page)
        try:
            page.eval_on_selector('a[data-option="export"]', "el => el.click()")
        except Exception as e:  # noqa: BLE001
            log(f"  (tentativa {tentativa}: clique export falhou: {e})")
        page.wait_for_timeout(1_200)
        try:
            xlsx.wait_for(state="visible", timeout=8_000)
            aberto = True
            break
        except PWTimeout:
            log(f"  dialogo de formato nao abriu (tentativa {tentativa}) — repetindo")
            # tenta tambem via toggle visivel antes de repetir
            for sel in ('[data-toggle="dropdown"]', 'a.dropdown-toggle', 'button.dropdown-toggle'):
                try:
                    page.locator(sel + ":visible").first.click(timeout=1_000)
                    page.wait_for_timeout(400)
                except Exception:  # noqa: BLE001
                    continue
    if not aberto:
        xlsx.wait_for(state="visible", timeout=10_000)
    shot(page, "4_dialogo_formatos")

    with page.expect_download(timeout=90_000) as dl_info:
        xlsx.click()
    download = dl_info.value

    sugerido = download.suggested_filename or "contas_a_receber.xlsx"
    sufixo = Path(sugerido).suffix or ".xlsx"
    destino = DOWNLOAD_DIR / f"contas_a_receber_todas_{datetime.now():%Y%m%d_%H%M%S}{sufixo}"
    download.save_as(str(destino))
    log(f"  arquivo salvo -> {destino}")
    return destino


def _visivel(loc) -> bool:  # noqa: ANN001
    try:
        return loc.is_visible(timeout=1_500)
    except Exception:  # noqa: BLE001
        return False


# --------------------------------------------------------------------- main
def main() -> int:
    if not EMAIL or not SENHA:
        log("ERRO: defina OMIE_EMAIL e OMIE_SENHA no arquivo .env")
        return 2

    perfil = BASE_DIR / ".perfil"
    with sync_playwright() as p:
        context = p.chromium.launch_persistent_context(
            user_data_dir=str(perfil),
            headless=HEADLESS,
            slow_mo=SLOWMO,
            accept_downloads=True,
            args=["--disable-blink-features=AutomationControlled"],
            viewport={"width": 1440, "height": 900},
        )
        context.add_init_script(
            "Object.defineProperty(navigator,'webdriver',{get:()=>undefined});"
        )
        page = context.pages[0] if context.pages else context.new_page()
        try:
            fazer_login(page)
            abrir_relatorio(page)
            destino = exportar_excel(page)
            log(f"SUCESSO: {destino}")
            return 0
        except Exception as e:  # noqa: BLE001
            log(f"FALHA: {type(e).__name__}: {e}")
            shot(page, "erro")
            return 1
        finally:
            context.close()


if __name__ == "__main__":
    sys.exit(main())
