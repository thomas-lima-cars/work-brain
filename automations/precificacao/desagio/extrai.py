"""Dados do veículo e do anúncio para o modelo de deságio (pedido de 03/12/2026).

    python automations/precificacao/desagio/extrai.py          (precisa de VPN)

Entra: as negociações de ../conservacao/dados/clusters-base-<base>.json (treino = vendas
disputadas de leves com laudo, 36 meses; vendas_ano = todas as vendas de 2026; estoque).
Sai:   dados/veiculo-<base>.json  {negociacao_id: {...}}

O que vem, tudo conhecido ANTES da venda:
  versão e código FIPE, ano de fabricação, portas, carroceria, cor, câmbio, combustível,
  vendedor (advertisements.shop_id) e o canal dele (shops.whitelabel_id), UF do pátio,
  duração da oferta, dia da semana e hora do fim, tamanho do evento (carros, e carros do
  mesmo modelo), publicações anteriores do mesmo veículo, dias desde o cadastro do veículo,
  e os sinais do texto do anúncio (dicionário de ../analisa-sinais.py) — só os rótulos;
  o texto não é gravado.

Não vem (regra do projeto, 14/10): VMV, preço de referência do vendedor, preço de venda
imediata, lances e lojas. Sem placa, chassi, renavam.
"""
import datetime as dt
import json
import os
import re
import sys
from collections import defaultdict

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(AQUI, "..", "..", "bancos"))
sys.path.insert(0, os.path.join(AQUI, "..", "conservacao"))
sys.path.insert(0, os.path.join(AQUI, ".."))
from conexao import conectar  # noqa: E402
from fase0_inventario import lotes  # noqa: E402
from analisa_sinais_lib import SINAIS, norm  # noqa: E402

CONS = os.path.join(AQUI, "..", "conservacao", "dados")
DADOS = os.path.join(AQUI, "dados")
PII = ("plate", "chassi", "renavam", "cpf", "cnpj", "document", "min_sale_price",
       "price_reference", "immediate_sale")

SQL = ("SELECT an.id, v.id, ver.name, ver.code_fipe, v.manufacture_year, v.ports_qtd,"
       " bw.name, c.name, dsh.name, f.name, a.shop_id, s.whitelabel_id, ss.state,"
       " an.start_date_offer, an.finish_date_offer, an.event_id, v.created_at, v.description,"
       " a.vehicle_id, b.name, m.name, s.name"
       " FROM advertisement_negotiations an"
       " INNER JOIN advertisements a ON a.id = an.advertisement_id"
       " INNER JOIN vehicles v ON v.id = a.vehicle_id"
       " LEFT JOIN versions ver ON ver.id = v.version_id"
       " LEFT JOIN bodyworks bw ON bw.id = v.bodywork_id"
       " LEFT JOIN colors c ON c.id = v.color_id"
       " LEFT JOIN driver_shifts dsh ON dsh.id = v.drive_shift_id"
       " LEFT JOIN fuels f ON f.id = v.fuel_id"
       " LEFT JOIN shops s ON s.id = a.shop_id"
       " LEFT JOIN shop_stocks ss ON ss.id = a.shop_stock_id"
       " LEFT JOIN brands b ON b.id = v.brand_id"
       " LEFT JOIN models m ON m.id = v.model_id"
       " WHERE an.id IN (%s)")


def sinais_texto(txt):
    t = norm(txt)
    out = []
    for s in SINAIS:
        if re.search(s["rx"], t) and not (s["bloqueio"] and re.search(s["bloqueio"], t)):
            out.append(s["rotulo"])
    return out


TESTE = re.compile(r"teste|tutorial", re.I)


