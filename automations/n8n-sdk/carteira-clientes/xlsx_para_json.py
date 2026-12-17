"""Lê a planilha de carteiras como o n8n lê, para provar a importação no PC.

    python xlsx_para_json.py <planilha.xlsx> dados/planilha.json

- "Todos os Clientes": tudo como texto (o Carteira Comercial lê com readAsString).
- abas de consultor: dados crus (rawData): data vira número de série do Excel, número fica número.
Saída fora do git (dados/): tem telefone e contato de loja.
"""
import datetime
import json
import sys

import openpyxl

EPOCA = datetime.datetime(1899, 12, 30)


def cru(v):
    if isinstance(v, datetime.datetime):
        return round((v - EPOCA).total_seconds() / 86400, 6)
    if isinstance(v, datetime.date):
        return (datetime.datetime(v.year, v.month, v.day) - EPOCA).days
    return v


def texto(v):
    if v is None:
        return None
    if isinstance(v, datetime.datetime):
        return v.strftime('%m/%d/%y')
    if isinstance(v, float) and v.is_integer():
        return str(int(v))
    return str(v)


def linhas(ws, conv):
    it = ws.iter_rows(values_only=True)
    cab = [c for c in next(it)]
    saida = []
    for row in it:
        if not any(x not in (None, '') for x in row):
            continue
        d = {}
        for h, v in zip(cab, row):
            if h is None or v is None or v == '':
                continue
            d[str(h)] = conv(v)
        saida.append(d)
    return saida


def main():
    wb = openpyxl.load_workbook(sys.argv[1], read_only=True, data_only=True)
    todos = linhas(wb['Todos os Clientes'], texto)
    abas = [{'aba': ws.title, 'linhas': linhas(ws, cru)} for ws in wb.worksheets if ws.title != 'Todos os Clientes']
    with open(sys.argv[2], 'w', encoding='utf-8', newline=chr(10)) as f:
        json.dump({'todos': todos, 'abas': abas}, f, ensure_ascii=False)
    print(len(todos), 'em Todos;', ', '.join('%s %d' % (a['aba'], len(a['linhas'])) for a in abas))


if __name__ == '__main__':
    main()
