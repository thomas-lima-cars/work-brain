"""Contas a receber do Omie pela API, no mesmo formato do Excel "Exibir todas".

Substitui a raspagem: grava downloads/api_contas_a_receber_AAAAMMDD_HHMMSS.xlsx com as 36
colunas e o cabecalho na linha 3, para o gerar_dashboard.py aplicar as MESMAS regras.

- Recorte: titulos incluidos de 2026 em diante (o painel ja descarta o resto), so da conta
  corrente Omie.CASH, que e a unica que o relatorio da tela traz (medido em 24/12/2026).
- Titulos: ListarContasReceber. Data e valor pagos: ListarRecebimentosRealizados, mes a mes.
- Nomes: ListarClientes, ListarVendedores e ListarCategorias.
- Metodos diferentes andam juntos; cada metodo pagina em sequencia (regra do Omie).
- Colunas que o painel nao usa ficam vazias.
"""
import html
import json
import re
import sys
import time
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta
from pathlib import Path

from openpyxl import Workbook

from omie_api import OmieErro, chamar, listar

SAIDA = Path(__file__).resolve().parent / "downloads"
INICIO = date(2026, 1, 1)
CONTA = "Omie.CASH"
CABECALHO = [
    "Situação", "Número do Documento", "Parcela", "Nota Fiscal / Cupom Fiscal",
    "Cliente (Nome Fantasia)", "Previsão de Recebimento", "Último Recebimento", "Valor da Conta",
    "Valor Líquido", "Impostos Retidos", "Desconto", "Juros e Multa", "Valor Recebido",
    "Valor a Receber", "Categoria", "Operação", "Vendedor", "Projeto", "Conta Corrente",
    "Número do Boleto", "Tipo de Documento", "Número NSU (Cupom Fiscal)", "Vencimento",
    "Data de Emissão", "Data de Registro", "Cliente (Razão Social)", "Cliente (CNPJ/CPF)",
    "Nº do Pedido do Cliente", "Nº do Contrato de Venda", "Tags do Cliente", "Observação",
    "Inclusão", "Última Alteração", "Incluído por", "Alterado por", "Considera no fluxo e extrato?",
]
IMPOSTOS = ("ir", "iss", "inss", "pis", "cofins", "csll")
STATUS = {"RECEBIDO": "Recebido", "LIQUIDADO": "Recebido", "CANCELADO": "Cancelado",
          "ATRASADO": "Atrasado", "AVENCER": "A vencer", "VENCEHOJE": "Vence hoje"}


def log(msg):
    print(f"[{datetime.now():%H:%M:%S}] {msg}", flush=True)


def br(d):
    return d.strftime("%d/%m/%Y")


def data(s, hora=None):
    if not s:
        return None
    return datetime.strptime(f"{s} {hora or '00:00:00'}", "%d/%m/%Y %H:%M:%S")


def txt(s):
    return html.unescape(str(s)).strip() if s not in (None, "") else None


def recebimentos(conta):
    """Baixas da conta desde INICIO, em janelas de ate 31 dias e paginas de 500."""
    todos, de, hoje = {}, INICIO, date.today()
    while de <= hoje:
        ate = min(de + timedelta(days=30), hoje)
        cursor = 0
        while True:
            filtros = {"data_de": br(de), "data_ate": br(ate), "registros_por_pagina": 500,
                       "codigo_conta_corrente": conta}
            if cursor:
                filtros["ultimo_codigo_baixa"] = cursor
            r = chamar("financas/contareceber", "ListarRecebimentosRealizados", filtros)
            if r.get("success") is False:
                raise OmieErro(f"ListarRecebimentosRealizados: {r.get('mensagem')}")
            dados = r.get("dados") or []
            if len(dados) != int(r.get("quantidade") or 0):
                raise OmieErro("ListarRecebimentosRealizados: contagem da pagina nao bate")
            for b in dados:
                todos[b["codigo_baixa"]] = b
            proximo = int(r.get("proximo_codigo_baixa") or 0)
            if not proximo:
                break
            if proximo == cursor:
                raise OmieErro("ListarRecebimentosRealizados: a pagina nao avancou")
            cursor = proximo
        de = ate + timedelta(days=1)
    log(f"  ListarRecebimentosRealizados: {len(todos)} baixas")
    return list(todos.values())


