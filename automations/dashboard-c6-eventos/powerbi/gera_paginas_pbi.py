import json, os, sys, zipfile, hashlib, io, re, math
from PIL import Image, ImageDraw, ImageFont, ImageChops

SRC, DST = sys.argv[1], sys.argv[2]
MODELSRC = sys.argv[3] if len(sys.argv) > 3 else None
SCH = "https://developer.microsoft.com/json-schemas/fabric/item/report/definition/"
BLUE, YEL, BLK = "#1423A0", "#FFC000", "#000000"
FONT = "wf_standard-font, helvetica, arial, sans-serif"
zin = zipfile.ZipFile(SRC)
def rj(n): return json.loads(zin.read(n).decode("utf-8-sig"))
def nid(s): return hashlib.md5(s.encode()).hexdigest()[:20]
def lit(v): return {"expr": {"Literal": {"Value": v}}}
def col(t, p): return {"Column": {"Expression": {"SourceRef": {"Entity": t}}, "Property": p}}
def mea(t, p): return {"Measure": {"Expression": {"SourceRef": {"Entity": t}}, "Property": p}}
M = lambda p: mea("_Medidas", p)
def solid(h): return {"solid": {"color": lit("'%s'" % h)}}

OLD = {"pub": "a07c19658487af9d6a0a", "eve": "2e0297f87dc2f3194e04", "cli": "a925d61534808c3769bc", "ven": "ef71650333aca7f27d35"}
CAPA = "fe6340aa460c562ce0ea"
NEWP = [("visao", "Visão Geral", "VISÃO GERAL"), ("compr", "Raio-X de Compradores", "COMPRADORES"),
        ("indiv", "Raio-X Individual", "INDIVIDUAL"), ("evol", "Evolução e Campanhas", "CAMPANHAS")]
PID = {k: nid("novo_" + k) for k, _, _ in NEWP}
ROWY = [560 + 50 * i for i in range(4)]   # topo dos 4 botões novos
files = {}      # caminho -> objeto json
rawfiles = {}   # caminho -> bytes
skip = set()

# ------------------------------------------------------------------ IMAGENS DO MENU
def load_img(name): return Image.open(io.BytesIO(zin.read("Report/StaticResources/RegisteredResources/" + name))).convert("RGBA")
def png(img):
    b = io.BytesIO(); img.save(b, "PNG"); return b.getvalue()
ROWC = [383, 433, 483, 533]  # centros dos itens antigos
NEWC = [585 + 50 * i for i in range(4)]
FNT = ImageFont.truetype("C:/Windows/Fonts/arialbd.ttf", 17)

