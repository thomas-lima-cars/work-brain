"""Estado DESCARTADO dos sinais do laudo: o laudo cita a peca e diz que ela esta boa.

    python automations/precificacao/conservacao/estados_laudo.py <arquivo.txt>

Para a cascata (pedido de 03/12) cada detrator tem TRES estados:
  CONFIRMADO  o laudo afirma o problema        (laudo_sinais / laudo_itens danificado|ausente)
  DESCARTADO  o laudo afirma que a peca esta boa (este arquivo / laudo_itens presente)
  NAO CONSTA  o laudo nao fala da peca
Ate aqui DESCARTADO e NAO CONSTA eram a mesma coisa nos sinais (os itens ja tinham o
estado "presente").

── COMO SE LE ──────────────────────────────────────────────────────────────
Mesmas clausulas de laudo_sinais (as colunas do checklist ja separadas, o valor
colado no rotulo). A clausula precisa citar a PECA do sinal e trazer um valor de
"ok", sem nenhuma palavra de dano. O sentido da resposta depende da pergunta:
  pergunta de PROBLEMA ("sinistro?", "enchente?", "chassi remarcado?",
     "longarina"): "nao", "nada consta", "sem danos", "original", "ok" descartam.
  pergunta POSITIVA ("veiculo liga?", "airbags preservados?", "estepe",
     "ar-condicionado"): "sim", "funcionando", "presente", "ok" descartam, e
     qualquer "nao" impede.
Nao valem: as ressalvas ("essa vistoria nao verifica vestigios de alagamento",
"limitando-se a identificacao de luzes"), a gravacao do chassi e dos vidros
("assoalho: original" e lido como estrutura boa, mas "etiqueta do assoalho" nao),
e o rotulo sem valor (tabela do Plenaver: valor na linha de baixo) -- esse fica
NAO CONSTA, e a medicao por vistoriadora mostra o tamanho disso.
"""
import re
import sys
import os

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from laudo_sinais import clausulas, LATARIA, DANO_LAT, DANO  # noqa: E402

RESSALVA = re.compile(
    r"nao verifica|ressalt|limitando|nao valida|nao temos acesso|possive|eventua|como por exemplo"
    r"|responsab|foto|\bvip\b|apos a vistoria|nao sendo|nao e possivel|nao foi possivel")
GRAVACAO = re.compile(r"etiqueta|gravac|numerac|numero d|n[oº°] d|\bvin\b|\bbin\b|base da"
                      r"|compartimento")

# valores de "ok" para pergunta de problema
OK_PROB = re.compile(
    r"sem danos?|sem avarias?|sem (alterac|reparo|indicio|registro|historico|apontament|sinais"
    r"|irregularidade|massa|corros|oxidac)\w*|\bok\b|original|preservad|\bnormal\b|\bbom\b|\bboa\b"
    r"|nada consta|nao consta|nao (possui|identific\w*|foram encontrad\w*|apresenta|ha\b|houve"
    r"|constam?|localizad\w*)|negativ\w*|nenhum|ausencia de|aprovad|conforme|integr[oa]s?\b"
    r"|:\s*nao\s*$|\?\s*:?\s*nao\b|\bnao\s*$|nao reprovad")
# valores de "ok" para pergunta positiva
OK_POS = re.compile(
    r"\bsim\b|funcionando|funciona\b|\bliga\b|engata|\bok\b|\bnormal\b|\bbom\b|\bboa\b|presente"
    r"|\bpossui\b|preservad|meia vida|\bnov[oa]s?\b|sem danos?|sem avarias?|integr[oa]s?\b"
    r"|conservad|limp[oa]s?\b|otim[oa]|apagad|em bom estado")
NAO = re.compile(r"\bnao\b(?! apresenta (danos?|avarias?))")
DANO_TUDO = re.compile(DANO + r"|quebrad|trincad|rasgad|\bruins?\b|pessim|nao funciona|inoperant"
                       r"|queimad|furad|careca|gast[oa]s?\b|desgastad|necessari\w* (a )?troca"
                       r"|falta\b|faltando|ausente|acionad|deflagrad|acesa|amassad|riscad")

