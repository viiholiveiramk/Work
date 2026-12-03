// Gerador de PDF minimo (sem bibliotecas, sem internet): texto com acentos, faixas coloridas e fotos JPEG.
// Roda no navegador e no Node (testes). Fontes padrao do PDF (Helvetica, Times): nada para baixar.
var PDFX = (function () {
  var PW = 595.28, PH = 841.89, M = 40, CW = PW - 2 * M;

  // Larguras da Helvetica (por mil) para os caracteres 32..126
  var HW = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556,
    278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611,
    722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
    556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
  var ESPECIAIS = { 0x201C: 0x93, 0x201D: 0x94, 0x2018: 0x91, 0x2019: 0x92, 0x2013: 0x96, 0x2014: 0x97, 0x2022: 0x95, 0x2026: 0x85, 0x20AC: 0x80 };

  function larguraChar(ch) {
    var c = ch.charCodeAt(0);
    if (c >= 32 && c <= 126) return HW[c - 32];
    if (ESPECIAIS[c]) return c === 0x2022 ? 350 : (c === 0x2026 ? 1000 : 556);
    var base = ch.normalize ? ch.normalize('NFD').charAt(0) : ch;
    var b = base.charCodeAt(0);
    return (b >= 32 && b <= 126) ? HW[b - 32] : 556;
  }
  function largura(txt, tam, negrito) {
    var w = 0;
    for (var i = 0; i < txt.length; i++) w += larguraChar(txt.charAt(i));
    return w * tam / 1000 * (negrito ? 1.07 : 1);
  }

  // texto -> bytes WinAnsi (acentos do portugues cabem em Latin-1)
  function codifica(txt) {
    var out = [];
    for (var i = 0; i < txt.length; i++) {
      var c = txt.charCodeAt(i), b;
      if (ESPECIAIS[c]) b = ESPECIAIS[c];
      else if (c === 9 || c === 10 || c === 13) b = 32;
      else if (c < 256) b = c;
      else b = 63;
      if (b === 40 || b === 41 || b === 92) out.push(92);
      out.push(b);
    }
    return out;
  }
  function ascii(s) { var a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i) & 255; return a; }
  function junta(partes) {
    var n = 0; partes.forEach(function (p) { n += p.length; });
    var r = new Uint8Array(n), o = 0;
    partes.forEach(function (p) { r.set(p, o); o += p.length; });
    return r;
  }
  function num(n) { return (Math.round(n * 100) / 100).toString(); }
  function cor(hex) { return [parseInt(hex.substr(1, 2), 16) / 255, parseInt(hex.substr(3, 2), 16) / 255, parseInt(hex.substr(5, 2), 16) / 255].map(num).join(' '); }

  var AZUL = '#133A83', LARANJA = '#EC6A0B', CINZA = '#EEEEEE', BRANCO = '#FFFFFF', TEXTO = '#1c2a4a', SUAVE = '#667085';
  var FONTES = { n: 'F1', b: 'F2', s: 'F3' };

  function Doc() { this.paginas = []; this.imagens = []; this.nova(); }
  Doc.prototype.nova = function () { this.pg = { ops: [], imgs: [] }; this.paginas.push(this.pg); this.y = PH - M; };
  Doc.prototype.garante = function (h) { if (this.y - h < M) this.nova(); };
  Doc.prototype.retangulo = function (x, y, w, h, hex) { this.pg.ops.push(ascii(cor(hex) + ' rg ' + num(x) + ' ' + num(y) + ' ' + num(w) + ' ' + num(h) + ' re f\n')); };
  Doc.prototype.texto = function (x, y, txt, fonte, tam, hex) {
    this.pg.ops.push(junta([ascii('BT ' + cor(hex) + ' rg /' + FONTES[fonte] + ' ' + num(tam) + ' Tf ' + num(x) + ' ' + num(y) + ' Td ('), Uint8Array.from(codifica(txt)), ascii(') Tj ET\n')]));
  };
  Doc.prototype.quebra = function (txt, tam, negrito, larguraMax) {
    var linhas = [];
    String(txt).split(/\r?\n/).forEach(function (par) {
      var atual = '';
      par.split(/\s+/).forEach(function (pal) {
        if (!pal) return;
        while (largura(pal, tam, negrito) > larguraMax) { // palavra gigante: corta
          var k = pal.length;
          while (k > 1 && largura(pal.slice(0, k), tam, negrito) > larguraMax) k--;
          if (atual) { linhas.push(atual); atual = ''; }
          linhas.push(pal.slice(0, k)); pal = pal.slice(k);
        }
        var tenta = atual ? atual + ' ' + pal : pal;
        if (largura(tenta, tam, negrito) > larguraMax && atual) { linhas.push(atual); atual = pal; } else atual = tenta;
      });
      linhas.push(atual);
    });
    return linhas;
  };
  Doc.prototype.paragrafo = function (txt, opc) {
    opc = opc || {};
    var tam = opc.tam || 11, fonte = opc.fonte || 'n', hex = opc.cor || TEXTO, lh = tam * 1.4;
    var linhas = this.quebra(txt, tam, fonte === 'b', CW - (opc.recuo || 0));
    for (var i = 0; i < linhas.length; i++) {
      this.garante(lh);
      this.y -= lh;
      this.texto(M + (opc.recuo || 0), this.y + lh * 0.25, linhas[i], fonte, tam, hex);
    }
  };
  Doc.prototype.espaco = function (h) { this.y -= h; };
  Doc.prototype.rotulo = function (txt) { this.garante(26); this.espaco(6); this.paragrafo(txt.toUpperCase(), { tam: 8, fonte: 'b', cor: LARANJA }); };
  Doc.prototype.faixa = function (esq, dir) {
    this.garante(40); this.espaco(10);
    this.retangulo(M, this.y - 20, CW, 20, LARANJA);
    this.texto(M + 8, this.y - 14, esq, 'b', 11, BRANCO);
    this.texto(PW - M - 8 - largura(dir, 11, true), this.y - 14, dir, 'b', 11, BRANCO);
    this.y -= 22;
  };
  // img: { bytes: Uint8Array (JPEG), w, h }
  Doc.prototype.imagem = function (img, x, y, w, h) {
    var idx = this.imagens.indexOf(img);
    if (idx < 0) { this.imagens.push(img); idx = this.imagens.length - 1; }
    if (this.pg.imgs.indexOf(idx) < 0) this.pg.imgs.push(idx);
    this.pg.ops.push(ascii('q ' + num(w) + ' 0 0 ' + num(h) + ' ' + num(x) + ' ' + num(y) + ' cm /Im' + (idx + 1) + ' Do Q\n'));
  };
  Doc.prototype.foto = function (img) {
    var maxH = PH - 2 * M - 30, w = Math.min(CW, img.w), h = w * img.h / img.w;
    if (h > maxH) { h = maxH; w = h * img.w / img.h; }
    this.garante(h + 8);
    this.imagem(img, M, this.y - h - 4, w, h);
    this.y -= h + 10;
  };

  Doc.prototype.cabecalho = function (logo, titulo) {
    this.retangulo(M, this.y - 40, CW, 40, CINZA);
    if (logo) { var h = 28, w = h * logo.w / logo.h; this.imagem(logo, M + 8, this.y - 34, w, h); }
    else this.texto(M + 10, this.y - 26, 'TINTOMAX', 'b', 14, AZUL);
    this.texto(PW - M - 10 - largura(titulo, 17, false) * 0.92, this.y - 27, titulo, 's', 17, LARANJA);
    this.y -= 46;
  };
  Doc.prototype.kpis = function (itens) {
    var n = itens.length, gap = 8, w = (CW - gap * (n - 1)) / n;
    this.garante(52);
    for (var i = 0; i < n; i++) {
      var x = M + i * (w + gap);
      this.retangulo(x, this.y - 44, w, 44, CINZA);
      var v = String(itens[i][0]), t = 15;
      while (largura(v, t, true) > w - 10 && t > 7) t--;
      this.texto(x + (w - largura(v, t, true)) / 2, this.y - 22, v, 'b', t, AZUL);
      var r = String(itens[i][1]);
      this.texto(x + (w - largura(r, 8, false)) / 2, this.y - 37, r, 'n', 8, SUAVE);
    }
    this.y -= 52;
  };

  Doc.prototype.bytes = function () {
    var objs = [], self = this;
    var add = function (partes) { objs.push(junta(partes)); return objs.length; }; // devolve o numero do objeto
    var nImgs0;
    // 1 catalogo, 2 paginas, 3-5 fontes (reservados)
    objs.push(null); objs.push(null);
    var f1 = add([ascii('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>')]);
    var f2 = add([ascii('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>')]);
    var f3 = add([ascii('<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman /Encoding /WinAnsiEncoding >>')]);
    var imgIds = this.imagens.map(function (im) {
      return add([ascii('<< /Type /XObject /Subtype /Image /Width ' + im.w + ' /Height ' + im.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + im.bytes.length + ' >>\nstream\n'), im.bytes, ascii('\nendstream')]);
    });
    var pageIds = [];
    this.paginas.forEach(function (p) {
      var conteudo = junta(p.ops);
      var cid = add([ascii('<< /Length ' + conteudo.length + ' >>\nstream\n'), conteudo, ascii('\nendstream')]);
      var xo = p.imgs.map(function (i) { return '/Im' + (i + 1) + ' ' + imgIds[i] + ' 0 R'; }).join(' ');
      var pid = add([ascii('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + PW + ' ' + PH + '] /Contents ' + cid + ' 0 R /Resources << /Font << /F1 ' + f1 + ' 0 R /F2 ' + f2 + ' 0 R /F3 ' + f3 + ' 0 R >> /XObject << ' + xo + ' >> >> >>')]);
      pageIds.push(pid);
    });
    objs[0] = ascii('<< /Type /Catalog /Pages 2 0 R >>');
    objs[1] = ascii('<< /Type /Pages /Kids [' + pageIds.map(function (i) { return i + ' 0 R'; }).join(' ') + '] /Count ' + pageIds.length + ' >>');
    var partes = [ascii('%PDF-1.4\n'), Uint8Array.from([37, 226, 227, 207, 211, 10])], pos = partes[0].length + partes[1].length, offs = [];
    objs.forEach(function (o, i) {
      offs.push(pos);
      var cab = ascii((i + 1) + ' 0 obj\n'), fim = ascii('\nendobj\n');
      partes.push(cab, o, fim); pos += cab.length + o.length + fim.length;
    });
    var xref = 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n';
    offs.forEach(function (o) { xref += ('0000000000' + o).slice(-10) + ' 00000 n \n'; });
    xref += 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + pos + '\n%%EOF\n';
    partes.push(ascii(xref));
    return junta(partes);
  };

  function paraBase64(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i += 8192) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
    return (typeof btoa === 'function') ? btoa(s) : Buffer.from(s, 'binary').toString('base64');
  }
  function deDataUri(uri) { // "data:image/jpeg;base64,...." -> bytes
    var b64 = String(uri).split(',')[1] || '', bin = (typeof atob === 'function') ? atob(b64) : Buffer.from(b64, 'base64').toString('binary');
    var a = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a;
  }

  // Monta o PDF de um ou mais acompanhamentos.
  // d = { titulo, pessoa: {nome, lojas, cargo}, lider, kpis: [[valor, rotulo]...], geradoEm, logo: {bytes,w,h}|null,
  //       blocos: [{ numero, data, intencao, anteriorMissao, anteriorData, resultadoAnterior, conversado, resumo, fotos: [{bytes,w,h}], missao, resultado }] }
  function montar(d) {
    var doc = new Doc();
    doc.cabecalho(d.logo, d.titulo || 'Relatório de Acompanhamento');
    doc.espaco(6);
    var ident = 'Nome: ' + d.pessoa.nome + '    Local: ' + (d.pessoa.lojas || '-') + (d.pessoa.cargo ? '    Cargo: ' + d.pessoa.cargo : '') + '    Líder: ' + d.lider;
    doc.paragrafo(ident, { tam: 10, fonte: 'b', cor: AZUL });
    doc.espaco(6);
    if (d.kpis && d.kpis.length) doc.kpis(d.kpis);
    d.blocos.forEach(function (b) {
      doc.faixa('Acompanhamento ' + b.numero, b.data);
      if (b.intencao) { doc.rotulo('O que eu queria que mudasse'); doc.paragrafo(b.intencao); }
      if (b.anteriorMissao) { doc.rotulo('Missão combinada em ' + (b.anteriorData || 'último acompanhamento')); doc.paragrafo(b.anteriorMissao); }
      if (b.resultadoAnterior) { doc.rotulo('Resultado dessa missão'); doc.paragrafo(b.resultadoAnterior); }
      if (b.conversado) { doc.rotulo('O que foi conversado'); doc.paragrafo(b.conversado); }
      if (b.resumo) { doc.rotulo('Resumo da gravação'); doc.paragrafo(b.resumo); }
      if (b.fotos && b.fotos.length) { doc.rotulo('Anotações do acompanhamento (foto)'); b.fotos.forEach(function (f) { doc.foto(f); }); }
      if (b.missao) { doc.rotulo('Missão de campo (15 dias)'); doc.paragrafo(b.missao); }
      doc.rotulo('Resultado que a pessoa trouxe');
      doc.paragrafo(b.resultado || 'Aguardando o próximo acompanhamento.', { cor: b.resultado ? TEXTO : SUAVE });
      doc.espaco(4);
    });
    doc.garante(20); doc.espaco(8);
    doc.paragrafo('Gerado em ' + (d.geradoEm || ''), { tam: 8, cor: SUAVE });
    return doc.bytes();
  }

  return { montar: montar, paraBase64: paraBase64, deDataUri: deDataUri, largura: largura, codifica: codifica };
})();
if (typeof module !== 'undefined') module.exports = PDFX;
