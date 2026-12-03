// Acompanhamentos Tintomax - parte do Google (planilha, site, PDF).
// A planilha guarda tudo. Os colaboradores vem da planilha do Factorial do painel de RH (so nome, cargo e loja).

var ABAS = { lideres: 'Lideres', colabs: 'Colaboradores', acomps: 'Acompanhamentos' };
var CAB = {
  lideres: ['nome', 'pin', 'papel', 'gestor', 'setor', 'lojas'],
  colabs: ['id', 'nome', 'cargo', 'lojas', 'setor', 'responsavel', 'ativo'],
  acomps: ['id', 'data', 'pessoaId', 'lider', 'intencao', 'conversado', 'gravou', 'resumo', 'missao', 'resultado', 'criadoEm']
};
// Planilha "Factorial (colunas do painel)" - a mesma que o painel de RH usa. Pode ser trocada na propriedade FACTORIAL_PLANILHA_ID.
var FACTORIAL_PLANILHA_ID_PADRAO = '1FBVF3TDpLy6bVlcONxvzpgdzBpjrTMQ61oZZMUYwct4';

// ---------- site ----------
function doGet() {
  var out = (typeof INDEX_HTML !== 'undefined') ? HtmlService.createHtmlOutput(INDEX_HTML) : HtmlService.createHtmlOutputFromFile('Index');
  return out.setTitle('Acompanhamentos Tintomax')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

// ---------- planilha ----------
function onOpen() {
  try {
    SpreadsheetApp.getUi().createMenu('Acompanhamentos')
      .addItem('Preparar planilha', 'prepararPlanilha').addItem('Atualizar colaboradores', 'atualizarColaboradores').addToUi();
  } catch (e) { /* fora da planilha */ }
}

// Rode uma vez: cria a planilha (se o projeto nao estiver dentro de uma), as abas, e traz os colaboradores do Factorial.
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
  ss.getSheetByName(ABAS.lideres).getRange('B:B').setNumberFormat('@'); // PIN como texto
  ss.getSheetByName(ABAS.acomps).getRange('B:B').setNumberFormat('@'); // data como texto
  var msg = 'Planilha: ' + ss.getUrl();
  try {
    var r = atualizarColaboradores();
    msg += ' | Colaboradores: ' + r.colaboradores + ' | Responsáveis: ' + r.lideres + ' (veja a aba Lideres: PIN, papel e gestor).';
  } catch (e) {
    msg += ' | Não consegui ler o Factorial: ' + e.message;
  }
  Logger.log(msg);
  return msg;
}

function planilha_() {
  var id = PropertiesService.getScriptProperties().getProperty('PLANILHA_ID');
  return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
}

