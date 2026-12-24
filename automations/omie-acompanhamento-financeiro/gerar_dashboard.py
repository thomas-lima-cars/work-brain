"""
Gera um dashboard HTML (local, autossuficiente) a partir do Excel
"Contas a receber em aberto" exportado do Omie.

- Le o .xlsx mais recente de downloads/ (ou um caminho passado por argumento).
- Estrutura do Excel (mapeada em 2026-10-20): linha 1 = titulo, linha 2 =
  cabecalhos, linha 3 = totais, dados da linha 4 em diante; 31 colunas.
- Emite um HTML unico, sem dependencia de internet (CSS/JS inline), com os
  dados embutidos como JSON. NAO sobe pro Git (dados reais + PII) -> sai em
  saida-real/ (git-ignored).
- Estetica: design system Cars2You (glassmorphism, temas claro/escuro),
  herdado dos paineis "precificacao" e "radar-de-estoque".

Uso:
    ./.venv/Scripts/python.exe gerar_dashboard.py [caminho_do_xlsx]
"""

from __future__ import annotations

import json
import os
import re
import shutil
import sys
from collections import defaultdict
from datetime import date, datetime, timedelta
from pathlib import Path

from openpyxl import load_workbook

BASE_DIR = Path(__file__).resolve().parent
DOWNLOAD_DIR = BASE_DIR / "downloads"
OUT_DIR = BASE_DIR / "saida-real"
OUT_DIR.mkdir(exist_ok=True)

# cache placa->categoria (Leve/Pesado/Não informada) gerado offline via MCP
# (conector cars2you-readonly -> réplica de produção). Se existir, dispensa a VPN.
CAT_CACHE = DOWNLOAD_DIR / "categorias-cache.json"

# cache placa->comitente (= anunciante/loja do veículo em cars2you_production:
# placa -> vehicles.shop_id -> shops.name, pegando o veículo mais recente).
# Gerado offline via MCP. Substitui o "Vendedor" cru do Omie (texto sujo) pelo
# comitente oficial do sistema. Placa fora do cache mantém o texto do Omie.
COMIT_CACHE = DOWNLOAD_DIR / "comitentes-cache.json"
# Comitente = anunciante (shops.name) do veiculo em sistema, SEM consolidar (cada
# loja vem com o nome exato do sistema). Multifrota (agregadora) e lojas de teste
# ficam FORA do cache de proposito -> caem no texto cru do Omie (col Vendedor).

# .env do banco (cars2you_production). Ordem: variável OMIE_DB_ENV > ".env.db"
# nesta pasta (pacote standalone) > o .env da frente de recomendacao (work-brain).
def _env_db_path() -> Path:
    p = os.environ.get("OMIE_DB_ENV", "").strip()
    if p:
        return Path(p)
    local = BASE_DIR / ".env.db"
    if local.exists():
        return local
    return BASE_DIR.parent / "match-comprador-veiculo" / ".env"


ENV_DB = _env_db_path()
_PLACA_RE = re.compile(r"^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$")
# planilha de carteiras (CNPJ -> Consultor Responsavel)
DOWNLOADS_DIR = Path.home() / "Downloads"
# Fonte da carteira: a planilha "viva" vive no SharePoint (OneDrive do Donizeti,
# compartilhada). Adicionando-a ao OneDrive ("Adicionar atalho ao OneDrive"), o
# arquivo fica sincronizado localmente e sempre atualizado. O gerador procura o
# "carteiras-cars2you-*.xlsx" mais recente (mtime) entre estas raizes, entao a
# copia viva vence a estatica de Downloads. CARTEIRAS_PATH (env) sobrepoe tudo:
# pode ser o .xlsx direto ou uma pasta onde procurar.
CARTEIRAS_PATH = os.environ.get("CARTEIRAS_PATH", "").strip()
# Fonte PRINCIPAL desde 11/12/2026: o carteira-comercial.json que o workflow
# n8n "Carteira Comercial" (ksZI8cqSbexqLOre) publica todo dia as 6h em
# sites/N8N > Documentos Compartilhados > Radar de Estoque/_dados, lido da mesma
# planilha da area comercial. E o mesmo arquivo que o Radar e o Painel de
# Eventos Cars2You leem. Chega aqui pela pasta sincronizada pelo OneDrive (o
# gerador procura nas raizes abaixo) ou por CARTEIRA_JSON (caminho do arquivo).
# Sem ele, cai na planilha .xlsx (reserva, como antes).
CARTEIRA_JSON = os.environ.get("CARTEIRA_JSON", "").strip()
_CARTEIRA_JSON_NOME = "carteira-comercial.json"
_CARTEIRAS_GLOB = "carteiras-cars2you-*.xlsx"
_CARTEIRAS_RAIZES = [
    DOWNLOADS_DIR,
    Path.home() / "OneDrive - AUTOMAKERS INTERMEDIACOES E NEGOCIOS LTDA",
    Path.home() / "AUTOMAKERS INTERMEDIACOES E NEGOCIOS LTDA",
    Path.home() / "OneDrive",
]

# Colunas (1-indexadas) do relatorio "Exibir todas" (cabecalho na linha 3,
# dados da linha 4; 36 colunas; sem linha de totais).
COL = {
    "situacao": 1,
    "documento": 2,
    "parcela": 3,
    "nota_fiscal": 4,
    "nome_fantasia": 5,
    "previsao": 6,
    "ult_recebimento": 7,
    "valor_conta": 8,
    "valor_liquido": 9,
    "impostos": 10,
    "desconto": 11,
    "juros": 12,
    "recebido": 13,       # Valor Recebido
    "a_receber": 14,
    "categoria": 15,
    "operacao": 16,
    "vendedor": 17,
    "projeto": 18,
    "conta": 19,
    "vencimento": 23,
    "emissao": 24,        # Data de Emissao
    "cliente": 26,        # Razao Social
    "cnpj_cpf": 27,
    "tags": 30,
    "inclusao": 32,       # Inclusao (data/hora em que o titulo entrou no Omie)
}

# Filtro do dashboard (definido pelo Everton em 2026-10-21):
# só títulos atrasados da categoria de serviços prestados.
SIT_FILTRO = {
    "Atrasado", "Atrasado (boleto gerado)", "Atrasado (bloqueado)",
    "A vencer", "A vencer (boleto gerado)", "Vence hoje (boleto gerado)",
}
CAT_FILTRO = "Clientes - Serviços Prestados"
# Recorte temporal: o dashboard mostra só dados de 2026 em diante, exigido tanto
# no VENCIMENTO quanto na INCLUSÃO (data em que o título entrou no Omie).
ANO_MIN = 2026


def log(msg: str) -> None:
    print(f"[{datetime.now():%H:%M:%S}] {msg}", flush=True)


def xlsx_mais_recente() -> Path:
    # prioriza o novo relatorio "todas"; cai no padrao antigo se nao houver
    arquivos = sorted(DOWNLOAD_DIR.glob("contas_a_receber_todas_*.xlsx")) or sorted(
        DOWNLOAD_DIR.glob("contas_a_receber_*.xlsx")
    )
    if not arquivos:
        raise SystemExit(f"Nenhum .xlsx encontrado em {DOWNLOAD_DIR}")
    return arquivos[-1]


def iso(v) -> str | None:
    if isinstance(v, (datetime, date)):
        return v.date().isoformat() if isinstance(v, datetime) else v.isoformat()
    return None


def num(v) -> float:
    if v is None:
        return 0.0
    if isinstance(v, (int, float)):
        return float(v)
    try:
        return float(str(v).replace(".", "").replace(",", ".").replace("R$", "").strip())
    except ValueError:
        return 0.0


def texto(v) -> str:
    return "" if v is None else str(v).strip()


def ler(caminho: Path) -> tuple[list[dict], dict]:
    wb = load_workbook(caminho, data_only=True, read_only=True)
    ws = wb.active
    linhas = list(ws.iter_rows(values_only=True))
    wb.close()

    registros: list[dict] = []
    for row in linhas[3:]:  # cabecalho na linha 3 -> dados da linha 4 em diante
        if not row:
            continue

        def g(chave: str):
            ci = COL[chave]
            return row[ci - 1] if len(row) >= ci else None

        a_receber = num(g("a_receber"))
        situacao = texto(g("situacao"))
        categoria = texto(g("categoria")) or "(sem categoria)"
        if situacao not in SIT_FILTRO:          # só Atrasado / (boleto gerado) / (bloqueado)
            continue
        if categoria != CAT_FILTRO:             # só "Clientes - Serviços Prestados"
            continue
        if a_receber <= 0:
            continue
        _venc = _date(g("vencimento"))          # recorte: só 2026 em diante
        if _venc is not None and _venc.year < ANO_MIN:
            continue
        _incl = _date(g("inclusao"))            # recorte extra: só incluídos em 2026+
        if _incl is not None and _incl.year < ANO_MIN:
            continue
        # remove veículos sem placa (nota de serviço "RPS", "TOYOTA" etc.)
        _doc = texto(g("documento"))
        _pn = re.sub(r"[^A-Z0-9]", "", _doc.upper())
        if not (_PLACA_RE.match(_pn) and not _doc.upper().startswith("RPS") and _pn != "TOYOTA"):
            continue
        cliente = texto(g("cliente")) or texto(g("nome_fantasia"))
        if cliente == "":
            continue

        registros.append(
            {
                "cliente": cliente,
                "cnpj": texto(g("cnpj_cpf")),
                "situacao": situacao,
                "tags": texto(g("tags")),
                "categoria": categoria,
                "conta": texto(g("conta")) or "(sem conta)",
                "vendedor": texto(g("vendedor")) or "(sem vendedor)",
                "projeto": texto(g("projeto")),
                "origem": texto(g("operacao")),
                "documento": texto(g("documento")),
                "numero": texto(g("documento")),
                "parcela": texto(g("parcela")),
                "pedido": "",
                "emissao": iso(g("emissao")),
                "vencimento": iso(g("vencimento")),
                "previsao": iso(g("previsao")),
                "valor_conta": num(g("valor_conta")),
                "valor_liquido": num(g("valor_liquido")),
                "recebido": num(g("recebido")),
                "a_receber": a_receber,
            }
        )

    # sem linha de totais no relatorio "todas": soma a partir dos dados em aberto
    totais = {
        "valor_conta": sum(r["valor_conta"] for r in registros),
        "valor_liquido": sum(r["valor_liquido"] for r in registros),
        "recebido": sum(r["recebido"] for r in registros),
        "a_receber": sum(r["a_receber"] for r in registros),
    }
    return registros, totais


def _placa_de(doc: str):
    n = re.sub(r"[^A-Z0-9]", "", (doc or "").upper())
    if _PLACA_RE.match(n) and not (doc or "").upper().startswith("RPS") and n != "TOYOTA":
        return n
    return None


def _ler_env(caminho: Path) -> dict:
    env = {}
    for ln in caminho.read_text(encoding="utf-8").splitlines():
        ln = ln.strip()
        if ln and not ln.startswith("#") and "=" in ln:
            k, v = ln.split("=", 1)
            env[k.strip()] = v.strip().strip('"').strip("'")
    return env


def _categoria_por_placa(placas: set) -> dict:
    """Banco: placa -> 'Leve'/'Pesado'/'Não informada'. Placas fora do retorno
    nao estao cadastradas."""
    if not placas:
        return {}
    from sqlalchemy import create_engine, text, bindparam
    from sqlalchemy.engine import URL

    env = _ler_env(ENV_DB)
    eng = create_engine(
        URL.create("mysql+pymysql", username=env["DB_USER"], password=env["DB_PASSWORD"],
                   host=env["DB_HOST"], port=int(env.get("DB_PORT", 3306)), database=env["DB_NAME"]),
        pool_pre_ping=True, connect_args={"connect_timeout": 20},
    )
    q = text(
        "SELECT UPPER(REPLACE(v.plate,'-','')) AS placa, cg.name AS grupo "
        "FROM vehicles v LEFT JOIN categories c ON c.id=v.category_id "
        "LEFT JOIN category_groups cg ON cg.id=c.category_group_id "
        "WHERE UPPER(REPLACE(v.plate,'-','')) IN :ps"
    ).bindparams(bindparam("ps", expanding=True))
    grupos = defaultdict(set)
    with eng.connect() as cx:
        for r in cx.execute(q, {"ps": sorted(placas)}).fetchall():
            grupos[r[0]].add(r[1])
    res = {}
    for p, g in grupos.items():
        res[p] = "Leve" if "Leves" in g else "Pesado" if "Pesados" in g else "Não informada"
    return res


def _categoria_cache(placas: set) -> dict | None:
    """Fallback sem VPN: cache placa->rótulo gerado via MCP (conector
    cars2you-readonly). Retorna None se o arquivo não existir."""
    if not CAT_CACHE.exists():
        return None
    import json as _json
    cache = _json.loads(CAT_CACHE.read_text(encoding="utf-8"))
    return {p: cache[p] for p in placas if p in cache}


def enriquecer_categoria(registros: list[dict]) -> None:
    """Adiciona r['categoria_veiculo']: Leve/Pesado/Não informada/Não cadastrado/
    Sem placa. Banco primeiro (VPN); se indisponivel, cai no cache do MCP; só
    então degrada para 'N/D'."""
    for r in registros:
        r["placa"] = _placa_de(r.get("documento", ""))
    placas = {r["placa"] for r in registros if r["placa"]}
    try:
        mapa = _categoria_por_placa(placas)
        log(f"  categoria do veiculo: banco (réplica) -> {len(mapa)} placas em vehicles")
    except Exception as e:  # noqa: BLE001
        mapa = _categoria_cache(placas)
        if mapa is None:
            log(f"  (categoria do veiculo indisponivel: {type(e).__name__}: {e}) -> N/D")
            for r in registros:
                r["categoria_veiculo"] = "N/D"
            return
        log(f"  categoria do veiculo: banco off ({type(e).__name__}); "
            f"cache MCP ({CAT_CACHE.name}) -> {len(mapa)} placas em vehicles")
    for r in registros:
        if not r["placa"]:
            r["categoria_veiculo"] = "Sem placa"
        elif r["placa"] not in mapa:
            r["categoria_veiculo"] = "Não cadastrado"
        else:
            r["categoria_veiculo"] = mapa[r["placa"]]
    ok = sum(1 for r in registros if r["categoria_veiculo"] in ("Leve", "Pesado"))
    log(f"  categoria do veiculo: {ok}/{len(registros)} classificados (Leve/Pesado)")


def _comitente_cache() -> dict:
    """placa -> comitente (anunciante/loja em sistema). {} se o arquivo faltar."""
    if not COMIT_CACHE.exists():
        return {}
    import json as _json
    return _json.loads(COMIT_CACHE.read_text(encoding="utf-8"))


def enriquecer_comitente(registros: list[dict]) -> None:
    """Troca r['vendedor'] (o comitente, vindo cru da col 'Vendedor' do Omie) pelo
    anunciante oficial do veiculo em sistema (shops.name), resolvido por placa.
    Placa fora do cadastro mantem o texto do Omie."""
    cache = _comitente_cache()
    if not cache:
        log("  comitente: cache ausente -> mantem texto do Omie")
        return
    n = 0
    for r in registros:
        placa = r.get("placa") or _placa_de(r.get("documento", ""))
        anun = cache.get(placa)
        if anun:
            r["vendedor"] = anun   # anunciante em sistema
            n += 1
        # senao: mantem o texto cru do Omie ja em r["vendedor"] (ex.: Multifrota)
    log(f"  comitente (anunciante em sistema): {n}/{len(registros)} resolvidos")


def _carteiras_arquivo() -> Path | None:
    """Acha a planilha de carteiras mais recente. Prioridade: CARTEIRAS_PATH
    (arquivo .xlsx ou pasta); senão a de maior mtime entre Downloads e as pastas
    do OneDrive/SharePoint sincronizadas — a cópia viva do SharePoint vence a
    estática. Ignora temporários do Excel ('~$...')."""
    cands: list[Path] = []
    if CARTEIRAS_PATH:
        p = Path(CARTEIRAS_PATH)
        if p.is_file():
            return p
        if p.is_dir():
            cands += list(p.glob(_CARTEIRAS_GLOB))
    for raiz in _CARTEIRAS_RAIZES:
        if not raiz.exists():
            continue
        # atalho de arquivo (raiz) ou de pasta (até 2 níveis) no OneDrive
        for pat in (_CARTEIRAS_GLOB, f"*/{_CARTEIRAS_GLOB}", f"*/*/{_CARTEIRAS_GLOB}"):
            try:
                cands += list(raiz.glob(pat))
            except OSError:
                pass
    cands = [c for c in cands if not c.name.startswith("~$")]
    if not cands:
        return None
    # Despriorisa copias manuais ("... - Copiar.xlsx" / "... - Copy.xlsx"): a
    # planilha viva (nome limpo, sincronizada do SharePoint) vence mesmo que a
    # copia seja mais recente. So cai nas copias se nao houver nada limpo.
    _copia = re.compile(r"-\s*(copiar|copy)\b", re.IGNORECASE)
    vivos = [c for c in cands if not _copia.search(c.stem)]
    return max(vivos or cands, key=lambda c: c.stat().st_mtime)


def _carteira_json_arquivo() -> Path | None:
    """Acha o carteira-comercial.json: CARTEIRA_JSON, senão o mais recente
    (mtime) nas pastas sincronizadas do OneDrive/SharePoint (até 2 níveis)."""
    if CARTEIRA_JSON:
        p = Path(CARTEIRA_JSON)
        return p if p.is_file() else None
    cands: list[Path] = []
    for raiz in _CARTEIRAS_RAIZES[1:]:  # Downloads fica fora: lá só cópia velha
        if not raiz.exists():
            continue
        for pat in (_CARTEIRA_JSON_NOME, f"*/{_CARTEIRA_JSON_NOME}", f"*/*/{_CARTEIRA_JSON_NOME}"):
            try:
                cands += list(raiz.glob(pat))
            except OSError:
                pass
    return max(cands, key=lambda c: c.stat().st_mtime) if cands else None