def icon(img, cx, cy, kind):
    S = 4; box = 60
    t = Image.new("RGBA", (box * S, box * S), (0, 0, 0, 0)); d = ImageDraw.Draw(t); k = (0, 0, 0, 255)
    if kind == 0:
        for a, b in ((64, 64), (128, 64), (64, 128), (128, 128)): d.rounded_rectangle((a, b, a + 48, b + 48), 8, fill=k)
    elif kind == 1:
        d.arc((88, 52, 152, 132), 180, 360, fill=k, width=12); d.rounded_rectangle((66, 100, 174, 188), 12, fill=k)
    elif kind == 2:
        d.ellipse((94, 56, 146, 108), fill=k); d.pieslice((64, 118, 176, 232), 180, 360, fill=k)
    else:
        pts = []
        for i in range(10):
            r = 62 if i % 2 == 0 else 26; a = -math.pi / 2 + i * math.pi / 5
            pts.append((120 + r * math.cos(a), 124 + r * math.sin(a)))
        d.polygon(pts, fill=k)
    t = t.resize((box, box), Image.LANCZOS)
    img.alpha_composite(t, (cx - box // 2, cy - box // 2))

def sel_rows(img, xs):
    return [i for i, cy in enumerate(ROWC) if img.getpixel((xs, cy - 14))[0] < 240]

def build_menu(variants, expanded, selected_new=None, keep=None):
    W = 234 if expanded else 85; xs = 225 if expanded else 80
    base = (keep if keep is not None else variants[0]).copy()
    gray = None
    for v in variants:
        for i in sel_rows(v, xs): gray = v.getpixel((xs, ROWC[i] - 14))
    for i in ([] if keep is not None else sel_rows(base, xs)):
        for v in variants:
            if i not in sel_rows(v, xs):
                base.paste(v.crop((0, ROWC[i] - 25, W, ROWC[i] + 25)), (0, ROWC[i] - 25)); break
    white = (252, 252, 252, 255)
    img = base.copy(); d = ImageDraw.Draw(img)
    corner = base.crop((0, 548, W, 582)) if not expanded else None
    d.rectangle((0, 558, W, 758), fill=white)
    if corner: img.paste(corner, (0, 748))
    for i, cy in enumerate(NEWC):
        if selected_new == i: d.rectangle((10, cy - 25, W, cy + 25), fill=gray)
        icon(img, 45 if expanded else 42, cy, i)
        if expanded: d.text((145, cy), NEWP[i][2], font=FNT, fill=(0, 0, 0, 255), anchor="mm")
    # uniformiza o tom claro dos botoes (Publicacoes -> Campanhas): tudo #FCFBFC; o cinza de selecao (224) fica
    rgb = img.convert("RGB"); r, g, b = rgb.split()
    ok = lambda c: c.point(lambda v: 255 if v >= 250 else 0)
    mask = ImageChops.darker(ImageChops.darker(ok(r), ok(g)), ok(b))
    band = Image.new("L", img.size, 0); band.paste(255, (0, 358, W, 760))
    img.paste((252, 252, 252, 255), mask=ImageChops.darker(mask, band))
    return img

def page_images(pid):
    """(nome_expandido, nome_recolhido) das imagens do menu de uma pagina antiga"""
    out = {}
    for n in zin.namelist():
        if n.startswith("Report/definition/pages/%s/visuals/" % pid) and n.endswith("visual.json"):
            v = rj(n)
            if v.get("visual", {}).get("visualType") == "image" and v.get("parentGroupName"):
                try: it = v["visual"]["objects"]["image"][0]["properties"]["sourceFile"]["image"]["url"]["expr"]["ResourcePackageItem"]["ItemName"]
                except Exception: continue
                w = v["position"]["width"]
                if v["position"]["height"] < 1000: continue
                out["on" if w > 150 else "off"] = it
    return out

imgmap = {k: page_images(p) for k, p in OLD.items()}
exp_v = [load_img(m["on"]) for m in imgmap.values()]
col_v = [load_img(m["off"]) for m in imgmap.values()]
for idx, (k, m) in enumerate(imgmap.items()):  # imagens antigas ganham os 4 itens novos e mantem o destaque da propria pagina
    for tag, ex, vs in (("on", True, exp_v), ("off", False, col_v)):
        rawfiles["Report/StaticResources/RegisteredResources/" + m[tag]] = png(build_menu(vs, ex, None, vs[idx]))
        skip.add("Report/StaticResources/RegisteredResources/" + m[tag])
newres = []
for i, (k, _, _) in enumerate(NEWP):
    for tag, ex, vs in (("on", True, exp_v), ("off", False, col_v)):
        nm = "menu_%s_%s.png" % (tag, k)
        rawfiles["Report/StaticResources/RegisteredResources/" + nm] = png(build_menu(vs, ex, i)); newres.append(nm)

# ------------------------------------------------------------------ MENU: reaproveita estrutura da pagina Clientes
def vpath(pid, name): return "Report/definition/pages/%s/visuals/%s/visual.json" % (pid, name)
def page_visuals(pid):
    d = {}
    for n in zin.namelist():
        m = re.match(r"Report/definition/pages/%s/visuals/([^/]+)/visual.json" % pid, n)
        if m: d[m.group(1)] = rj(n)
    return d

def groups_of(vs):
    on = off = dica = None
    for n, v in vs.items():
        g = v.get("visualGroup")
        if g and g["displayName"] == "MenuOn": on = n
        if g and g["displayName"] == "MenuOff": off = n
    for n, v in vs.items():
        if v.get("visualGroup") and v.get("parentGroupName") == off: dica = n
    return on, off, dica

def nav_shape(template, newname, parent, y, target_pid, title):
    v = json.loads(json.dumps(template))
    v["name"] = newname; v["parentGroupName"] = parent
    v["position"]["y"] = y; v["position"]["height"] = 46; v["position"]["z"] = 21000 + int(y); v["position"]["tabOrder"] = 21000 + int(y)
    vc = v["visual"]["visualContainerObjects"]
    vc["visualLink"] = [{"properties": {"show": lit("true"), "type": lit("'PageNavigation'"), "navigationSection": lit("'%s'" % target_pid), "tooltip": lit("'%s'" % title)}}]
    vc["title"] = [{"properties": {"text": lit("'%s'" % title)}}]
    return v

def template_nav(vs, group):
    for n, v in vs.items():
        if v.get("parentGroupName") == group and v.get("visual", {}).get("visualLink") is None:
            lk = v.get("visual", {}).get("visualContainerObjects", {}).get("visualLink")
            if lk and lk[0]["properties"].get("type", {}).get("expr", {}).get("Literal", {}).get("Value") == "'PageNavigation'":
                t = v["visual"]["visualContainerObjects"].get("title")
                if t and "Eventos" in json.dumps(t, ensure_ascii=False): return v
    return None

# botoes novos nas paginas antigas
for k, pid in OLD.items():
    vs = page_visuals(pid); on, off, _ = groups_of(vs)
    for grp in (on, off):
        tpl = template_nav(vs, grp)
        for i, (nk, ntitle, _) in enumerate(NEWP):
            nv = nav_shape(tpl, nid(pid + grp + nk), grp, ROWY[i], PID[nk], ntitle)
            files[vpath(pid, nv["name"])] = nv

# menu completo nas paginas novas (copia da pagina Clientes)
cli = page_visuals(OLD["cli"]); c_on, c_off, c_dica = groups_of(cli)
keep = {c_on, c_off}
for n, v in cli.items():
    if v.get("parentGroupName") in (c_on, c_off) and n != c_dica: keep.add(n)
newbm = {}
def menu_for(k):
    pid = PID[k]; mp = {n: nid(pid + n) for n in keep}
    bmon, bmoff = nid(pid + "bmOn"), nid(pid + "bmOff")
    outv = {}
    btn_on = btn_off = None
    for n in keep:
        v = json.loads(json.dumps(cli[n])); v["name"] = mp[n]
        if v.get("parentGroupName"): v["parentGroupName"] = mp[v["parentGroupName"]]
        vv = v.get("visual", {})
        if vv.get("visualType") == "image":
            wide = v["position"]["width"] > 150
            nm = "menu_%s_%s.png" % ("on" if wide else "off", k)
            vv["objects"]["image"][0]["properties"]["sourceFile"]["image"] = {"name": lit("'%s'" % nm), "url": {"expr": {"ResourcePackageItem": {"PackageName": "RegisteredResources", "PackageType": 1, "ItemName": nm}}}, "scaling": lit("'Normal'")}
        lk = vv.get("visualContainerObjects", {}).get("visualLink")
        if lk:
            t = lk[0]["properties"]["type"]["expr"]["Literal"]["Value"]
            if t == "'Bookmark'":
                if v["parentGroupName"] == mp[c_off]: lk[0]["properties"]["bookmark"] = lit("'%s'" % bmon); btn_off = v["name"]
                else: lk[0]["properties"]["bookmark"] = lit("'%s'" % bmoff); btn_on = v["name"]
            else:
                lk[0]["properties"].pop("bookmark", None)
        outv[v["name"]] = v
    for grp, tp in ((mp[c_on], c_on), (mp[c_off], c_off)):
        tpl = template_nav(outv, grp)
        for i, (nk, ntitle, _) in enumerate(NEWP):
            nv = nav_shape(tpl, nid(pid + grp + nk), grp, ROWY[i], PID[nk], ntitle)
            outv[nv["name"]] = nv
    for n, v in outv.items(): files[vpath(pid, n)] = v
    def bm(name, label, hide_off, target):
        return {"$schema": SCH + "bookmark/2.1.0/schema.json", "name": name, "displayName": label,
                "options": {"targetVisualNames": [target], "suppressData": True},
                "explorationState": {"version": "1.5", "activeSection": pid, "sections": {pid: {"visualContainerGroups": {mp[c_off]: {"isHidden": hide_off}, mp[c_on]: {"isHidden": not hide_off}}}}}}
    files["Report/definition/bookmarks/%s.bookmark.json" % bmon] = bm(bmon, "M_On_" + k, True, btn_off)
    files["Report/definition/bookmarks/%s.bookmark.json" % bmoff] = bm(bmoff, "M_Off_" + k, False, btn_on)
    newbm[bmon] = 1; newbm[bmoff] = 1

# ------------------------------------------------------------------ CONTEUDO DAS PAGINAS NOVAS
def container(name, x, y, w, h, visual, z):
    return {"$schema": SCH + "visualContainer/2.12.0/schema.json", "name": name, "position": {"x": x, "y": y, "z": z, "height": h, "width": w, "tabOrder": z}, "visual": visual}

def vco(title=None):
    o = {"background": [{"properties": {"show": lit("true"), "color": solid("#FCFBFC"), "transparency": lit("0D")}}],
         "border": [{"properties": {"show": lit("true"), "color": solid("#FCFBFC"), "radius": lit("13D"), "width": lit("1D")}}],
         "dropShadow": [{"properties": {"show": lit("false")}}]}
    if title:
        o["title"] = [{"properties": {"titleWrap": lit("true"), "show": lit("true"), "text": lit("'%s'" % title.replace("'", "''")), "alignment": lit("'center'"), "fontSize": lit("16D"), "bold": lit("true")}}]
    else:
        o["title"] = [{"properties": {"show": lit("false")}}]
    return o

def proj(f, name=None):
    k = "Column" if "Column" in f else "Measure"
    t = f[k]["Expression"]["SourceRef"]["Entity"]; p = f[k]["Property"]
    d = {"field": f, "queryRef": "%s.%s" % (t, p), "nativeQueryRef": p}
    if name: d["displayName"] = name
    return d

def vis(vtype, roles, title=None, objects=None, sort=None):
    q = {"queryState": {r: {"projections": [proj(*a) if isinstance(a, tuple) else proj(a) for a in fl]} for r, fl in roles.items() if fl}}
    if sort: q["sortDefinition"] = {"sort": [{"field": sort[0], "direction": sort[1]}]}
    v = {"visualType": vtype, "query": q, "visualContainerObjects": vco(title), "drillFilterOtherVisuals": True}
    if objects: v["objects"] = objects
    return v

def card(label, measure, color="#000000"):
    obj = {"categoryLabels": [{"properties": {"show": lit("false")}}],
           "labels": [{"properties": {"fontSize": lit("26D"), "bold": lit("true"), "color": solid(color), "labelPrecision": lit("0L")}}]}
    v = vis("card", {"Values": [M(measure)]}, label, obj)
    v["visualContainerObjects"]["padding"] = [{"properties": {"bottom": lit("12D")}}]
    return v

def slicer(field, title, sync, between=False):
    obj = {"data": [{"properties": {"mode": lit("'Between'" if between else "'Dropdown'")}}],
           "header": [{"properties": {"show": lit("false")}}],
           "items": [{"properties": {"textSize": lit("14D"), "fontFamily": lit("'%s'" % FONT)}}],
           "general": [{"properties": {"outlineWeight": lit("1D")}}],
           "selection": [{"properties": {"selectAllCheckboxEnabled": lit("true"), "strictSingleSelect": lit("false")}}]}
    v = vis("slicer", {"Values": [field]}, title, obj)
    v["visualContainerObjects"]["title"][0]["properties"]["alignment"] = lit("'left'")
    v["syncGroup"] = {"groupName": sync, "fieldChanges": True, "filterChanges": True}
    return v

def table(cols, title=None, sort=None):
    obj = {"grid": [{"properties": {"rowPadding": lit("9D"), "textSize": lit("10D")}}],
           "columnHeaders": [{"properties": {"fontFamily": lit("'%s'" % FONT), "fontSize": lit("14D"), "bold": lit("true"),
                              "fontColor": {"solid": {"color": {"expr": {"ThemeDataColor": {"ColorId": 0, "Percent": 0}}}}},
                              "backColor": {"solid": {"color": {"expr": {"ThemeDataColor": {"ColorId": 1, "Percent": 0}}}}},
                              "alignment": lit("'Center'"), "wordWrap": lit("true")}}],
           "values": [{"properties": {"fontFamily": lit("'%s'" % FONT), "fontSize": lit("12D")}}]}
    return vis("tableEx", {"Values": cols}, title, obj, sort)

def basic_objs(color=BLUE, labels=True, legend=False):
    return {"dataPoint": [{"properties": {"fill": solid(color)}}],
            "labels": [{"properties": {"show": lit("true" if labels else "false"), "labelDisplayUnits": lit("1D")}}],
            "valueAxis": [{"properties": {"show": lit("false"), "showAxisTitle": lit("false"), "gridlineShow": lit("false")}}],
            "categoryAxis": [{"properties": {"showAxisTitle": lit("false"), "fontSize": lit("10D")}}],
            "legend": [{"properties": {"show": lit("true" if legend else "false"), "showTitle": lit("false"), "position": lit("'Top'")}}]}

def chart(vtype, cat, ys, title, color=BLUE, sort=None, labels=True):
    o = basic_objs(color, labels, len(ys) > 1)
    if vtype == "lineChart": o.pop("dataPoint")
    return vis(vtype, {"Category": [cat], "Y": ys}, title, o, sort)

def camp_chart(cat, y, title, legcol, labels=True):
    """colunas amarelas SOMENTE onde ha campanha; pretas nas demais. A cor vem da legenda."""
    o = basic_objs(BLK, labels, True)
    def pt(val, c):
        return {"properties": {"fill": solid(c)}, "selector": {"data": [{"scopeId": {"Comparison": {"ComparisonKind": 0, "Left": col("Calendario", legcol), "Right": {"Literal": {"Value": "'%s'" % val}}}}}]}}
    o["dataPoint"] = [pt("Com campanha", YEL), pt("Sem campanha", BLK)]
    return vis("columnChart", {"Category": [cat], "Y": [y], "Series": [col("Calendario", legcol)]}, title, o)

SL = [(col("Calendario", "Date"), "Data", "g_data", True, 330), (col("Calendario", "Ano-Mês"), "Mês", "g_mes", False, 280),
      (col("USUARIOS_UF", "Região"), "Região", "g_regiao", False, 280), (col("USUARIOS_UF", "UF"), "UF", "g_uf", False, 280),
      (col("CAMPANHA_DIAS", "Campanha"), "Campanha", "g_camp", False, 0)]
X0, XW = 103, 1789

def build_page(k, title, builder):
    pid = PID[k]; vs = []; z = [1000]
    def add(x, y, w, h, v, key):
        z[0] += 1000; vs.append(container(nid(pid + key), x, y, w, h, v, z[0]))
    x = X0
    for f, t, g, b, w in SL:
        w = w or (X0 + XW - x)
        add(x, 11, w, 78, slicer(f, t, g, b), "sl_" + g); x += w + 10
    builder(add)
    pg = {"$schema": SCH + "page/2.1.0/schema.json", "name": pid, "displayName": title, "displayOption": "FitToPage", "height": 1080, "width": 1920,
          "objects": {"background": [{"properties": {"color": solid("#E0E0E0"), "transparency": lit("0D")}}]}}
    files["Report/definition/pages/%s/page.json" % pid] = pg
    for v in vs: files[vpath(pid, v["name"])] = v
    menu_for(k)

def grid(n, gap=10, width=XW): return [(i, (width - gap * (n - 1)) / n) for i in range(n)]

def b_visao(add):
    y = 100
    add(X0, y, 420, 360, vis("funnel", {"Y": [(M("Total Usuarios"), "Cadastrados"), (M("Logaram"), "Com login"), (M("Ofertaram"), "Ofertaram"), (M("Compraram"), "Compraram")]}, "Funil da base",
        {"labels": [{"properties": {"show": lit("true")}}], "dataPoint": [{"properties": {"fill": solid(BLUE)}}]}), "funil")
    add(X0 + 430, y, 400, 360, vis("donutChart", {"Category": [col("USUARIOS_OFERTAS", "Situação")], "Y": [M("Total Usuarios")]}, "Situação do cliente"), "sit")
    add(X0 + 840, y, 450, 360, chart("barChart", col("USUARIOS_OFERTAS", "Faixa recência compra"), [M("Total Usuarios")], "Recência da última compra", sort=(col("USUARIOS_OFERTAS", "Faixa recência compra"), "Descending")), "rec")
    add(X0 + 1300, y, 489, 360, chart("barChart", col("USUARIOS_UF", "UF"), [M("Total Usuarios")], "Clientes por UF", sort=(M("Total Usuarios"), "Descending")), "uf")
    y = 470; w = (XW - 20) / 3
    add(X0, y, w, 280, chart("clusteredColumnChart", col("Calendario", "Ano-Mês"), [M("Total Usuarios")], "Cadastros por mês"), "cad")
    add(X0 + w + 10, y, w, 280, chart("lineChart", col("Calendario", "Ano-Mês"), [M("Base acumulada")], "Base acumulada", labels=False), "acum")
    add(X0 + 2 * (w + 10), y, w, 280, chart("lineChart", col("Calendario", "Ano-Mês"), [M("Logins"), M("Total Participantes"), M("Total Compradores")], "Logins, ofertantes e compradores por mês", labels=False), "ativ")
    add(X0, 760, XW, 308, table([col("Calendario", "Ano-Mês"), (M("Total Usuarios"), "Cadastros"), (M("Logaram"), "Com login"), (M("Ofertaram"), "Ofertaram"),
        (M("Compraram"), "Compraram"), (M("% login"), "% login"), (M("% ofertaram"), "% ofertaram"), (M("% compraram"), "% compraram")], "Coorte por mês de cadastro"), "coorte")

def b_compr(add):
    add(X0, 100, 890, 360, camp_chart(col("Calendario", "Ano-Mês"), M("Total Compradores"), "Compradores por mês", "Mês com campanha"), "m")
    add(X0 + 900, 100, 889, 360, chart("clusteredColumnChart", col("USUARIOS_UF", "UF"), [M("Total Valor Venda")], "Volume comprado por UF", sort=(M("Total Valor Venda"), "Descending")), "uf")
    t = table([col("USUARIOS_OFERTAS", "Nome"), col("USUARIOS_UF", "UF"), col("USUARIOS_OFERTAS", "Categoria"), (M("Total Vendas"), "Compras"), (M("Total Valor Venda"), "Volume (R$)"), (M("Ticket Médio"), "Ticket médio")],
              "Maiores compradores", sort=(M("Total Valor Venda"), "Descending"))
    c = container(nid(PID["compr"] + "tbl"), X0, 470, XW, 598, t, 9000)
    c["filterConfig"] = {"filters": [{"name": nid("f_compr"), "field": {"Measure": M("Total Vendas")["Measure"]}, "type": "Advanced", "howCreated": "User",
        "filter": {"Version": 2, "From": [{"Name": "_", "Entity": "_Medidas", "Type": 0}], "Where": [{"Condition": {"Comparison": {"ComparisonKind": 1, "Left": {"Measure": {"Expression": {"SourceRef": {"Source": "_"}}, "Property": "Total Vendas"}}, "Right": {"Literal": {"Value": "0L"}}}}}]}}]}
    files[vpath(PID["compr"], c["name"])] = c

def b_indiv(add):
    add(X0, 100, 700, 90, slicer(col("USUARIOS_OFERTAS", "Nome"), "Cliente", "g_nome"), "sl_nome")
    add(X0, 200, XW, 868, table([col("USUARIOS_OFERTAS", "Nome"), col("USUARIOS_UF", "UF"), col("USUARIOS_OFERTAS", "Situação"), col("USUARIOS_OFERTAS", "Data do Cadastro"), col("USUARIOS_OFERTAS", "Qtde de Ofertas"),
        col("USUARIOS_OFERTAS", "Compras"), col("USUARIOS_OFERTAS", "Primeira oferta"), col("USUARIOS_OFERTAS", "Última oferta"), col("USUARIOS_OFERTAS", "Primeira compra"), col("USUARIOS_OFERTAS", "Última compra"), col("USUARIOS_OFERTAS", "Categoria")],
        "Ficha do cliente (use o seletor Cliente)"), "t")

def drill_chart(m, title):
    """colunas por mes com drill ate o dia. Cor pela medida 'Cor campanha': amarelo so quando o periodo (mes ou dia) tem campanha."""
    o = basic_objs(BLK, True, False)
    # o seletor dataViewWildcard faz a medida ser avaliada em cada barra (mes ou dia); sem ele o Power BI
    # avalia uma vez para a serie inteira e pinta tudo de uma cor so (corrigido em 11/12, tarde)
    o["dataPoint"] = [{"properties": {"fill": solid(BLK)}},
                      {"properties": {"fill": {"solid": {"color": {"expr": M("Cor campanha")}}}},
                       "selector": {"data": [{"dataViewWildcard": {"matchingOption": 1}}]}}]
    v = vis("clusteredColumnChart", {"Category": [col("Calendario", "Ano-Mês"), col("Calendario", "Date")], "Y": [M(m)]}, title, o)
    ps = v["query"]["queryState"]["Category"]["projections"]
    ps[0]["active"] = True; ps[1]["active"] = False
    return v

def media_chart(short, title):
    cm, sm = "Média/dia %s – com campanha" % short, "Média/dia %s – sem campanha" % short
    o = basic_objs(BLK, True, True)
    o["dataPoint"] = [{"properties": {"fill": solid(YEL)}, "selector": {"metadata": "_Medidas." + cm}},
                      {"properties": {"fill": solid(BLK)}, "selector": {"metadata": "_Medidas." + sm}}]
    return vis("clusteredColumnChart", {"Y": [(M(cm), "Com campanha"), (M(sm), "Sem campanha")]}, title, o)

LEGCH = {"visualType": "textbox", "objects": {"general": [{"properties": {"paragraphs": [{"textRuns": [
    {"value": "■ ", "textStyle": {"color": YEL, "fontSize": "13pt"}}, {"value": "Com campanha   ", "textStyle": {"fontSize": "10pt", "fontWeight": "bold"}},
    {"value": "■ ", "textStyle": {"color": "#242424", "fontSize": "13pt"}}, {"value": "Sem campanha", "textStyle": {"fontSize": "10pt", "fontWeight": "bold"}}]}]}}]},
    "visualContainerObjects": {"background": [{"properties": {"show": lit("false")}}], "border": [{"properties": {"show": lit("false")}}]}, "drillFilterOtherVisuals": True}

def b_evol(add):
    inds = [("Cadastros", "Total Usuarios", "Cadastros"), ("Logins", "Logins", "Logins"), ("Ofertantes", "Total Participantes", "Ofertantes"), ("Compradores", "Total Compradores", "Compradores")]
    leg = {"visualType": "textbox", "objects": {"general": [{"properties": {"paragraphs": [{"textRuns": [
        {"value": "■ ", "textStyle": {"color": YEL, "fontSize": "14pt"}}, {"value": "Com campanha      ", "textStyle": {"fontSize": "12pt", "fontWeight": "bold"}},
        {"value": "■ ", "textStyle": {"color": "#242424", "fontSize": "14pt"}}, {"value": "Sem campanha      ", "textStyle": {"fontSize": "12pt", "fontWeight": "bold"}},
        {"value": "Use a seta de drill no gráfico para abrir cada mês por dia.", "textStyle": {"fontSize": "11pt", "color": "#595959"}}]}]}}]},
        "visualContainerObjects": {"background": [{"properties": {"show": lit("false")}}], "border": [{"properties": {"show": lit("false")}}]}, "drillFilterOtherVisuals": True}
    add(X0, 96, XW, 28, leg, "legenda")
    h = (1068 - 128 - 30) / 4
    for i, (lab, m, short) in enumerate(inds):
        y = 128 + i * (h + 10)
        add(X0, y, 1250, h, drill_chart(m, lab + " por mês"), "ch%d" % i)
        add(X0 + 1250 - 270, y + 5, 262, 24, json.loads(json.dumps(LEGCH)), "lg%d" % i)
        add(X0 + 1260, y, XW - 1260, h, media_chart(short, "Média diária de %s" % lab.lower()), "md%d" % i)

for k, title, _ in NEWP:
    build_page(k, title, {"visao": b_visao, "compr": b_compr, "indiv": b_indiv, "evol": b_evol}[k])

# ------------------------------------------------------------------ CAPA 1920x1080 (refeita)
cp = rj("Report/definition/pages/%s/page.json" % CAPA)
cp["width"], cp["height"] = 1920, 1080
try: cp["objects"]["background"][0]["properties"]["image"]["image"]["scaling"] = lit("'Fit'")
except Exception: pass
files["Report/definition/pages/%s/page.json" % CAPA] = cp
for n in page_visuals(CAPA): skip.add(vpath(CAPA, n))      # remove os botoes antigos (estavam desenhados na imagem)
bgn = "Report/StaticResources/RegisteredResources/C6BANK4231664075933169.png"
bg = Image.open(io.BytesIO(zin.read(bgn))).convert("RGBA")
ImageDraw.Draw(bg).rectangle((58, 285, 470, 452), fill=(255, 255, 255, 255))   # apaga "Selecione..." e os 4 botoes
rawfiles[bgn] = png(bg); skip.add(bgn)
def txt(key, text, x, y, w, h, size, color, z):
    st = {"fontWeight": "bold", "fontSize": "%dpt" % size, "color": color, "fontFamily": FONT}
    v = {"visualType": "textbox", "objects": {"general": [{"properties": {"paragraphs": [{"textRuns": [{"value": text, "textStyle": st}]}]}}]},
         "visualContainerObjects": {"background": [{"properties": {"show": lit("false")}}], "border": [{"properties": {"show": lit("false")}}]}, "drillFilterOtherVisuals": True}
    c = container(nid(CAPA + key), x, y, w, h, v, z); files[vpath(CAPA, c["name"])] = c
def TXT(label):
    return {"show": lit("true"), "text": lit("'%s'" % label.upper()), "fontSize": lit("18D"), "bold": lit("true"), "fontColor": solid("#FFFFFF"),
            "fontFamily": lit("'%s'" % FONT), "horizontalAlignment": lit("'center'"), "verticalAlignment": lit("'middle'")}
def capa_btn(key, label, target, x, y, z, tip):
    vc = {"visualLink": [{"properties": {"show": lit("true"), "type": lit("'PageNavigation'"), "navigationSection": lit("'%s'" % target), "tooltip": lit("'%s'" % tip)}}],
          "dropShadow": [{"properties": {"show": lit("true"), "color": solid("#000000"), "transparency": lit("75D"), "shadowBlur": lit("12D"), "shadowDistance": lit("4D")}}]}
    v = {"visualType": "actionButton", "objects": {
        "icon": [{"properties": {"shapeType": lit("'blank'")}}, {"properties": {"shapeType": lit("'blank'")}, "selector": {"id": "default"}}],
        "shape": [{"properties": {"roundEdge": lit("18L")}}],
        "fill": [{"properties": {"show": lit("true"), "fillColor": solid("#000000"), "transparency": lit("0D")}}, {"properties": {"show": lit("true"), "fillColor": solid("#000000"), "transparency": lit("0D")}, "selector": {"id": "default"}}],
        "outline": [{"properties": {"show": lit("true"), "lineColor": solid("#FFC000"), "weight": lit("3D")}}, {"properties": {"show": lit("true"), "lineColor": solid("#FFC000"), "weight": lit("3D")}, "selector": {"id": "default"}}],
        "text": [dict(properties=TXT(label)), dict(properties=TXT(label), selector={"id": "default"})]},
         "visualContainerObjects": vc, "drillFilterOtherVisuals": True}
    c = container(nid(CAPA + key), x, y, 350, 64, v, z); files[vpath(CAPA, c["name"])] = c
txt("h1", "Selecione o que deseja analisar", 129, 440, 760, 44, 22, "#000000", 1000)
txt("h2", "Plataforma", 129, 497, 350, 30, 14, "#7F7F7F", 1100)
txt("h3", "Base de clientes C6", 499, 497, 350, 30, 14, "#7F7F7F", 1200)
left = [("Publicações", OLD["pub"]), ("Eventos", OLD["eve"]), ("Clientes", OLD["cli"]), ("Vendas", OLD["ven"])]
right = [(t, PID[k]) for k, t, _ in NEWP]
for i, (t, p) in enumerate(left): capa_btn("bl%d" % i, t, p, 129, 537 + 85 * i, 2000 + i * 100, t)
for i, (t, p) in enumerate(right): capa_btn("br%d" % i, t, p, 499, 537 + 85 * i, 3000 + i * 100, t)

# tooltips dos botoes de navegacao ja existentes (paginas antigas)
titles = {CAPA: "Capa", OLD["pub"]: "Publicações", OLD["eve"]: "Eventos", OLD["cli"]: "Clientes", OLD["ven"]: "Vendas"}
for k, t, _ in NEWP: titles[PID[k]] = t
for pid in OLD.values():
    for n, v in page_visuals(pid).items():
        lk = v.get("visual", {}).get("visualContainerObjects", {}).get("visualLink")
        if not lk: continue
        p = lk[0]["properties"]; ty = p["type"]["expr"]["Literal"]["Value"]
        if ty == "'PageNavigation'":
            if "navigationSection" not in p: continue
            tgt = p["navigationSection"]["expr"]["Literal"]["Value"].strip("'")
            if tgt not in titles: continue
            p["tooltip"] = lit("'%s'" % titles[tgt]); p.pop("bookmark", None)
        else:
            bn = p.get("bookmark", {}).get("expr", {}).get("Literal", {}).get("Value", "").strip("'")
            try: dn = rj("Report/definition/bookmarks/%s.bookmark.json" % bn)["displayName"]
            except Exception: continue
            p["tooltip"] = lit("'%s'" % ("Expandir menu" if "On" in dn else "Recolher menu"))
        files[vpath(pid, n)] = v

# ------------------------------------------------------------------ PAGINAS / BOOKMARKS / RECURSOS
pj = rj("Report/definition/pages/pages.json")
order = [p for p in pj["pageOrder"]]
at = order.index(OLD["ven"]) + 1
pj["pageOrder"] = order[:at] + [PID[k] for k, _, _ in NEWP] + order[at:]
pj["activePageName"] = CAPA
files["Report/definition/pages/pages.json"] = pj
bj = rj("Report/definition/bookmarks/bookmarks.json")
bj["items"] += [{"name": n} for n in newbm]
files["Report/definition/bookmarks/bookmarks.json"] = bj
rep = rj("Report/definition/report.json")
for pk in rep["resourcePackages"]:
    if pk["name"] == "RegisteredResources":
        for nm in newres: pk["items"].append({"name": nm, "path": nm, "type": "Image"})
files["Report/definition/report.json"] = rep

if os.path.exists(DST): os.remove(DST)
zout = zipfile.ZipFile(DST, "w")
for it in zin.infolist():
    n = it.filename
    if n in files or n in skip or n == "SecurityBindings": continue
    data = zin.read(n)
    if n == "DataModel" and MODELSRC: data = zipfile.ZipFile(MODELSRC).read("DataModel")
    if n == "[Content_Types].xml":
        t = data.decode("utf-8-sig"); t = re.sub(r'<Override PartName="/SecurityBindings"[^>]*/>', "", t); data = ("\ufeff" + t).encode("utf-8")
    zi = zipfile.ZipInfo(n, it.date_time); zi.compress_type = it.compress_type; zi.external_attr = it.external_attr
    zout.writestr(zi, data)
for n, obj in files.items(): zout.writestr(n, json.dumps(obj, ensure_ascii=False))
for n, b in rawfiles.items(): zout.writestr(n, b)
zout.close()
print("ok:", len(files), "json,", len(rawfiles), "imagens")
