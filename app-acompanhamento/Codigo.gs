// Acompanhamentos Tintomax - parte do Google (planilha, site, PDF).
// A planilha guarda tudo. O site e o que os lideres e gestores abrem. Chaves/PINs ficam so na planilha.

var ABAS = { lideres: 'Lideres', pessoas: 'Pessoas', acomps: 'Acompanhamentos' };
var CAB = {
  lideres: ['nome', 'pin', 'papel', 'gestor'],
  pessoas: ['id', 'lider', 'nome', 'loja', 'cargo', 'ativo'],
  acomps: ['id', 'data', 'pessoaId', 'lider', 'intencao', 'conversado', 'gravou', 'resumo', 'missao', 'resultado', 'criadoEm']
};

// ---------- site ----------
function doGet() {
  var out = (typeof INDEX_HTML !== 'undefined') ? HtmlService.createHtmlOutput(INDEX_HTML) : HtmlService.createHtmlOutputFromFile('Index');
  return out.setTitle('Acompanhamentos Tintomax')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

// ---------- planilha ----------
function onOpen() {
  try { SpreadsheetApp.getUi().createMenu('Acompanhamentos').addItem('Preparar planilha', 'prepararPlanilha').addToUi(); } catch (e) { /* fora da planilha */ }
}

// Rode uma vez: cria a planilha (se o projeto nao estiver dentro de uma), as abas, e guarda qual e a planilha.
function prepararPlanilha() {
  var props = PropertiesService.getScriptProperties();
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    var id = props.getProperty('PLANILHA_ID');
    ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.create('Acompanhamentos Tintomax');
  }
  props.setProperty('PLANILHA_ID', ss.getId());
  Object.keys(ABAS).forEach(function (k) {
    var sh = ss.getSheetByName(ABAS[k]) || ss.insertSheet(ABAS[k]);
    if (sh.getLastRow() === 0) sh.appendRow(CAB[k]);
    sh.setFrozenRows(1);
  });
  var sl = ss.getSheetByName(ABAS.lideres);
  sl.getRange('B:B').setNumberFormat('@'); // PIN como texto (nao perde o zero da frente)
  ss.getSheetByName(ABAS.acomps).getRange('B:B').setNumberFormat('@'); // data como texto
  if (sl.getLastRow() === 1) {
    sl.appendRow(['Exemplo (apague)', '0000', 'lider', 'Gestor Exemplo']);
    sl.appendRow(['Gestor Exemplo', '1111', 'gestor', '']);
  }
  var msg = 'Pronto. Planilha: ' + ss.getUrl() + ' - preencha a aba Lideres (nome, pin, papel = lider, gestor ou rh, e o nome do gestor).';
  Logger.log(msg);
  return msg;
}

function planilha_() {
  var id = PropertiesService.getScriptProperties().getProperty('PLANILHA_ID');
  return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
}

function aba_(chave) {
  var sh = planilha_().getSheetByName(ABAS[chave]);
  if (!sh) throw new Error('A planilha ainda não foi preparada (rode "Preparar planilha").');
  return sh;
}

function ler_(chave) {
  var v = aba_(chave).getDataRange().getValues();
  var cab = v[0], out = [];
  for (var i = 1; i < v.length; i++) {
    if (v[i].every(function (c) { return c === ''; })) continue;
    var o = { _linha: i + 1 };
    for (var j = 0; j < cab.length; j++) {
      var c = v[i][j];
      if (Object.prototype.toString.call(c) === '[object Date]') c = hojeStr_(c);
      o[cab[j]] = c;
    }
    out.push(o);
  }
  return out;
}

function anexar_(chave, obj) {
  aba_(chave).appendRow(CAB[chave].map(function (k) { return obj[k] === undefined ? '' : obj[k]; }));
}

function atualizarCampo_(chave, linha, campo, valor) {
  aba_(chave).getRange(linha, CAB[chave].indexOf(campo) + 1).setValue(valor);
}

// ---------- acesso (nome + PIN) ----------
function autenticar_(nome, pin) {
  var achou = ler_('lideres').filter(function (l) {
    return String(l.nome).trim() === String(nome).trim() && String(l.pin).trim() === String(pin).trim() && String(pin).trim() !== '';
  })[0];
  if (!achou) throw new Error('Nome ou PIN incorreto.');
  return { nome: String(achou.nome).trim(), papel: String(achou.papel || 'lider').toLowerCase().trim(), gestor: achou.gestor };
}

function ehGestor_(u) { return u.papel === 'gestor' || u.papel === 'rh'; }

// ---------- funcoes chamadas pelo site ----------
function api_nomes() {
  return ler_('lideres').map(function (l) { return String(l.nome).trim(); }).filter(function (n) { return n; }).sort();
}

