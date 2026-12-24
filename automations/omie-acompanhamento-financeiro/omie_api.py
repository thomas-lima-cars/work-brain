"""Cliente minimo da API do Omie: SO LEITURA, em sequencia, com trava de contagem.

Regras de consumo do guia de 14/12/2026: 100 por pagina, uma chamada por vez, no maximo
UMA nova tentativa e so quando o Omie diz quantos segundos esperar (erros seguidos bloqueiam
a chave). A chave vem do ambiente ou de ~/.omie-api.env, fora do repo, e nunca e impressa.
"""
import json
import os
import re
import time
import urllib.error
import urllib.request
from pathlib import Path

BASE = "https://app.omie.com.br/api/v1/"
ARQUIVO = Path(os.environ.get("OMIE_API_ENV") or Path.home() / ".omie-api.env")
LEITURA = ("Listar", "Consultar", "Pesquisar", "Obter")


class OmieErro(Exception):
    pass


def credenciais():
    valores = {}
    if ARQUIVO.exists():
        for linha in ARQUIVO.read_text(encoding="utf-8-sig").splitlines():
            if "=" in linha and not linha.lstrip().startswith("#"):
                nome, valor = linha.split("=", 1)
                valores[nome.strip()] = valor.strip().strip("\"'")
    par = [os.environ.get(n) or valores.get(n) for n in ("OMIE_APP_KEY", "OMIE_APP_SECRET")]
    if not all(par):
        raise OmieErro(f"Chave ausente: preencha OMIE_APP_KEY e OMIE_APP_SECRET em {ARQUIVO}")
    return par


def chamar(servico, metodo, filtros):
    if not metodo.startswith(LEITURA):
        raise OmieErro(f"{metodo}: so metodos de leitura sao permitidos")
    chave, segredo = credenciais()
    corpo = json.dumps({"call": metodo, "app_key": chave, "app_secret": segredo,
                        "param": [filtros]}).encode()
    for tentativa in (1, 2):
        pedido = urllib.request.Request(BASE + servico + "/", data=corpo,
                                        headers={"Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(pedido, timeout=90) as r:
                status, bruto = r.status, r.read()
        except urllib.error.HTTPError as e:
            status, bruto = e.code, e.read()
        except (urllib.error.URLError, TimeoutError) as e:
            raise OmieErro(f"{metodo}: falha de rede ({e})") from None
        try:
            dados = json.loads(bruto)
        except ValueError:
            raise OmieErro(f"{metodo}: resposta nao e JSON (HTTP {status})") from None
        falha = dados.get("faultstring")
        if status == 200 and not falha:
            return dados
        falha = str(falha).replace(chave, "***").replace(segredo, "***")
        espera = re.search(r"(\d+)\s*segundos", falha)
        if tentativa == 1 and espera and int(espera.group(1)) <= 300:
            time.sleep(int(espera.group(1)) + 5)
            continue
        raise OmieErro(f"{metodo}: HTTP {status} - {falha}")


def listar(servico, metodo, lista, filtros, log=print):
    """Todas as paginas, em sequencia; falha se o total lido nao for o anunciado."""
    mf = metodo == "ListarMovimentos"
    c_pag, c_qtd, c_paginas, c_total = (
        ("nPagina", "nRegPorPagina", "nTotPaginas", "nTotRegistros") if mf else
        ("pagina", "registros_por_pagina", "total_de_paginas", "total_de_registros"))
    pagina, todos, inicio = 1, [], time.time()
    while True:
        r = chamar(servico, metodo, {**filtros, c_pag: pagina, c_qtd: 100})
        if pagina == 1:
            paginas, total = int(r.get(c_paginas) or 0), int(r.get(c_total) or 0)
        todos.extend(r.get(lista) or [])
        if pagina >= paginas:
            break
        pagina += 1
    if len(todos) != total:
        raise OmieErro(f"{metodo}: contagem nao bate, lidos {len(todos)} de {total}")
    log(f"  {metodo}: {total} registros em {paginas} paginas ({time.time() - inicio:.0f} s)")
    return todos
