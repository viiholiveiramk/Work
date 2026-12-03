// Google falso (em memoria) para testar o app de acompanhamentos sem o Google. Dados INVENTADOS.
const vm = require('node:vm');
const fs = require('node:fs');

function criarPlanilha() {
  const abas = {};
  const mk = (nome) => {
    const sh = { nome, linhas: [], frozen: 0 };
    sh.getLastRow = () => sh.linhas.length;
    sh.appendRow = (r) => { sh.linhas.push(r.slice()); };
    sh.setFrozenRows = () => {};
    sh.getDataRange = () => ({ getValues: () => sh.linhas.map((r) => r.slice()) });
    sh.getRange = (a, b) => ({
      setValue: (v) => { while (sh.linhas.length < a) sh.linhas.push([]); sh.linhas[a - 1][b - 1] = v; },
      setNumberFormat: () => {},
    });
    return sh;
  };
  const ss = {
    getId: () => 'planilha-teste',
    getUrl: () => 'https://docs.google.com/spreadsheets/d/planilha-teste',
    getSheetByName: (n) => abas[n] || null,
    insertSheet: (n) => (abas[n] = mk(n)),
    abas,
  };
  return ss;
}

function carregarApp(arquivos, opcoes) {
  const ss = criarPlanilha();
  const props = {};
  const ctx = {
    console,
    SpreadsheetApp: { getActiveSpreadsheet: () => (opcoes && opcoes.independente ? null : ss), openById: () => ss, create: () => ss, getUi: () => ({ createMenu: () => ({ addItem() { return this; }, addToUi() {} }) }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Utilities: { base64Encode: (b) => Buffer.from(b).toString('base64') },
    HtmlService: {
      XFrameOptionsMode: { ALLOWALL: 'ALLOWALL' },
      createHtmlOutput: (html) => ({ html, getBlob: () => ({ getAs: () => ({ getBytes: () => Buffer.from('%PDF-FALSO ' + html.length) }) }) }),
    },
    Logger: { log() {} },
    pdfGerados: [],
  };
  vm.createContext(ctx);
  arquivos.forEach((f) => vm.runInContext(fs.readFileSync(f, 'utf8'), ctx, { filename: f }));
  ctx.ss = ss;
  return ctx;
}
module.exports = { carregarApp };