def _consultor_por_cnpj_json() -> dict:
    """carteira-comercial.json (n8n Carteira Comercial): {consultores: [..],
    cnpj: {cnpj14: índice}}. Vazio se o arquivo não existe ou não serve."""
    arq = _carteira_json_arquivo()
    if arq is None:
        return {}
    c = json.loads(arq.read_text(encoding="utf-8"))
    cons = c.get("consultores") or []
    mapa = {cnpj: cons[i] for cnpj, i in (c.get("cnpj") or {}).items()
            if isinstance(i, int) and 0 <= i < len(cons)}
    idade = ""
    try:
        utc = datetime.fromisoformat(str(c.get("gerado_em_utc", "")).replace("Z", "+00:00"))
        dias = (datetime.now(utc.tzinfo) - utc).total_seconds() / 86400
        idade = f", {dias:.1f} dia(s)"
    except ValueError:
        pass
    log(f"  carteira: carteira-comercial.json gerado em {c.get('gerado_em', '?')}{idade} "
        f"({len(mapa)} CNPJ, {len(cons)} consultores; {arq.parent})")
    return mapa


def _consultor_por_cnpj() -> dict:
    """CNPJ -> consultor. Primeiro o carteira-comercial.json do n8n (diário);
    sem ele, a planilha de carteiras mais recente (carteiras-cars2you-*.xlsx),
    aba 'Todos os Clientes': CNPJ (col 2) -> Consultor Responsável (col 7)."""
    try:
        mapa = _consultor_por_cnpj_json()
    except Exception as e:  # noqa: BLE001
        log(f"  (carteira-comercial.json ilegível: {type(e).__name__}: {e}; caindo na planilha)")
        mapa = {}
    if mapa:
        return mapa
    log("  carteira: sem carteira-comercial.json, usando a planilha .xlsx (reserva)")
    arq = _carteiras_arquivo()
    if arq is None:
        return {}
    log(f"  carteira: usando {arq.name} ({arq.parent})")
    wb = load_workbook(arq, data_only=True, read_only=True)
    ws = wb["Todos os Clientes"] if "Todos os Clientes" in wb.sheetnames else wb.active
    mapa = {}
    for row in list(ws.iter_rows(values_only=True))[1:]:  # pula cabeçalho
        if not row:
            continue
        cnpj = re.sub(r"\D", "", str(row[1] or "")) if len(row) > 1 else ""
        cons = (str(row[6]).strip() if len(row) > 6 and row[6] else "")
        if cnpj and cons:
            mapa[cnpj] = cons
    wb.close()
    return mapa


def enriquecer_consultor(registros: list[dict]) -> None:
    """Adiciona r['consultor'] cruzando o CNPJ com a planilha de carteiras."""
    try:
        mapa = _consultor_por_cnpj()
    except Exception as e:  # noqa: BLE001
        log(f"  (consultor indisponivel: {type(e).__name__}: {e})")
        mapa = {}
    for r in registros:
        d = re.sub(r"\D", "", r.get("cnpj", ""))
        r["consultor"] = mapa.get(d) or "Sem consultor"
    ok = sum(1 for r in registros if r["consultor"] != "Sem consultor")
    log(f"  consultor: {ok}/{len(registros)} com carteira")


# --------------------------------------------------------------- funil financeiro
# Feriados nacionais (BR) usados na contagem de dias uteis de antecedencia.
# Cobre 2025-2027 (onde estao os recebimentos do extrato). Feriados
# municipais/estaduais nao entram.
_FER = [
    # 2025
    (2025, 1, 1), (2025, 3, 3), (2025, 3, 4), (2025, 4, 18), (2025, 4, 21),
    (2025, 5, 1), (2025, 6, 19), (2025, 9, 7), (2025, 10, 12), (2025, 11, 2),
    (2025, 11, 15), (2025, 11, 20), (2025, 12, 25),
    # 2026
    (2026, 1, 1), (2026, 2, 16), (2026, 2, 17), (2026, 4, 3), (2026, 4, 21),
    (2026, 5, 1), (2026, 6, 4), (2026, 9, 7), (2026, 10, 12), (2026, 11, 2),
    (2026, 11, 15), (2026, 11, 20), (2026, 12, 25),
    # 2027
    (2027, 1, 1), (2027, 2, 8), (2027, 2, 9), (2027, 3, 26), (2027, 4, 21),
    (2027, 5, 1), (2027, 5, 27), (2027, 9, 7), (2027, 10, 12), (2027, 11, 2),
    (2027, 11, 15), (2027, 11, 20), (2027, 12, 25),
]
FERIADOS = {date(y, m, d) for (y, m, d) in _FER}


def _date(v):
    if isinstance(v, datetime):
        return v.date()
    if isinstance(v, date):
        return v
    return None


def _atraso_util(receb, venc):
    """Dias uteis de ATRASO: dias uteis apos o vencimento ate o recebimento.
    Retorna 0 se pago ate o vencimento (dentro do prazo); None sem data."""
    if receb is None or venc is None:
        return None
    if receb <= venc:
        return 0  # dentro do prazo (pago no dia ou antes)
    n, d = 0, venc + timedelta(days=1)
    while d <= receb:
        if d.weekday() < 5 and d not in FERIADOS:
            n += 1
        d += timedelta(days=1)
    return n


def _bucket_funil(atr):
    """Dentro do prazo = pago ate o vencimento; D3 = 1-3 dias uteis de atraso;
    D4 a D7 = 4-7; D8+ = 8 ou mais."""
    if atr is None or atr <= 0:
        return "prazo"
    if atr <= 3:
        return "d3"
    if atr <= 7:
        return "d47"
    return "d8"


def ler_funil(caminho: Path, cons_map: dict) -> dict:
    """Funil de recebimento (Clientes - Serviços Prestados). Emite os registros
    (um por título) para o front filtrar por comitente, vendedor e mês.
    - Recebido -> bucket por ATRASO em dias uteis ao vencimento
      (prazo/d3/d47/d8). - Cancelado -> 'cancel'. Multa ignorada.
    - mês = mês do VENCIMENTO. O range de meses cobre todo serviço prestado
      (qualquer situação), do menor ao maior vencimento.
    """
    wb = load_workbook(caminho, data_only=True, read_only=True)
    ws = wb.active
    linhas = list(ws.iter_rows(values_only=True))
    wb.close()

    regs: list[dict] = []
    com_tot: dict = defaultdict(float)
    ven_tot: dict = defaultdict(float)
    meses_dado: set = set()
    comit_cache = _comitente_cache()   # placa -> anunciante (comitente em sistema)

    for row in linhas[3:]:
        if not row:
            continue

        def g(chave: str):
            ci = COL[chave]
            return row[ci - 1] if len(row) >= ci else None

        if texto(g("categoria")) != CAT_FILTRO:
            continue
        venc = _date(g("vencimento"))
        if venc is not None and venc.year < ANO_MIN:   # recorte: só 2026 em diante
            continue
        incl = _date(g("inclusao"))                    # recorte extra: só incluídos em 2026+
        if incl is not None and incl.year < ANO_MIN:
            continue
        if venc is not None:
            meses_dado.add((venc.year, venc.month))

        situacao = texto(g("situacao"))
        atr = None
        if situacao == "Recebido":
            val = num(g("recebido")) or num(g("valor_conta"))
            atr = _atraso_util(_date(g("ult_recebimento")), venc)
            b = _bucket_funil(atr)
        elif situacao == "Cancelado":
            val = num(g("valor_conta"))
            b = "cancel"
        else:
            continue
        if val <= 0:
            continue

        _pl = _placa_de(texto(g("documento")))
        comit = comit_cache.get(_pl) or texto(g("vendedor")) or "(sem comitente)"
        vend = cons_map.get(re.sub(r"\D", "", texto(g("cnpj_cpf")))) or "Sem vendedor"
        mes = f"{venc.year:04d}-{venc.month:02d}" if venc else "—"
        regs.append({
            "c": comit, "v": vend, "m": mes, "b": b, "val": round(val, 2),
            # campos extras p/ o analítico de recebidos (aba Funil)
            "cli": texto(g("cliente")) or texto(g("nome_fantasia")),
            "doc": texto(g("documento")),
            "cnpj": texto(g("cnpj_cpf")),
            "venc": iso(g("vencimento")),
            "receb": iso(g("ult_recebimento")),
            "atr": atr,
        })
        if b != "cancel":
            com_tot[comit] += val
            ven_tot[vend] += val

    comitentes = [k for k, _ in sorted(com_tot.items(), key=lambda x: -x[1])]
    vendedores = [k for k, _ in sorted(ven_tot.items(), key=lambda x: -x[1])]

    # range de meses = do menor ao maior vencimento COM dado, descartando
    # outliers isolados (gap > 12 meses do bloco principal). Ex.: 1 título de
    # 2002 nao deve criar ~20 anos de meses vazios.
    dm = sorted(meses_dado)

    def _ordm(t):
        return t[0] * 12 + (t[1] - 1)

    while len(dm) > 1 and _ordm(dm[1]) - _ordm(dm[0]) > 12:
        dm = dm[1:]
    while len(dm) > 1 and _ordm(dm[-1]) - _ordm(dm[-2]) > 12:
        dm = dm[:-1]

    meses = []
    if dm:
        y, m = dm[0]
        while (y, m) <= dm[-1]:
            meses.append(f"{y:04d}-{m:02d}")
            m += 1
            if m > 12:
                m, y = 1, y + 1

    return {
        "regs": regs,
        "comitentes": comitentes,
        "vendedores": vendedores,
        "meses": meses,
    }


CAT_TAXA = "TAXA DE CANCELAMENTO"


def _status_taxa(situacao: str) -> str:
    """Mapeia a situação do Omie para o status da taxa no dashboard."""
    s = situacao or ""
    if s.startswith("Recebido"):
        return "recebido"
    if s.startswith("Atrasado"):
        return "atrasado"
    if s.startswith("A vencer") or s.startswith("Vence hoje"):
        return "avencer"
    if s.startswith("Cancelado"):
        return "cancel"
    return "outro"


def _range_meses(meses_dado: set) -> list:
    """Do menor ao maior (ano,mês), descartando outliers isolados (gap > 12m)."""
    dm = sorted(meses_dado)

    def _ordm(t):
        return t[0] * 12 + (t[1] - 1)

    while len(dm) > 1 and _ordm(dm[1]) - _ordm(dm[0]) > 12:
        dm = dm[1:]
    while len(dm) > 1 and _ordm(dm[-1]) - _ordm(dm[-2]) > 12:
        dm = dm[:-1]
    meses = []
    if dm:
        y, m = dm[0]
        while (y, m) <= dm[-1]:
            meses.append(f"{y:04d}-{m:02d}")
            m += 1
            if m > 12:
                m, y = 1, y + 1
    return meses


def ler_taxa_cancelamento(caminho: Path, cons_map: dict) -> dict:
    """Taxa de cancelamento (categoria própria no Omie). Cada título = uma placa
    cuja venda foi cancelada e gerou taxa. Recorte 2026+ (vencimento e inclusão),
    igual ao resto do dash. Comitente = texto cru do Omie (col Vendedor) nesta aba
    — sem o anunciante-em-sistema (cache), pra não duplicar. Consultor via carteira
    (CNPJ). Status derivado da situação do Omie.

    Observação de dados: os títulos com situação "Cancelado" usam documento = RPS
    (nota de serviço), SEM placa, e não cruzam por placa nem CNPJ com as taxas;
    por isso a aba se baseia nesta categoria, que já é o registro "taxa gerada
    para a placa X".
    """
    wb = load_workbook(caminho, data_only=True, read_only=True)
    ws = wb.active
    linhas = list(ws.iter_rows(values_only=True))
    wb.close()

    regs: list[dict] = []
    com_tot: dict = defaultdict(float)
    meses_dado: set = set()

    for row in linhas[3:]:
        if not row:
            continue

        def g(chave: str):
            ci = COL[chave]
            return row[ci - 1] if len(row) >= ci else None

        if texto(g("categoria")) != CAT_TAXA:
            continue
        venc = _date(g("vencimento"))
        if venc is not None and venc.year < ANO_MIN:
            continue
        incl = _date(g("inclusao"))
        if incl is not None and incl.year < ANO_MIN:
            continue
        if venc is not None:
            meses_dado.add((venc.year, venc.month))

        conta = num(g("valor_conta"))
        pago = num(g("recebido"))
        aberto = num(g("a_receber"))
        if conta <= 0 and pago <= 0 and aberto <= 0:
            continue

        st = _status_taxa(texto(g("situacao")))
        pl = _placa_de(texto(g("documento")))
        # comitente = texto cru do Omie (col Vendedor). Nesta aba NÃO usamos o
        # anunciante-em-sistema (cache) de propósito: a mistura dos dois gera
        # duplicatas ("LM" × "LM Transportes"). A decisão comitente=anunciante
        # de 17/11 vale só para a aba Carteira.
        comit = texto(g("vendedor")) or "(sem comitente)"
        vend = cons_map.get(re.sub(r"\D", "", texto(g("cnpj_cpf")))) or "Sem vendedor"
        mes = f"{venc.year:04d}-{venc.month:02d}" if venc else "—"
        regs.append({
            "doc": texto(g("documento")),
            "pl": pl or "",
            "cli": texto(g("cliente")) or texto(g("nome_fantasia")),
            "cnpj": texto(g("cnpj_cpf")),
            "c": comit, "v": vend, "m": mes, "st": st,
            "venc": iso(g("vencimento")),
            "receb": iso(g("ult_recebimento")),
            "conta": round(conta, 2),
            "pago": round(pago, 2),
            "aberto": round(aberto, 2),
        })
        com_tot[comit] += conta

    comitentes = [k for k, _ in sorted(com_tot.items(), key=lambda x: -x[1])]
    return {
        "regs": regs,
        "comitentes": comitentes,
        "meses": _range_meses(meses_dado),
    }


def montar_html(registros: list[dict], totais: dict, fonte: str, funil: dict,
                cancel: dict) -> str:
    hoje = date.today().isoformat()
    payload = {
        "registros": registros,
        "totais": totais,
        "funil": funil,
        "cancel": cancel,
        "meses": funil.get("meses", []),
        "hoje": hoje,
        "fonte": fonte,
        "escopo": "A vencer + Atrasados · Clientes - Serviços Prestados",
        "fonte_omie": "Omie → Finanças → Contas a Receber" + (
            " (API)" if fonte.startswith("api_") else ""),
        "gerado_em": datetime.now().strftime("%d/%m/%Y %H:%M"),
    }
    dados_json = json.dumps(payload, ensure_ascii=False)
    return HTML_TEMPLATE.replace("/*__DADOS__*/", dados_json)


