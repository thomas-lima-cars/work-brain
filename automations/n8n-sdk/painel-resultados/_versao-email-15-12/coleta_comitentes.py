# -*- coding: utf-8 -*-
"""Painel de Resultados de todos os comitentes, 1ª versão local (14/12).

    python coleta_comitentes.py   -> grava dados/comitentes-linhas.json

Lê os anexos que a Thais encaminhou em 14/12 (dados/entrada/2026-12-14/) e o retrato do banco
da execução 74350 (dados/sonda-banco-74350.txt: anúncio|placa|chassi|loja|status|contra|evento|valor).
Uma linha por anúncio, com a resposta do comitente já normalizada:

    Aprovado · Recusado · Aguardando o comitente · Sem lance   (a Contraproposta só a LM manda)

A LM não passa por aqui: o monta_comitentes.js pega as linhas dela do saida-local.html.
Mapa de colunas e valores no README, seção "Os anexos dos outros comitentes".
Tudo com dado de comprador: a saída fica em dados/, fora do git.
"""
import datetime as dt
import json
import re
import sys
from pathlib import Path

import openpyxl

AQUI = Path(__file__).resolve().parent
ENTRADA = AQUI / "dados" / "entrada" / "2026-12-14"
BANCO = AQUI / "dados" / "sonda-banco-74350.txt"
SAIDA = AQUI / "dados" / "comitentes-linhas.json"
BANCO_EM = "2026-12-14 17:36"   # execução 74350 (MCP Cars2You Readonly)

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

# código do evento no retrato do banco -> comitente, evento e data (nomes como estão no banco)
EVENTOS = {
    "C6": ("C6", "Evento Exclusivo C6 Auto", "2026-12-11"),
    "LEV": ("VWFS Leves", "Feirão de Leves Banco VWFS", "2026-12-12"),
    "PES": ("VWFS Pesados", "Pesados VWFS", "2026-12-12"),
    "BB": ("Banco do Brasil", "Novidades Banco do Brasil", "2026-12-11"),
    "MP": ("Mercado Pago", "Feirão Eletrônico Mercado Pago", "2026-12-10"),
}

# os arquivos de cada comitente: quem mandou, a coluna da resposta e quando chegou
ARQUIVOS = [
    {"comitente": "C6", "arquivo": "Resultado C6 lojistas - 11.12.26_Vendidos.xlsx", "de": "C6 Bank",
     "coluna": "STATUS", "chave": "LOTE", "situacao": "Resposta recebida", "recebido_em": "2026-12-14 12:16"},
    {"comitente": "VWFS Leves", "arquivo": "Resultado_C2Y_1212.xlsx", "de": "Banco VWFS",
     "coluna": "Condicional", "chave": "Lote", "situacao": "Resposta parcial", "recebido_em": "2026-12-14"},
    {"comitente": "VWFS Pesados", "arquivo": "Resultado_t2y_1212.xlsx", "de": "Banco VWFS",
     "coluna": "Condicional", "chave": "Lote", "situacao": "Resposta recebida", "recebido_em": "2026-12-14"},
    {"comitente": "Banco do Brasil", "arquivo": "Resultado Banco do Brasil 11.12.26.xlsx", "de": "Cars2You, para a Dealers",
     "coluna": "—", "chave": "ID", "situacao": "Sem resposta", "recebido_em": ""},
    {"comitente": "Mercado Pago", "arquivo": "Evento Mercado Pago 10.12.26.xlsx", "de": "Cars2You, para a Dealers",
     "coluna": "—", "chave": "ID", "situacao": "Sem resposta", "recebido_em": ""},
]

ST = {1: "Ativo", 2: "Aguardando pagamento", 3: "Aguardando confirmação de pagamento", 7: "Vendido", 8: "Suspenso",
      9: "Em análise do comprador", 10: "Cancelado", 11: "Sem ofertas", 13: "Em análise do vendedor",
      14: "Vendedor rejeitou", 15: "Comprador rejeitou", 18: "Venda cancelada"}
VENDA = {2, 3, 7}

norm = lambda s: re.sub(r"[^A-Z0-9]", "", str(s or "").upper())
dig = lambda s: re.sub(r"[^0-9]", "", str(s or ""))


def txt(v):
    return "" if v is None else str(v).strip()


def dinheiro(v):
    """'R$ 30.900,00' ou 30900 -> 30900.0; vazio -> None."""
    if v is None or v == "":
        return None
    if isinstance(v, (int, float)):
        return float(v)
    s = re.sub(r"[^0-9,.-]", "", str(v))
    if not s:
        return None
    return float(s.replace(".", "").replace(",", "."))


