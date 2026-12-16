"""Sonda (14/12): os anexos de resultado dos comitentes (dados/entrada/2026-12-14)
contra o banco da Cars2You. Para cada arquivo, a coluna de id (ID, LOTE ou Lote)
e casada com advertisements.id, e confere placa e chassi do veiculo e o evento
da negociacao. Somente leitura. Dado real fica em dados/ (fora do git)."""
import glob, os, re, sys, json
from pathlib import Path
import openpyxl
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'bancos'))
from conexao import conectar  # noqa: E402

PASTA = Path(__file__).parent / 'dados' / 'entrada' / '2026-12-14'
CHAVE = {'id': 'ID', 'lote': 'LOTE'}
norm = lambda s: re.sub(r'[^A-Z0-9]', '', str(s or '').upper())

arquivos = {}
for f in sorted(PASTA.glob('*.xlsx')):
    ws = openpyxl.load_workbook(f, data_only=True).worksheets[0]
    rows = [r for r in ws.iter_rows(values_only=True) if any(c not in (None, '') for c in r)]
    hi = next(i for i, r in enumerate(rows) if sum(1 for c in r if isinstance(c, str)) >= 8)
    h = [str(c).strip().lower() if c is not None else '' for c in rows[hi]]
    body = [r for r in rows[hi + 1:] if sum(1 for c in r if c not in (None, '')) >= 4]
    ki = next(i for i, c in enumerate(h) if c in ('id', 'lote'))
    pi = h.index('placa'); ci = h.index('chassi')
    arquivos[f.name] = [(int(r[ki]), norm(r[pi]), norm(r[ci])) for r in body]

ids = sorted({x[0] for v in arquivos.values() for x in v})
cx = conectar('cars2you'); cur = cx.cursor()
cur.execute(
    'SELECT a.id, v.plate, v.chassi, a.shop_id, s.name, '
    '(SELECT GROUP_CONCAT(CONCAT(an.id, ":", an.status, ":", e.name) ORDER BY an.id DESC SEPARATOR " || ") '
    ' FROM advertisement_negotiations an LEFT JOIN events e ON e.id = an.event_id '
    ' WHERE an.advertisement_id = a.id AND an.deleted_at IS NULL) '
    'FROM advertisements a LEFT JOIN vehicles v ON v.id = a.vehicle_id LEFT JOIN shops s ON s.id = a.shop_id '
    'WHERE a.id IN (' + ','.join(map(str, ids)) + ')')
banco = {r[0]: r for r in cur.fetchall()}
for nome, linhas in arquivos.items():
    ok_id = [x for x in linhas if x[0] in banco]
    ok_pl = [x for x in ok_id if norm(banco[x[0]][1]) == x[1]]
    ok_ch = [x for x in ok_id if norm(banco[x[0]][2]) == x[2]]
    lojas = sorted({banco[x[0]][4] for x in ok_id})
    print(f'{nome}: {len(linhas)} linhas | id no banco {len(ok_id)} | placa confere {len(ok_pl)} | chassi confere {len(ok_ch)} | anunciante {lojas}')
    for x in linhas:
        b = banco.get(x[0])
        if not b or norm(b[1]) != x[1] or norm(b[2]) != x[2]:
            print('   difere:', x, '-> banco', (b[1], b[2]) if b else 'id inexistente')
    if ok_id:
        b = banco[ok_id[0][0]]
        print('   ex. negociacoes do', b[0], ':', (b[5] or '')[:200])