# --------------------------------------------------------------- template HTML
# Design system Cars2You (tokens herdados dos paineis precificacao/radar).
HTML_TEMPLATE = r"""<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Acompanhamento Financeiro — Cars2You</title>
<style>
:root{
  --marca-azul:#1523A0; --marca-azul-claro:#487DEA; --marca-cinza:#E4E6E6;
  --marca-vinho:#6F4047; --marca-vermelho:#7F1112;
  --d-verde:#0E7C55; --d-verde-vivo:#35C08A; --d-vermelho-vivo:#EF5B60;
  --r-g:22px; --r-m:14px; --r-p:11px; --gap:16px; --topo-h:68px;
  --fonte:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,"Noto Sans",sans-serif;
}
:root,[data-tema="claro"]{
  color-scheme:light;
  --fundo:#D8E1E9;
  --fundo-veu:radial-gradient(420px 300px at 0% -14%,rgba(255,255,255,.72),transparent 70%),
    radial-gradient(1200px 900px at 100% 100%,rgba(128,155,178,.50),transparent 66%);
  --superficie:#FAFCFD; --superficie-2:#EDF1F5; --borda:#E3E9EE; --borda-forte:#C9D4DD;
  --texto:#3A4552; --texto-2:#55626F; --texto-3:#6F7D89;
  --acento:#3A4552; --acento-cheio:var(--marca-azul-claro); --acento-veu:rgba(58,69,82,.07);
  --positivo:#0C6E4B; --negativo:var(--marca-vermelho); --atencao:var(--marca-vinho);
  --grade:rgba(23,33,43,.06);
  --sombra:0 1px 1px rgba(23,33,43,.03),0 6px 16px rgba(23,33,43,.05),
    0 18px 44px rgba(23,33,43,.07),inset 0 1px 0 rgba(255,255,255,.85);
  --cartao-borda:1px solid rgba(255,255,255,.72);
  --cartao-fundo:linear-gradient(155deg,rgba(255,255,255,.82) 0%,rgba(255,255,255,.95) 58%);
  --cartao-blur:blur(18px) saturate(115%);
  --brilho:radial-gradient(420px 260px at 0% 0%,rgba(86,112,138,.13),transparent 72%);
}
[data-tema="escuro"]{
  color-scheme:dark;
  --fundo:#0B0D12;
  --fundo-veu:radial-gradient(900px 500px at 8% -8%,rgba(72,125,234,.20),transparent 62%),
    radial-gradient(800px 500px at 96% 4%,rgba(111,64,71,.16),transparent 60%);
  --superficie:#12151D; --superficie-2:#171B25; --borda:rgba(255,255,255,.09); --borda-forte:rgba(255,255,255,.16);
  --texto:#EDEFF5; --texto-2:#A4ABBF; --texto-3:#6E7589;
  --acento:var(--marca-azul-claro); --acento-cheio:var(--marca-azul-claro); --acento-veu:rgba(72,125,234,.18);
  --positivo:var(--d-verde-vivo); --negativo:var(--d-vermelho-vivo); --atencao:#C98A92;
  --grade:rgba(255,255,255,.07);
  --sombra:0 1px 1px rgba(0,0,0,.4),0 16px 40px rgba(0,0,0,.45);
  --cartao-borda:1px solid rgba(255,255,255,.08);
  --cartao-fundo:linear-gradient(158deg,rgba(255,255,255,.075),rgba(255,255,255,.025));
  --cartao-blur:blur(16px) saturate(140%);
  --brilho:radial-gradient(420px 180px at 0% 0%,rgba(72,125,234,.16),transparent 70%);
}
*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;font-family:var(--fonte);font-size:14px;line-height:1.45;color:var(--texto);
  background-color:var(--fundo);background-image:var(--fundo-veu);background-attachment:fixed;
  background-repeat:no-repeat;-webkit-font-smoothing:antialiased;min-height:100vh}
h1,h2,h3{margin:0;font-weight:650;letter-spacing:-.01em}
.num,.val,.kpi-val{font-variant-numeric:tabular-nums;font-feature-settings:"tnum" 1}

/* topo */
.topo{position:sticky;top:0;z-index:30;background:transparent;
  backdrop-filter:var(--cartao-blur);-webkit-backdrop-filter:var(--cartao-blur)}
.topo-in{max-width:1680px;margin:0 auto;min-height:var(--topo-h);padding:10px 20px;
  display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:16px}
.marca{justify-self:start;display:flex;align-items:center;min-width:0}
.marca .logo{height:24px;width:auto;display:block}
.marca .logo path{fill:var(--texto)}
.topo-tit{text-align:center;min-width:0}
.topo-tit h1{font-size:22px}
.topo-tit .sub{font-size:12.5px;color:var(--texto-2);margin-top:1px}
.topo-acoes{justify-self:stretch;display:grid;grid-template-columns:1fr auto;align-items:center;gap:8px}
.topo-acoes .mesdrop{justify-self:center}
.topo-acoes .so-icone{grid-column:2;justify-self:end}
@media(max-width:620px){.topo-acoes{display:flex;justify-content:flex-end}}
:root:not([data-tema="escuro"]) .ctrl{background:rgba(255,255,255,.55);border-color:rgba(255,255,255,.7);
  box-shadow:inset 0 1px 2px rgba(23,33,43,.06),0 1px 0 rgba(255,255,255,.9)}
:root:not([data-tema="escuro"]) .chip{background:var(--acento);color:#fff}
:root:not([data-tema="escuro"]) .g4 .cartao{box-shadow:0 1px 1px rgba(23,33,43,.03),
  0 4px 12px rgba(23,33,43,.05),inset 0 1px 0 rgba(255,255,255,.85)}
.ctrl{font:inherit;font-size:13px;color:var(--texto);background:var(--superficie-2);
  border:1px solid var(--borda);border-radius:var(--r-p);padding:7px 11px;cursor:pointer;
  transition:border-color .15s,background .15s}
.ctrl:hover{border-color:var(--borda-forte)}
.ctrl:focus-visible{outline:2px solid var(--acento-cheio);outline-offset:1px}
.ctrl.so-icone{padding:7px;display:inline-flex;align-items:center}
.mesdrop{position:relative}
.topo-tit .mesdrop{display:inline-block;margin-top:8px}
.mes-btn{display:inline-flex;align-items:center;gap:7px;font-weight:600;position:relative}
.mes-btn svg{width:15px;height:15px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.mes-btn.ativo{background:var(--acento-cheio)!important;color:#fff!important;border-color:transparent!important;box-shadow:0 2px 8px rgba(72,125,234,.35)}
.mes-btn.ativo::after{content:"";position:absolute;top:-3px;right:-3px;width:9px;height:9px;border-radius:50%;background:var(--d-verde-vivo);border:2px solid var(--superficie)}
.mesdrop-pane{position:absolute;left:50%;transform:translateX(-50%);top:calc(100% + 6px);z-index:60;display:none;min-width:190px;max-height:320px;
  overflow:auto;background:var(--superficie);border:1px solid var(--borda);border-radius:var(--r-m);box-shadow:var(--sombra);padding:8px;text-align:left}
.mesdrop.aberto .mesdrop-pane{display:block}
.mesdrop-pane label{display:flex;align-items:center;gap:8px;padding:5px 8px;border-radius:8px;font-size:13px;cursor:pointer;white-space:nowrap;color:var(--texto)}
.mesdrop-pane label:hover{background:var(--acento-veu)}
.mesdrop-pane .lim{width:100%;margin-top:8px}
.mesdrop-pane .mes-ano{border-bottom:1px solid var(--borda);padding-bottom:4px;margin-bottom:4px}
.mesdrop-pane .mes-ano:last-of-type{border-bottom:none;margin-bottom:0}
.mesdrop-pane .mes-ano-top{display:flex;align-items:center;justify-content:space-between;gap:6px;font-weight:650}
.mesdrop-pane .mes-ano-top>label{flex:1}
.mesdrop-pane .mes-toggle{flex:none;background:none;border:none;color:var(--texto-3);cursor:pointer;
  font-size:14px;line-height:1;padding:5px 8px;border-radius:6px;transition:transform .15s,background .12s}
.mesdrop-pane .mes-toggle:hover{background:var(--acento-veu);color:var(--texto)}
.mesdrop-pane .mes-ano.recolhido .mes-toggle{transform:rotate(-90deg)}
.mesdrop-pane .mes-ano.recolhido .mes-ano-ms{display:none}
.mesdrop-pane .mes-ano-ms{padding-left:16px}
.mesdrop-pane .mes-ano-ms label{font-size:12.5px;color:var(--texto-2)}
.ctrl.so-icone svg{width:16px;height:16px;display:block;stroke:currentColor;fill:none;
  stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}

/* layout */
.area{max-width:1680px;margin:0 auto;padding:var(--gap) 20px 48px;display:flex;flex-direction:column;gap:var(--gap)}
.g4{display:grid;gap:var(--gap);grid-template-columns:repeat(5,1fr)}
.cols2{display:grid;gap:var(--gap);grid-template-columns:1fr 1fr}
.cols-rank{display:grid;gap:var(--gap);grid-template-columns:1fr 1fr;align-items:start}
.col-dir,.col-esq{display:flex;flex-direction:column;gap:var(--gap);min-width:0}
@media(max-width:900px){.cols-rank{grid-template-columns:1fr}}
@media(max-width:1100px){.g4{grid-template-columns:repeat(2,1fr)}.cols2{grid-template-columns:1fr}}
@media(max-width:620px){.g4{grid-template-columns:1fr}.area{padding:12px 12px 40px}
  .topo-in{padding:10px 12px;grid-template-columns:auto 1fr auto;gap:8px}.topo-tit h1{font-size:16px}
  .marca .logo{height:20px}}

/* cartao */
.cartao{position:relative;background:var(--cartao-fundo);border:var(--cartao-borda);
  border-radius:var(--r-g);box-shadow:var(--sombra);backdrop-filter:var(--cartao-blur);
  -webkit-backdrop-filter:var(--cartao-blur);padding:18px;overflow:hidden}
.cartao::before{content:"";position:absolute;inset:0;background:var(--brilho);pointer-events:none}
.cartao>*{position:relative}
.cartao-topo{display:flex;align-items:center;gap:10px;margin-bottom:14px}
.cartao-topo h2{font-size:14.5px;font-weight:650}
.cartao-topo .dir{margin-left:auto;display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.chip{flex:none;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;
  background:var(--acento-veu);color:var(--acento)}
.chip svg{width:17px;height:17px;stroke:currentColor;fill:none;stroke-width:1.9;
  stroke-linecap:round;stroke-linejoin:round}
.g4 .cartao{padding:13px 14px}
.g4 .cartao-topo{margin-bottom:8px;gap:8px}
.g4 .chip{width:26px;height:26px}.g4 .chip svg{width:14px;height:14px}

/* kpi */
.kpi-rot{font-size:12px;color:var(--texto-2);font-weight:500}
.kpi-val{font-size:22px;line-height:1.15;font-weight:700;letter-spacing:-.015em;margin:2px 0}
.kpi-hint{font-size:11.5px;color:var(--texto-3);margin-top:2px}
.kpi-hero .kpi-val{font-size:25px}
.v-pos{color:var(--positivo)} .v-neg{color:var(--negativo)}

/* rank (aging + breakdowns) */
.rank{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:12px}
.rank li{display:grid;grid-template-columns:20px 1fr auto;gap:10px;align-items:center}
.rank .pos{font-size:12px;color:var(--texto-3);text-align:right}
.rank .meio{min-width:0}
.rank .nome{display:block;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rank .barra{display:block;height:6px;border-radius:3px;background:var(--acento-veu);margin-top:6px;overflow:hidden}
.rank .barra i{display:block;height:100%;border-radius:3px;background:var(--acento-cheio)}
.rank .barra .seg{display:flex;height:100%;border-radius:3px;overflow:hidden}
.rank .barra .seg i{border-radius:0}
.rank .val{font-size:13px;font-weight:650;text-align:right;white-space:nowrap}
.rank .val small{display:block;font-weight:500;font-size:11px;color:var(--texto-3)}
.rank li[data-k]{cursor:pointer;border-radius:9px;margin:0 -6px;padding:0 6px;transition:background .12s}
.rank li[data-k]:hover{background:var(--acento-veu)}
.rank li.sel{background:var(--acento-veu);box-shadow:inset 3px 0 0 var(--acento-cheio)}
#clientes{overflow-y:auto;overflow-x:hidden;padding-right:6px}
#cancel-clientes,#cancel-comitentes{height:440px;overflow-y:auto;overflow-x:hidden;padding-right:6px}
#limpar{margin-left:auto}

/* timeline */
.tl{display:flex;align-items:flex-end;gap:3px;height:150px;padding:6px 2px 0;overflow-x:auto}
.tl .col{flex:1;min-width:42px;display:flex;flex-direction:column;align-items:center;gap:3px;
  height:100%;justify-content:flex-end;cursor:pointer}
.tl .rot{font-size:9px;color:var(--texto-2);text-align:center;line-height:1.1;white-space:nowrap;font-variant-numeric:tabular-nums}
.tl .rot small{display:block;color:var(--texto-3);font-size:8px}
.tl .b{width:20px;max-width:100%;border-radius:5px 5px 0 0;min-height:2px;
  background:var(--acento-cheio);transition:height .4s}
.tl .b.past{background:var(--negativo)}
.tl .col:hover .b{filter:brightness(1.1)}
.tl .col.sel .b{outline:2px solid var(--acento-cheio);outline-offset:2px}
.tl .l{font-size:10px;color:var(--texto-3);white-space:nowrap}
.leg{display:flex;gap:16px;margin-top:12px;font-size:11.5px;color:var(--texto-2)}
.leg span{display:inline-flex;align-items:center;gap:6px}
.leg i{width:10px;height:10px;border-radius:3px;display:inline-block}

/* filtro global */
.filtro-global{display:flex;align-items:center;gap:10px 12px;flex-wrap:wrap;
  padding:12px 16px;border:var(--cartao-borda);border-radius:var(--r-m);
  background:var(--cartao-fundo);backdrop-filter:var(--cartao-blur);-webkit-backdrop-filter:var(--cartao-blur)}
.fg-lab{font-size:12.5px;color:var(--texto-2);font-weight:600}
.fg-chips{display:flex;gap:7px;flex-wrap:wrap}

/* toolbar + tabela */
.toolbar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:14px}
.toolbar .ctrl.busca{flex:1;min-width:200px;cursor:text}
.fchip{font-size:12px;color:var(--texto-2);background:var(--superficie-2);border:1px solid var(--borda);
  border-radius:999px;padding:5px 12px;cursor:pointer;transition:all .15s}
.fchip:hover{border-color:var(--borda-forte)}
.fchip.on{background:var(--on,var(--acento-cheio));border-color:transparent;color:#fff}
.cont{color:var(--texto-3);font-size:12px;margin-left:auto;white-space:nowrap}
.rolo-alto{max-height:560px;overflow:auto;margin:0 -18px -18px;padding:0 2px}
table{width:100%;border-collapse:collapse;font-size:13px}
thead th{position:sticky;top:0;z-index:1;background:var(--superficie-2);color:var(--texto-2);
  font-weight:600;font-size:12px;text-align:center;white-space:nowrap;padding:9px 12px;
  border-bottom:1px solid var(--borda);cursor:pointer;user-select:none}
thead th:hover{color:var(--texto)}
tbody td{padding:9px 12px;text-align:center;border-bottom:1px solid var(--borda);
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:240px}
td.txt,th.txt{text-align:left}
tbody td small{display:block;color:var(--texto-3);font-size:11px;font-weight:400;margin-top:1px;font-variant-numeric:tabular-nums}
td.num,th.num{text-align:right;font-variant-numeric:tabular-nums}
/* filtros por coluna (modelo do painel Dealers) */
thead th:has(.fbtn){cursor:default;padding:6px 8px}
.fbtn{display:flex;width:100%;box-sizing:border-box;align-items:center;gap:6px;background:var(--superficie);border:1px solid var(--borda-forte);border-radius:8px;font:inherit;color:var(--texto-2);cursor:pointer;padding:5px 9px;font-size:11.5px;font-weight:600}
.fbtn .fnome{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:left}
.fbtn:hover{border-color:var(--acento-cheio);color:var(--texto)}
.fbtn.on{border-color:transparent;color:#fff;background:var(--acento-cheio)}
.fseta{font-size:9px;opacity:.7}
.fcount{background:rgba(255,255,255,.25);border-radius:8px;padding:0 5px;font-size:10px}
.fpanel{position:fixed;z-index:60;background:var(--superficie);border:1px solid var(--borda);border-radius:var(--r-m);box-shadow:var(--sombra);padding:8px;min-width:210px;max-width:300px}
.fbusca,.frange input{width:100%;padding:6px 8px;border:1px solid var(--borda);border-radius:8px;font:inherit;font-size:13px;background:var(--superficie-2);color:var(--texto)}
.fbusca{margin-bottom:6px}
.fsort,.facoes{font-size:11.5px;margin-bottom:6px;color:var(--texto-3)}
.fsort{border-bottom:1px solid var(--borda);padding-bottom:6px}
.fsort a,.facoes a{color:var(--acento-cheio);text-decoration:none;cursor:pointer}
.flista{max-height:230px;overflow:auto}
.flista label{display:flex;align-items:center;gap:8px;padding:4px 6px;border-radius:8px;font-size:13px;cursor:pointer;white-space:nowrap;color:var(--texto)}
.flista label:hover{background:var(--acento-veu)}
.flista label span{flex:1;overflow:hidden;text-overflow:ellipsis;text-align:left}
.flista label small{color:var(--texto-3)}
.frange{display:flex;gap:8px;margin-bottom:6px}
.frange label{flex:1;display:flex;flex-direction:column;font-size:11.5px;color:var(--texto-2);gap:3px}
tbody tr:last-child td{border-bottom:none}
tbody tr:hover td{background:var(--acento-veu)}
.tag{display:inline-block;font-size:11.5px;font-weight:600;padding:2px 9px;border-radius:999px;
  background:var(--acento-veu);color:var(--acento)}
td.risco{font-weight:650;color:var(--texto)}

.rodape{color:var(--texto-3);font-size:12px;padding:4px 2px 0;text-align:center}

/* abas */
.abas{max-width:1680px;margin:0 auto;padding:10px 20px 0;display:flex;gap:6px}
.aba{font:inherit;font-size:13.5px;font-weight:600;color:var(--texto-2);background:var(--superficie-2);
  border:1px solid var(--borda-forte);border-radius:999px;padding:8px 16px;cursor:pointer;transition:all .15s}
.aba:hover{color:var(--texto);background:var(--acento-veu);border-color:var(--acento-cheio)}
.aba.ativa{color:#fff;background:var(--acento-cheio);border-color:transparent;box-shadow:0 2px 8px rgba(72,125,234,.32)}
.painel{display:flex;flex-direction:column;gap:var(--gap)}
.painel.oculto{display:none}
/* barra de filtros do funil acima dos cards (dropdowns não ficam por baixo) */
#funil-filtros{position:relative;z-index:50}
.aba-sub{color:var(--texto-3);font-size:11.5px;margin:-4px 2px 0}
@media(max-width:620px){.abas{padding:10px 12px 0}}

/* funil — quadrantes (2 colunas, espacamento arejado) */
.quad{display:grid;gap:24px;grid-template-columns:1fr 1fr;align-items:start}
@media(max-width:900px){.quad{grid-template-columns:1fr;gap:18px}}
.quad-card{padding:16px}

/* funil — grafico empilhado por mes */
.stk{display:flex;align-items:flex-end;gap:4px;height:188px;padding:6px 2px 0;overflow-x:auto}
.stk .col{flex:1;min-width:38px;display:flex;flex-direction:column;align-items:center;gap:4px;
  height:100%;justify-content:flex-end}
.stk .rot{font-size:11px;color:var(--texto-2);white-space:nowrap;font-variant-numeric:tabular-nums;text-align:center;line-height:1.15}
.stk .rot small{display:block;color:var(--texto-3);font-size:10px;font-weight:400}
.stk .bar{width:22px;max-width:100%;display:flex;flex-direction:column;border-radius:5px 5px 0 0;
  overflow:hidden;min-height:2px;transition:height .4s}
.stk .bar .seg{width:100%}
.stk .col:hover .bar{filter:brightness(1.08)}
.stk .col[data-mes]{cursor:pointer}
.stk .col.sel .bar{outline:2px solid var(--acento-cheio);outline-offset:2px}
.stk .l{font-size:9.5px;color:var(--texto-3);white-space:nowrap}
.stk-leg{display:flex;gap:16px;flex-wrap:wrap;margin-top:12px;font-size:11.5px;color:var(--texto-2)}
.stk-leg span{display:inline-flex;align-items:center;gap:6px}
.stk-leg i{width:10px;height:10px;border-radius:3px;display:inline-block}
.quad-topo{display:flex;align-items:baseline;justify-content:space-between;gap:10px;
  margin-bottom:12px;padding-bottom:10px;border-bottom:1px solid var(--borda)}
.quad-topo b{font-size:14px;font-weight:650;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.quad-pagos{text-align:right;font-size:14px;font-weight:700;color:var(--texto);white-space:nowrap;
  font-variant-numeric:tabular-nums}
.quad-pagos small{display:block;font-weight:500;font-size:10.5px;color:var(--texto-3)}
.funil-bars{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:11px}
.fb-top{display:flex;justify-content:space-between;gap:8px;align-items:baseline}
.fb-lab{font-size:12.5px;color:var(--texto-2)}
.fb-val{font-size:12.5px;font-weight:650;white-space:nowrap;font-variant-numeric:tabular-nums}
.fb-val small{font-weight:500;color:var(--texto-3)}
.fb-track{height:7px;border-radius:4px;background:var(--acento-veu);margin-top:5px;overflow:hidden}
.fb-fill{height:100%;border-radius:4px;transition:width .4s}
.quad-extra{display:flex;justify-content:space-between;gap:8px;margin-top:11px;padding-top:10px;
  border-top:1px solid var(--borda);font-size:12px;font-variant-numeric:tabular-nums}
.quad-extra.canc{color:var(--negativo);font-weight:600}
.quad-extra.atr{color:var(--texto-3)}
.funil-nota{color:var(--texto-3);font-size:11.5px;margin:-4px 2px 0}

@media print{.topo{position:static}.topo-acoes{display:none}
  .cartao{box-shadow:none;border:1px solid #ccc;backdrop-filter:none;break-inside:avoid}
  .cartao::before{display:none}}
@media(prefers-reduced-motion:reduce){*{transition:none!important}}
</style>
</head>
<body>
<header class="topo"><div class="topo-in">
  <div class="marca" title="Cars2You"><svg class="logo" viewBox="0 0 933 168" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Cars2You"><defs><clipPath id="clip0"><rect x="20" y="14" width="933" height="168"/></clipPath></defs><g clip-path="url(#clip0)" transform="translate(-20 -14)"><path d="M540.418 63.9703 540.418 38.9851 465.463 38.9851 465.463 14 540.418 14 540.418 38.9851 565.403 38.9851 565.403 63.9703 540.418 63.9703ZM465.463 138.926 465.463 88.9554 490.448 88.9554 490.448 113.941 565.403 113.941 565.403 138.926 465.463 138.926ZM490.448 88.9554 490.448 63.9703 540.418 63.9703 540.418 88.9554 490.448 88.9554Z"/><path d="M319.749 43.3825 314.752 64.0702C310.355 61.7716 303.959 60.5723 298.862 60.5723 285.57 60.5723 276.075 69.9667 276.075 86.257L276.075 138.926 255.188 138.926 255.188 43.1826 275.875 43.1826 275.875 53.9762C282.172 44.8816 291.966 40.6841 303.659 40.6841 315.352 40.6841 314.952 41.4836 319.749 43.3825Z"/><path d="M404.199 67.1684C398.402 63.5705 386.51 58.9732 374.617 58.9732 362.724 58.9732 356.527 63.5705 356.527 70.3665 356.527 77.1624 363.523 78.9613 372.318 80.2606L382.212 81.7597C403.1 84.7579 415.492 93.6526 415.492 110.043 415.492 126.433 399.502 141.324 371.918 141.324 344.335 141.324 344.834 139.425 330.843 129.032L340.537 113.341C347.433 118.638 356.527 123.135 372.118 123.135 387.709 123.135 393.905 118.638 393.905 111.442 393.905 104.246 388.708 102.447 377.315 100.848L367.321 99.5491C346.134 96.6508 334.84 86.8566 334.84 71.4658 334.84 56.075 350.031 40.7841 374.417 40.7841 398.802 40.7841 403.3 44.4819 413.194 50.8781L404.199 67.1684Z"/><path d="M644.656 182 621.47 182 655.749 121.736 613.275 45.6811 636.761 45.6811 667.542 100.648 697.225 45.6811 720.211 45.6811 644.656 182Z"/><path d="M952.772 100.848C952.772 131.33 930.786 143.923 908.399 143.923 886.012 143.923 864.025 131.33 864.025 100.848L864.025 45.6811 885.013 45.6811 885.013 98.9494C885.013 117.438 895.307 124.234 908.399 124.234 921.491 124.234 931.785 117.438 931.785 98.9494L931.785 45.6811 952.772 45.6811 952.772 100.848Z"/><path d="M106.376 55.975 92.9842 70.2665C86.2882 63.9703 79.1924 60.3724 69.9979 60.3724 53.9075 60.3724 41.7148 72.9649 41.7148 91.0541 41.7148 109.143 53.9075 121.736 69.9979 121.736 86.0883 121.736 87.3876 117.438 93.4839 111.742L106.376 126.133C97.6814 136.227 84.8891 141.424 70.5976 141.424 40.1157 141.424 20.2275 119.737 20.2275 91.0541 20.2275 62.3712 40.1157 40.6841 70.5976 40.6841 101.079 40.6841 97.8813 45.881 106.376 55.975Z"/><path d="M221.908 138.926 201.02 138.926 201.02 127.432C194.424 135.927 184.53 141.424 170.938 141.424 144.154 141.424 123.066 120.337 123.066 91.0541 123.066 61.7716 144.154 40.6841 170.938 40.6841 197.722 40.6841 194.424 46.2808 201.02 54.7757L201.02 43.1826 221.908 43.1826 221.908 138.926ZM144.554 91.0541C144.554 107.844 155.447 121.736 173.436 121.736 191.426 121.736 202.319 108.544 202.319 91.0541 202.319 73.5645 190.726 60.3724 173.436 60.3724 156.147 60.3724 144.554 74.2641 144.554 91.0541Z"/><path d="M835.143 93.5527C835.143 122.236 813.156 143.923 783.573 143.923 753.991 143.923 732.104 122.236 732.104 93.5527 732.104 64.8697 753.991 43.1826 783.573 43.1826 813.156 43.1826 835.143 64.8697 835.143 93.5527ZM753.591 93.5527C753.591 111.642 766.483 124.234 783.573 124.234 800.663 124.234 813.655 111.642 813.655 93.5527 813.655 75.4634 800.663 62.8709 783.573 62.8709 766.483 62.8709 753.591 75.4634 753.591 93.5527Z"/></g></svg></div>
  <div class="topo-tit"><h1>Acompanhamento Financeiro</h1></div>
  <div class="topo-acoes">
    <div class="mesdrop" id="mesdrop">
      <button class="ctrl mes-btn" id="btn-mes" title="Filtrar por mês/ano de vencimento (seleção múltipla)"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4"/></svg><span id="mes-lab">Mês/Ano</span></button>
      <div class="mesdrop-pane" id="mes-pane"></div>
    </div>
    <button class="ctrl so-icone" id="btn-tema" title="Alternar tema" aria-label="Alternar tema"></button>
  </div>
</div></header>

<nav class="abas">
  <button class="aba ativa" data-aba="carteira">Carteira em aberto</button>
  <button class="aba" data-aba="funil">Funil de recebimento</button>
  <button class="aba" data-aba="cancel">Taxa de Cancelamento</button>
</nav>

<main class="area">
 <div class="painel" id="painel-carteira">
  <div class="aba-sub" id="sub"></div>
  <div class="g4" id="kpis"></div>

  <section class="cartao">
    <div class="cartao-topo"><span class="chip" id="ic-aging"></span><h2>Aging — a vencer × faixas de atraso</h2></div>
    <ul class="rank" id="aging"></ul>
  </section>

  <div class="filtro-global">
    <span class="fg-lab">Filtros rápidos:</span>
    <span class="fg-chips" id="chips-aging"></span>
    <span class="fg-chips" id="filtros-ativos"></span>
    <button class="ctrl" id="limpar" style="display:none">Limpar filtros ✕</button>
  </div>

  <div class="cols-rank">
    <div class="col-esq">
      <section class="cartao card-rank"><div class="cartao-topo"><span class="chip" id="ic-cli"></span><h2>Ranking de clientes por valor</h2></div><ul class="rank" id="clientes"></ul></section>
      <section class="cartao"><div class="cartao-topo"><span class="chip" id="ic-catveic"></span><h2>Por categoria (veículo)</h2></div><ul class="rank" id="categorias"></ul></section>
    </div>
    <div class="col-dir">
      <section class="cartao"><div class="cartao-topo"><span class="chip" id="ic-vend"></span><h2>Por comitente</h2></div><ul class="rank" id="vendedores"></ul></section>
      <section class="cartao"><div class="cartao-topo"><span class="chip" id="ic-cons"></span><h2>Por Consultor</h2></div><ul class="rank" id="consultores"></ul></section>
    </div>
  </div>

  <section class="cartao">
    <div class="cartao-topo"><span class="chip" id="ic-tl"></span><h2>Por mês de vencimento — por faixa</h2></div>
    <div class="stk" id="timeline"></div>
    <div class="stk-leg" id="timeline-leg"></div>
  </section>

  <section class="cartao">
    <div class="cartao-topo"><span class="chip" id="ic-tab"></span><h2>Títulos em aberto</h2></div>
    <div class="toolbar">
      <input type="search" id="busca" class="ctrl busca" placeholder="Buscar cliente, categoria, vendedor, documento…">
      <button class="ctrl" id="exportar" title="Exporta as linhas visíveis (com os filtros e a ordenação atuais) para Excel">⬇ Exportar dados</button>
      <span class="cont" id="cont"></span>
    </div>
    <div class="filtro-global" id="cart-fbar" style="margin-bottom:12px;display:none"><span class="fg-lab">Filtros de coluna:</span><span class="fg-chips" id="cart-fchips"></span></div>
    <div class="rolo-alto">
      <table id="tabela">
        <thead><tr id="cab-cart"></tr></thead>
        <tbody></tbody>
      </table>
    </div>
  </section>

 </div><!-- /painel-carteira -->

 <div class="painel oculto" id="painel-funil">
  <p class="funil-nota" id="funil-nota"></p>
  <div class="g4" id="funil-kpis"></div>

  <section class="cartao">
    <div class="cartao-topo"><span class="chip" id="ic-stk"></span><h2>Recebido por mês de vencimento — por faixa</h2></div>
    <div class="stk" id="funil-mes"></div>
    <div class="stk-leg" id="funil-mes-leg"></div>
  </section>

  <div class="filtro-global" id="funil-filtros">
    <span class="fg-lab">Filtros:</span>
    <div class="mesdrop" id="fdrop-com"><button class="ctrl mes-btn" id="fbtn-com"><span id="flab-com">Comitente</span></button><div class="mesdrop-pane" id="fpane-com"></div></div>
    <div class="mesdrop" id="fdrop-vend"><button class="ctrl mes-btn" id="fbtn-vend"><span id="flab-vend">Vendedor</span></button><div class="mesdrop-pane" id="fpane-vend"></div></div>
    <span class="fg-chips" id="funil-ativos"></span>
    <button class="ctrl" id="funil-limpar" style="display:none">Limpar filtros ✕</button>
  </div>

  <section class="cartao">
    <div class="cartao-topo"><span class="chip" id="ic-fcom"></span><h2>Funil</h2></div>
    <div id="funil-comitente"></div>
  </section>

  <section class="cartao">
    <div class="cartao-topo"><span class="chip" id="ic-ftab"></span><h2>Analítico — casos recebidos</h2></div>
    <div class="toolbar">
      <input type="search" id="fbusca" class="ctrl busca" placeholder="Buscar cliente, documento, CNPJ, comitente, vendedor…">
      <button class="ctrl" id="fexportar" title="Exporta as linhas visíveis (com os filtros e a ordenação atuais) para Excel">⬇ Exportar dados</button>
      <span class="cont" id="fcont"></span>
    </div>
    <div class="filtro-global" id="fun-fbar" style="margin-bottom:12px;display:none"><span class="fg-lab">Filtros de coluna:</span><span class="fg-chips" id="fun-fchips"></span></div>
    <div class="rolo-alto">
      <table id="ftabela">
        <thead><tr id="cab-fun"></tr></thead>
        <tbody></tbody>
      </table>
    </div>
  </section>
 </div><!-- /painel-funil -->

 <div class="painel oculto" id="painel-cancel">
  <p class="funil-nota" id="cancel-nota"></p>
  <div class="g4" id="cancel-kpis"></div>

  <section class="cartao">
    <div class="cartao-topo"><span class="chip" id="ic-cst"></span><h2>Situação das taxas geradas</h2></div>
    <ul class="funil-bars" id="cancel-status"></ul>
  </section>

  <div class="filtro-global" id="cancel-filtros">
    <span class="fg-lab">Filtros:</span>
    <div class="mesdrop" id="cdrop-com"><button class="ctrl mes-btn" id="cbtn-com"><span id="clab-com">Comitente</span></button><div class="mesdrop-pane" id="cpane-com"></div></div>
    <span class="fg-chips" id="cancel-stchips"></span>
    <span class="fg-chips" id="cancel-ativos"></span>
    <button class="ctrl" id="cancel-limpar" style="display:none">Limpar filtros ✕</button>
  </div>

  <section class="cartao">
    <div class="cartao-topo"><span class="chip" id="ic-cmes"></span><h2>Taxa gerada por mês de vencimento — por situação</h2></div>
    <div class="stk" id="cancel-mes"></div>
    <div class="stk-leg" id="cancel-mes-leg"></div>
  </section>

  <div class="cols-rank">
    <div class="col-esq">
      <section class="cartao card-rank"><div class="cartao-topo"><span class="chip" id="ic-ccli"></span><h2>Por cliente</h2></div><ul class="rank" id="cancel-clientes"></ul></section>
    </div>
    <div class="col-dir">
      <section class="cartao card-rank"><div class="cartao-topo"><span class="chip" id="ic-ccom"></span><h2>Por comitente</h2></div><ul class="rank" id="cancel-comitentes"></ul></section>
    </div>
  </div>

  <section class="cartao">
    <div class="cartao-topo"><span class="chip" id="ic-ctab"></span><h2>Analítico — taxas de cancelamento</h2></div>
    <div class="toolbar">
      <input type="search" id="cbusca" class="ctrl busca" placeholder="Buscar placa, cliente, CNPJ, comitente, consultor…">
      <button class="ctrl" id="cexportar" title="Exporta as linhas visíveis (com os filtros e a ordenação atuais) para Excel">⬇ Exportar dados</button>
      <span class="cont" id="ccont"></span>
    </div>
    <div class="filtro-global" id="can-fbar" style="margin-bottom:12px;display:none"><span class="fg-lab">Filtros de coluna:</span><span class="fg-chips" id="can-fchips"></span></div>
    <div class="rolo-alto">
      <table id="ctabela">
        <thead><tr id="cab-can"></tr></thead>
        <tbody></tbody>
      </table>
    </div>
  </section>
 </div><!-- /painel-cancel -->

  <div class="rodape" id="foot"></div>
</main>

<script>
// tema (claro/escuro) — default = preferencia do sistema, lembra a escolha
(function(){
  try{
    const s=localStorage.getItem("omie-tema");
    if(s) document.documentElement.dataset.tema=s;
    else if(matchMedia("(prefers-color-scheme: dark)").matches) document.documentElement.dataset.tema="escuro";
  }catch(e){}
})();
const SOL='<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
const LUA='<svg viewBox="0 0 24 24"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
function pintaTema(){ const esc=document.documentElement.dataset.tema==="escuro";
  document.getElementById("btn-tema").innerHTML=esc?SOL:LUA; }
document.getElementById("btn-tema").onclick=()=>{
  const esc=document.documentElement.dataset.tema==="escuro";
  const novo=esc?"claro":"escuro";
  document.documentElement.dataset.tema=novo;
  try{localStorage.setItem("omie-tema",novo);}catch(e){}
  pintaTema();
};
pintaTema();

const SVG={
  wallet:'<path d="M3 7h15a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h12"/><circle cx="16.5" cy="12.5" r="1.3"/>',
  alerta:'<path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4"/><path d="M12 17h.01"/>',
  relogio:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  cerquilha:'<path d="M4 9h16M4 15h16M9 4l-2 16M17 4l-2 16"/>',
  tendencia:'<path d="M3 17l6-6 4 4 7-7"/><path d="M21 8v4h-4"/>',
  barras:'<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
  pessoas:'<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0"/><path d="M16 6a3 3 0 0 1 0 6"/><path d="M21 20a6 6 0 0 0-5-5.9"/>',
  etiqueta:'<path d="M3 12V5a2 2 0 0 1 2-2h7l9 9-9 9-9-9z"/><circle cx="8" cy="8" r="1.3"/>',
  pessoa:'<circle cx="12" cy="8" r="3.2"/><path d="M5 21a7 7 0 0 1 14 0"/>',
  banco:'<path d="M3 10l9-6 9 6"/><path d="M5 10v8M19 10v8M9 10v8M15 10v8M3 20h18"/>',
  calendario:'<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4"/>',
  lista:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
};
const svg=k=>`<svg viewBox="0 0 24 24">${SVG[k]}</svg>`;
[["ic-aging","barras"],["ic-cli","pessoas"],["ic-vend","pessoa"],["ic-catveic","etiqueta"],
 ["ic-cons","pessoa"],["ic-tl","calendario"],["ic-tab","lista"],
 ["ic-fcom","banco"],["ic-stk","barras"],["ic-ftab","lista"],
 ["ic-cst","alerta"],["ic-cmes","calendario"],["ic-ccli","pessoas"],
 ["ic-ccom","banco"],["ic-ctab","lista"]].forEach(([id,k])=>{
  const el=document.getElementById(id); if(el) el.innerHTML=svg(k);
});

const DADOS=/*__DADOS__*/;
const regs=DADOS.registros;
const MESES=DADOS.meses||[];              // todos os meses (venc), do menor ao maior
const HOJE=new Date(DADOS.hoje+"T00:00:00");

const BRL=v=>(v||0).toLocaleString("pt-BR",{style:"currency",currency:"BRL",maximumFractionDigits:0});
const BRL2=v=>(v||0).toLocaleString("pt-BR",{style:"currency",currency:"BRL",minimumFractionDigits:2,maximumFractionDigits:2});
const BRLk=v=>{v=v||0;return v>=1e6?('R$ '+(v/1e6).toFixed(1).replace('.',',')+'mi')
  :v>=1e3?('R$ '+Math.round(v/1e3)+'k'):('R$ '+Math.round(v));};
const NUM=v=>(v||0).toLocaleString("pt-BR");
const diasDe=iso=>iso?Math.round((new Date(iso+"T00:00:00")-HOJE)/864e5):null;
const fmtData=iso=>iso?iso.split("-").reverse().join("/"):"—";
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const soma=(arr,f)=>arr.reduce((s,r)=>s+(f(r)||0),0);

const BUCKETS=[
  {k:"av",  lab:"A vencer",      color:"#487DEA", test:d=>d!==null&&d>=0},
  {k:"v30", lab:"Vencido 1–30",  color:"#E8A13A", test:d=>d!==null&&d<0&&d>=-30},
  {k:"v60", lab:"Vencido 31–60", color:"#E07B39", test:d=>d!==null&&d<-30&&d>=-60},
  {k:"v90", lab:"Vencido 61–90", color:"#EF5B60", test:d=>d!==null&&d<-60&&d>=-90},
  {k:"v90p",lab:"Vencido 90+",   color:"#B4121A", test:d=>d!==null&&d<-90},
];
const bmap=Object.fromEntries(BUCKETS.map(b=>[b.k,b]));
const bucketDe=d=>{const b=BUCKETS.find(b=>b.test(d));return b?b.k:"av";};
regs.forEach(r=>{r.dias=diasDe(r.vencimento);r.bucket=bucketDe(r.dias);});
// risco = soma de "A Receber" de TODOS os títulos do mesmo CNPJ (exposição total do cliente)
const riscoCnpj={};
regs.forEach(r=>{const k=r.cnpj||r.cliente;riscoCnpj[k]=(riscoCnpj[k]||0)+r.a_receber;});
regs.forEach(r=>{r.risco=riscoCnpj[r.cnpj||r.cliente];});
// CNPJs com ao menos um título vencido — o risco só aparece para eles
const cnpjVencido=new Set(regs.filter(r=>r.dias!==null&&r.dias<0).map(r=>r.cnpj||r.cliente));
// status do CNPJ: Inadimplente se tem algum atraso, senão Adimplente
regs.forEach(r=>{
  r.status_cnpj=cnpjVencido.has(r.cnpj||r.cliente)?"Inadimplente":"Adimplente";
  r.venctipo=(r.dias!==null&&r.dias<0)?"vencido":"a vencer";
});

// ---------- estado de filtros cruzados (clique em qualquer quadrante) ----------
const F={bucket:null,cliente:null,vendedor:null,meses:new Set(),catveic:null,consultor:null,venctipo:null,inad:false};
let termo="", sortK="a_receber", sortDir=-1, metricaCli="areceber";

// ===== filtros por coluna reutilizáveis (modelo do painel Dealers) =====
// Cada coluna: {k, nome, val(r)|num(r), tipo?:"num"|"data"}. Para texto, checklist
// com busca e contagem; para num/data, min/máx. Ordenação asc/desc no painel.
function criaFiltroColuna(opts){
  const sel={};
  let sortK=opts.sortK||null, sortDir=opts.sortDir||-1, aberto=null;
  const ehRange=col=>col.tipo==="num"||col.tipo==="data";
  const acc=(col,r)=>ehRange(col)?col.num(r):col.val(r);
  const ativo=col=>{const s=sel[col.k]; if(!s)return false;
    return ehRange(col)?((s.min!=null&&s.min!=="")||(s.max!=null&&s.max!=="")):Object.keys(s).length>0;};
  const distintos=col=>{const m={}; opts.dados().forEach(r=>{const v=col.val(r);
    if(v!==""&&v!=null)m[v]=(m[v]||0)+1;});
    return Object.keys(m).sort((a,b)=>a.localeCompare(b,"pt-BR",{numeric:true})).map(v=>({v,n:m[v]}));};
  const casaCol=(r,col)=>{ if(!ativo(col))return true; const s=sel[col.k];
    if(col.tipo==="num"){const v=col.num(r); if(v==null)return false;
      if(s.min!==""&&s.min!=null&&v<+s.min)return false; if(s.max!==""&&s.max!=null&&v>+s.max)return false; return true;}
    if(col.tipo==="data"){const d=col.num(r); if(!d)return false;
      if(s.min&&d<s.min)return false; if(s.max&&d>s.max)return false; return true;}
    return !!s[col.val(r)]; };
  const passa=r=>opts.cols.every(col=>casaCol(r,col));
  function aplica(rows){
    let rs=rows.filter(passa);
    if(sortK){const col=opts.cols.find(c=>c.k===sortK);
      rs=rs.slice().sort((a,b)=>{let x=acc(col,a),y=acc(col,b);
        if(typeof x==="string"||typeof y==="string"){x=x==null?"":(""+x);y=y==null?"":(""+y);return x<y?-sortDir:x>y?sortDir:0;}
        return ((x==null?-Infinity:x)-(y==null?-Infinity:y))*sortDir;});}
    return rs;
  }
  const fmt=col=>{const s=sel[col.k]; if(ehRange(col)){const f=v=>col.tipo==="data"?v.split("-").reverse().slice(0,2).join("/"):v;
      const a=[]; if(s.min!==""&&s.min!=null)a.push("≥ "+f(s.min)); if(s.max!==""&&s.max!=null)a.push("≤ "+f(s.max)); return a.join(" e ");}
    const ks=Object.keys(s); return ks.length===1?ks[0]:ks.length+" selecionados";};
  function renderChips(){
    const host=document.getElementById(opts.chips); if(!host)return;
    const ativos=opts.cols.filter(ativo);
    host.innerHTML=ativos.map(col=>`<span class="fchip on" data-rm="${col.k}" title="Remover filtro">${esc(col.nome)}: ${esc(fmt(col))} ✕</span>`).join(" ");
    host.onclick=e=>{const x=e.target.closest("[data-rm]"); if(!x)return; delete sel[x.dataset.rm]; mudou();};
    if(opts.bar){const bar=document.getElementById(opts.bar); if(bar)bar.style.display=ativos.length?"":"none";}
  }
  function renderCab(){
    const tr=document.getElementById(opts.cab); if(!tr)return;
    tr.innerHTML=opts.cols.map(col=>{
      const on=ativo(col), seta=sortK===col.k?(sortDir<0?" ↓":" ↑"):"";
      const badge=on?` <span class="fcount">${ehRange(col)?"±":Object.keys(sel[col.k]).length}</span>`:"";
      return `<th><button class="fbtn${on?" on":""}" data-k="${col.k}"><span class="fnome">${esc(col.nome)}${seta}</span><span class="fseta">▼</span>${badge}</button></th>`;
    }).join("");
    tr.querySelectorAll(".fbtn").forEach(b=>b.onclick=e=>{e.stopPropagation(); abrir(b.dataset.k,b);});
  }
  function fecha(){ if(aberto&&aberto.parentNode)aberto.parentNode.removeChild(aberto); aberto=null; }
  function posiciona(pan,btn){const rc=btn.getBoundingClientRect(); const left=Math.min(rc.left,window.innerWidth-pan.offsetWidth-12);
    pan.style.left=Math.max(8,left)+"px"; pan.style.top=(rc.bottom+4)+"px";}
  function abrir(k,btn){
    const jaAberto=aberto&&aberto.dataset.k===k; fecha(); if(jaAberto)return;
    const col=opts.cols.find(c=>c.k===k);
    const pan=document.createElement("div"); pan.className="fpanel"; pan.dataset.k=k; pan.onclick=e=>e.stopPropagation();
    const barSort=`<div class="fsort">Ordenar: <a data-sort="asc">↑ crescente</a> · <a data-sort="desc">↓ decrescente</a></div>`;
    if(ehRange(col)){
      const tp=col.tipo==="data"?"date":"number"; const sg=sel[k]||{};
      pan.innerHTML=barSort+`<div class="frange"><label>Mín<input type="${tp}" class="fmin"></label><label>Máx<input type="${tp}" class="fmax"></label></div><div class="facoes"><a class="flimpa">Limpar</a></div>`;
      const mn=pan.querySelector(".fmin"),mx=pan.querySelector(".fmax");
      mn.value=sg.min!=null?sg.min:""; mx.value=sg.max!=null?sg.max:"";
      const apl=()=>{ if(mn.value===""&&mx.value==="")delete sel[k]; else sel[k]={min:mn.value,max:mx.value}; mudou(); };
      mn.oninput=apl; mx.oninput=apl;
      pan.querySelector(".flimpa").onclick=()=>{delete sel[k]; mn.value=""; mx.value=""; mudou();};
    }else{
      const ds=distintos(col);
      pan.innerHTML=barSort+`<input type="search" class="fbusca" placeholder="Buscar ${esc(col.nome)}..."><div class="facoes"><a class="ftodos">Todos</a> · <a class="flimpa">Limpar</a></div><div class="flista"></div>`;
      const lista=pan.querySelector(".flista");
      const pinta=()=>{lista.innerHTML=ds.map(o=>`<label><input type="checkbox" data-v="${esc(o.v)}"${sel[k]&&sel[k][o.v]?" checked":""}><span>${esc(o.v)}</span><small>${o.n}</small></label>`).join("");
        lista.querySelectorAll("input").forEach(i=>i.onchange=()=>{const v=i.dataset.v; sel[k]=sel[k]||{};
          if(i.checked)sel[k][v]=true; else{delete sel[k][v]; if(!Object.keys(sel[k]).length)delete sel[k];} mudou();});};
      pan.querySelector(".fbusca").oninput=function(){const q=this.value.toUpperCase();
        lista.querySelectorAll("label").forEach(l=>{l.style.display=l.textContent.toUpperCase().indexOf(q)<0?"none":"";});};
      pan.querySelector(".ftodos").onclick=()=>{sel[k]={}; ds.forEach(o=>sel[k][o.v]=true); pinta(); mudou();};
      pan.querySelector(".flimpa").onclick=()=>{delete sel[k]; pinta(); mudou();};
      pinta();
    }
    pan.querySelectorAll("[data-sort]").forEach(a=>a.onclick=()=>{sortK=k; sortDir=a.dataset.sort==="asc"?1:-1; mudou();});
    document.body.appendChild(pan); posiciona(pan,btn); aberto=pan;
    const s=pan.querySelector(".fbusca")||pan.querySelector(".fmin"); if(s)s.focus();
  }
  function mudou(){ renderCab(); renderChips(); opts.onChange(); }
  document.addEventListener("click",fecha);
  window.addEventListener("resize",fecha);
  renderCab(); renderChips();
  return {aplica, limpar:()=>{for(const k in sel)delete sel[k]; mudou();}, temAtivo:()=>opts.cols.some(ativo)};
}
const mesK=r=>(r.vencimento||"").slice(0,7);
function filtra(excluir){
  return regs.filter(r=>
    (excluir==="bucket"  ||!F.bucket  ||r.bucket===F.bucket)&&
    (excluir==="cliente" ||!F.cliente ||r.cliente===F.cliente)&&
    (excluir==="vendedor"||!F.vendedor||r.vendedor===F.vendedor)&&
    (excluir==="mes"     ||F.meses.size===0||F.meses.has(mesK(r)))&&
    (excluir==="catveic" ||!F.catveic ||r.categoria_veiculo===F.catveic)&&
    (excluir==="consultor"||!F.consultor||r.consultor===F.consultor)&&
    (excluir==="venctipo"||!F.venctipo||r.venctipo===F.venctipo)&&
    (excluir==="inad"    ||!F.inad    ||r.status_cnpj==="Inadimplente")
  );
}
function toggle(dim,val){ F[dim]=(F[dim]===val)?null:val; renderTudo(); }

const MES=["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
const mesAtual=DADOS.hoje.slice(0,7);
const mesLabel=k=>{const [y,m]=k.split("-");return `${MES[+m-1]}/${y}`;};

// ---------- barra: segmentada por faixa de aging (comp) ou cor única ----------
function barraInner(i,max){
  const w=Math.max(2,i.val/max*100);
  if(i.comp){
    const segs=BUCKETS.map(b=>{const c=i.comp[b.k]; const v=c?c.v:0;
      return v>0?`<i style="width:${v/i.val*100}%;background:${b.color}" title="${b.lab}: ${BRL(v)} · ${c.n} tít"></i>`:"";}).join("");
    return `<span class="seg" style="width:${w}%" title="${BRL(i.val)} · ${i.n||0} tít">${segs}</span>`;
  }
  return `<i style="width:${w}%${i.color?`;background:${i.color}`:""}" title="${BRL(i.val)}${i.n!=null?` · ${i.n} tít`:""}"></i>`;
}

// ---------- rank genérico (clicável + seleção) ----------
function rank(el,itens,{pos=false,dim=null,sel=null}={}){
  const max=Math.max(1,...itens.map(i=>i.val));
  el.innerHTML=itens.map((i,idx)=>{
    const clicavel=dim&&i.key!=null;
    const on=dim&&sel!=null&&i.key===sel;
    return `<li class="${on?'sel':''}" ${clicavel?`data-k="${encodeURIComponent(i.key)}"`:''}>
      <span class="pos">${pos?idx+1:""}</span>
      <div class="meio">
        <span class="nome" title="${esc(i.name)}">${esc(i.name)}</span>
        <span class="barra">${barraInner(i,max)}</span>
      </div>
      <span class="val">${BRL(i.val)}${i.sub?`<small>${i.sub}</small>`:""}</span>
    </li>`;
  }).join("");
}
function agrupar(arr,campo,comp){
  const m=new Map();
  arr.forEach(r=>{
    const k=r[campo]||"—";
    let o=m.get(k); if(!o){o={val:0,n:0,comp:comp?{}:null}; m.set(k,o);}
    o.val+=r.a_receber; o.n++;
    if(comp){const c=o.comp[r.bucket]||{v:0,n:0}; c.v+=r.a_receber; c.n++; o.comp[r.bucket]=c;}
  });
  return [...m.entries()].map(([name,o])=>({name,key:name,val:o.val,n:o.n,comp:o.comp})).sort((a,b)=>b.val-a.val);
}
function topN(arr,n){
  if(arr.length<=n) return arr;
  const top=arr.slice(0,n), resto=arr.slice(n);
  let comp=null;
  if(resto.length&&resto[0].comp){comp={};resto.forEach(r=>{for(const k in r.comp){const c=comp[k]||{v:0,n:0}; c.v+=r.comp[k].v; c.n+=r.comp[k].n; comp[k]=c;}});}
  top.push({name:`Outros (${resto.length})`,key:null,val:soma(resto,r=>r.val),n:soma(resto,r=>r.n),comp});
  return top;
}

// elementos
const elKpis=document.getElementById("kpis"),
      elAging=document.getElementById("aging"),
      elCli=document.getElementById("clientes"),
      elVend=document.getElementById("vendedores"),
      elCat=document.getElementById("categorias"),
      elCons=document.getElementById("consultores"),
      elTl=document.getElementById("timeline"),
      tbody=document.querySelector("#tabela tbody");

// ---------- KPIs (refletem os filtros ativos) ----------
function renderKpis(){
  const d=filtra(null);
  const tAR=soma(d,r=>r.a_receber);
  const venc=d.filter(r=>r.dias!==null&&r.dias<0);
  const tVenc=soma(venc,r=>r.a_receber);
  const n=d.length, tk=n?tAR/n:0, p=x=>tAR?Math.round(x/tAR*100):0;
  const kpis=[
    {ico:"wallet",rot:"Total a receber",val:BRL(tAR),hint:`Valor da conta: ${BRL(soma(d,r=>r.valor_conta))}`,cls:"",hero:true},
    {ico:"alerta",rot:"Vencido",val:BRL(tVenc),hint:`${p(tVenc)}% · ${venc.length} títulos`,cls:"v-neg"},
    {ico:"relogio",rot:"A vencer",val:BRL(tAR-tVenc),hint:`${p(tAR-tVenc)}% · ${n-venc.length} títulos`,cls:"v-pos"},
    {ico:"cerquilha",rot:"Nº de títulos",val:NUM(n),hint:"",cls:""},
    {ico:"tendencia",rot:"Ticket médio",val:BRL(tk),hint:"A receber ÷ nº títulos",cls:""},
  ];
  elKpis.innerHTML=kpis.map(k=>`
    <div class="cartao ${k.hero?'kpi-hero':''}">
      <div class="cartao-topo"><span class="chip">${svg(k.ico)}</span><div class="kpi-rot">${k.rot}</div></div>
      <div class="kpi-val ${k.cls}">${k.val}</div>
      <div class="kpi-hint">${k.hint}</div>
    </div>`).join("");
  const alvo=regs.length;
  document.getElementById("sub").textContent=
    `${NUM(n)}${n<alvo?` de ${NUM(alvo)}`:""} títulos · ${DADOS.escopo} · atualizado em ${DADOS.gerado_em}`;
}

// ---------- aging (exclui o próprio bucket; clicável) ----------
function renderAging(){
  const base=filtra("bucket");
  const tot=soma(base,r=>r.a_receber), p=x=>tot?Math.round(x/tot*100):0;
  const itens=BUCKETS.map(b=>{
    const rs=base.filter(r=>r.bucket===b.k), v=soma(rs,r=>r.a_receber);
    return {name:b.lab,key:b.k,val:v,color:b.color,n:rs.length,sub:`${rs.length} tít · ${p(v)}%`};
  });
  rank(elAging, itens, {dim:"bucket", sel:F.bucket});
}

// ---------- clientes (clicável; toggle a receber x risco) ----------
function renderClientes(){
  // todos os clientes (sem agrupar em "Outros"), ranqueados por valor a receber
  rank(elCli, agrupar(filtra("cliente"),"cliente",true).map(i=>({...i,sub:`${i.n} tít`})), {pos:true,dim:"cliente",sel:F.cliente});
}

// ---------- vendedor (clicável) ----------
function renderVendedor(){
  rank(elVend, topN(agrupar(filtra("vendedor"),"vendedor",true),8).map(i=>({...i,sub:`${i.n} tít`})), {dim:"vendedor",sel:F.vendedor});
}

// ---------- categoria do veículo (clicável) ----------
function renderCategoria(){
  rank(elCat, agrupar(filtra("catveic"),"categoria_veiculo",true).map(i=>({...i,sub:`${i.n} tít`})), {dim:"catveic",sel:F.catveic});
}

// ---------- consultor (clicável) ----------
function renderConsultor(){
  rank(elCons, topN(agrupar(filtra("consultor"),"consultor",true),8).map(i=>({...i,sub:`${i.n} tít`})), {dim:"consultor",sel:F.consultor});
}

// ---------- timeline (clicável por mês) ----------
// grafico de barras empilhadas por mes de vencimento (compartilhado carteira/funil)
// faixas = [{k,lab,color}]; porMes = {"YYYY-MM": {k:valor}}; eixo = todos os MESES
function chartEmpilhado(elId, legId, faixas, porMes, meses, contagem){
  const el=document.getElementById(elId); if(!el) return;
  meses = meses || MESES;                       // eixo X: subconjunto filtrado ou range completo
  const tot=k=>faixas.reduce((s,f)=>s+((porMes[k]||{})[f.k]||0),0);
  const maxv=Math.max(1,...meses.map(tot));      // eixo Y: reescala ao máximo dos meses mostrados
  el.innerHTML=meses.map(k=>{
    const o=porMes[k]||{}, t=tot(k), [y,m]=k.split("-"), sel=F.meses.has(k), h=t/maxv*70;
    const n=(contagem&&contagem[k])||0;
    const segs=faixas.map(f=>{const v=o[f.k]||0;
      return v>0?`<div class="seg" style="height:${v/t*100}%;background:${f.color}"></div>`:"";}).join("");
    const tip=`${MES[+m-1]}/${y} — ${BRL2(t)} · ${n} tít`+faixas.map(f=>` · ${f.lab} ${BRL(o[f.k]||0)}`).join("");
    return `<div class="col ${sel?'sel':''}" data-mes="${k}" title="${tip}">
      <div class="rot">${t>0?`${BRLk(t)}<small>${NUM(n)} tít</small>`:''}</div>
      <div class="bar" style="height:${h}%">${segs}</div>
      <div class="l">${MES[+m-1]}/${y.slice(2)}</div></div>`;
  }).join("")||'<div class="kpi-hint">Sem dados.</div>';
  if(legId) document.getElementById(legId).innerHTML=
    faixas.map(f=>`<span><i style="background:${f.color}"></i>${f.lab}</span>`).join("");
}
function renderTimeline(){
  const porMes={}, cont={};
  filtra(null).forEach(r=>{const k=mesK(r); if(!k)return;   // todos os filtros, incl. Mês/Ano
    (porMes[k]=porMes[k]||{})[r.bucket]=(porMes[k][r.bucket]||0)+r.a_receber;
    cont[k]=(cont[k]||0)+1;});
  // com filtro ativo: eixo X só com os meses que sobraram; sem filtro: range completo
  const filtrado=F.bucket||F.cliente||F.vendedor||F.catveic||F.consultor||F.venctipo||F.inad||F.meses.size;
  const meses=filtrado ? Object.keys(porMes).sort() : MESES;
  chartEmpilhado("timeline","timeline-leg",
    BUCKETS.map(b=>({k:b.k,lab:b.lab,color:b.color})), porMes, meses, cont);
}

// ---------- tabela ----------
function linhasVisiveis(){
  let rs=filtra(null).filter(r=>{
    if(!termo) return true;
    const hay=`${r.cliente} ${r.categoria_veiculo} ${r.placa||''} ${r.vendedor} ${r.consultor} ${r.documento} ${r.numero} ${r.conta} ${r.cnpj} ${fmtData(r.vencimento)} ${bmap[r.bucket]?bmap[r.bucket].lab:''} ${r.status_cnpj||''}`.toLowerCase();
    return hay.includes(termo);
  });
  return cartFiltro.aplica(rs);   // filtros por coluna + ordenação (fábrica)
}
function render(){
  const rs=linhasVisiveis();
  tbody.innerHTML=rs.map(r=>{
    const b=bmap[r.bucket];
    const d=(r.dias!==null&&r.dias<0)?-r.dias:0;
    const tagStyle=`background:color-mix(in srgb, ${b.color} 16%, transparent);color:${b.color}`;
    const inad=cnpjVencido.has(r.cnpj||r.cliente);
    const stCol=inad?"#EF5B60":"#2bd4a6";
    const stTag=`<span class="tag" style="background:color-mix(in srgb, ${stCol} 16%, transparent);color:${stCol}">${inad?"Inadimplente":"Adimplente"}</span>`;
    return `<tr>
      <td class="txt" title="${esc(r.cliente)}${r.cnpj?' · '+esc(r.cnpj):''}">${esc(r.cliente)}${r.cnpj?`<small>${esc(r.cnpj)}</small>`:""}</td>
      <td class="txt">${esc(r.categoria_veiculo)}</td>
      <td class="txt">${esc(r.placa||'—')}</td>
      <td class="txt" title="${esc(r.vendedor)}">${esc(r.vendedor)}</td>
      <td class="txt" title="${esc(r.consultor)}">${esc(r.consultor)}</td>
      <td>${fmtData(r.vencimento)}</td>
      <td class="num">${d}</td>
      <td><span class="tag" style="${tagStyle}">${b.lab}</span></td>
      <td class="num">${BRL2(r.valor_conta)}</td>
      <td class="num">${BRL2(r.a_receber)}</td>
      <td>${stTag}</td>
      <td class="num risco" title="Total em aberto do CNPJ (só CNPJ com título vencido)">${inad?BRL2(r.risco):""}</td>
    </tr>`;
  }).join("");
  document.getElementById("cont").textContent=`${NUM(rs.length)} títulos · ${BRL(soma(rs,r=>r.a_receber))}`;
}

// ---------- barra de filtros (faixas + filtros ativos + limpar) ----------
const chipsAging=document.getElementById("chips-aging");
const FILTROS=[
  {f:"avencer", lab:"Títulos a vencer"},
  {f:"vencido", lab:"Títulos vencidos"},
  {f:"inad",    lab:"CNPJs inadimplentes"},
];
chipsAging.innerHTML=FILTROS.map(o=>`<span class="fchip" data-f="${o.f}">${o.lab}</span>`).join(" ");
chipsAging.onclick=e=>{
  const c=e.target.closest(".fchip"); if(!c) return;
  const f=c.dataset.f;
  if(f==="avencer") F.venctipo = F.venctipo==="a vencer" ? null : "a vencer";
  else if(f==="vencido") F.venctipo = F.venctipo==="vencido" ? null : "vencido";
  else if(f==="inad") F.inad = !F.inad;
  renderTudo();
};
function pintaChips(){
  chipsAging.querySelectorAll(".fchip").forEach(x=>{
    const f=x.dataset.f;
    const on=(f==="avencer"&&F.venctipo==="a vencer")||(f==="vencido"&&F.venctipo==="vencido")||(f==="inad"&&F.inad);
    x.classList.toggle("on", on);
  });
}
function renderFiltros(){
  pintaChips();
  const tags=[];
  if(F.cliente) tags.push(`<span class="fchip on" data-rm="cliente" title="Remover filtro">Cliente: ${esc(F.cliente)} ✕</span>`);
  if(F.vendedor) tags.push(`<span class="fchip on" data-rm="vendedor" title="Remover filtro">Comitente: ${esc(F.vendedor)} ✕</span>`);
  if(F.consultor) tags.push(`<span class="fchip on" data-rm="consultor" title="Remover filtro">Consultor: ${esc(F.consultor)} ✕</span>`);
  if(F.meses.size) tags.push(`<span class="fchip on" data-rm="meses" title="Remover filtro">Meses: ${F.meses.size} ✕</span>`);
  if(F.catveic) tags.push(`<span class="fchip on" data-rm="catveic" title="Remover filtro">Categoria: ${esc(F.catveic)} ✕</span>`);
  if(F.venctipo) tags.push(`<span class="fchip on" data-rm="venctipo" title="Remover filtro">${F.venctipo==="vencido"?"Títulos vencidos":"Títulos a vencer"} ✕</span>`);
  if(F.inad) tags.push(`<span class="fchip on" data-rm="inad" title="Remover filtro">CNPJs inadimplentes ✕</span>`);
  document.getElementById("filtros-ativos").innerHTML=tags.join(" ");
  document.getElementById("limpar").style.display=(F.bucket||F.cliente||F.vendedor||F.meses.size||F.catveic||F.consultor||F.venctipo||F.inad)?"":"none";
}
document.getElementById("filtros-ativos").onclick=e=>{const t=e.target.closest("[data-rm]"); if(!t)return; const d=t.dataset.rm; if(d==="meses")F.meses.clear(); else if(d==="inad")F.inad=false; else F[d]=null; syncMes(); renderAll();};
document.getElementById("limpar").onclick=()=>{F.bucket=F.cliente=F.vendedor=F.catveic=F.consultor=F.venctipo=null; F.inad=false; F.meses.clear(); syncMes(); renderAll();};

// cliques nos quadrantes (delegação) — cruzam os demais
elAging.onclick=e=>{const li=e.target.closest("li[data-k]"); if(li) toggle("bucket", decodeURIComponent(li.dataset.k));};
elCli.onclick=e=>{const li=e.target.closest("li[data-k]"); if(li) toggle("cliente", decodeURIComponent(li.dataset.k));};
elVend.onclick=e=>{const li=e.target.closest("li[data-k]"); if(li) toggle("vendedor", decodeURIComponent(li.dataset.k));};
elCat.onclick=e=>{const li=e.target.closest("li[data-k]"); if(li) toggle("catveic", decodeURIComponent(li.dataset.k));};
elCons.onclick=e=>{const li=e.target.closest("li[data-k]"); if(li) toggle("consultor", decodeURIComponent(li.dataset.k));};
elTl.onclick=e=>{const c=e.target.closest(".col[data-mes]"); if(!c)return; const k=c.dataset.mes; F.meses.has(k)?F.meses.delete(k):F.meses.add(k); syncMes(); renderAll();};

// busca da tabela (ordenação e filtros de coluna ficam nos cabeçalhos — fábrica)
document.getElementById("busca").oninput=e=>{termo=e.target.value.toLowerCase();render();};

// ---------- exportar .xlsx (gerador próprio, 100% offline, sem biblioteca) ----------
const _crcTab=(()=>{let c,t=[];for(let n=0;n<256;n++){c=n;for(let k=0;k<8;k++)c=(c&1)?(0xEDB88320^(c>>>1)):(c>>>1);t[n]=c>>>0;}return t;})();
function _crc32(b){let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=_crcTab[(c^b[i])&0xFF]^(c>>>8);return (c^0xFFFFFFFF)>>>0;}
function _zip(files){
  const u16=n=>[n&255,(n>>8)&255], u32=n=>[n&255,(n>>8)&255,(n>>16)&255,(n>>24)&255];
  const partes=[], central=[]; let off=0;
  for(const f of files){
    const nome=new TextEncoder().encode(f.name), crc=_crc32(f.data), sz=f.data.length;
    const lh=new Uint8Array([].concat(u32(0x04034b50),u16(20),u16(0),u16(0),u16(0),u16(0),u32(crc),u32(sz),u32(sz),u16(nome.length),u16(0)));
    partes.push(lh,nome,f.data);
    central.push(new Uint8Array([].concat(u32(0x02014b50),u16(20),u16(20),u16(0),u16(0),u16(0),u16(0),u32(crc),u32(sz),u32(sz),u16(nome.length),u16(0),u16(0),u16(0),u16(0),u32(0),u32(off))),nome);
    off+=lh.length+nome.length+sz;
  }
  const csz=central.reduce((s,a)=>s+a.length,0);
  const end=new Uint8Array([].concat(u32(0x06054b50),u16(0),u16(0),u16(files.length),u16(files.length),u32(csz),u32(off),u16(0)));
  return new Blob([...partes,...central,end],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
}
function _colRef(c){let s="";c++;while(c){const m=(c-1)%26;s=String.fromCharCode(65+m)+s;c=(c-m-1)/26;}return s;}
function _cel(ref,cell){
  if(cell.t==="n") return `<c r="${ref}"><v>${cell.v}</v></c>`;
  const t=String(cell.v).replace(/[&<>]/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[x]));
  return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${t}</t></is></c>`;
}
function _sheet(headers,rows){
  let x=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>`;
  const todas=[headers.map(h=>({t:"s",v:h}))].concat(rows);
  todas.forEach((row,ri)=>{x+=`<row r="${ri+1}">`;row.forEach((cell,ci)=>{x+=_cel(_colRef(ci)+(ri+1),cell);});x+=`</row>`;});
  return x+`</sheetData></worksheet>`;
}
function baixarXlsx(){
  const enc=new TextEncoder();
  const rs=linhasVisiveis();
  const headers=["Cliente","CNPJ/CPF","Categoria (veículo)","Placa","Comitente","Consultor","Vencimento","Dias em atraso","Situação","Valor da conta","A receber","Status CNPJ","Risco (CNPJ)"];
  const rows=rs.map(r=>[
    {t:"s",v:r.cliente},{t:"s",v:r.cnpj},{t:"s",v:r.categoria_veiculo},{t:"s",v:r.placa||""},{t:"s",v:r.vendedor},{t:"s",v:r.consultor},
    {t:"s",v:r.vencimento?r.vencimento.split("-").reverse().join("/"):""},
    {t:"n",v:(r.dias!==null&&r.dias<0)?-r.dias:0},
    {t:"s",v:bmap[r.bucket].lab},
    {t:"n",v:r.valor_conta},{t:"n",v:r.a_receber},
    {t:"s",v:r.status_cnpj},
    cnpjVencido.has(r.cnpj||r.cliente)?{t:"n",v:r.risco}:{t:"s",v:""}
  ]);
  const CT=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`;
  const RELS=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
  const WB=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Titulos em aberto" sheetId="1" r:id="rId1"/></sheets></workbook>`;
  const WBR=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`;
  const blob=_zip([
    {name:"[Content_Types].xml",data:enc.encode(CT)},
    {name:"_rels/.rels",data:enc.encode(RELS)},
    {name:"xl/workbook.xml",data:enc.encode(WB)},
    {name:"xl/_rels/workbook.xml.rels",data:enc.encode(WBR)},
    {name:"xl/worksheets/sheet1.xml",data:enc.encode(_sheet(headers,rows))},
  ]);
  const dt=DADOS.hoje;
  const a=document.createElement("a");
  a.href=URL.createObjectURL(blob);
  a.download=`titulos_em_aberto_${dt}.xlsx`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
document.getElementById("exportar").onclick=baixarXlsx;

function ajustarAlturaRanking(){
  // iguala as duas colunas: altura(ranking)+altura(categoria) = altura(comitente)+altura(consultor).
  const esq=document.querySelector(".col-esq");
  const dir=document.querySelector(".col-dir");
  const lista=document.getElementById("clientes");
  const painel=document.getElementById("painel-carteira");
  if(!esq||!dir||!lista) return;
  if(painel&&painel.classList.contains("oculto")) return;   // aba escondida: não medir
  const ladoALado=Math.abs(esq.getBoundingClientRect().top-dir.getBoundingClientRect().top)<4;
  if(!ladoALado){ lista.style.maxHeight=""; lista.style.height="460px"; return; }
  lista.style.maxHeight="none";
  lista.style.height="0px";                 // zera a lista p/ medir o resto da coluna esquerda
  const restoEsq=esq.offsetHeight;          // categoria + chrome do card de ranking + gap
  const h=Math.max(180, dir.offsetHeight - restoEsq);
  lista.style.height=h+"px";
}
function renderTudo(){ renderKpis(); renderAging(); renderClientes(); renderVendedor(); renderCategoria(); renderConsultor(); renderTimeline(); render(); renderFiltros(); requestAnimationFrame(ajustarAlturaRanking); }
// o filtro Mês/Ano vale nas duas abas -> repinta carteira e funil
function renderAll(){ renderTudo(); atualizaFiltrosFunil(); renderFunil();
  if(typeof renderCancel==="function"){ atualizaFiltrosCancel(); renderCancel(); } }
window.addEventListener("resize", ajustarAlturaRanking);

// ---------- seletor de Mês/Ano (2 níveis; mesmo estado no topo e na barra do funil) ----------
const anosDisp=[...new Set(MESES.map(m=>m.slice(0,4)))].sort().reverse();
const anosRecolhidos=new Set();
function mesPaneHTML(){
  return anosDisp.map(y=>{
    const ms=MESES.filter(m=>m.startsWith(y)).sort().reverse();
    return `<div class="mes-ano" data-ano="${y}">
      <div class="mes-ano-top">
        <label><input type="checkbox" class="cb-ano" data-ano="${y}"> <b>${y}</b></label>
        <button type="button" class="mes-toggle" data-ano="${y}" title="Recolher/expandir ${y}">▾</button>
      </div>
      <div class="mes-ano-ms">${ms.map(k=>`<label><input type="checkbox" class="cb-mes" value="${k}"> ${mesLabel(k)}</label>`).join("")}</div>
    </div>`;
  }).join("")+`<button type="button" class="ctrl lim mes-limpar">Limpar meses</button>`;
}
// instância do seletor de Mês/Ano (topo); no funil o mês vira chip de sinalização
const MES_INST=[
  {pane:"mes-pane", lab:"mes-lab", btn:"btn-mes", drop:"mesdrop"},
];
function atualizaBtnMes(){
  const n=F.meses.size, txt = n ? `Mês/Ano (${n})` : "Mês/Ano";
  MES_INST.forEach(i=>{
    const lab=document.getElementById(i.lab); if(lab) lab.textContent=txt;
    const btn=document.getElementById(i.btn); if(btn) btn.classList.toggle("ativo", n>0);
  });
}
function aplicaRecolhidos(){
  document.querySelectorAll(".mes-ano").forEach(el=>
    el.classList.toggle("recolhido", anosRecolhidos.has(el.dataset.ano)));
}
function syncMes(){
  document.querySelectorAll(".cb-mes").forEach(cb=>{cb.checked=F.meses.has(cb.value);});
  document.querySelectorAll(".cb-ano").forEach(cb=>{
    const ms=MESES.filter(m=>m.startsWith(cb.dataset.ano));
    const sel=ms.filter(m=>F.meses.has(m)).length;
    cb.checked = sel>0 && sel===ms.length;
    cb.indeterminate = sel>0 && sel<ms.length;
  });
  atualizaBtnMes();
}
MES_INST.forEach(i=>{
  const pane=document.getElementById(i.pane); if(!pane) return;
  pane.innerHTML=mesPaneHTML();
  const drop=document.getElementById(i.drop), btn=document.getElementById(i.btn);
  if(btn&&drop){
    btn.onclick=e=>{e.stopPropagation(); drop.classList.toggle("aberto");};
    document.addEventListener("click", e=>{ if(!drop.contains(e.target)) drop.classList.remove("aberto"); });
  }
});
// wiring dos checkboxes/toggles em TODAS as instâncias
document.querySelectorAll(".cb-mes").forEach(cb=>cb.onchange=()=>{
  if(cb.checked) F.meses.add(cb.value); else F.meses.delete(cb.value);
  syncMes(); renderAll();
});
document.querySelectorAll(".cb-ano").forEach(cb=>cb.onchange=()=>{
  const ms=MESES.filter(m=>m.startsWith(cb.dataset.ano));
  if(cb.checked) ms.forEach(m=>F.meses.add(m)); else ms.forEach(m=>F.meses.delete(m));
  syncMes(); renderAll();
});
document.querySelectorAll(".mes-toggle").forEach(bt=>bt.onclick=e=>{
  e.preventDefault(); e.stopPropagation();
  const y=bt.dataset.ano;
  if(anosRecolhidos.has(y)) anosRecolhidos.delete(y); else anosRecolhidos.add(y);
  aplicaRecolhidos();
});
document.querySelectorAll(".mes-limpar").forEach(b=>b.onclick=()=>{F.meses.clear(); syncMes(); renderAll();});
aplicaRecolhidos();
syncMes();

// filtros por coluna da tabela "Títulos em aberto" (Carteira)
const COLS_CART=[
  {k:"cliente",nome:"Cliente",val:r=>r.cliente},
  {k:"categoria_veiculo",nome:"Categoria",val:r=>r.categoria_veiculo},
  {k:"placa",nome:"Placa",val:r=>r.placa||"—"},
  {k:"vendedor",nome:"Comitente",val:r=>r.vendedor},
  {k:"consultor",nome:"Consultor",val:r=>r.consultor},
  {k:"vencimento",nome:"Vencimento",tipo:"data",num:r=>r.vencimento},
  {k:"diasatraso",nome:"Dias em atraso",tipo:"num",num:r=>(r.dias!==null&&r.dias<0)?-r.dias:0},
  {k:"bucket",nome:"Situação",val:r=>bmap[r.bucket]?bmap[r.bucket].lab:r.bucket},
  {k:"valor_conta",nome:"Valor conta",tipo:"num",num:r=>r.valor_conta},
  {k:"a_receber",nome:"A receber",tipo:"num",num:r=>r.a_receber},
  {k:"status_cnpj",nome:"Status CNPJ",val:r=>cnpjVencido.has(r.cnpj||r.cliente)?"Inadimplente":"Adimplente"},
  {k:"risco",nome:"Risco (CNPJ)",tipo:"num",num:r=>cnpjVencido.has(r.cnpj||r.cliente)?r.risco:null},
];
const cartFiltro=criaFiltroColuna({cab:"cab-cart",chips:"cart-fchips",bar:"cart-fbar",cols:COLS_CART,dados:()=>regs,onChange:render,sortK:"a_receber",sortDir:-1});

renderTudo();

// ---------- funil de recebimento (aba 2) — reativo a Mês/Ano + comitente + vendedor ----------
const FD=DADOS.funil||{regs:[],comitentes:[],vendedores:[]};
const FREGS=FD.regs||[];
const FF={com:new Set(), vend:new Set()};
const FCOR={prazo:"#35C08A", d3:"#E8A13A", d47:"#E07B39", d8:"#B4121A"};
const FAIXAS=[{k:"prazo",lab:"Dentro do prazo"},{k:"d3",lab:"Atraso D3"},
  {k:"d47",lab:"Atraso D4–D7"},{k:"d8",lab:"Atraso D8+"}];

function barraFunil(lab, o, tot, color){
  const pct = tot ? Math.round(o.v/tot*100) : 0, w = tot ? (o.v/tot*100) : 0;
  return `<li>
    <div class="fb-top"><span class="fb-lab">${lab}</span>
      <span class="fb-val">${BRL(o.v)} <small>${o.n} tít · ${pct}%</small></span></div>
    <div class="fb-track"><div class="fb-fill" style="width:${w}%;background:${color}"></div></div>
  </li>`;
}
function funilFiltra({com,vend,mes}){
  return FREGS.filter(r=>
    (!mes  || F.meses.size===0 || F.meses.has(r.m))&&
    (!com  || com.size===0  || com.has(r.c))&&
    (!vend || vend.size===0 || vend.has(r.v))
  );
}
function funilAgg(rs){
  const a={prazo:{v:0,n:0},d3:{v:0,n:0},d47:{v:0,n:0},d8:{v:0,n:0},cancel:{v:0,n:0}};
  rs.forEach(r=>{const o=a[r.b]; if(o){o.v+=r.val;o.n++;}});
  a.receb={v:a.prazo.v+a.d3.v+a.d47.v+a.d8.v, n:a.prazo.n+a.d3.n+a.d47.n+a.d8.n};
  return a;
}
function rotuloSel(set, todos){
  if(!set.size) return `Todos (${todos.length})`;
  if(set.size===1) return [...set][0];
  return `${set.size} de ${todos.length}`;
}
function funilInner(a, sub){
  const tot=a.receb.v;
  const bars=FAIXAS.map(f=>barraFunil(f.lab,a[f.k],tot,FCOR[f.k])).join("");
  const canc=a.cancel.n?`<div class="quad-extra canc"><span>Cancelamento</span>
    <span>${BRL(a.cancel.v)} · ${a.cancel.n} tít</span></div>`:"";
  return `<div class="quad-topo"><b title="${esc(sub)}">${esc(sub)}</b>
      <span class="quad-pagos">${BRL(tot)}<small>${a.receb.n} recebidos</small></span></div>
    <ul class="funil-bars">${bars}</ul>${canc}`;
}
function renderFunil(){
  // tudo no funil reflete comitente + vendedor + Mês/Ano (filtros cruzados)
  const rs=funilFiltra({com:FF.com,vend:FF.vend,mes:true});
  const g=funilAgg(rs);
  const pct=x=>g.receb.v?Math.round(x/g.receb.v*100):0;
  const kp=[
    {rot:"Recebido",val:BRL(g.receb.v),hint:`${g.receb.n} títulos`,hero:true},
    {rot:"Dentro do prazo",val:BRL(g.prazo.v),hint:`${pct(g.prazo.v)}% · ${g.prazo.n} tít`,cls:"v-pos"},
    {rot:"Atraso D3",val:BRL(g.d3.v),hint:`${pct(g.d3.v)}% · ${g.d3.n} tít`},
    {rot:"Atraso D4–D7",val:BRL(g.d47.v),hint:`${pct(g.d47.v)}% · ${g.d47.n} tít`},
    {rot:"Atraso D8+",val:BRL(g.d8.v),hint:`${pct(g.d8.v)}% · ${g.d8.n} tít`,cls:"v-neg"},
  ];
  document.getElementById("funil-kpis").innerHTML=kp.map(k=>`
    <div class="cartao ${k.hero?'kpi-hero':''}">
      <div class="cartao-topo"><span class="chip">${svg('tendencia')}</span><div class="kpi-rot">${k.rot}</div></div>
      <div class="kpi-val ${k.cls||''}">${k.val}</div>
      <div class="kpi-hint">${k.hint}</div>
    </div>`).join("");
  document.getElementById("funil-nota").textContent=
    `Recebido · Clientes - Serviços Prestados. Faixas por dias úteis de ATRASO ao vencimento `
    +`(feriados nacionais): Dentro do prazo = pago até o vencimento; D3 = 1–3; D4–D7 = 4–7; D8+ = 8 ou mais. `
    +`Cancelamento: ${BRL(g.cancel.v)} · ${g.cancel.n} tít.`;
  // card único "Funil" (base cruzada por comitente + vendedor + Mês/Ano)
  document.getElementById("funil-comitente").innerHTML=funilInner(g, "Total");
  // grafico empilhado por mes de vencimento (mesma base cruzada)
  const porMes={}, cont={};
  rs.forEach(r=>{
    if(r.b==="cancel")return;
    (porMes[r.m]=porMes[r.m]||{})[r.b]=(porMes[r.m][r.b]||0)+r.val;
    cont[r.m]=(cont[r.m]||0)+1;
  });
  // com filtro ativo: eixo X só com os meses que sobraram; sem filtro: range completo
  const filtradoF=FF.com.size||FF.vend.size||F.meses.size;
  const mesesF=filtradoF ? Object.keys(porMes).sort() : MESES;
  chartEmpilhado("funil-mes","funil-mes-leg",
    FAIXAS.map(f=>({k:f.k,lab:f.lab,color:FCOR[f.k]})), porMes, mesesF, cont);
  renderFunilAtivos();
  renderFunilTabela();
}
// chips de filtros ativos no funil (aparecem só quando filtrado; ✕ limpa) — inclui o Mês/Ano
function renderFunilAtivos(){
  const chips=[];
  if(F.meses.size) chips.push(`<span class="fchip on" data-rm="meses" title="Remover filtro">Mês/Ano: ${F.meses.size} ✕</span>`);
  if(FF.com.size) chips.push(`<span class="fchip on" data-rm="com" title="Remover filtro">Comitente: ${esc(rotuloSel(FF.com,FD.comitentes))} ✕</span>`);
  if(FF.vend.size) chips.push(`<span class="fchip on" data-rm="vend" title="Remover filtro">Vendedor: ${esc(rotuloSel(FF.vend,FD.vendedores))} ✕</span>`);
  document.getElementById("funil-ativos").innerHTML=chips.join(" ");
  document.getElementById("funil-limpar").style.display=(F.meses.size||FF.com.size||FF.vend.size)?"":"none";
}

// filtros do funil — comitente e vendedor se CRUZAM: cada lista mostra só os itens
// com dado dado o outro filtro (+ Mês/Ano); os selecionados permanecem visíveis.
function comitentesVisiveis(){
  const s=new Set(funilFiltra({vend:FF.vend,mes:true}).filter(r=>r.b!=="cancel").map(r=>r.c));
  return FD.comitentes.filter(c=>s.has(c)||FF.com.has(c));
}
function vendedoresVisiveis(){
  const s=new Set(funilFiltra({com:FF.com,mes:true}).filter(r=>r.b!=="cancel").map(r=>r.v));
  return FD.vendedores.filter(v=>s.has(v)||FF.vend.has(v));
}
function preencheDrop(paneId, itens, set){
  const pane=document.getElementById(paneId); if(!pane) return;
  pane.innerHTML=itens.map(x=>`<label><input type="checkbox" value="${esc(x)}" ${set.has(x)?"checked":""}> ${esc(x)}</label>`).join("")
    +`<button class="ctrl lim" data-limpar>Limpar</button>`;
  pane.querySelectorAll("input[type=checkbox]").forEach(cb=>cb.onchange=()=>{
    if(cb.checked) set.add(cb.value); else set.delete(cb.value);
    atualizaFiltrosFunil(); renderFunil();
  });
  pane.querySelector("[data-limpar]").onclick=()=>{set.clear(); atualizaFiltrosFunil(); renderFunil();};
}
function atualizaFiltrosFunil(){
  preencheDrop("fpane-com", comitentesVisiveis(), FF.com);
  preencheDrop("fpane-vend", vendedoresVisiveis(), FF.vend);
  const lc=document.getElementById("flab-com"); if(lc) lc.textContent = FF.com.size ? `Comitente (${FF.com.size})` : "Comitente";
  const bc=document.getElementById("fbtn-com"); if(bc) bc.classList.toggle("ativo", FF.com.size>0);
  const lv=document.getElementById("flab-vend"); if(lv) lv.textContent = FF.vend.size ? `Vendedor (${FF.vend.size})` : "Vendedor";
  const bv=document.getElementById("fbtn-vend"); if(bv) bv.classList.toggle("ativo", FF.vend.size>0);
  renderFunilAtivos();
}
atualizaFiltrosFunil();   // monta as duas listas iniciais
function dropToggle(dropId,btnId){
  const drop=document.getElementById(dropId), btn=document.getElementById(btnId);
  btn.onclick=e=>{e.stopPropagation(); drop.classList.toggle("aberto");};
  document.addEventListener("click", e=>{ if(!drop.contains(e.target)) drop.classList.remove("aberto"); });
}
dropToggle("fdrop-com","fbtn-com");
dropToggle("fdrop-vend","fbtn-vend");
document.getElementById("funil-limpar").onclick=()=>{F.meses.clear();FF.com.clear();FF.vend.clear();syncMes();renderAll();};
// clique no ✕ dos chips de filtro ativo do funil
document.getElementById("funil-ativos").onclick=e=>{const t=e.target.closest("[data-rm]"); if(!t)return;
  const d=t.dataset.rm;
  if(d==="meses"){F.meses.clear(); syncMes();}
  else if(d==="com"){FF.com.clear();}
  else if(d==="vend"){FF.vend.clear();}
  renderAll();};
// clique no gráfico do funil também alterna o mês (filtro compartilhado)
document.getElementById("funil-mes").onclick=e=>{const c=e.target.closest(".col[data-mes]"); if(!c)return;
  const k=c.dataset.mes; F.meses.has(k)?F.meses.delete(k):F.meses.add(k); syncMes(); renderAll();};

// ---------- analítico de recebidos (tabela no fim da aba Funil) ----------
const FLAB={prazo:"Dentro do prazo",d3:"Atraso D3",d47:"Atraso D4–D7",d8:"Atraso D8+"};
let ftermo="";
const COLS_FUN=[
  {k:"cli",nome:"Cliente",val:r=>r.cli},
  {k:"doc",nome:"Documento",val:r=>r.doc||"—"},
  {k:"cnpj",nome:"CNPJ/CPF",val:r=>r.cnpj||"—"},
  {k:"c",nome:"Comitente",val:r=>r.c},
  {k:"v",nome:"Vendedor",val:r=>r.v},
  {k:"venc",nome:"Vencimento",tipo:"data",num:r=>r.venc},
  {k:"receb",nome:"Últ. recebimento",tipo:"data",num:r=>r.receb},
  {k:"atr",nome:"Atraso (dias úteis)",tipo:"num",num:r=>r.atr},
  {k:"b",nome:"Faixa",val:r=>FLAB[r.b]||r.b},
  {k:"val",nome:"Valor recebido",tipo:"num",num:r=>r.val},
];
const funFiltro=criaFiltroColuna({cab:"cab-fun",chips:"fun-fchips",bar:"fun-fbar",cols:COLS_FUN,dados:()=>FREGS.filter(r=>r.b!=="cancel"),onChange:renderFunilTabela,sortK:"val",sortDir:-1});
function funilLinhas(){
  let rs=funilFiltra({com:FF.com,vend:FF.vend,mes:true}).filter(r=>r.b!=="cancel");
  if(ftermo){
    rs=rs.filter(r=>`${r.cli} ${r.doc||''} ${r.cnpj||''} ${r.c} ${r.v} ${fmtData(r.venc)} ${fmtData(r.receb)} ${FLAB[r.b]||''}`.toLowerCase().includes(ftermo));
  }
  return funFiltro.aplica(rs);   // filtros por coluna + ordenação (fábrica)
}
function renderFunilTabela(){
  const rs=funilLinhas();
  const tb=document.querySelector("#ftabela tbody");
  tb.innerHTML=rs.map(r=>{
    const cor=FCOR[r.b]||"#6F7D89";
    const tag=`<span class="tag" style="background:color-mix(in srgb, ${cor} 16%, transparent);color:${cor}">${FLAB[r.b]||r.b}</span>`;
    return `<tr>
      <td class="txt" title="${esc(r.cli)}">${esc(r.cli)}</td>
      <td class="txt">${esc(r.doc||'—')}</td>
      <td class="txt">${esc(r.cnpj||'—')}</td>
      <td class="txt" title="${esc(r.c)}">${esc(r.c)}</td>
      <td class="txt" title="${esc(r.v)}">${esc(r.v)}</td>
      <td>${fmtData(r.venc)}</td>
      <td>${fmtData(r.receb)}</td>
      <td class="num">${(r.atr===null||r.atr===undefined)?'—':NUM(r.atr)}</td>
      <td>${tag}</td>
      <td class="num">${BRL2(r.val)}</td>
    </tr>`;
  }).join("");
  document.getElementById("fcont").textContent=`${NUM(rs.length)} recebidos · ${BRL(soma(rs,r=>r.val))}`;
}
function baixarXlsxFunil(){
  const enc=new TextEncoder();
  const rs=funilLinhas();
  const headers=["Cliente","Documento","CNPJ/CPF","Comitente","Vendedor","Vencimento","Último recebimento","Atraso (dias úteis)","Faixa","Valor recebido"];
  const rows=rs.map(r=>[
    {t:"s",v:r.cli},{t:"s",v:r.doc||""},{t:"s",v:r.cnpj||""},{t:"s",v:r.c},{t:"s",v:r.v},
    {t:"s",v:r.venc?r.venc.split("-").reverse().join("/"):""},
    {t:"s",v:r.receb?r.receb.split("-").reverse().join("/"):""},
    (r.atr===null||r.atr===undefined)?{t:"s",v:""}:{t:"n",v:r.atr},
    {t:"s",v:FLAB[r.b]||r.b},
    {t:"n",v:r.val},
  ]);
  const CT=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`;
  const RELS=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
  const WB=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Recebidos" sheetId="1" r:id="rId1"/></sheets></workbook>`;
  const WBR=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`;
  const blob=_zip([
    {name:"[Content_Types].xml",data:enc.encode(CT)},
    {name:"_rels/.rels",data:enc.encode(RELS)},
    {name:"xl/workbook.xml",data:enc.encode(WB)},
    {name:"xl/_rels/workbook.xml.rels",data:enc.encode(WBR)},
    {name:"xl/worksheets/sheet1.xml",data:enc.encode(_sheet(headers,rows))},
  ]);
  const a=document.createElement("a");
  a.href=URL.createObjectURL(blob);
  a.download=`recebidos_${DADOS.hoje}.xlsx`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
document.getElementById("fbusca").oninput=e=>{ftermo=e.target.value.toLowerCase();renderFunilTabela();};
document.getElementById("fexportar").onclick=baixarXlsxFunil;

renderFunil();

// ---------- aba Cancelamento (taxa de cancelamento) — reativa a Mês/Ano + comitente + situação ----------
const CD=DADOS.cancel||{regs:[],comitentes:[],meses:[]};
const CREGS=CD.regs||[];
const CMESES=CD.meses||[];
const CF={st:new Set(), com:new Set()};
const CST=[{k:"recebido",lab:"Recebido",color:"#35C08A"},
           {k:"avencer",lab:"A vencer",color:"#487DEA"},
           {k:"atrasado",lab:"Atrasado",color:"#B4121A"}];
const CSTM=Object.fromEntries(CST.map(s=>[s.k,s]));
const CSTLAB={recebido:"Recebido",avencer:"A vencer",atrasado:"Atrasado",cancel:"Cancelado",outro:"—"};

function cancelFiltra({st,com,mes}){
  return CREGS.filter(r=>
    (!mes||F.meses.size===0||F.meses.has(r.m))&&
    (!st ||st.size===0 ||st.has(r.st))&&
    (!com||com.size===0||com.has(r.c))
  );
}
function cancelAgg(rs){
  const a={}; CST.forEach(s=>a[s.k]={v:0,n:0}); a.cancel={v:0,n:0}; a.outro={v:0,n:0};
  let conta=0,pago=0,aberto=0,n=0;
  rs.forEach(r=>{const o=a[r.st]; if(o){o.v+=r.conta;o.n++;}
    conta+=r.conta; pago+=r.pago; aberto+=r.aberto; n++;});
  return {st:a, conta, pago, aberto, n};
}
function renderCancel(){
  const rs=cancelFiltra({st:CF.st,com:CF.com,mes:true});
  const g=cancelAgg(rs);
  // tudo em VALOR DA TAXA (conta) para fechar: gerado = recebido + em aberto
  const recebidoV=g.st.recebido.v;
  const pctRec=g.conta?Math.round(recebidoV/g.conta*100):0;
  const ticket=g.n?g.conta/g.n:0;
  const abertoN=g.st.atrasado.n+g.st.avencer.n;
  const kp=[
    {rot:"Taxa gerada",val:BRL(g.conta),hint:`${NUM(g.n)} títulos`,hero:true,ic:'etiqueta'},
    {rot:"Recebido",val:BRL(recebidoV),hint:`${pctRec}% do gerado · ${BRL(g.pago)} em caixa`,cls:"v-pos",ic:'tendencia'},
    {rot:"Em aberto",val:BRL(g.aberto),hint:`${NUM(abertoN)} títulos · ${100-pctRec}% do gerado`,cls:"v-neg",ic:'alerta'},
    {rot:"Ticket médio",val:BRL(ticket),hint:`por título`,ic:'cerquilha'},
  ];
  document.getElementById("cancel-kpis").innerHTML=kp.map(k=>`
    <div class="cartao ${k.hero?'kpi-hero':''}">
      <div class="cartao-topo"><span class="chip">${svg(k.ic)}</span><div class="kpi-rot">${k.rot}</div></div>
      <div class="kpi-val ${k.cls||''}">${k.val}</div>
      <div class="kpi-hint">${k.hint}</div>
    </div>`).join("");
  document.getElementById("cancel-nota").textContent=
    `Categoria "TAXA DE CANCELAMENTO" do Omie — a taxa cobrada quando a venda de um veículo (placa) é cancelada. `
    +`Recorte 2026+ (vencimento e inclusão), igual às outras abas. `
    +`Situação: Recebido = taxa paga; A vencer = em aberto no prazo; Atrasado = em aberto e vencido.`;
  // barras por situacao (base = taxa gerada; somam o total gerado)
  const tot=g.conta;
  document.getElementById("cancel-status").innerHTML=
    CST.map(s=>barraFunil(s.lab,g.st[s.k],tot,s.color)).join("");
  // grafico por mes de vencimento, empilhado por situacao
  const porMes={},cont={};
  rs.forEach(r=>{(porMes[r.m]=porMes[r.m]||{})[r.st]=(porMes[r.m][r.st]||0)+r.conta; cont[r.m]=(cont[r.m]||0)+1;});
  const filtrado=CF.st.size||CF.com.size||F.meses.size;
  const meses=filtrado?Object.keys(porMes).sort():CMESES;
  chartEmpilhado("cancel-mes","cancel-mes-leg",
    CST.map(s=>({k:s.k,lab:s.lab,color:s.color})),porMes,meses,cont);
  // rankings (por cliente / por comitente) — nao clicaveis
  rankCancel("cancel-clientes", rs, "cli");
  rankCancel("cancel-comitentes", rs, "c");
  renderCancelChips();
  renderCancelAtivos();
  renderCancelTabela();
}
function rankCancel(elId, rs, campo){
  const m=new Map();
  rs.forEach(r=>{const k=r[campo]||"—"; let o=m.get(k); if(!o){o={val:0,n:0};m.set(k,o);} o.val+=r.conta; o.n++;});
  const itens=[...m.entries()].map(([name,o])=>({name,key:name,val:o.val,n:o.n,sub:`${o.n} tít`})).sort((a,b)=>b.val-a.val);
  const el=document.getElementById(elId); if(el) rank(el,itens,{pos:true});
}
// chips rapidos de situacao (clicaveis, toggle) — cada um na sua cor quando ativo
function renderCancelChips(){
  const host=document.getElementById("cancel-stchips"); if(!host)return;
  host.innerHTML=CST.map(s=>`<span class="fchip${CF.st.has(s.k)?' on':''}" data-st="${s.k}" style="--on:${s.color}">${s.lab}</span>`).join(" ");
}
// chips de filtros ativos (Mês/Ano + comitente) com ✕
function renderCancelAtivos(){
  const chips=[];
  if(F.meses.size) chips.push(`<span class="fchip on" data-rm="meses" title="Remover filtro">Mês/Ano: ${F.meses.size} ✕</span>`);
  if(CF.com.size) chips.push(`<span class="fchip on" data-rm="com" title="Remover filtro">Comitente: ${esc(rotuloSel(CF.com,CD.comitentes))} ✕</span>`);
  document.getElementById("cancel-ativos").innerHTML=chips.join(" ");
  document.getElementById("cancel-limpar").style.display=(F.meses.size||CF.com.size||CF.st.size)?"":"none";
}
// comitente: dropdown reativo (so mostra os com dado dado situacao + Mês/Ano)
function comitentesCancelVisiveis(){
  const s=new Set(cancelFiltra({st:CF.st,mes:true}).map(r=>r.c));
  return CD.comitentes.filter(c=>s.has(c)||CF.com.has(c));
}
function preencheDropCancel(paneId, itens, set){
  const pane=document.getElementById(paneId); if(!pane) return;
  pane.innerHTML=itens.map(x=>`<label><input type="checkbox" value="${esc(x)}" ${set.has(x)?"checked":""}> ${esc(x)}</label>`).join("")
    +`<button class="ctrl lim" data-limpar>Limpar</button>`;
  pane.querySelectorAll("input[type=checkbox]").forEach(cb=>cb.onchange=()=>{
    if(cb.checked) set.add(cb.value); else set.delete(cb.value);
    atualizaFiltrosCancel(); renderCancel();
  });
  pane.querySelector("[data-limpar]").onclick=()=>{set.clear(); atualizaFiltrosCancel(); renderCancel();};
}
function atualizaFiltrosCancel(){
  preencheDropCancel("cpane-com", comitentesCancelVisiveis(), CF.com);
  const lc=document.getElementById("clab-com"); if(lc) lc.textContent = CF.com.size ? `Comitente (${CF.com.size})` : "Comitente";
  const bc=document.getElementById("cbtn-com"); if(bc) bc.classList.toggle("ativo", CF.com.size>0);
  renderCancelAtivos();
}
atualizaFiltrosCancel();
// toggle situacao
document.getElementById("cancel-stchips").onclick=e=>{const t=e.target.closest("[data-st]"); if(!t)return;
  const k=t.dataset.st; CF.st.has(k)?CF.st.delete(k):CF.st.add(k); atualizaFiltrosCancel(); renderCancel();};
// ✕ dos chips ativos
document.getElementById("cancel-ativos").onclick=e=>{const t=e.target.closest("[data-rm]"); if(!t)return;
  const d=t.dataset.rm;
  if(d==="meses"){F.meses.clear(); syncMes();}
  else if(d==="com"){CF.com.clear();}
  renderAll();};
document.getElementById("cancel-limpar").onclick=()=>{F.meses.clear();CF.com.clear();CF.st.clear();syncMes();renderAll();};
// dropdown comitente abre/fecha
(function(){const drop=document.getElementById("cdrop-com"), btn=document.getElementById("cbtn-com");
  btn.onclick=e=>{e.stopPropagation(); drop.classList.toggle("aberto");};
  document.addEventListener("click", e=>{ if(!drop.contains(e.target)) drop.classList.remove("aberto"); });})();
// clique no grafico do mes alterna o filtro Mês/Ano (compartilhado)
document.getElementById("cancel-mes").onclick=e=>{const c=e.target.closest(".col[data-mes]"); if(!c)return;
  const k=c.dataset.mes; F.meses.has(k)?F.meses.delete(k):F.meses.add(k); syncMes(); renderAll();};

// ---------- analitico de taxas (tabela da aba Cancelamento) ----------
let ctermo="";
const COLS_CAN=[
  {k:"pl",nome:"Placa",val:r=>r.pl||r.doc||"—"},
  {k:"cli",nome:"Cliente",val:r=>r.cli},
  {k:"cnpj",nome:"CNPJ/CPF",val:r=>r.cnpj||"—"},
  {k:"c",nome:"Comitente",val:r=>r.c},
  {k:"v",nome:"Consultor",val:r=>r.v},
  {k:"venc",nome:"Vencimento",tipo:"data",num:r=>r.venc},
  {k:"receb",nome:"Últ. recebimento",tipo:"data",num:r=>r.receb},
  {k:"st",nome:"Situação",val:r=>CSTLAB[r.st]||r.st},
  {k:"conta",nome:"Valor da taxa",tipo:"num",num:r=>r.conta},
  {k:"pago",nome:"Recebido (caixa)",tipo:"num",num:r=>r.pago},
  {k:"aberto",nome:"Em aberto",tipo:"num",num:r=>r.aberto},
];
const canFiltro=criaFiltroColuna({cab:"cab-can",chips:"can-fchips",bar:"can-fbar",cols:COLS_CAN,dados:()=>CREGS,onChange:renderCancelTabela,sortK:"conta",sortDir:-1});
function cancelLinhas(){
  let rs=cancelFiltra({st:CF.st,com:CF.com,mes:true});
  if(ctermo){
    rs=rs.filter(r=>`${r.pl||''} ${r.doc||''} ${r.cli} ${r.cnpj||''} ${r.c} ${r.v} ${fmtData(r.venc)} ${CSTLAB[r.st]||''}`.toLowerCase().includes(ctermo));
  }
  return canFiltro.aplica(rs);
}
function renderCancelTabela(){
  const rs=cancelLinhas();
  const tb=document.querySelector("#ctabela tbody");
  tb.innerHTML=rs.map(r=>{
    const cor=(CSTM[r.st]||{}).color||"#6F7D89";
    const tag=`<span class="tag" style="background:color-mix(in srgb, ${cor} 16%, transparent);color:${cor}">${CSTLAB[r.st]||r.st}</span>`;
    return `<tr>
      <td class="txt">${esc(r.pl||r.doc||'—')}</td>
      <td class="txt" title="${esc(r.cli)}">${esc(r.cli)}</td>
      <td class="txt">${esc(r.cnpj||'—')}</td>
      <td class="txt" title="${esc(r.c)}">${esc(r.c)}</td>
      <td class="txt" title="${esc(r.v)}">${esc(r.v)}</td>
      <td>${fmtData(r.venc)}</td>
      <td>${fmtData(r.receb)}</td>
      <td>${tag}</td>
      <td class="num">${BRL2(r.conta)}</td>
      <td class="num">${BRL2(r.pago)}</td>
      <td class="num">${BRL2(r.aberto)}</td>
    </tr>`;
  }).join("");
  document.getElementById("ccont").textContent=`${NUM(rs.length)} taxas · gerado ${BRL(soma(rs,r=>r.conta))} · aberto ${BRL(soma(rs,r=>r.aberto))}`;
}
function baixarXlsxCancel(){
  const enc=new TextEncoder();
  const rs=cancelLinhas();
  const headers=["Placa","Cliente","CNPJ/CPF","Comitente","Consultor","Vencimento","Último recebimento","Situação","Valor da taxa","Recebido (caixa)","Em aberto"];
  const rows=rs.map(r=>[
    {t:"s",v:r.pl||r.doc||""},{t:"s",v:r.cli},{t:"s",v:r.cnpj||""},{t:"s",v:r.c},{t:"s",v:r.v},
    {t:"s",v:r.venc?r.venc.split("-").reverse().join("/"):""},
    {t:"s",v:r.receb?r.receb.split("-").reverse().join("/"):""},
    {t:"s",v:CSTLAB[r.st]||r.st},
    {t:"n",v:r.conta},{t:"n",v:r.pago},{t:"n",v:r.aberto},
  ]);
  const CT=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`;
  const RELS=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
  const WB=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Taxas de cancelamento" sheetId="1" r:id="rId1"/></sheets></workbook>`;
  const WBR=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`;
  const blob=_zip([
    {name:"[Content_Types].xml",data:enc.encode(CT)},
    {name:"_rels/.rels",data:enc.encode(RELS)},
    {name:"xl/workbook.xml",data:enc.encode(WB)},
    {name:"xl/_rels/workbook.xml.rels",data:enc.encode(WBR)},
    {name:"xl/worksheets/sheet1.xml",data:enc.encode(_sheet(headers,rows))},
  ]);
  const a=document.createElement("a");
  a.href=URL.createObjectURL(blob);
  a.download=`taxas_cancelamento_${DADOS.hoje}.xlsx`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
document.getElementById("cbusca").oninput=e=>{ctermo=e.target.value.toLowerCase();renderCancelTabela();};
document.getElementById("cexportar").onclick=baixarXlsxCancel;

renderCancel();

// ---------- troca de abas (Mês/Ano aparece nas três) ----------
document.querySelectorAll(".aba").forEach(b=>b.onclick=()=>{
  const alvo=b.dataset.aba;
  document.querySelectorAll(".aba").forEach(x=>x.classList.toggle("ativa", x===b));
  document.getElementById("painel-carteira").classList.toggle("oculto", alvo!=="carteira");
  document.getElementById("painel-funil").classList.toggle("oculto", alvo!=="funil");
  document.getElementById("painel-cancel").classList.toggle("oculto", alvo!=="cancel");
  if(alvo==="carteira") requestAnimationFrame(ajustarAlturaRanking);
});

document.getElementById("foot").innerHTML=
  `Gerado em ${DADOS.gerado_em} · Fonte: ${esc(DADOS.fonte_omie)} · dados reais (não versionado) · Cars2You`;
</script>
</body>
</html>
"""