# rotulo do sinal (laudo_sinais) -> (peca, tipo da pergunta, bloqueio extra)
#   "p" = pergunta de problema, "+" = pergunta positiva
PECA = {
    "Dano estrutural (qualquer peça)": (
        r"longarina|coluna\b|caixa de ar|torre|corta ?fogo|assoalho|painel (dianteiro|traseiro)"
        r"|travessa|soleira|monobloco|avental|estrutura", "p", r"direcao|instrumento"),
    "Estrutura com reparo (solda, recuperada, substituída)": (
        r"longarina|coluna\b|caixa de ar|torre|corta ?fogo|assoalho|painel (dianteiro|traseiro)"
        r"|travessa|soleira|monobloco|avental|estrutura", "p", r"direcao|instrumento"),
    "Longarina": (r"longarina", "p", None),
    "Coluna": (r"coluna\b", "p", r"direcao"),
    "Caixa de ar": (r"caixa de ar", "p", None),
    "Torre do amortecedor": (r"torre", "p", None),
    "Assoalho / painel / corta-fogo": (
        r"assoalho|corta ?fogo|painel (dianteiro|traseiro)|caixa de estepe", "p", r"instrumento"),
    "Corrosão / ferrugem": (r"corros|ferrug|oxidac", "p", None),
    "Chassi ou motor remarcado / divergente": (
        r"remarc|chassi\b.*(adulter|diverg|confere)|numeracao (do )?(chassi|motor)", "p", None),
    "Gravação de vidro não original": (r"gravac\w* (dos |de )?vidro|vidros?\b.*gravac", "p", None),
    "Histórico de leilão": (r"leil(ao|oes)\b", "p", None),
    "Sinistro, monta ou roubo/furto": (r"sinistr|roubo|furto|\bmonta\b", "p", r"pequena monta"),
    "Alagamento / enchente": (r"alagad|alagament|enchente|submers", "p", None),
    "Motor não funciona / não liga": (r"veiculo liga|\bmotor\b|\bpartida\b", "+",
                                      r"bloco|motoriza|ligado\)|potencia|cilindr|combust"),
    "Câmbio não funciona / não engata": (r"\bcambio\b", "+", r"automatic|manual|tipo"),
    "Sem chave": (r"chave principal|chave original|veiculo com chave|\bchaves?\b", "+",
                  r"reserva|de roda|chaveiro"),
    "Ar-condicionado não funciona": (r"ar ?condicionado", "+", r"nao possui|veiculo possui"),
    "Farol, lanterna ou vidro elétrico não funciona": (
        r"farol|farois|lanterna|vidros? eletric", "+", r"pintura|milha|neblina"),
    "Luz de alerta no painel": (
        r"(luz|luzes|lampada)\w* (de |da |do )?(sistema )?(injecao|alerta|anomalia|airbag|abs|motor"
        r"|freio|advertencia)", "p", None),
    "Repintura com massa": (r"repintura com massa|massa plastica|excesso de massa|\bmassa\b", "p", None),
    "Pneus para trocar": (r"\bpneus?\b", "+", r"estepe"),
    "Sem estepe": (r"estepe", "+", r"caixa de estepe|chave de roda|macaco|triangulo"),
    "Vidro trincado ou quebrado": (r"\bvidros?\b|para ?brisa|parabrisa|\bvigia\b", "+",
                                   r"eletric|blindad|limpador|desembac|:\s*original"),
    "Farol ou lanterna quebrado": (r"farol|farois|lanterna", "+", r"milha|neblina"),
    "Interior ruim ou sujo": (
        r"condicoes do interior|interior|estofad\w*|\bbancos?\b|forro|tapete|revestiment\w*",
        "+", r"couro|tipo de|bancari|banco (itau|bradesco|c6|do brasil|santander|safra)"),
    "Airbag acionado ou ausente": (r"airbag", "+", r"luz|nao possui"),
}
_PECA = {k: (re.compile(p), t, re.compile(b) if b else None) for k, (p, t, b) in PECA.items()}
LAT_OK = re.compile(r"sem danos?|sem avarias?|\bok\b|original|preservad|integr[oa]|\bnormal\b"
                    r"|\bbom\b|\bboa\b|em bom estado")


def descartados(cls, confirmados=()):
    """-> {rotulo: trecho} dos sinais que o laudo descarta (e nao confirma)."""
    out = {}
    for c in cls:
        if RESSALVA.search(c):
            continue
        for rot, (rx, tipo, bl) in _PECA.items():
            if rot in out or rot in confirmados or not rx.search(c):
                continue
            if bl and bl.search(c):
                continue
            if rot != "Gravação de vidro não original" and GRAVACAO.search(c):
                continue
            if DANO_TUDO.search(re.sub(r"sem (danos?|avarias?|reparo|corros\w*|oxidac\w*|massa)"
                                       r"|nao apresenta \w+|ausencia de \w+|nada consta", "", c)):
                continue
            # o "ok" e lido so no VALOR: depois do primeiro ":" ou "?"; sem eles, a
            # clausula sem a peca. Senao "veiculo liga?" (rotulo sem valor) descartava
            # o motor pela palavra "liga" da propria pergunta (auditoria de 03/12)
            m = re.search(r"[:?]", c)
            val = c[m.end():] if m else rx.sub(" ", c)
            if tipo == "p":
                ok = OK_PROB.search(val) or OK_PROB.search(c[:m.start()] if m else "")
            else:
                ok = OK_POS.search(val) and not NAO.search(c)
            if ok:
                out[rot] = c[:160]
    return out


def lataria_ok(cls):
    """Pecas de lataria citadas como boas (para separar 'sem dano' de 'nao fala')."""
    pecas = set()
    for c in cls:
        if RESSALVA.search(c) or GRAVACAO.search(c):
            continue
        if re.search(LATARIA, c) and LAT_OK.search(c) and not re.search(DANO_LAT, c):
            m = re.search(LATARIA + r"[a-z ]{0,30}?(dianteir\w*|traseir\w*)?[a-z ]{0,12}?"
                          r"(direit\w*|esquerd\w*)?", c)
            pecas.add(re.sub(r"\s+", " ", m.group(0)) if m else c[:20])
    return len(pecas)


def ler(texto, confirmados=()):
    if len(texto.strip()) < 200:
        return {"d": {}, "lok": None}
    cls = clausulas(texto)
    return {"d": descartados(cls, confirmados), "lok": lataria_ok(cls)}


if __name__ == "__main__":
    import laudo_sinais
    sys.stdout.reconfigure(encoding="utf-8")
    t = open(sys.argv[1], encoding="utf-8", errors="replace").read()
    s = laudo_sinais.ler(t)
    r = ler(t, s["sinais"])
    print("lataria com dano:", s["lataria"], "| lataria ok:", r["lok"])
    for k, v in s["sinais"].items():
        print("  CONFIRMADO %-48s %s" % (k, v))
    for k, v in r["d"].items():
        print("  DESCARTADO %-48s %s" % (k, v))