def fora_da_conta(titulos, baixas):
    """Recebidos sem baixa na conta (baixados em outra conta ou antes de INICIO): um a um."""
    com_baixa = {b["codigo_lancamento"] for b in baixas}
    faltam = [t for t in titulos if situacao(t).startswith("Recebido")
              and t["codigo_lancamento_omie"] not in com_baixa]
    extra = []
    for t in faltam:
        cod = t["codigo_lancamento_omie"]
        r = chamar("financas/mf", "ListarMovimentos",
                   {"nPagina": 1, "nRegPorPagina": 100, "nCodTitulo": cod,
                    "dDtRegDe": t["data_registro"], "dDtRegAte": t["data_registro"]})
        achou = [m for m in r.get("movimentos") or []
                 if m["detalhes"].get("nCodTitulo") == cod
                 and m["detalhes"].get("cGrupo") == "CONTA_A_RECEBER"]
        if len(achou) != 1 or not achou[0]["detalhes"].get("dDtPagamento"):
            raise OmieErro("Titulo recebido sem baixa nem pagamento no ListarMovimentos")
        v = {k: float(achou[0]["resumo"].get(k) or 0)
             for k in ("nValPago", "nDesconto", "nJuros", "nMulta")}   # nValPago vem bruto
        pago = round(v["nValPago"] - v["nDesconto"] + v["nJuros"] + v["nMulta"], 2)
        extra.append({"codigo_lancamento": cod, "valor": pago,
                      "data_baixa": achou[0]["detalhes"]["dDtPagamento"]})
    log(f"  baixados fora da conta ou antes de {INICIO.year}: {len(extra)}")
    return extra


def coletar():
    contas = listar("geral/contacorrente", "ListarContasCorrentes", "ListarContasCorrentes", {}, log)
    conta = [c["nCodCC"] for c in contas if c.get("descricao") == CONTA]
    if len(conta) != 1:
        raise OmieErro(f"Esperava uma conta '{CONTA}', achei {len(conta)}")
    filtro = {"filtrar_por_data_de": br(INICIO), "filtrar_por_data_ate": br(date.today()),
              "filtrar_apenas_inclusao": "S", "filtrar_conta_corrente": conta[0]}
    with ThreadPoolExecutor(3) as ex:
        tarefas = {
            "titulos": ex.submit(listar, "financas/contareceber", "ListarContasReceber",
                                 "conta_receber_cadastro", filtro, log),
            "baixas": ex.submit(recebimentos, conta[0]),
            "clientes": ex.submit(listar, "geral/clientes", "ListarClientes",
                                  "clientes_cadastro", {}, log),
            "vendedores": ex.submit(listar, "geral/vendedores", "ListarVendedores",
                                    "cadastro", {}, log),
            "categorias": ex.submit(listar, "geral/categorias", "ListarCategorias",
                                    "categoria_cadastro", {}, log),
        }
        d = {nome: t.result() for nome, t in tarefas.items()}
    d["baixas"] += fora_da_conta(d["titulos"], d["baixas"])
    return d


def situacao(t):
    status = re.sub(r"\s", "", t["status_titulo"]).upper()
    if status in ("PAGTOPARCIAL", "PAGTO_PARCIAL"):
        previsao = data(t.get("data_previsao"))
        atrasado = previsao and previsao.date() < date.today()
        return f"Recebido Parcialmente ({'Atrasado' if atrasado else 'A vencer'})"
    if status not in STATUS:
        raise OmieErro(f"Situacao desconhecida do Omie: {status}")
    nome = STATUS[status]
    if nome in ("Recebido", "Cancelado"):
        return nome + (" (bloqueado)" if t.get("bloqueado") == "S" else "")
    if t.get("bloqueado") == "S":
        return nome + " (bloqueado)"
    return nome + (" (boleto gerado)" if (t.get("boleto") or {}).get("cGerado") == "S" else "")


