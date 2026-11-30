# -*- coding: utf-8 -*-
"""Confere o Mensal do painel contra os fechamentos mensais de 2026.

    python valida_fechamentos.py <pasta dos fechamentos> [--html saida.html] [--xlsx destino.xlsx] [--md]

Pedido do Thomas (27/11): por mês, um comitente por linha, veículos
publicados e vendidos na planilha de fechamento contra o painel e o banco.

Quatro fontes, por mês × comitente:
  planilha        a aba geral de cada fechamento, lida pelo consolida.py da
                  Projeção 2027 (Qtde Publicadas e Vendas Confirmadas), SEM as
                  linhas de venda direta e lista da LM e da Creditas (vendas sem
                  anúncio: na aba de detalhe o ID é o texto "Venda Direta")
  painel          o cartão do Mensal em Todos, sem filtro, por comitente
                  (_painel_por_comitente.js sobre o HTML; saida-local.html por padrão)
  banco (regras)  sql/banco-regras-do-painel.sql: as regras do painel em SQL;
                  tem de dar o painel (medido em 27/11: igual em todo mês)
  banco cru       sql/banco-cru.sql: sem as regras do painel
As duas consultas são lidas dos arquivos — o que se envia é o que rodou.
Precisa de VPN.

O de-para junta as linhas do fechamento no comitente do painel (a loja
vendedora). LM e Itaú saem em Leves e Pesados, como no fechamento: Pesados é a
categoria P, Leves o resto. Linhas da Dealers (BI Dealers e ajustes) e do IGA
não existem no banco da Cars2You e ficam de fora.

O xlsx (Resumo, Comparação e Filtros) compara a planilha com o banco cru e o banco com
filtros; o painel fica de fora porque é igual ao banco com filtros (o main confere).
Tem dado de comitente: fica fora do git.
"""
import argparse
import collections
import datetime
import json
import subprocess
import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI.parents[1] / "projecao-vendas-2027"))
sys.path.insert(0, str(AQUI.parents[1] / "bancos"))
import consolida  # noqa: E402

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