SP_NOME = "Acompanhamento financeiro"   # nome da pasta sincronizada do SharePoint


def publicar_sharepoint(saida: Path) -> None:
    """Copia o HTML para a pasta do SharePoint sincronizada via OneDrive, SEMPRE
    sobrescrevendo. Caminho vem de DASHBOARD_SP_DIR (env) ou é auto-detectado:
    procura a pasta "Acompanhamento financeiro" sincronizada sob o perfil do
    usuário. Se não achar (pasta ainda não sincronizada), só avisa e segue.

    Se DASHBOARD_SKIP_SP estiver setada, pula a cópia (modo iteração visual:
    gera só em saida-real/ sem publicar no SharePoint)."""
    if os.environ.get("DASHBOARD_SKIP_SP", "").strip():
        log("  (SharePoint pulado: DASHBOARD_SKIP_SP ligado — HTML só em saida-real/)")
        return
    alvo = None
    env = os.environ.get("DASHBOARD_SP_DIR", "").strip()
    if env and Path(env).is_dir():
        alvo = Path(env)
    else:
        home = Path.home()
        # o OneDrive nomeia a pasta sincronizada como "<Site> - <Pasta>"
        # (ex.: "N8N - Acompanhamento financeiro"), então casa por "contém".
        for pad in (f"*{SP_NOME}*", f"*/*{SP_NOME}*", f"*/*/*{SP_NOME}*",
                    f"*/*/*/*{SP_NOME}*"):
            achados = sorted(p for p in home.glob(pad) if p.is_dir())
            if achados:
                alvo = achados[0]
                break
    if alvo is None:
        log(f"  (SharePoint: pasta '{SP_NOME}' não encontrada — sincronize-a pelo "
            "OneDrive ou defina DASHBOARD_SP_DIR; HTML segue só em saida-real/)")
        return
    destino = alvo / saida.name   # segue o nome da saída (v2 publica como v2, não clobbera o v1)
    try:
        shutil.copy2(saida, destino)
        log(f"  SharePoint (OneDrive) -> {destino}")
    except Exception as e:  # noqa: BLE001
        log(f"  (falha ao copiar p/ SharePoint: {type(e).__name__}: {e})")