def planilha(nome):
    """linhas da 1ª aba como dicionários; o cabeçalho é a 1ª linha com 8+ textos (no BB é a 2ª)."""
    ws = openpyxl.load_workbook(ENTRADA / nome, data_only=True).worksheets[0]
    rows = [r for r in ws.iter_rows(values_only=True) if any(c not in (None, "") for c in r)]
    hi = next(i for i, r in enumerate(rows) if sum(1 for c in r if isinstance(c, str)) >= 8)
    cab = [txt(c) for c in rows[hi]]
    saida = []
    for r in rows[hi + 1:]:
        if sum(1 for c in r if c not in (None, "")) < 4:
            continue
        saida.append({c: v for c, v in zip(cab, r) if c})
    return saida


# ── o banco (execução 74350) ─────────────────────────────────────────────
banco = {}
for l in BANCO.read_text(encoding="utf-8").splitlines():
    p = l.split("|")
    banco[int(p[0])] = {"pl": p[1], "ch": p[2], "st": int(p[4]), "cp": p[5], "ev": p[6],
                        "valor": float(p[7]) if p[7] else None}

linhas = {}
avisos = []


def nova(aid, veiculo, ano, fipe, razao, cnpj, resp, original, extra=None):
    b = banco.get(aid)
    if b is None:
        raise SystemExit(f"anúncio {aid} não está no retrato do banco")
    com, ev, data = EVENTOS[b["ev"]]
    st = b["st"]
    venda = st in VENDA
    pg = ("Cancelada" if st == 18 else "Pago" if st == 7 else "Em confirmação" if st == 3
          else "Aguardando pagamento" if st == 2 else "Sem venda")
    notas = []
    espera = st in (13, 9)
    if resp == "Aprovado":
        cf = "Confere" if venda or st == 18 else "Pendente" if espera else "Divergente"
    elif resp == "Recusado":
        cf = "Divergente" if venda else "Pendente" if st == 13 else "Confere"
    elif resp == "Sem lance":
        cf = "Confere" if st in (11, 1, 8, 10) else "Divergente"
    else:  # Aguardando o comitente
        cf = "Divergente" if venda else "Pendente"
    if cf == "Divergente":
        notas.append(f'O comitente respondeu "{original}" e o sistema está em "{ST.get(st, st)}".')
    elif cf == "Pendente":
        notas.append(f'Resposta "{original}"; a negociação segue em "{ST.get(st, st)}".')
    if st == 18:
        ds = "Venda cancelada"
    elif venda:
        ds = "Vendido"
    elif st == 9:
        ds = "Aguardando o comprador (contraproposta)"
    elif st == 13:
        ds = "Aguardando o comitente no sistema"
    elif st == 14:
        ds = "Recusado pelo comitente"
    elif st == 15:
        ds = "Recusado pelo comprador"
    else:
        ds = ST.get(st, f"Status {st}")
    l = {
        "id": aid, "cm": com, "d": data, "ev": ev, "pl": b["pl"], "ch": b["ch"], "ve": veiculo, "an": ano, "fp": fipe,
        "rz": razao, "cj": dig(cnpj).zfill(14) if dig(cnpj) else "", "rp": resp, "ro": original,
        "st": st, "stn": ST.get(st, f"Status {st}"), "la": b["valor"], "vv": b["valor"] if venda or st == 18 else None,
        "pg": pg, "ds": ds, "cf": cf, "nt": notas,
    }
    if extra:
        l.update(extra)
    linhas[aid] = l


def confere_veiculo(aid, placa, chassi, arquivo):
    b = banco[aid]
    if norm(placa) != b["pl"]:
        avisos.append(f"{arquivo}: anúncio {aid} com placa {placa} no arquivo e {b['pl']} no sistema.")
    if chassi and norm(chassi) != b["ch"]:
        return False
    return True


# ── C6: a resposta volta no nosso layout, STATUS trocado ────────────────
C6 = {"vendido": "Aprovado", "sem ofertas": "Sem lance", "recusado": "Recusado", "reprovado": "Recusado", "negado": "Recusado"}
for r in planilha("Resultado C6 lojistas - 11.12.26_Vendidos.xlsx"):
    aid = int(r["LOTE"])
    confere_veiculo(aid, r["PLACA"], r["CHASSI"], "C6")
    s = txt(r["STATUS"])
    if s.lower() not in C6:
        raise SystemExit(f"C6: STATUS desconhecido {s!r} no lote {aid}")
    nova(aid, txt(r["MODELO"]).title(), txt(r["ANO MODELO"]), dinheiro(r.get("FIPE")),
         txt(r.get("LOJA")), r.get("CNPJ LOJA"), C6[s.lower()], s)