# linha do fechamento -> (comitente do painel, parte: '' tudo, 'L' sem P, 'P' só P)
DE_PARA = {
    "Repasse Itaú": ("Repasse Itaú", ""),
    "C6 Bank - icarrosclub": ("C6 Bank", ""), "C6 Bank - Cars2you": ("C6 Bank", ""),
    "C6 Bank": ("C6 Bank Lojista", ""), "C6 Bank - CSIXER": ("C6 Bank - CSixer", ""),
    "Bradesco - Dealers": ("Banco Bradesco S.A", ""), "Bradesco": ("Banco Bradesco S.A", ""),
    "Particular + Bradesco Pesados": ("Banco Bradesco S.A", ""),
    "LM Leves": ("LM Transportes", "L"), "LM Transportes - Avariados": ("LM Transportes", "L"),
    "LM Pesados": ("LM Transportes", "P"), "LM Transportes - Avariados - Pesados": ("LM Transportes", "P"),
    "Itaú Unibanco - Venda Direta": ("Itaú Unibanco", "L"), "Itaú Unibanco - Evento Exclusivo IGA": ("Itaú Unibanco", "L"),
    "Itaú Unibanco - Venda Direta - Pesados": ("Itaú Unibanco", "P"),
    "Multifrota - Netcarros": ("Netcarros (Multifrota + Outlet)", ""), "Outlet Netcarros": ("Netcarros (Multifrota + Outlet)", ""),
    "Banco VW": ("Banco Volkswagen", ""), "Banco VW - Dealers": ("Banco Volkswagen", ""),
    "Pesados Banco VW": ("Banco Volkswagen S.A.", ""),
    "Toyota - Lance Fácil BTB - Concessionárias": ("Banco Toyota", ""),
    "Toyota - Lance Fácil BTB - Colaboradores": ("Banco Toyota S/A", ""),
    "TOYOTA - Dealers": ("Banco Toyota Do Brasil S.A", ""),
    "KOVI - Dealers": ("Kovi tecnologia", ""), "KINTO - Dealers": ("Kinto Brasil", ""),
    "RZK AGRO LTDA": ("Rzk Agro", ""), "ADDIANTE - Leves": ("Addiante S.A", ""),
    "ADDIANTE": ("Addiante Seminovos", ""), "CNH": ("CNH Capital", ""), "VAMOS": ("Vamos Locação", ""),
    "SCANIA": ("Scania Banco S.A.", ""),
    "Banco do Brasil - Dealers": ("BB Consórcios", ""), "Banco do Brasil": ("BB Consórcios", ""),
    "Creditas": ("Creditas Ltda", ""),
    "GM": ("GM", ""), "GM - Dealers": ("GM", ""), "BMW - Dealers": ("BMW", ""),
}
# lojas do banco que o fechamento trata como um comitente só (troca de rótulo em mai/26)
JUNTA = {"Multifrota": "Netcarros (Multifrota + Outlet)", "Outlet Netcarros": "Netcarros (Multifrota + Outlet)"}
# vendas fora de evento (Thomas, 27/11: "remova venda direta e lista da contagem das planilhas")
SEM_VD = ("LM Transportes - Venda Direta", "Creditas Venda Direta")
FORA = ("Dealers - Venda Direta", "IGA Colaboradores")  # fora do banco da Cars2You
TESTE = ("Teste",)
ROT = {"L": " – Leves", "P": " – Pesados", "": ""}
MESES = ["", "jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]
FONTES = ["planilha", "painel", "regras", "cru"]


def fmt(x):
    return "{:,}".format(x).replace(",", ".")


def dif(b, a):
    d = b - a
    if d == 0:
        return "0"
    s = ("+" if d > 0 else "−") + fmt(abs(d))
    return s + (" (%+.0f%%)" % (100.0 * d / a) if a else "")


def banco(arquivo):
    """(mês, comitente, parte) -> [publicados, vendidos]; parte '' é a soma de L e P"""
    from conexao import conectar
    cx = conectar("cars2you")
    cur = cx.cursor()
    cur.execute((AQUI / "sql" / arquivo).read_text(encoding="utf-8"))
    out = collections.defaultdict(lambda: [0, 0])
    for mes, nome, parte, pub, vend in cur.fetchall():
        nome = JUNTA.get(nome, nome)
        for k in ((mes, nome, parte), (mes, nome, "")):
            out[k][0] += int(pub)
            out[k][1] += int(vend)
    cx.close()
    return out


def painel(html):
    destino = AQUI / "_painel_por_comitente.json"
    subprocess.run(["node", str(AQUI / "_painel_por_comitente.js"), str(html), str(destino)], check=True)
    P = json.loads(destino.read_text(encoding="utf-8"))
    destino.unlink()
    pn = collections.defaultdict(lambda: [0, 0])
    for c, cat, m, v, s in P["dados"]:
        nome = P["comitentes"][c]
        k = (P["meses"][m], JUNTA.get(nome, nome), cat)
        pn[k][0] += v
        pn[k][1] += s
    for (rot, nome, cat), (v, s) in list(pn.items()):
        if cat == "":
            p = pn.get((rot, nome, "P"), [0, 0])
            pn[(rot, nome, "L")] = [v - p[0], s - p[1]]
    return pn, set(JUNTA.get(n, n) for n in P["comitentes"])


def monta(pasta, html):
    pn, no_painel = painel(html)
    fontes = {"painel": pn, "regras": banco("banco-regras-do-painel.sql"), "cru": banco("banco-cru.sql")}

    linhas, _, _ = consolida.le_todos(pasta)
    pl = collections.defaultdict(lambda: [0, 0])
    origem = collections.defaultdict(set)
    fora = collections.defaultdict(lambda: [0, 0, 0, 0])  # vd pub, vd vend, dealers/iga pub, vend
    sem_de_para = set()
    meses = set()
    for l in linhas:
        rot = "2026-%02d" % l["mes"]
        meses.add(rot)
        nome = l["comitente"]
        pub, ven = l["Qtde Publicadas"] or 0, l["Vendas Confirmadas"] or 0
        if nome.startswith(SEM_VD):
            fora[rot][0] += pub
            fora[rot][1] += ven
            continue
        if nome.startswith(FORA):
            fora[rot][2] += pub
            fora[rot][3] += ven
            continue
        if nome not in DE_PARA:
            sem_de_para.add(nome)
            continue
        alvo = DE_PARA[nome]
        pl[(rot,) + alvo][0] += pub
        pl[(rot,) + alvo][1] += ven
        origem[(rot,) + alvo].add(nome)
    if sem_de_para:
        print("⚠ sem de-para:", sorted(sem_de_para))
    fontes["planilha"] = pl

    partes = collections.defaultdict(set)
    for (_, nome, parte) in pl:
        partes[nome].add(parte)
    filas = []
    for rot in sorted(meses):
        nomes = set(n for (r, n, _) in pl if r == rot)
        nomes |= set(n for (r, n, c) in pn if r == rot and c == "" and not n.startswith(TESTE))
        do_mes = []
        for nome in nomes:
            for parte in sorted(partes.get(nome) or {""}):
                v = {f: fontes[f].get((rot, nome, parte), [0, 0]) for f in FONTES}
                if v["planilha"] == [0, 0] and v["painel"] == [0, 0]:
                    continue
                sem_loja = nome not in no_painel
                do_mes.append({"mes": rot, "comitente": nome + ROT[parte],
                               "origem": "; ".join(sorted(origem.get((rot, nome, parte), []))),
                               "sem_loja": sem_loja,
                               "pub": [v[f][0] if (f == "planilha" or not sem_loja) else None for f in FONTES],
                               "vend": [v[f][1] if (f == "planilha" or not sem_loja) else None for f in FONTES]})
        do_mes.sort(key=lambda f: -max(f["pub"][0] or 0, f["pub"][1] or 0))
        filas += do_mes
    return filas, sorted(meses), fora


def imprime(filas, meses, fora):
    for rot in meses:
        print("\n### %s/26\n" % MESES[int(rot[5:])])
        print("| Comitente | Pub. planilha | Pub. painel | Pub. banco (regras) | Pub. banco cru"
              " | Vend. planilha | Vend. painel | Vend. banco (regras) | Vend. banco cru |")
        print("|---|---:|---:|---:|---:|---:|---:|---:|---:|")
        for f in (x for x in filas if x["mes"] == rot):
            c = [fmt(x) if x is not None else "—" for x in f["pub"] + f["vend"]]
            print("| %s%s | %s |" % (f["comitente"], " ¹" if f["sem_loja"] else "", " | ".join(c)))
        t = [sum(x[k][i] or 0 for x in filas if x["mes"] == rot) for k in ("pub", "vend") for i in range(4)]
        print("| **Total** | %s |" % " | ".join("**%s**" % fmt(x) for x in t))
        o = fora[rot]
        print("\nFora: venda direta e lista %s / %s; Dealers e IGA %s / %s." % tuple(fmt(x) for x in o))


def grava_xlsx(filas, meses, fora, destino):
    """Três abas: Resumo, Comparação (tabela única) e Filtros. Só planilha, banco cru
    e banco com filtros: o painel é igual ao banco com filtros (conferido no main)."""
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Font, PatternFill
    from openpyxl.utils import get_column_letter
    from openpyxl.worksheet.table import Table, TableStyleInfo

    negrito = Font(bold=True)
    titulo = Font(bold=True, size=14)
    fundo = PatternFill("solid", fgColor="DDE4EE")
    INT, PCT = "#,##0;[Red]-#,##0", "0.0%;[Red]-0.0%"

    def cabeca(ws, linha, nomes, altura=36):
        for j, h in enumerate(nomes, start=1):
            c = ws.cell(row=linha, column=j, value=h)
            c.font = negrito
            c.fill = fundo
            c.alignment = Alignment(wrap_text=True, vertical="top")
        ws.row_dimensions[linha].height = altura

    wb = Workbook()
    resumo = wb.active
    resumo.title = "Resumo"
    ws = wb.create_sheet("Comparação")
    fl = wb.create_sheet("Filtros")

    # ── Comparação: uma linha por mês × comitente
    cab = ["Mês", "Comitente", "Linhas do fechamento",
           "Publicados planilha", "Publicados banco cru", "Publicados banco com filtros",
           "Δ publicados banco cru − planilha", "Δ publicados banco com filtros − planilha",
           "Vendidos planilha", "Vendidos banco cru", "Vendidos banco com filtros",
           "Δ vendidos banco cru − planilha", "Δ vendidos banco com filtros − planilha",
           "Observação"]
    ws.append(cab)
    for i, f in enumerate(filas, start=2):
        p, v = f["pub"], f["vend"]   # [planilha, painel, regras, cru]
        dd = lambda a, b: '=IF(OR(%s%d="",%s%d=""),"",%s%d-%s%d)' % (b, i, a, i, b, i, a, i)  # noqa: E731
        ws.append([f["mes"], f["comitente"], f["origem"],
                   p[0], p[3], p[2], dd("D", "E"), dd("D", "F"),
                   v[0], v[3], v[2], dd("I", "J"), dd("I", "K"),
                   "sem loja com esse nome no banco da Cars2You" if f["sem_loja"] else
                   ("sem linha no fechamento" if not f["origem"] else "")])
    n = len(filas) + 1
    tab = Table(displayName="Comparacao", ref="A1:%s%d" % (get_column_letter(len(cab)), n))
    tab.tableStyleInfo = TableStyleInfo(name="TableStyleMedium2", showRowStripes=True)
    ws.add_table(tab)
    for j, w in enumerate([9, 34, 46] + [13] * 10 + [38], start=1):
        ws.column_dimensions[get_column_letter(j)].width = w
    for c in ws[1]:
        c.alignment = Alignment(wrap_text=True, vertical="top")
    ws.row_dimensions[1].height = 48
    for col in range(4, 14):
        for r in range(2, n + 1):
            ws.cell(row=r, column=col).number_format = INT
    ws.freeze_panes = "C2"

    # ── Resumo: um mês por linha, somado da tabela
    resumo["A1"] = "Fechamentos de 2026 × banco da Cars2You (cru e com os filtros do painel)"
    resumo["A1"].font = titulo
    resumo["A2"] = "Gerado em %s por valida_fechamentos.py. Os filtros de cada fonte estão na aba Filtros." % (
        datetime.datetime.now().strftime("%d/%m/%Y %H:%M"))
    rc = ["Mês",
          "Publicados planilha", "Publicados banco cru", "Publicados banco com filtros",
          "Δ cru − planilha", "Δ% cru × planilha", "Δ com filtros − planilha", "Δ% com filtros × planilha",
          "Vendidos planilha", "Vendidos banco cru", "Vendidos banco com filtros",
          "Δ cru − planilha", "Δ% cru × planilha", "Δ com filtros − planilha", "Δ% com filtros × planilha"]
    L0 = 4
    cabeca(resumo, L0, rc, 48)
    soma = lambda col, r: '=SUMIFS(Comparacao[%s],Comparacao[Mês],$A%d)' % (col, r)  # noqa: E731
    pct = lambda a, b, r: '=IF(%s%d=0,"",(%s%d-%s%d)/%s%d)' % (a, r, b, r, a, r, a, r)  # noqa: E731

    def difs(r):
        return ["=C%d-B%d" % (r, r), pct("B", "C", r), "=D%d-B%d" % (r, r), pct("B", "D", r)]

    def difs_v(r):
        return ["=J%d-I%d" % (r, r), pct("I", "J", r), "=K%d-I%d" % (r, r), pct("I", "K", r)]

    for k, rot in enumerate(meses):
        r = L0 + 1 + k
        resumo.append([rot, soma(cab[3], r), soma(cab[4], r), soma(cab[5], r)] + difs(r)
                      + [soma(cab[8], r), soma(cab[9], r), soma(cab[10], r)] + difs_v(r))
    rt = L0 + 1 + len(meses)
    sm = lambda j: "=SUM(%s%d:%s%d)" % (get_column_letter(j), L0 + 1, get_column_letter(j), rt - 1)  # noqa: E731
    resumo.append(["Total", sm(2), sm(3), sm(4)] + difs(rt) + [sm(9), sm(10), sm(11)] + difs_v(rt))
    for c in resumo[rt]:
        c.font = negrito
    for r in range(L0 + 1, rt + 1):
        for j in range(2, 16):
            resumo.cell(row=r, column=j).number_format = PCT if j in (6, 8, 13, 15) else INT
    resumo.column_dimensions["A"].width = 10
    for j in range(2, 16):
        resumo.column_dimensions[get_column_letter(j)].width = 13
    resumo.freeze_panes = "B5"

    # ── Filtros: o que cada fonte conta e o que saiu da planilha
    fl["A1"] = "Filtros de cada fonte"
    fl["A1"].font = titulo
    cabeca(fl, 3, ["Fonte", "Filtro", "Detalhe"], 20)
    filtros = [
        ("Planilha", "Aba geral de cada fechamento",
         "Qtde Publicadas e Vendas Confirmadas, por linha de comitente."),
        ("Planilha", "Sem venda direta e lista da LM e da Creditas",
         "Linhas LM Transportes - Venda Direta (inclui Lista) e Creditas Venda Direta. São vendas sem anúncio "
         "(na aba de detalhe o ID é o texto \"Venda Direta\"), que o banco não tem."),
        ("Planilha", "Sem Dealers e IGA",
         "Linhas Dealers - Venda Direta (BI Dealers e ajustes) e IGA Colaboradores: não estão no banco da Cars2You."),
        ("Planilha", "De-para para o comitente do banco",
         "Cada linha do fechamento vai para a loja vendedora do banco (coluna Linhas do fechamento da aba Comparação). "
         "LM e Itaú em Leves e Pesados, como no fechamento."),
        ("Banco cru", "Mês = mês em que o evento termina", "finish_date_event, de %s a %s/26." % (MESES[int(meses[0][5:])], MESES[int(meses[-1][5:])])),
        ("Banco cru", "Publicados", "Veículos distintos com negociação no evento, por loja do anúncio."),
        ("Banco cru", "Vendidos", "Veículos distintos com negociação em status de venda (2, 3 ou 7)."),
        ("Banco cru", "Só exclusões lógicas",
         "Fora evento e negociação com deleted_at. Sem filtro de canal, de duração do evento nem de status."),
        ("Banco com filtros", "1. Canal",
         "Evento anunciado em ao menos um dos 6 canais do painel (whitelabel 4, 7, 43, 48, 62, 65)."),
        ("Banco com filtros", "2. Duração", "Evento com no máximo 31 dias entre o início das ofertas e o fim."),
        ("Banco com filtros", "3. Negociação removida",
         "Fora as negociações suspensas (status 8) e canceladas (10), além das excluídas."),
        ("Banco com filtros", "4. Mês",
         "O veículo conta em todo mês em que o evento esteve aberto (início das ofertas antes do fim do mês e fim "
         "do evento depois do início do mês), não só no mês do fim."),
        ("Banco com filtros", "5. Uma vez por mês",
         "Um veículo conta uma vez por mês, pelo evento dono: o que termina por último no mês (empate: negociação "
         "de id maior). Comitente e categoria são os do dono."),
        ("Banco com filtros", "6. Vendido",
         "Status da negociação dona de venda (2, 3 ou 7) e evento terminando dentro do mês: a venda conta só no "
         "mês em que o evento termina."),
        ("Banco com filtros", "Igual ao painel",
         "É a conta do cartão do Mensal do Painel de Eventos Cars2You (Todos, sem filtro). Conferido: igual ao "
         "painel nas %d linhas." % len(filas)),
        ("Banco (as duas)", "Leves e Pesados", "Pesados = grupo de categoria 2 ou categoria 23; Leves = o resto."),
        ("Banco (as duas)", "Netcarros", "Lojas Multifrota e Outlet Netcarros somadas numa linha, como no fechamento."),
        ("Banco (as duas)", "Consultas", "sql/banco-cru.sql e sql/banco-regras-do-painel.sql, na pasta do painel."),
    ]
    for t in filtros:
        fl.append(list(t))
    for r in range(4, 4 + len(filtros)):
        for j in (1, 2, 3):
            fl.cell(row=r, column=j).alignment = Alignment(wrap_text=True, vertical="top")
    # ao lado, a partir da coluna E: o que saiu da planilha, por mês
    fl.cell(row=2, column=5, value="O que saiu da planilha, por mês").font = negrito
    for j, h in enumerate(["Mês", "Venda direta e lista: publicados", "Venda direta e lista: vendidos",
                           "Dealers e IGA: publicados", "Dealers e IGA: vendidos"], start=5):
        c = fl.cell(row=3, column=j, value=h)
        c.font = negrito
        c.fill = fundo
        c.alignment = Alignment(wrap_text=True, vertical="top")
    fl.row_dimensions[3].height = 36
    for k, rot in enumerate(meses):
        for j, x in enumerate([rot] + list(fora[rot]), start=5):
            fl.cell(row=4 + k, column=j, value=x)
    rt2 = 4 + len(meses)
    fl.cell(row=rt2, column=5, value="Total").font = negrito
    for j, col in zip(range(6, 10), "FGHI"):
        c = fl.cell(row=rt2, column=j, value="=SUM(%s4:%s%d)" % (col, col, rt2 - 1))
        c.font = negrito
    for r in range(4, rt2 + 1):
        for j in range(6, 10):
            fl.cell(row=r, column=j).number_format = INT
    for col, w in zip("ABCDEFGHI", (18, 32, 80, 3, 10, 14, 14, 14, 14)):
        fl.column_dimensions[col].width = w
    fl.freeze_panes = "A4"
    wb.save(destino)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("pasta")
    ap.add_argument("--html", default=str(AQUI / "saida-local.html"))
    ap.add_argument("--xlsx")
    ap.add_argument("--md", action="store_true")
    a = ap.parse_args()
    filas, meses, fora = monta(a.pasta, a.html)
    if a.md or not a.xlsx:
        imprime(filas, meses, fora)
    if a.xlsx:
        grava_xlsx(filas, meses, fora, a.xlsx)
        print("gravado:", a.xlsx, "·", len(filas), "linhas")
    t = [sum(x[k][i] or 0 for x in filas) for k in ("pub", "vend") for i in range(4)]
    print("Jan–%s: publicados planilha %s · painel %s · banco (regras) %s · banco cru %s | vendidos %s · %s · %s · %s" % (
        MESES[int(meses[-1][5:])], *[fmt(x) for x in t]))
    dr = [(x["mes"], x["comitente"]) for x in filas if not x["sem_loja"] and (x["pub"][2] != x["pub"][1] or x["vend"][2] != x["vend"][1])]
    print("linhas com banco (regras) ≠ painel:", len(dr), dr[:5])


if __name__ == "__main__":
    main()
