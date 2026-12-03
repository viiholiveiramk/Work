# Documento simples e editavel (Word / Google Docs) para registrar UM acompanhamento. Uso: python3 gerar_documento.py saida.docx
import sys
from docx import Document
from docx.shared import Pt, Inches, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_ROW_HEIGHT_RULE, WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

AZUL, LARANJA, CINZA = RGBColor(0x13, 0x3A, 0x83), RGBColor(0xEC, 0x6A, 0x0B), 'EEEEEE'

def sombra(cell, hexcor):
    tcPr = cell._tc.get_or_add_tcPr(); shd = OxmlElement('w:shd')
    shd.set(qn('w:val'), 'clear'); shd.set(qn('w:color'), 'auto'); shd.set(qn('w:fill'), hexcor); tcPr.append(shd)

def bordas(table, cor='9AA5B8', tam='6'):
    tblPr = table._tbl.tblPr; b = OxmlElement('w:tblBorders')
    for lado in ('top', 'left', 'bottom', 'right', 'insideH', 'insideV'):
        e = OxmlElement('w:' + lado); e.set(qn('w:val'), 'single'); e.set(qn('w:sz'), tam); e.set(qn('w:color'), cor); b.append(e)
    tblPr.append(b)

def sem_bordas(table):
    tblPr = table._tbl.tblPr; b = OxmlElement('w:tblBorders')
    for lado in ('top', 'left', 'bottom', 'right', 'insideH', 'insideV'):
        e = OxmlElement('w:' + lado); e.set(qn('w:val'), 'nil'); b.append(e)
    tblPr.append(b)

def margens_celula(cell, topo=60, lados=100):
    tcPr = cell._tc.get_or_add_tcPr(); m = OxmlElement('w:tcMar')
    for lado, v in (('top', topo), ('left', lados), ('bottom', topo), ('right', lados)):
        e = OxmlElement('w:' + lado); e.set(qn('w:w'), str(v)); e.set(qn('w:type'), 'dxa'); m.append(e)
    tcPr.append(m)

def texto(cell, txt, tam=9, negrito=False, cor=AZUL, fonte='Arial', alinha=None, caixa_alta=False):
    p = cell.paragraphs[0]; p.paragraph_format.space_after = Pt(0); p.paragraph_format.space_before = Pt(0)
    if alinha: p.alignment = alinha
    r = p.add_run(txt.upper() if caixa_alta else txt); r.font.size = Pt(tam); r.bold = negrito; r.font.color.rgb = cor; r.font.name = fonte
    r._element.rPr.rFonts.set(qn('w:eastAsia'), fonte)
    return p

def larguras(table, ws):
    tblPr = table._tbl.tblPr; lay = OxmlElement('w:tblLayout'); lay.set(qn('w:type'), 'fixed'); tblPr.append(lay)
    for col, w in zip(table.columns, ws): col.width = Inches(w)
    for row in table.rows:
        for c, w in zip(row.cells, ws): c.width = Inches(w)

def altura(row, polegadas):
    row.height = Inches(polegadas); row.height_rule = WD_ROW_HEIGHT_RULE.AT_LEAST

doc = Document()
sec = doc.sections[0]
sec.page_width, sec.page_height = Inches(8.27), Inches(11.69)
sec.left_margin = sec.right_margin = Inches(0.65); sec.top_margin = Inches(0.5); sec.bottom_margin = Inches(0.5)
LARG = 8.27 - 1.3
st = doc.styles['Normal']; st.font.name = 'Arial'; st.font.size = Pt(10)

# cabecalho: logo + titulo
t = doc.add_table(rows=1, cols=2); t.alignment = WD_TABLE_ALIGNMENT.CENTER; sem_bordas(t)
t.autofit = False
for c, w in zip(t.rows[0].cells, (2.2, LARG - 2.2)):
    c.width = Inches(w); sombra(c, CINZA); margens_celula(c, 80, 140)
p = t.rows[0].cells[0].paragraphs[0]; p.add_run().add_picture('logo.png', height=Inches(0.42))
texto(t.rows[0].cells[1], 'Relatório de Acompanhamento', 17, False, LARANJA, 'Georgia', WD_ALIGN_PARAGRAPH.RIGHT)
t.rows[0].cells[1].vertical_alignment = 1
larguras(t, (2.2, LARG - 2.2))
doc.add_paragraph().paragraph_format.space_after = Pt(0)

# identificacao: nome, loja, data, lider
t = doc.add_table(rows=2, cols=4); bordas(t); t.autofit = False
for i, (rot, w) in enumerate((('Nome', 2.6), ('Loja', 1.3), ('Data', 1.1), ('Líder', LARG - 5.0))):
    c = t.rows[0].cells[i]; c.width = Inches(w); sombra(c, CINZA); margens_celula(c)
    texto(c, rot, 8, True, LARANJA, caixa_alta=True)
    v = t.rows[1].cells[i]; v.width = Inches(w); margens_celula(c); margens_celula(v, 90)
larguras(t, (2.6, 1.3, 1.1, LARG - 5.0))
altura(t.rows[1], 0.38)

def caixa(rotulo, dica, alto):
    doc.add_paragraph().paragraph_format.space_after = Pt(0)
    tb = doc.add_table(rows=2, cols=1); bordas(tb); tb.autofit = False
    a, b = tb.rows[0].cells[0], tb.rows[1].cells[0]
    a.width = b.width = Inches(LARG); sombra(a, CINZA); margens_celula(a); margens_celula(b, 90, 120)
    p = texto(a, rotulo, 8, True, LARANJA, caixa_alta=True)
    if dica:
        r = p.add_run('   ' + dica); r.font.size = Pt(8); r.font.color.rgb = RGBColor(0x66, 0x70, 0x85); r.font.name = 'Arial'
    larguras(tb, (LARG,))
    altura(tb.rows[1], alto)

caixa('Resultado da missão anterior', 'o que a pessoa trouxe desde o último acompanhamento', 0.85)
caixa('Intenção', 'o que eu quero que mude depois dessa conversa?', 0.6)
caixa('O que foi conversado', None, 2.1)
caixa('Missão de campo', 'o que a pessoa vai fazer nos próximos 15 dias', 1.2)
caixa('Anotações ou foto', 'se escreveu à mão, cole aqui a foto', 1.5)

doc.add_paragraph().paragraph_format.space_after = Pt(0)
p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run('Um documento por acompanhamento. No próximo, traga o resultado da missão.'); r.font.size = Pt(8); r.font.color.rgb = RGBColor(0x66, 0x70, 0x85)
doc.save(sys.argv[1])
print('ok', sys.argv[1])
