// Google falso (em memoria) para testar o app de acompanhamentos sem o Google. Dados INVENTADOS.
const vm = require('node:vm');
const fs = require('node:fs');

function criarPlanilha(id) {
  const abas = {};
  const mk = (nome) => {
    const sh = { nome, linhas: [] };
    sh.getName = () => nome;
    sh.getLastRow = () => sh.linhas.length;
    sh.appendRow = (r) => { sh.linhas.push(r.slice()); };
    sh.setFrozenRows = () => {};
    sh.clearContents = () => { sh.linhas.length = 0; };
    sh.getDataRange = () => ({ getValues: () => sh.linhas.map((r) => r.slice()) });
    sh.getRange = (a, b, nl, nc) => ({
      getValues: () => [(sh.linhas[a - 1] || []).slice(0, nc || undefined)],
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
  const lixeira = [], gatilhos = [], arquivos_ = [];
  // fechamento falso: abas da mais antiga para a mais nova (a ultima, "Resumo", nao tem tabela de pessoas)
  const fech = criarPlanilha('fechamento-teste');
  if (opcoes.fechamento) {
    Object.keys(opcoes.fechamento).forEach((nome) => { const sh = fech.insertSheet(nome); opcoes.fechamento[nome].forEach((l) => sh.appendRow(l)); });
    props.FECHAMENTO_IDS = 'fech-xlsx';
  }
  const arquivoFalso = (id, f) => ({ getId: () => id, getBlob: () => ({ getBytes: () => f.bytes, getContentType: () => f.tipo }), setTrashed: () => { f.lixo = true; } });
  const pastaFalsa = (nome) => {
    const filhas = {};
    const p = { nome, getId: () => 'pasta-' + nome,
      createFile: (blob) => { arquivos_.push(blob); const id = 'foto-' + arquivos_.length; blob.pasta = nome; return arquivoFalso(id, blob); },
      createFolder: (n) => (filhas[n] = pastaFalsa(n)),
      getFoldersByName: (n) => { const l = filhas[n] ? [filhas[n]] : []; let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; } };
    return p;
  };
  const raizFotos = pastaFalsa('raiz');
  const ctx = {
    console,
    SpreadsheetApp: {
      getActiveSpreadsheet: () => (opcoes.independente ? null : ss),
      openById: (id) => (id === 'planilha-teste' ? ss : (id === 'fechamento-teste' ? fech : fat)),
      create: () => ss,
      getUi: () => ({ createMenu: () => ({ addItem() { return this; }, addToUi() {} }) }),
    },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Utilities: {
      base64Encode: (b) => Buffer.from(b).toString('base64'),
      base64Decode: (t) => Buffer.from(t, 'base64'),
      newBlob: (bytes, tipo, nome) => ({ bytes, tipo, nome }),
    },
    HtmlService: {
      XFrameOptionsMode: { ALLOWALL: 'ALLOWALL' },
      createHtmlOutput: (html) => { ctx.ultimoHtml = html; return { html, getBlob: () => ({ getAs: () => ({ nome: '', setName(n) { this.nome = n; }, getContentType: () => 'application/pdf', get bytes() { return Buffer.from('%PDF-FALSO ' + html.length); }, tipo: 'application/pdf', getBytes() { return this.bytes; } }) }) }; },
    },
    Logger: { log() {} },
    DriveApp: {
      createFolder: (nome) => pastaFalsa(nome),
      getFolderById: () => raizFotos,
      getFileById: (id) => {
        if (/^foto-\d+$/.test(id)) { const f = arquivos_[Number(id.slice(5)) - 1]; return arquivoFalso(id, f); }
        if (id !== 'fech-xlsx' && id !== 'fechamento-teste') throw new Error('Sem acesso ao arquivo ' + id);
        return { getMimeType: () => (id === 'fech-xlsx' ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'application/vnd.google-apps.spreadsheet'), setTrashed: () => lixeira.push(id) };
      },
    },
    UrlFetchApp: { fetch: () => ({ getResponseCode: () => 200, getContentText: () => JSON.stringify({ id: 'fechamento-teste' }) }) },
    ScriptApp: {
      getOAuthToken: () => 'token-falso',
      getProjectTriggers: () => gatilhos.map((g) => ({ getHandlerFunction: () => g.fn, _g: g })),
      deleteTrigger: (t) => { gatilhos.splice(gatilhos.indexOf(t._g), 1); },
      newTrigger: (fn) => ({ timeBased: () => ({ everyDays: () => ({ atHour: () => ({ create: () => gatilhos.push({ fn }) }) }) }) }),
    },
  };
  vm.createContext(ctx);
  arquivos.forEach((f) => vm.runInContext(fs.readFileSync(f, 'utf8'), ctx, { filename: f }));
  ctx.ss = ss; ctx.lixeira = lixeira; ctx.gatilhos = gatilhos; ctx.arquivos = arquivos_;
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
// Fechamento INVENTADO: tem coluna de salario (que o app nunca pode copiar) e uma ultima aba sem tabela.
const sal = (n) => 1000 + n * 111;
const FECHAMENTO_TESTE = {
  Out: [['FECHAMENTO OUTUBRO'], [], ['Loja', 'Nome', 'Cargo', 'Salário'], ['LOJA 07', 'PESSOA ANTIGA TESTE', 'APOIO COMERCIAL', sal(1)]],
  Dez: [['FECHAMENTO DEZEMBRO'], [], ['Loja', 'Nome', 'Cargo', 'Salário'],
    ['LOJA 07', 'LIA SUPERVISORA TESTE', 'SUPERVISOR COMERCIAL', sal(2)],
    ['LOJA 07', 'ANA APOIO TESTE', 'APOIO COMERCIAL', sal(3)],
    ['LOJA 07', 'BIA APOIO RESP TESTE', 'APOIO RESPONSÁVEL', sal(4)],
    [12, 'LEO MULTIPLICADOR TESTE', 'MULTIPLICADOR DE CAIXA', sal(5)],
    [12, 'MARIA MULTIPLICADORA TESTE', 'MULTIPLICADORA DE EXPEDIÇÃO', sal(6)],
    [12, 'CRIS CAIXA TESTE', 'APOIO LOGÍSTICO', sal(7)],
    ['Loja 05, Loja 07, Loja 08, Loja 12', 'GIL GESTOR TESTE', 'GESTOR COMERCIAL', sal(8)],
    ['', 'TOTAL GERAL', '', sal(100)]],
  Resumo: [['Resumo do mês'], ['Total pago', 99999]],
};
module.exports = { carregarApp, FACTORIAL_TESTE, FECHAMENTO_TESTE, sal };
