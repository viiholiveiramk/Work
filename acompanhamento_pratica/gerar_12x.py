import sys
N = 12
cases = [
 dict(n=1, quem="Camila",
  hist="Você é responsável por uma loja. A Camila tem 19 anos e entrou há 2 meses, como apoio. Chega no horário e faz o que pedem. Esta semana, uma colega comentou com você que a Camila começou a faculdade de odontologia. Ela nunca falou isso com você. Na integração, quando você perguntou o que ela queria da Tintomax, ela respondeu: \"crescer\".",
  real=["Começou odontologia há 3 semanas. As aulas são à noite, 3 vezes por semana, e às vezes ela chega cansada.",
        "Sonha em ser dentista. Vê a Tintomax como o trabalho que paga a faculdade.",
        "Não contou porque tem medo de a empresa passar a tratá-la como alguém que vai sair e deixar de investir nela.",
        "Para ela, \"crescer\" é ganhar mais, para conseguir pagar a faculdade. Se houver flexibilidade de horário, ainda quer ficar."],
  resp="\"Tá tudo bem, tô aprendendo bastante.\""),
 dict(n=2, quem="Aline",
  hist="Você é responsável por uma loja. A Aline é apoio comercial há 2 anos, no mesmo cargo. Aprende qualquer coisa rápido, os clientes elogiam o atendimento dela, e os colegas novos sempre pedem ajuda a ela. Todos os dias ela faz as mesmas tarefas, sem reclamar e sem propor nada diferente. Na semana passada, um colega perguntou como ela se via daqui a um tempo, e ela respondeu: \"sinceramente, não sei\". Você tenta lembrar da última vez que sentaram para falar do futuro dela aqui, e não lembra.",
  real=["Nunca ninguém perguntou a ela o que quer. Ela acha que isso não é uma conversa que ela possa começar.",
        "Não conhece os caminhos de crescimento. Acha que, para crescer, precisa ter faculdade.",
        "Vê colegas mais novos subindo e pensa que \"não é a vez dela\".",
        "Gosta de ensinar e de atender, mas não sabe que isso poderia virar um caminho.",
        "Já pensou em ir para outra empresa, mas não quer sair sem ter conversado."],
  resp="\"Tá tranquilo, tô aqui fazendo o meu.\""),
 dict(n=3, quem="Isadora",
  hist="Você é responsável por uma loja. A Isadora é apoio nível 2 há 1 ano e meio. Há 6 semanas, vocês sentaram por uma hora, e ela disse que queria ser consultora. Definiram juntos duas metas: melhorar o atendimento ao pintor e fazer o curso de produtos. Ela anotou tudo e disse: \"pode deixar\". Na semana seguinte, você viu que ela não tinha começado o curso. Duas semanas depois, o relatório de atendimento mostrava o mesmo número de antes. Ela continua pontual e nunca reclamou. Quando você pergunta, ela responde: \"tô vendo\".",
  real=["As metas foram ideia do líder. Ela concordou para não discordar.",
        "O curso de produtos é à noite, e ela cuida do irmão menor nesse horário. Não conseguiu contar.",
        "Não sabe como melhorar o atendimento ao pintor, porque nunca viu alguém fazer. Tem vergonha de dizer.",
        "Ainda quer ser consultora, mas acha as metas grandes demais para quem não sabe por onde começar.",
        "\"Pode deixar\" é o jeito dela de evitar conflito."],
  resp="\"Tô vendo, essa semana eu começo.\""),
]
CSS = """
@page { size:A4; margin:0 }
*{box-sizing:border-box} body{margin:0;font-family:Arial,Helvetica,sans-serif;color:#133A83}
.page{width:210mm;height:297mm;padding:8mm 12mm;page-break-after:always;display:flex;flex-direction:column;gap:6px}
header{background:#EEEEEE;border-radius:8px;padding:5px 14px;display:flex;justify-content:space-between;align-items:center}
header img{height:28px} .ttl{font-family:Georgia,serif;font-size:19px;color:#EC6A0B} .trio{font-size:11px;color:#556}
.card{flex:1;border:2px solid #EC6A0B;border-radius:10px;padding:10px 14px;background:#fff}
.card.p{background:#EEEEEE;border:none}
.tag{font-size:10px;letter-spacing:.8px;text-transform:uppercase;color:#EC6A0B;font-weight:bold;margin-bottom:4px}
.story{margin:0;font-size:14.5px;line-height:1.55}
ul{margin:3px 0 0;padding-left:18px;font-size:12.5px;line-height:1.4} li{margin-bottom:3px}
h3{margin:6px 0 0;font-size:12.5px;color:#EC6A0B}
.q{margin-top:14px;padding-top:8px;border-top:1px dashed #9aa5b8;font-size:13px}
.ck{display:flex;gap:30px;margin-top:6px;font-size:14px}
.cut{text-align:center;font-size:9px;color:#889;border-top:1.5px dashed #9aa5b8;padding-top:2px}
"""
def build(kind):
    pages = ""
    for t in range(1, N+1):
        cards = ""
        for c in cases:
            if kind == "lider":
                body = f'<div class="tag">Rodada {c["n"]} · Situação</div><p class="story">{c["hist"]}</p><div class="q"><b>Qual parte do CVV você está exercitando nessa situação?</b><div class="ck"><span>☐ Clareza</span><span>☐ Visão</span><span>☐ Vontade</span></div></div>'
            else:
                li = "".join(f"<li>{x}</li>" for x in c["real"])
                body = (f'<div class="tag">Rodada {c["n"]} · Você é: {c["quem"]}</div>'
                        f'<h3>O que está acontecendo de verdade (só conte se perguntarem bem)</h3><ul>{li}</ul>'
                        f'<h3>Como atuar</h3><ul><li>Responda só o que for perguntado. Pergunta fechada: resposta curta. Pergunta aberta e curiosa: vá abrindo, camada por camada.</li>'
                        f'<li>Se perguntarem como você está, diga: {c["resp"]}</li></ul>')
            cards += f'<div class="card {"p" if kind!="lider" else ""}">{body}</div><div class="cut">✂</div>'
        cards = cards.rsplit('<div class="cut">✂</div>',1)[0]
        title = "Situações do role play" if kind=="lider" else "Só para quem recebe · não mostrar ao líder"
        pages += f'<section class="page"><header><img src="logo.png" alt="Tintomax"><div class="ttl">{title}</div><div class="trio">Trio {t}</div></header>{cards}</section>'
    return f'<!doctype html><html lang="pt-BR"><meta charset="utf-8"><style>{CSS}</style><body>{pages}</body></html>'
open("cases_12x.html","w").write(build("lider"))
open("receber_12x.html","w").write(build("pessoa"))
