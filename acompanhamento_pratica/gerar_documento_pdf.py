# PDF simples e PREENCHIVEL (campos de formulario) para registrar UM acompanhamento. Uso: python3 gerar_documento_pdf.py saida.pdf
import sys
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor, white
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
import os

AZUL, LARANJA, CINZA, SUAVE, BORDA = HexColor('#133A83'), HexColor('#EC6A0B'), HexColor('#EEEEEE'), HexColor('#667085'), HexColor('#9AA5B8')
W, H = A4; M = 36
c = canvas.Canvas(sys.argv[1], pagesize=A4)
c.setTitle('Relatório de Acompanhamento'); c.setAuthor('Tintomax')

# cabecalho
c.setFillColor(CINZA); c.rect(M, H - M - 44, W - 2 * M, 44, stroke=0, fill=1)
c.drawImage('logo.png', M + 10, H - M - 38, height=32, width=32 * 440 / 150, mask=None)
c.setFillColor(LARANJA); c.setFont('Times-Roman', 19); c.drawRightString(W - M - 12, H - M - 29, 'Relatório de Acompanhamento')
y = H - M - 44 - 14

def rotulo(x, y, w, txt, dica=None):
    c.setFillColor(CINZA); c.rect(x, y - 17, w, 17, stroke=0, fill=1)
    c.setFillColor(LARANJA); c.setFont('Helvetica-Bold', 7.5); c.drawString(x + 6, y - 12, txt.upper())
    if dica:
        c.setFillColor(SUAVE); c.setFont('Helvetica', 7.5); c.drawString(x + 12 + c.stringWidth(txt.upper(), 'Helvetica-Bold', 7.5), y - 12, dica)

def campo(nome, x, ytopo, w, h, multilinha=True, tam=11):
    c.acroForm.textfield(name=nome, x=x, y=ytopo - h, width=w, height=h, borderStyle='solid', borderColor=BORDA, fillColor=white,
                         textColor=AZUL, forceBorder=True, fontName='Helvetica', fontSize=tam, borderWidth=0.75,
                         fieldFlags='multiline' if multilinha else '')

# identificacao: nome, loja, data, lider
larg = [W - 2 * M - 120 - 70 - 150, 120, 70, 150]; x = M
for rot, nome, w in (('Nome', 'nome', larg[0]), ('Loja', 'loja', larg[1]), ('Data', 'data', larg[2]), ('Líder', 'lider', larg[3])):
    rotulo(x, y, w, rot); campo(nome, x, y - 17, w, 26, multilinha=False); x += w
y -= 17 + 26 + 14

def caixa(nome, rot, dica, alto):
    global y
    rotulo(M, y, W - 2 * M, rot, dica); campo(nome, M, y - 17, W - 2 * M, alto); y -= 17 + alto + 14

caixa('resultado_anterior', 'Resultado da missão anterior', 'o que a pessoa trouxe desde o último acompanhamento', 92)
caixa('intencao', 'Intenção', 'o que eu quero que mude depois dessa conversa?', 62)
# o resto da folha: conversado (maior) e missao
resto = y - M - 17 * 2 - 14 * 2 - 14
conv = resto * 0.62; miss = resto - conv
caixa('conversado', 'O que foi conversado', None, conv)
caixa('missao', 'Missão de campo', 'o que a pessoa vai fazer nos próximos 15 dias', miss)

c.setFillColor(SUAVE); c.setFont('Helvetica', 7.5)
c.drawCentredString(W / 2, M - 14, 'Um documento por acompanhamento. No próximo, traga o resultado da missão.')
c.showPage(); c.save()
print('ok', sys.argv[1])