# ── VWFS: a resposta do banco (Condicional) + o nosso arquivo (comprador) ──
VW = {"vendido": "Aprovado", "negado": "Recusado", "condicional": "Aguardando o comitente", "s/ lance": "Sem lance"}
for nosso, do_banco, rot in (("Resultado Parcial Banco VWFS leves 12.12.26.xlsx", "Resultado_C2Y_1212.xlsx", "VWFS Leves"),
                             ("Resultado final Banco VWFS_Trucks2you 12.12.26.xlsx", "Resultado_t2y_1212.xlsx", "VWFS Pesados")):
    meu = {int(r["ID"]): r for r in planilha(nosso)}
    lotes = {}
    for r in planilha(do_banco):
        lotes.setdefault(int(r["Lote"]), []).append(r)
    for aid, rs in lotes.items():
        # pesados: a 2ª linha do lote é o implemento (OUTROS EQUIPAMENTOS, nº de série no chassi)
        veic = [r for r in rs if norm(r["Chassi"]) == banco[aid]["ch"]] or rs[:1]
        principal = veic[0]
        confere_veiculo(aid, principal["Placa"], principal["Chassi"], rot)
        conds = {txt(r["Condicional"]).lower() for r in rs}
        c = txt(principal["Condicional"]).lower()
        if c not in VW:
            raise SystemExit(f"{rot}: Condicional desconhecido {c!r} no lote {aid}")
        m = meu.get(aid, {})
        extra = {"ct": txt(principal.get("Contrato")), "bens": len(rs),
                 "lb": round(sum(dinheiro(r.get("Vlr.Lance")) or 0 for r in rs), 2)}
        nova(aid, " ".join(txt(m.get(k)) for k in ("Marca", "Modelo", "Versão")).strip() or txt(principal["Bem"]),
             f"{txt(principal.get('Ano'))}/{txt(principal.get('Mod'))}", dinheiro(m.get("Valor FIPE")),
             txt(m.get("Nome da loja")), m.get("CNPJ"), VW[c], txt(principal["Condicional"]), extra)
        if len(conds) > 1:
            linhas[aid]["nt"].append("Linhas do mesmo lote com respostas diferentes: " + ", ".join(sorted(conds)) + ".")
            avisos.append(f"{rot}: lote {aid} com respostas diferentes entre as linhas ({', '.join(sorted(conds))}).")
        if len(rs) > 1:
            linhas[aid]["nt"].append(f"{len(rs)} bens no contrato (veículo + implemento); lance somado R$ {extra['lb']:,.2f}."
                                     .replace(",", "X").replace(".", ",").replace("X", "."))
    faltam = set(meu) - set(lotes)
    if faltam:
        avisos.append(f"{rot}: {len(faltam)} anúncio(s) do nosso arquivo sem linha na resposta do banco.")

# ── BB e Mercado Pago: só o nosso arquivo, sem resposta do comitente ─────
for nome, rot in (("Resultado Banco do Brasil 11.12.26.xlsx", "Banco do Brasil"), ("Evento Mercado Pago 10.12.26.xlsx", "Mercado Pago")):
    for r in planilha(nome):
        aid = int(r["ID"])
        confere_veiculo(aid, r["Placa"], r["Chassi"], rot)
        s = txt(r["Situação"])
        resp = "Sem lance" if s.lower().startswith("sem oferta") else "Aguardando o comitente"
        nova(aid, " ".join(txt(r.get(k)) for k in ("Marca", "Modelo", "Versão")).strip(),
             f"{txt(r.get('Ano fabricação'))}/{txt(r.get('Ano Modelo'))}", dinheiro(r.get("FIPE")),
             txt(r.get("Nome da loja")), r.get("CNPJ"), resp, "sem resposta" if resp != "Sem lance" else s)

faltam = set(banco) - set(linhas)
if faltam:
    raise SystemExit(f"{len(faltam)} anúncios do banco sem linha: {sorted(faltam)[:5]}")

out = {"banco_em": BANCO_EM, "arquivos": ARQUIVOS, "linhas": sorted(linhas.values(), key=lambda l: (l["cm"], l["id"])),
       "avisos": avisos}
SAIDA.write_text(json.dumps(out, ensure_ascii=False, indent=0), encoding="utf-8")

from collections import Counter
print(f"{len(linhas)} anúncios -> {SAIDA.relative_to(AQUI)}")
for com in sorted({l["cm"] for l in linhas.values()}):
    L = [l for l in linhas.values() if l["cm"] == com]
    print(f"  {com}: {len(L)} | resposta {dict(Counter(l['rp'] for l in L))} | pagamento {dict(Counter(l['pg'] for l in L))} | conferência {dict(Counter(l['cf'] for l in L))}")
for a in avisos:
    print("  aviso:", a)
