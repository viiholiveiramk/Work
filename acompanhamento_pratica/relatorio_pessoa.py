import sys
def block(rows, h):
    r = "".join("<tr><td></td><td></td><td></td><td></td></tr>" for _ in range(rows))
    return f'''<div class="blk" style="height:{h}">
<div class="top"><div>Nome: </div><div>Loja: </div></div>
<table><colgroup><col style="width:11%"><col style="width:33%"><col style="width:28%"><col style="width:28%"></colgroup>
<thead><tr><th>Data</th><th>O que foi conversado</th><th>Missão de campo (15 dias)</th><th>Resultado que trouxe</th></tr></thead>
<tbody>{r}</tbody></table></div>'''
def page(blocks):
    return f'''<!doctype html><html lang="pt-BR"><meta charset="utf-8"><style>
@page {{ size:A4; margin:0 }}
*{{box-sizing:border-box}} body{{margin:0;font-family:Arial,Helvetica,sans-serif;color:#133A83}}
.page{{width:210mm;height:297mm;padding:9mm 12mm;display:flex;flex-direction:column;gap:8px}}
header{{background:#EEEEEE;border-radius:8px;padding:6px 14px;display:flex;justify-content:space-between;align-items:center}}
header img{{height:30px}} .ttl{{font-family:Georgia,serif;font-size:21px;color:#EC6A0B}}
.lid{{font-size:12px;border-bottom:1px solid #9aa5b8;padding-bottom:2px}}
.blk{{display:flex;flex-direction:column;gap:6px;flex:1}}
.top{{display:flex;gap:16px;font-size:12px}} .top div{{flex:1;border-bottom:1px solid #9aa5b8;padding-bottom:2px}} .top div:last-child{{flex:.6}}
table{{width:100%;border-collapse:collapse;flex:1;table-layout:fixed}}
th{{background:#133A83;color:#fff;font-size:11.5px;padding:5px 6px;text-align:left;border:1px solid #133A83}}
td{{border:1px solid #9aa5b8}} tr:nth-child(even) td{{background:#F6F6F6}}
.sep{{border-top:1.5px dashed #9aa5b8}}
</style><body><section class="page">
<header><img src="logo.png" alt="Tintomax"><div class="ttl">Relatório de Acompanhamento</div></header>
<div class="lid">Líder: </div>{blocks}</section></body></html>'''
open("relatorio_1.html","w").write(page(block(6,"auto")))
open("relatorio_2.html","w").write(page(block(3,"auto") + '<div class="sep"></div>' + block(3,"auto")))
