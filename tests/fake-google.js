// Google falso (em memoria) para testar o app de acompanhamentos sem o Google. Dados INVENTADOS.
const vm = require('node:vm');
const fs = require('node:fs');

function criarPlanilha(id) {
  const abas = {};
  const mk = (nome) => {
    const sh = { nome, linhas: [] };
    sh.getLastRow = () => sh.linhas.length;
    sh.appendRow = (r) => { sh.linhas.push(r.slice()); };
    sh.setFrozenRows = () => {};
    sh.clearContents = () => { sh.linhas.length = 0; };
    sh.getDataRange = () => ({ getValues: () => sh.linhas.map((r) => r.slice()) });
    sh.getRange = (a, b, nl, nc) => ({
      setValue: (v) => { while (sh.linhas.length < a) sh.linhas.push([]); sh.linhas[a - 1][b - 1] = v; },
      setValues: (m) => { m.forEach((r, i) => { while (sh.linhas.length < a + i) sh.linhas.push([]); sh.linhas[a - 1 + i] = r.slice(); }); },
      setNumberFormat: () => {},
    });
    return sh;
  };
  return {
    getId: () => id,
    getUrl: () => 'https://docs.google.com/spreadsheets/d/' + id,
    getSheetByName: (n) => abas[n] || null,
    getSheets: () => Object.values(abas),
    insertSheet: (n) => (abas[n] = mk(n)),
    abas,
  };
}

// opcoes: { independente: true } (script fora da planilha), { factorial: [cabecalho, ...linhas] }
function carregarApp(arquivos, opcoes) {
  opcoes = opcoes || {};
  const ss = criarPlanilha('planilha-teste');
  const fat = criarPlanilha('fatorial-teste');
  if (opcoes.factorial) { const sh = fat.insertSheet('factorial_minimo.csv'); opcoes.factorial.forEach((l) => sh.appendRow(l)); }
  const props = {};
  const ctx = {
    console,
    SpreadsheetApp: {
      getActiveSpreadsheet: () => (opcoes.independente ? null : ss),
      openById: (id) => (id === 'planilha-teste' ? ss : fat),
      create: () => ss,
      getUi: () => ({ createMenu: () => ({ addItem() { return this; }, addToUi() {} }) }),
    },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Utilities: { base64Encode: (b) => Buffer.from(b).toString('base64') },
    HtmlService: {
      XFrameOptionsMode: { ALLOWALL: 'ALLOWALL' },
      createHtmlOutput: (html) => ({ html, getBlob: () => ({ getAs: () => ({ getBytes: () => Buffer.from('%PDF-FALSO ' + html.length) }) }) }),
    },
    Logger: { log() {} },
  };
  vm.createContext(ctx);
  arquivos.forEach((f) => vm.runInContext(fs.readFileSync(f, 'utf8'), ctx, { filename: f }));
  ctx.ss = ss;
  return ctx;
}

// Cabecalho e linhas INVENTADAS no formato da planilha "Factorial (colunas do painel)".
const CAB_FACTORIAL = ['Nome', 'Sobrenome', 'Data de início do contrato (dd/mm/aaaa)', 'Data do desligamento (dd/mm/aaaa)', 'Aniversário (dd/mm/aaaa)', 'Emprego', 'Equipes', 'Pessoa jurídica', 'Motivo da rescisão'];
const f = (nome, sob, cargo, equipe, desl, motivo) => [nome, sob, '2023-01-10', desl || '', '2004-01-01', cargo, equipe, 'COOP', motivo || ''];
const FACTORIAL_TESTE = [
  CAB_FACTORIAL,
  f('Lia', 'Supervisora Teste', 'SUPERVISOR COMERCIAL, Nivel 1', 'Loja 07'),
  f('Leo', 'Multiplicador Teste', 'MULTIPLICADOR DE CAIXA, Auxiliar - 2', 'Loja 12'),
  f('Gil', 'Gestor Teste', 'GESTOR COMERCIAL, Nivel 2', 'Loja 05, Loja 07, Loja 08, Loja 12'),
  f('Rita', 'RH Teste', 'RH (RECURSOS HUMANOS), Analista - 2', 'Recursos Humanos'),
  f('Ana', 'Apoio Teste', 'APOIO COMERCIAL, Auxiliar - 2', 'Loja 07'),
  f('Beto', 'Consultor Teste', 'CONSULTOR COMERCIAL, Nivel 1', 'Loja 07'),
  f('Cris', 'Caixa Teste', 'APOIO LOGÍSTICO, Auxiliar - 1', 'Loja 12'),
  f('Dani', 'Sai Teste', 'APOIO COMERCIAL, Auxiliar - 2', 'Loja 07', '2026-05-01', 'Pedido de demissão'),
  f('Eva', 'Contabilidade DP', 'RH (RECURSOS HUMANOS), Analista - 1', 'Recursos Humanos'),
  f('Perfil', 'Sem Uso', 'APOIO COMERCIAL, Auxiliar - 2', 'Loja 07', '', 'Perfil sem utilização'),
];
module.exports = { carregarApp, FACTORIAL_TESTE };
