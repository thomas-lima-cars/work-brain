# -*- coding: utf-8 -*-
"""Atualiza downloads/comitentes-cache.json (placa -> anunciante em sistema) direto do banco.

Precisa da VPN (réplica do cars2you_production). Lê as placas do xlsx "todas" mais recente,
resolve placa -> vehicles.shop_id -> shops.name e mescla no cache existente.

Regras (decisão do Everton, 2026-11-17 — ver memória omie-comitente-anunciante):
- veículo mais recente por placa (maior v.id), preferindo não-deletado;
- NÃO consolidar: nome exato da loja em sistema;
- Multifrota (3192, agregadora) e lojas de teste (620, 111269) ficam FORA do cache
  -> essas placas mostram o comitente como está no Omie.

Uso:  ./.venv/Scripts/python.exe atualizar_comitentes.py
"""
import glob, json, os, sys
from collections import Counter

import openpyxl
from sqlalchemy import bindparam, create_engine, text
from sqlalchemy.engine import URL

import gerar_dashboard as gd

EXCLUIR_SHOPS = {3192, 620, 111269}


def main():
    xlsx = sys.argv[1] if len(sys.argv) > 1 else max(glob.glob(str(gd.DOWNLOAD_DIR / "contas_a_receber_todas_*.xlsx")), key=os.path.getmtime)
    ws = openpyxl.load_workbook(xlsx, read_only=True).active
    placas = set()
    for row in ws.iter_rows(min_row=4, values_only=True):
        p = gd._placa_de(str(row[1] or ""))
        if p:
            placas.add(p)
    print(f"{os.path.basename(xlsx)}: {len(placas)} placas distintas")

    env = gd._ler_env(gd.ENV_DB)
    eng = create_engine(
        URL.create("mysql+pymysql", username=env["DB_USER"], password=env["DB_PASSWORD"],
                   host=env["DB_HOST"], port=int(env.get("DB_PORT", 3306)), database=env["DB_NAME"]),
        pool_pre_ping=True, connect_args={"connect_timeout": 20},
    )
    q = text(
        "SELECT UPPER(REPLACE(v.plate,'-','')) AS placa, v.id, v.deleted_at IS NULL AS ativo, "
        "v.shop_id, s.name FROM vehicles v LEFT JOIN shops s ON s.id = v.shop_id "
        "WHERE UPPER(REPLACE(v.plate,'-','')) IN :ps"
    ).bindparams(bindparam("ps", expanding=True))
    melhor = {}  # placa -> (ativo, id, shop_id, nome)
    lista = sorted(placas)
    with eng.connect() as cx:
        for i in range(0, len(lista), 1000):
            for placa, vid, ativo, shop_id, nome in cx.execute(q, {"ps": lista[i:i + 1000]}).fetchall():
                cand = (int(ativo or 0), int(vid), shop_id, nome)
                if placa not in melhor or cand[:2] > melhor[placa][:2]:
                    melhor[placa] = cand

    novo = {p: v[3] for p, v in melhor.items() if v[2] not in EXCLUIR_SHOPS and v[3]}
    excluidas = {p for p, v in melhor.items() if v[2] in EXCLUIR_SHOPS}

    cache = json.loads(gd.COMIT_CACHE.read_text(encoding="utf-8")) if gd.COMIT_CACHE.exists() else {}
    antes = len(cache)
    mudou = sum(1 for p, n in novo.items() if p in cache and cache[p] != n)
    for p in excluidas:
        cache.pop(p, None)
    cache.update(novo)
    gd.COMIT_CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=0), encoding="utf-8")

    print(f"no banco: {len(melhor)} placas · no cache: {len(novo)} · fora (Multifrota/teste): {len(excluidas)} "
          f"· sem cadastro: {len(placas) - len(melhor)}")
    print(f"cache: {antes} -> {len(cache)} placas ({mudou} com comitente alterado)")
    print("lojas:", Counter(novo.values()).most_common())


if __name__ == "__main__":
    sys.exit(main())
