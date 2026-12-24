"""Compara o painel do n8n com o do PC, linha a linha. So agregados na tela.

    python compara_painel.py <painel do PC.html> <painel do n8n.html>"""
import json
import sys
from pathlib import Path
sys.stdout.reconfigure(encoding="utf-8")


def ler(arq):
    t = Path(arq).read_text(encoding="utf-8-sig")
    i = t.index("const DADOS=") + 12
    # 10.0 (Python) e 10 (JavaScript) sao o mesmo numero
    d, n = json.JSONDecoder(parse_int=float).raw_decode(t[i:])
    return d, t[:i], t[i + n:]


(a, ia, fa), (b, ib, fb) = ler(sys.argv[1]), ler(sys.argv[2])
falhas = 0


def ver(nome, x, y):
    global falhas
    ok = x == y
    falhas += not ok
    print("OK    " if ok else "DIFERE", nome)


ver("HTML em volta dos dados", (ia, fa), (ib, fb))
ver("totais", a["totais"], b["totais"])
ver("hoje, meses, escopo", [a[k] for k in ("hoje", "meses", "escopo")], [b[k] for k in ("hoje", "meses", "escopo")])
for bloco in ("funil", "cancel"):
    for k in a[bloco]:
        if k != "regs":
            ver(f"{bloco}.{k}", a[bloco][k], b[bloco][k])
for nome, x, y in (("carteira", a["registros"], b["registros"]), ("funil", a["funil"]["regs"], b["funil"]["regs"]),
                   ("cancelamento", a["cancel"]["regs"], b["cancel"]["regs"])):
    campos = sorted(set(x[0]) & set(y[0]))
    so = lambda l: sorted(json.dumps([r.get(c) for c in campos], ensure_ascii=False) for r in l)
    ver(f"{nome}: {len(x)} x {len(y)} linhas, {len(campos)} campos", so(x), so(y))
    print("       campos so no PC:", sorted(set(x[0]) - set(y[0])), "so no n8n:", sorted(set(y[0]) - set(x[0])))
    if so(x) != so(y) and len(x) == len(y):
        ch = lambda r: (r.get("doc") or r.get("documento"), r.get("venc") or r.get("vencimento"))
        for c in campos:
            n = sum(p.get(c) != q.get(c) for p, q in zip(sorted(x, key=lambda r: str(ch(r))), sorted(y, key=lambda r: str(ch(r)))))
            if n:
                print("       campo", c, "difere em", n)
sys.exit(1 if falhas else 0)