function aba_(chave) {
  var sh = planilha_().getSheetByName(ABAS[chave]);
  if (!sh) throw new Error('A planilha ainda não foi preparada (rode "prepararPlanilha").');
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

function escreverAba_(chave, objetos) {
  var sh = aba_(chave), cab = CAB[chave];
  var linhas = [cab].concat(objetos.map(function (o) { return cab.map(function (k) { return o[k] === undefined ? '' : o[k]; }); }));
  sh.clearContents();
  sh.getRange(1, 1, linhas.length, cab.length).setValues(linhas);
}

// ---------- colaboradores (vem do Factorial do painel de RH) ----------
function lerFactorial_() {
  var id = PropertiesService.getScriptProperties().getProperty('FACTORIAL_PLANILHA_ID') || FACTORIAL_PLANILHA_ID_PADRAO;
  var v = SpreadsheetApp.openById(id).getSheets()[0].getDataRange().getValues();
  var col = {};
  v[0].forEach(function (h, i) { col[norm_(String(h).replace(/\s*\(.*\)\s*$/, ''))] = i; });
  var pega = function (linha, nome) { return col[nome] === undefined ? '' : linha[col[nome]]; };
  return v.slice(1).map(function (l) {
    return { nome: pega(l, 'nome'), sobrenome: pega(l, 'sobrenome'), desligamento: pega(l, 'data do desligamento'),
      cargo: pega(l, 'emprego'), equipe: pega(l, 'equipes'), motivo: pega(l, 'motivo da rescisao') };
  });
}

function gerarPin_() { return String(1000 + Math.floor(Math.random() * 9000)); }

// Traz os colaboradores ativos do Factorial e monta a lista de responsaveis. Pode rodar de novo quando quiser:
// PIN, papel e gestor que voce editou na aba Lideres, e o "responsavel" que voce preencheu na aba Colaboradores, ficam.
function atualizarColaboradores() {
  var novos = colaboradoresDoFactorial_(lerFactorial_());
  var antigos = {};
  ler_('colabs').forEach(function (c) { antigos[c.id] = c; });
  novos.forEach(function (c) { if (antigos[c.id]) c.responsavel = antigos[c.id].responsavel || ''; });
  var pins = {}, existentes = ler_('lideres');
  existentes.forEach(function (l) { pins[String(l.pin)] = true; });
  var gerar = function () { var p; do { p = gerarPin_(); } while (pins[p]); pins[p] = true; return p; };
  var lideres = mesclarLideres_(existentes, novos, gerar);
  escreverAba_('colabs', novos);
  escreverAba_('lideres', lideres);
  return { colaboradores: novos.length, lideres: lideres.length };
}

// ---------- acesso (nome + PIN) ----------
function autenticar_(nome, pin) {
  var achou = ler_('lideres').filter(function (l) {
    return String(l.nome).trim() === String(nome).trim() && String(l.pin).trim() === String(pin).trim() && String(pin).trim() !== '';
  })[0];
  if (!achou) throw new Error('Nome ou PIN incorreto.');
  return { nome: String(achou.nome).trim(), papel: String(achou.papel || 'lider').toLowerCase().trim(), gestor: achou.gestor, setor: achou.setor, lojas: achou.lojas };
}

function ehGestor_(u) { return u.papel === 'gestor' || u.papel === 'rh'; }

function equipeDoUsuario_(u) { return equipeDe_(u, ler_('colabs')); }

// ---------- funcoes chamadas pelo site ----------
// Para a tela de entrada: setores e, em cada um, os responsaveis (so nomes, sem PIN).
function api_setores() {
  var mapa = {};
  ler_('lideres').forEach(function (l) {
    var nome = String(l.nome).trim();
    if (!nome) return;
    var setor = String(l.setor || '').trim() || 'Outros';
    (mapa[setor] = mapa[setor] || []).push(nome);
  });
  return Object.keys(mapa).sort().map(function (s) { return { setor: s, nomes: mapa[s].sort() }; });
}

function api_login(nome, pin) {
  var u = autenticar_(nome, pin);
  return { nome: u.nome, papel: u.papel };
}

function api_dados(nome, pin) {
  var u = autenticar_(nome, pin);
  var hoje = hojeStr_();
  var acomps = ler_('acomps').filter(function (a) { return a.lider === u.nome; });
  var pessoas = equipeDoUsuario_(u).map(function (p) {
    var s = statusPessoa_(acomps, p.id, hoje);
    return { id: p.id, nome: p.nome, loja: p.lojas, cargo: p.cargo, total: s.total, ultimo: s.ultimo, dias: s.dias, status: s.status, missaoPendente: s.missaoPendente };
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

function api_salvarAcomp(nome, pin, a) {
  var u = autenticar_(nome, pin);
  a = a || {};
  var erros = validarAcomp_(a);
  if (erros.length) throw new Error(erros.join(' '));
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var pessoa = equipeDoUsuario_(u).filter(function (p) { return p.id === a.pessoaId; })[0];
    if (!pessoa) throw new Error('Essa pessoa não é da sua equipe.');
    var todos = ler_('acomps').filter(function (x) { return x.lider === u.nome; });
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
  return painelGestor_(u, ler_('lideres'), ler_('colabs'), ler_('acomps'), hojeStr_());
}

// Gera o PDF da pessoa. Devolve o arquivo em texto (base64) para o site baixar.
function api_pdf(nome, pin, pessoaId) {
  var u = autenticar_(nome, pin);
  var lideres = ler_('lideres'), colabs = ler_('colabs'), acomps = ler_('acomps');
  var pessoa = colabs.filter(function (p) { return p.id === pessoaId; })[0];
  if (!pessoa) throw new Error('Pessoa não encontrada.');
  if (!podeVerPessoa_(u, lideres, colabs, acomps, pessoa)) throw new Error('Você não tem acesso a essa pessoa.');
  var visiveis = nomesVisiveis_(u, lideres);
  var dela = acomps.filter(function (a) { return a.pessoaId === pessoaId && (u.papel === 'rh' || visiveis.indexOf(a.lider) !== -1); });
  var lider = dela.length ? dela[dela.length - 1].lider : u.nome;
  var html = htmlRelatorio_(pessoa, dela, lider, (typeof LOGO_B64 !== 'undefined' ? LOGO_B64 : ''), hojeStr_());
  var blob = HtmlService.createHtmlOutput(html).getBlob().getAs('application/pdf');
  var arquivo = 'Acompanhamento - ' + pessoa.nome + '.pdf';
  return { nome: arquivo, base64: Utilities.base64Encode(blob.getBytes()) };
}
