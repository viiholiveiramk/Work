import sys
N = 12
cases = [
 dict(n=1, quem="Nathan",
  hist="Você é responsável por uma loja. O Nathan é apoio nível 1 há 11 meses. Há 3 meses, ele te disse que queria ser consultor, e você respondeu: \"vou olhar isso\". Desde então, vocês não voltaram ao assunto. Ele abre a loja todo dia sem ninguém pedir. Esta semana, atendeu um pintor sozinho e fechou a venda, mas errou o rendimento da tinta, e o cliente voltou para reclamar. Um consultor comentou com você que o Nathan \"se acha pronto\". Outro colega contou que ele pergunta, quase toda semana, quando vai ser promovido.",
  real=["Ninguém nunca mostrou a ele o caminho de nível, e ele nunca fez uma autoavaliação.",
        "Soube, pelos colegas, que um consultor vai sair e a vaga vai abrir. Quer essa vaga.",
        "Errou o rendimento porque nunca aprendeu a calcular. Não perguntou a ninguém por medo de parecer despreparado.",
        "Pergunta aos colegas, e não ao responsável, porque acha que o responsável já decidiu que ele não está pronto."],
  resp="\"Tô bem, tô só focado no trabalho.\""),
 dict(n=2, quem="Larissa",
  hist="Você é responsável por uma loja. A Larissa é apoio há 8 meses e, toda semana, repete que não tem tempo. Nas últimas semanas, ficou 3 vezes até 40 minutos depois do horário e entregou o relatório de ruptura atrasado 2 vezes. Ela faz a conferência, ajuda no balcão e faz a limpeza do estoque. Você nunca a viu pedir ajuda a ninguém. Um colega disse que ela \"não deixa ninguém ajudar\". No mês passado, na reunião da equipe, você a elogiou na frente de todos pelo capricho.",
  real=["Acha que pedir ajuda é parecer incapaz.",
        "Ninguém definiu o que é prioridade, então ela tenta fazer tudo igual e tudo ao mesmo tempo.",
        "Quer mostrar que dá conta para subir ao nível 1. O elogio na reunião a fez sentir que está no caminho certo, e por isso não quer errar.",
        "Está cansada, mas não vai dizer isso de primeira."],
  resp="\"Tá tudo bem, é só a correria do mês.\""),
 dict(n=3, quem="Gabriel",
  hist="Você é responsável por uma loja onde o Gabriel, de 16 anos, entrou há 6 semanas. Os 3 primeiros dias da integração aconteceram. Os dias 4, 5 e 6 ficaram para depois porque a loja estava cheia, e até hoje não aconteceram. A apresentação dele ao gestor também não aconteceu. Ele chega no horário, atende bem quando é chamado e, quando não tem cliente, fica no celular. Na semana passada, um colega ouviu o Gabriel perguntar: \"é sempre assim?\".",
  real=["\"É sempre assim?\" era sobre a loja cheia e sobre ninguém conversar com ele. Esperava mais treinamento.",
        "Não sabe o que esperam dele nem como crescer na Tintomax. Ninguém contou.",
        "Fica no celular porque ninguém disse o que fazer quando não tem cliente.",
        "Já pensou em procurar outro lugar, mas ainda prefere ficar se alguém falar com ele."],
  resp="\"Tá tranquilo, tô me adaptando.\""),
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
.cut{text-align:center;font-size:9px;color:#889;border-top:1.5px dashed #9aa5b8;padding-top:2px}
"""
def build(kind):
    pages = ""
    for t in range(1, N+1):
        cards = ""
        for c in cases:
            if kind == "lider":
                body = f'<div class="tag">Rodada {c["n"]} · Situação</div><p class="story">{c["hist"]}</p>'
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