def coleta(cur, negs):
    """Dados do veículo, do anúncio e do evento de cada negociação -> {neg: {...}}."""
    out, vids, evs, mod_ev = {}, set(), set(), {}
    for parte in lotes(sorted(negs)):
        cur.execute(SQL % ",".join(map(str, parte)))
        for (neg, vid, versao, cod, ano_fab, portas, carroc, cor, cambio, comb, loja, wl, uf,
             ini, fim, ev, criado, desc, _vid, marca, modelo, loja_nome) in cur.fetchall():
            out[int(neg)] = {
                "versao": (versao or "").strip(), "cod_fipe": cod or "",
                "ano_fab": int(ano_fab) if ano_fab else None,
                "portas": int(portas) if portas else None,
                "carroceria": carroc or "", "cor": cor or "", "cambio": cambio or "",
                "combustivel": comb or "", "vendedor": int(loja) if loja else None,
                "teste": bool(TESTE.search(loja_nome or "")), "loja": (loja_nome or "").strip(),
                "canal": int(wl) if wl else None, "uf": (uf or "").strip().upper(),
                "ini": ini.strftime("%Y-%m-%d %H:%M") if ini else None,
                "fim": fim.strftime("%Y-%m-%d %H:%M") if fim else None,
                "evento": int(ev) if ev else None,
                "criado": criado.strftime("%Y-%m-%d") if criado else None,
                "texto": sinais_texto(desc), "texto_len": len(desc or ""),
                "vid": int(vid)}
            vids.add(int(vid))
            if ev:
                evs.add(int(ev))
                mod_ev[int(neg)] = (int(ev), "%s|%s" % (marca, modelo))

    # publicações anteriores do mesmo veículo (negociação de id menor)
    hist = defaultdict(list)
    for parte in lotes(sorted(vids)):
        cur.execute("SELECT a.vehicle_id, an.id FROM advertisement_negotiations an"
                    " INNER JOIN advertisements a ON a.id = an.advertisement_id"
                    " WHERE an.deleted_at IS NULL AND a.vehicle_id IN (%s)" % ",".join(map(str, parte)))
        for v, n in cur.fetchall():
            hist[int(v)].append(int(n))
    for neg, o in out.items():
        o["publicacoes_antes"] = sum(1 for n in hist[o["vid"]] if n < neg)

    # tamanho do evento: carros, e carros do mesmo modelo
    tam, mesmo = defaultdict(int), defaultdict(int)
    for parte in lotes(sorted(evs)):
        cur.execute("SELECT an.event_id, UPPER(TRIM(COALESCE(b.name,''))), UPPER(TRIM(COALESCE(m.name,''))), COUNT(*)"
                    " FROM advertisement_negotiations an"
                    " INNER JOIN advertisements a ON a.id = an.advertisement_id"
                    " INNER JOIN vehicles v ON v.id = a.vehicle_id"
                    " LEFT JOIN brands b ON b.id = v.brand_id LEFT JOIN models m ON m.id = v.model_id"
                    " WHERE an.deleted_at IS NULL AND an.event_id IN (%s)"
                    " GROUP BY 1, 2, 3" % ",".join(map(str, parte)))
        for e, ma, mo, c in cur.fetchall():
            tam[int(e)] += int(c)
            mesmo[(int(e), "%s|%s" % (ma, mo))] += int(c)
    for neg, o in out.items():
        e = o["evento"]
        o["evento_carros"] = tam.get(e) if e else None
        if neg in mod_ev:
            ev, mm = mod_ev[neg]
            o["evento_mesmo_modelo"] = mesmo.get((ev, mm.upper()))
    return out


SQL_VEIC = ("SELECT v.id, ver.name, ver.code_fipe, v.manufacture_year, v.ports_qtd,"
            " bw.name, c.name, dsh.name, f.name, v.shop_id, s.whitelabel_id, ss.state,"
            " v.created_at, v.description, s.name"
            " FROM vehicles v"
            " LEFT JOIN versions ver ON ver.id = v.version_id"
            " LEFT JOIN bodyworks bw ON bw.id = v.bodywork_id"
            " LEFT JOIN colors c ON c.id = v.color_id"
            " LEFT JOIN driver_shifts dsh ON dsh.id = v.drive_shift_id"
            " LEFT JOIN fuels f ON f.id = v.fuel_id"
            " LEFT JOIN shops s ON s.id = v.shop_id"
            " LEFT JOIN shop_stocks ss ON ss.id = v.shop_stock_id"
            " WHERE v.id IN (%s)")


def coleta_veiculos(cur, vids):
    """O mesmo, para o veículo só cadastrado (sem negociação): sem evento e sem histórico."""
    out = {}
    for parte in lotes(sorted(vids)):
        cur.execute(SQL_VEIC % ",".join(map(str, parte)))
        for (vid, versao, cod, ano_fab, portas, carroc, cor, cambio, comb, loja, wl, uf, criado,
             desc, loja_nome) in cur.fetchall():
            out[int(vid)] = {
                "versao": (versao or "").strip(), "cod_fipe": cod or "",
                "ano_fab": int(ano_fab) if ano_fab else None,
                "portas": int(portas) if portas else None,
                "carroceria": carroc or "", "cor": cor or "", "cambio": cambio or "",
                "combustivel": comb or "", "vendedor": int(loja) if loja else None,
                "teste": bool(TESTE.search(loja_nome or "")), "loja": (loja_nome or "").strip(),
                "canal": int(wl) if wl else None, "uf": (uf or "").strip().upper(),
                "ini": None, "fim": None, "evento": None,
                "criado": criado.strftime("%Y-%m-%d") if criado else None,
                "texto": sinais_texto(desc), "texto_len": len(desc or ""),
                "vid": int(vid), "publicacoes_antes": 0, "evento_carros": None}
    return out


def base(nome):
    assert not any(p in (SQL + SQL_VEIC).lower() for p in PII), "campo proibido na consulta"
    cb = json.load(open(os.path.join(CONS, "clusters-base-%s.json" % nome), encoding="utf-8"))
    negs = sorted({l["negociacao_id"] for k in ("treino", "vendas_ano", "estoque") for l in cb[k]})
    cx = conectar(nome)
    out = coleta(cx.cursor(), negs)
    cx.close()
    print("  %s: %d negociações" % (nome, len(out)), flush=True)
    with open(os.path.join(DADOS, "veiculo-%s.json" % nome), "w", encoding="utf-8") as fh:
        json.dump({"base": nome, "gerado": dt.datetime.now().strftime("%Y-%m-%d %H:%M"),
                   "negociacoes": {str(k): v for k, v in out.items()}}, fh, ensure_ascii=False)
    print("  ok dados/veiculo-%s.json" % nome, flush=True)


if __name__ == "__main__":
    for b in ([sys.argv[sys.argv.index("--base") + 1]] if "--base" in sys.argv
              else ["cars2you", "dealers"]):
        base(b)