function api_login(nome, pin) {
  var u = autenticar_(nome, pin);
  return { nome: u.nome, papel: u.papel };
}

function api_dados(nome, pin) {
  var u = autenticar_(nome, pin);
  var hoje = hojeStr_();
  var acomps = ler_('acomps').filter(function (a) { return a.lider === u.nome; });
  var pessoas = ler_('pessoas').filter(function (p) {
    var at = String(p.ativo || 'sim').toLowerCase();
    return p.lider === u.nome && at !== 'não' && at !== 'nao';
  }).map(function (p) {
    var s = statusPessoa_(acomps, p.id, hoje);
    return { id: p.id, nome: p.nome, loja: p.loja, cargo: p.cargo, total: s.total, ultimo: s.ultimo, dias: s.dias, status: s.status, missaoPendente: s.missaoPendente };
  });
  var lista = ordenarAcomps_(acomps).reverse().map(function (a) {
    return { id: a.id, data: a.data, pessoaId: a.pessoaId, conversado: a.conversado, missao: a.missao, resultado: a.resultado };
  });
  return { nome: u.nome, papel: u.papel, hoje: hoje, pessoas: pessoas, acomps: lista, ultimas: ultimasMissoes_(acomps) };
}

// Missao do ultimo acompanhamento de cada pessoa (o formulario mostra para pedir o resultado).
function ultimasMissoes_(acomps) {
  var m = {};
  ordenarAcomps_(acomps).forEach(function (a) { m[a.pessoaId] = { data: a.data, missao: a.missao, resultado: a.resultado || '' }; });
  return m;
}

function api_salvarPessoa(nome, pin, p) {
  var u = autenticar_(nome, pin);
  p = p || {};
  if (!String(p.nome || '').trim()) throw new Error('Escreva o nome da pessoa.');
  if (!String(p.loja || '').trim()) throw new Error('Escreva a loja.');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var nova = { id: novoId_('p'), lider: u.nome, nome: String(p.nome).trim(), loja: String(p.loja).trim(), cargo: String(p.cargo || '').trim(), ativo: 'sim' };
    anexar_('pessoas', nova);
    return nova;
  } finally { lock.releaseLock(); }
}

function api_salvarAcomp(nome, pin, a) {
  var u = autenticar_(nome, pin);
  a = a || {};
  var erros = validarAcomp_(a);
  if (erros.length) throw new Error(erros.join(' '));
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var pessoa = ler_('pessoas').filter(function (p) { return p.id === a.pessoaId; })[0];
    if (!pessoa || pessoa.lider !== u.nome) throw new Error('Essa pessoa não é da sua equipe.');
    var todos = ler_('acomps');
    var anterior = ultimoDaPessoa_(todos, a.pessoaId);
    if (anterior && String(a.resultadoAnterior || '').trim()) {
      atualizarCampo_('acomps', anterior._linha, 'resultado', String(a.resultadoAnterior).trim());
    }
    var novo = {
      id: novoId_('a'), data: a.data, pessoaId: a.pessoaId, lider: u.nome,
      intencao: String(a.intencao || '').trim(), conversado: String(a.conversado).trim(),
      gravou: a.gravou ? 'sim' : '', resumo: a.gravou ? String(a.resumo).trim() : '',
      missao: String(a.missao).trim(), resultado: '', criadoEm: new Date().toISOString()
    };
    anexar_('acomps', novo);
    return { ok: true, id: novo.id, total: acompsDaPessoa_(todos, a.pessoaId).length + 1 };
  } finally { lock.releaseLock(); }
}

function api_painel(nome, pin) {
  var u = autenticar_(nome, pin);
  if (!ehGestor_(u)) throw new Error('O painel é só para gestores.');
  return painelGestor_(u, ler_('lideres'), ler_('pessoas'), ler_('acomps'), hojeStr_());
}

// Gera o PDF da pessoa. Devolve o arquivo em texto (base64) para o site baixar.
function api_pdf(nome, pin, pessoaId) {
  var u = autenticar_(nome, pin);
  var lideres = ler_('lideres');
  var pessoa = ler_('pessoas').filter(function (p) { return p.id === pessoaId; })[0];
  if (!pessoa) throw new Error('Pessoa não encontrada.');
  if (!podeVerPessoa_(u, lideres, pessoa)) throw new Error('Você não tem acesso a essa pessoa.');
  var html = htmlRelatorio_(pessoa, ler_('acomps'), pessoa.lider, (typeof LOGO_B64 !== 'undefined' ? LOGO_B64 : ''), hojeStr_());
  var blob = HtmlService.createHtmlOutput(html).getBlob().getAs('application/pdf');
  var arquivo = 'Acompanhamento - ' + pessoa.nome + '.pdf';
  return { nome: arquivo, base64: Utilities.base64Encode(blob.getBytes()) };
}
