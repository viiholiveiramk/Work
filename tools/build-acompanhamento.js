// Junta o app de acompanhamentos em UM arquivo para colar no Google Apps Script: node tools/build-acompanhamento.js
const fs = require('fs');
const dir = __dirname + '/../app-acompanhamento/';
const logo = 'data:image/png;base64,' + fs.readFileSync(dir + 'logo.png').toString('base64');
const pdfjs = fs.readFileSync(dir + 'Pdf.js', 'utf8');
const index = fs.readFileSync(dir + 'Index.html', 'utf8').split('__LOGO__').join(logo).split('/*__PDFJS__*/').join(pdfjs);
const partes = [
  '// Acompanhamentos Tintomax - arquivo gerado por tools/build-acompanhamento.js (nao editar aqui)\n',
  '// ===== Logo =====\nvar LOGO_B64 = ' + JSON.stringify(logo) + ';\n',
  '// ===== Index.html (o site) =====\nvar INDEX_HTML = ' + JSON.stringify(index) + ';\n',
  '// ===== Logica.gs =====\n' + fs.readFileSync(dir + 'Logica.gs', 'utf8'),
  '// ===== Codigo.gs =====\n' + fs.readFileSync(dir + 'Codigo.gs', 'utf8'),
];
fs.mkdirSync(dir + 'dist', { recursive: true });
fs.writeFileSync(dir + 'dist/Acompanhamentos.gs', partes.join('\n'));
console.log('app-acompanhamento/dist/Acompanhamentos.gs gerado,', partes.join('\n').split('\n').length, 'linhas');