def main() -> int:
    caminho = Path(sys.argv[1]) if len(sys.argv) > 1 else xlsx_mais_recente()
    log(f"Lendo {caminho.name}")
    registros, totais = ler(caminho)
    log(f"  {len(registros)} títulos · total a receber R$ {totais['a_receber']:,.2f}")
    enriquecer_categoria(registros)
    enriquecer_comitente(registros)
    enriquecer_consultor(registros)

    try:
        cons_map = _consultor_por_cnpj()
    except Exception as e:  # noqa: BLE001
        log(f"  (carteiras indisponivel p/ funil: {type(e).__name__}: {e})")
        cons_map = {}
    funil = ler_funil(caminho, cons_map)
    from collections import Counter as _C
    bc = _C(r["b"] for r in funil["regs"])
    log(f"  funil: {len(funil['regs'])} regs (prazo {bc['prazo']} d3 {bc['d3']} "
        f"d47 {bc['d47']} d8 {bc['d8']} cancel {bc['cancel']}) · "
        f"{len(funil['comitentes'])} comit, {len(funil['vendedores'])} vend, "
        f"{len(funil['meses'])} meses")

    cancel = ler_taxa_cancelamento(caminho, cons_map)
    sc = _C(r["st"] for r in cancel["regs"])
    _tx_conta = sum(r["conta"] for r in cancel["regs"])
    _tx_pago = sum(r["pago"] for r in cancel["regs"])
    _tx_aberto = sum(r["aberto"] for r in cancel["regs"])
    log(f"  cancelamento: {len(cancel['regs'])} taxas (recebido {sc['recebido']} "
        f"avencer {sc['avencer']} atrasado {sc['atrasado']}) · gerado "
        f"R$ {_tx_conta:,.2f} · recebido R$ {_tx_pago:,.2f} · aberto R$ {_tx_aberto:,.2f}")

    html = montar_html(registros, totais, caminho.name, funil, cancel)
    # nome do arquivo de saída: default = produção; DASHBOARD_OUT permite uma
    # versão paralela (ex.: "Acompanhamento Financeiro v2.html") sem sobrescrever.
    nome_saida = os.environ.get("DASHBOARD_OUT", "").strip() or "Acompanhamento Financeiro.html"
    nome_saida = Path(nome_saida).name
    if not nome_saida.lower().endswith(".html"):
        nome_saida += ".html"
    saida = OUT_DIR / nome_saida
    saida.write_text(html, encoding="utf-8")
    log(f"Dashboard -> {saida}")
    publicar_sharepoint(saida)
    print(str(saida))
    return 0


if __name__ == "__main__":
    sys.exit(main())