def linhas(d):
    clientes = {c["codigo_cliente_omie"]: c for c in d["clientes"]}
    vendedores = {v["codigo"]: txt(v["nome"]) for v in d["vendedores"]}
    categorias = {c["codigo"]: txt(c["descricao"]) for c in d["categorias"]}
    baixas = defaultdict(list)
    for b in d["baixas"]:
        baixas[b["codigo_lancamento"]].append(b)
    sem_baixa = sem_cliente = 0
    for t in d["titulos"]:
        pagos = baixas.get(t["codigo_lancamento_omie"], [])
        recebido = round(sum(float(b["valor"]) for b in pagos), 2)
        sit = situacao(t)
        valor = float(t["valor_documento"])
        impostos = round(sum(float(t.get(f"valor_{i}") or 0) for i in IMPOSTOS
                             if t.get(f"retem_{i}") == "S"), 2)
        fechado = sit.startswith(("Recebido (", "Cancelado")) or sit == "Recebido"
        sem_baixa += sit == "Recebido" and not pagos
        c = clientes.get(t["codigo_cliente_fornecedor"], {})
        sem_cliente += not c
        info = t.get("info") or {}
        cat = t.get("codigo_categoria")
        linha = {
            "Situação": sit,
            "Número do Documento": txt(t.get("numero_documento")),
            "Parcela": txt(t.get("numero_parcela")),
            "Cliente (Nome Fantasia)": txt(c.get("nome_fantasia")),
            "Previsão de Recebimento": data(t.get("data_previsao")),
            "Último Recebimento": max((data(b["data_baixa"]) for b in pagos), default=None),
            "Valor da Conta": valor,
            "Valor Líquido": round(valor - impostos, 2),
            "Impostos Retidos": impostos,
            "Valor Recebido": recebido,
            "Valor a Receber": 0.0 if fechado else max(round(valor - impostos - recebido, 2), 0.0),
            "Categoria": categorias.get(cat, cat) if cat else "(rateada)",
            "Operação": txt(t.get("numero_pedido")),
            "Vendedor": vendedores.get(t.get("codigo_vendedor")),
            "Conta Corrente": CONTA,
            "Número do Boleto": txt((t.get("boleto") or {}).get("cNumBoleto")),
            "Vencimento": data(t.get("data_vencimento")),
            "Data de Emissão": data(t.get("data_emissao")),
            "Data de Registro": data(t.get("data_registro")),
            "Cliente (Razão Social)": txt(c.get("razao_social")),
            "Cliente (CNPJ/CPF)": txt(c.get("cnpj_cpf")),
            "Tags do Cliente": ", ".join(txt(g.get("tag")) or "" for g in c.get("tags") or []) or None,
            "Inclusão": data(info.get("dInc"), info.get("hInc")),
            "Última Alteração": data(info.get("dAlt"), info.get("hAlt")),
        }
        yield [linha.get(col) for col in CABECALHO]
    log(f"  recebidos sem baixa encontrada: {sem_baixa} · titulos sem cadastro de cliente: {sem_cliente}")


def main():
    ini = time.time()
    log("Lendo o Omie pela API (so leitura)")
    d = coletar()
    SAIDA.mkdir(exist_ok=True)
    (SAIDA / "api_bruto.json").write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")
    tudo = list(linhas(d))
    wb = Workbook(write_only=True)
    ws = wb.create_sheet("Contas a receber")
    ws.append(["Contas a receber (API do Omie)"])
    ws.append([])
    ws.append(CABECALHO)
    for linha in tudo:
        ws.append(linha)
    destino = SAIDA / f"api_contas_a_receber_{datetime.now():%Y%m%d_%H%M%S}.xlsx"
    wb.save(destino)
    log(f"SUCESSO: {len(tudo)} titulos em {time.time() - ini:.0f} s")
    print(destino)


if __name__ == "__main__":
    try:
        main()
    except OmieErro as e:
        sys.exit(f"FALHA: {e}")
