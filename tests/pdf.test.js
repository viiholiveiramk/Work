// Testes do gerador de PDF do navegador (app-acompanhamento/Pdf.js). Dados inventados.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const P = require('../app-acompanhamento/Pdf.js');

let ok = 0;
function t(nome, fn) { fn(); ok++; console.log('ok -', nome); }

// JPEG minusculo valido (16x12), gerado por um programa de imagem
const JPEG = Buffer.from(process.env.JPEG_B64 || fs.readFileSync(path.join(__dirname, 'mini.jpg.b64'), 'utf8'), 'base64');
const foto = { bytes: new Uint8Array(JPEG), w: 16, h: 12 };
const longo = 'Conversamos sobre crescimento, ação, coração, não, é, ü, “aspas”, travessão – e reticências… (parênteses) e barra \\ invertida. '.repeat(40);
const base = (blocos) => ({ titulo: 'Relatório de Acompanhamento', pessoa: { nome: 'Ana Apoio Teste', lojas: 'Loja 07', cargo: 'APOIO' }, lider: 'Lia Teste', geradoEm: '03/12/2026', logo: foto, kpis: [['1', 'a'], ['2', 'b'], ['3', 'c']], blocos });

// confere a estrutura do PDF: cabecalho, fim, tabela de enderecos (xref) apontando para cada objeto
function confere(bytes) {
  const txt = Buffer.from(bytes).toString('latin1');
  assert.ok(txt.startsWith('%PDF-1.4') && txt.trimEnd().endsWith('%%EOF'));
  const start = Number(/startxref\n(\d+)\n%%EOF/.exec(txt)[1]);
  assert.equal(txt.slice(start, start + 4), 'xref');
  const n = Number(/xref\n0 (\d+)\n/.exec(txt.slice(start))[1]);
  const linhas = txt.slice(start).split('\n').slice(2, 2 + n);
  linhas.slice(1).forEach((l, i) => {
    const off = Number(l.slice(0, 10));
    assert.ok(txt.slice(off).startsWith((i + 1) + ' 0 obj'), 'objeto ' + (i + 1) + ' fora do lugar');
  });
  return { paginas: Number(/\/Count (\d+)/.exec(txt)[1]), txt };
}

t('PDF simples e valido, com 1 pagina', () => {
  const r = confere(P.montar(base([{ numero: 1, data: '10/11/2026', conversado: 'Conversa curta.', missao: 'Fazer o curso.' }])));
  assert.equal(r.paginas, 1);
});

t('texto longo, acentos e fotos: quebra em varias paginas e continua valido', () => {
  const b = { numero: 1, data: '10/11/2026', intencao: 'Mudar uma coisa', conversado: longo, resumo: longo, fotos: [foto, foto, foto], missao: longo, resultado: 'Fez.' };
  const r = confere(P.montar(base([b, Object.assign({}, b, { numero: 2 })])));
  assert.ok(r.paginas >= 3, 'paginas: ' + r.paginas);
  assert.ok(r.txt.includes('/Filter /DCTDecode'));
});

t('acentos viram bytes WinAnsi e parenteses/barra sao protegidos', () => {
  assert.deepEqual(P.codifica('ação'), [97, 231, 227, 111]);
  assert.deepEqual(P.codifica('(a)\\'), [92, 40, 97, 92, 41, 92, 92]);
  assert.deepEqual(P.codifica('“a” – …'), [0x93, 97, 0x94, 32, 0x96, 32, 0x85]);
  assert.deepEqual(P.codifica('😀'), [63, 63]); // emoji nao existe na fonte: vira "?"
});

t('largura do texto: acentuada = letra base; palavra gigante nao estoura a pagina', () => {
  assert.equal(P.largura('é', 10), P.largura('e', 10));
  const r = confere(P.montar(base([{ numero: 1, data: 'x', conversado: 'a'.repeat(400), missao: 'b' }])));
  assert.ok(r.paginas >= 1);
});

t('sem logo, sem foto e sem texto de missao: ainda gera', () => {
  const d = base([{ numero: 1, data: '10/11/2026', conversado: '', missao: '' }]); d.logo = null; d.kpis = [];
  confere(P.montar(d));
});

t('base64 de ida e volta', () => {
  const b = P.montar(base([{ numero: 1, data: 'x', conversado: 'y', missao: 'z' }]));
  assert.deepEqual(Buffer.from(P.paraBase64(b), 'base64'), Buffer.from(b));
  assert.deepEqual(Array.from(P.deDataUri('data:image/jpeg;base64,' + P.paraBase64(new Uint8Array([1, 2, 3])))), [1, 2, 3]);
});

console.log('\n' + ok + ' testes ok');
