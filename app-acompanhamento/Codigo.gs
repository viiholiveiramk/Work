// Acompanhamentos Tintomax - parte do Google (planilha, site, PDF).
// A planilha guarda tudo. Os colaboradores vem da planilha do Factorial do painel de RH (so nome, cargo e loja).

var ABAS = { lideres: 'Lideres', colabs: 'Colaboradores', acomps: 'Acompanhamentos' };
var CAB = {
  lideres: ['nome', 'pin', 'papel', 'gestor', 'setor', 'lojas'],
  colabs: ['id', 'nome', 'cargo', 'lojas', 'setor', 'responsavel', 'ativo'],
  acomps: ['id', 'data', 'pessoaId', 'lider', 'intencao', 'conversado', 'gravou', 'resumo', 'missao', 'resultado', 'criadoEm', 'fotos', 'documento']
};
// Fonte principal: os fechamentos mensais (Excel no Drive). Vale a ULTIMA aba que tiver a tabela de pessoas.
// Pode ser trocada na propriedade FECHAMENTO_IDS (codigos separados por virgula) e, se quiser uma aba especifica, FECHAMENTO_ABA.
var FECHAMENTOS_PADRAO = ['1AGBN9d9a3ykdfLyUKg2dcfTD5pjkar1E', '1aSK9yL0taHe0b5V66tV6oUHjQX9uBsj5']; // FECHAMENTO TINTOMAX 2026 e Fechamento Cooperativa 2026
// Plano B (se o fechamento nao abrir): planilha "Factorial (colunas do painel)" do painel de RH. Propriedade FACTORIAL_PLANILHA_ID.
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
      .addItem('Preparar planilha', 'prepararPlanilha').addItem('Atualizar colaboradores', 'atualizarColaboradores').addItem('Diagnosticar fechamento', 'diagnosticarFechamento').addToUi();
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
  Object.keys(ABAS).forEach(garantirCabecalho_);
  var msg = 'Planilha: ' + ss.getUrl();
  try {
    var r = atualizarColaboradores();
    msg += ' | Fonte: ' + r.fonte + ' | Colaboradores: ' + r.colaboradores + ' | Responsáveis: ' + r.lideres + ' (veja a aba Lideres: papel e gestor; PIN é opcional).';
  } catch (e) {
    msg += ' | Não consegui ler os colaboradores: ' + e.message;
  }
  try { msg += ' | ' + ligarAtualizacaoDiaria(); } catch (e) { msg += ' | Não liguei a atualização diária: ' + e.message; }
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

// Planilhas criadas por versoes antigas podem nao ter todas as colunas: completa o cabecalho.
function garantirCabecalho_(chave) {
  var sh = aba_(chave), cab = CAB[chave];
  var atual = sh.getLastRow() ? sh.getRange(1, 1, 1, cab.length).getValues()[0] : [];
  for (var i = 0; i < cab.length; i++) { if (!atual[i]) sh.getRange(1, i + 1).setValue(cab[i]); }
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

// ---------- colaboradores (vem do fechamento; plano B: Factorial do painel) ----------
// Abre uma planilha. Se for Excel (.xlsx), faz uma copia convertida para Planilha Google (apagada logo depois).
function abrirPlanilha_(id) {
  var arq = DriveApp.getFileById(id);
  if (arq.getMimeType() === 'application/vnd.google-apps.spreadsheet') return { ss: SpreadsheetApp.openById(id), temporario: '' };
  var resp = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + id + '/copy?supportsAllDrives=true', {
    method: 'post', contentType: 'application/json', headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
    payload: JSON.stringify({ name: 'tmp-acompanhamentos-' + new Date().getTime(), mimeType: 'application/vnd.google-apps.spreadsheet' }),
    muteHttpExceptions: true
  });
  if (resp.getResponseCode() >= 300) throw new Error('Não consegui abrir o fechamento (' + resp.getResponseCode() + '): ' + resp.getContentText().slice(0, 160));
  var tmp = JSON.parse(resp.getContentText()).id;
  return { ss: SpreadsheetApp.openById(tmp), temporario: tmp };
}

function idsDoFechamento_() {
  var p = PropertiesService.getScriptProperties().getProperty('FECHAMENTO_IDS');
  return p ? p.split(',').map(function (x) { return x.trim(); }).filter(function (x) { return x; }) : FECHAMENTOS_PADRAO;
}

// Le um fechamento: da ultima aba para a primeira, a primeira que tiver tabela de pessoas.
function lerUmFechamento_(id) {
  var aberto = abrirPlanilha_(id);
  try {
    var nomeAba = PropertiesService.getScriptProperties().getProperty('FECHAMENTO_ABA');
    var abas = aberto.ss.getSheets();
    var candidatas = nomeAba ? abas.filter(function (a) { return a.getName() === nomeAba; }) : abas.slice().reverse();
    var vistas = [];
    for (var i = 0; i < candidatas.length; i++) {
      var r = lerFechamento_(candidatas[i].getDataRange().getValues());
      vistas.push(candidatas[i].getName());
      if (r.ok) { r.aba = candidatas[i].getName(); r.abasVistas = vistas; return r; }
    }
    return { ok: false, pessoas: [], abasVistas: vistas };
  } finally {
    if (aberto.temporario) DriveApp.getFileById(aberto.temporario).setTrashed(true);
  }
}

// Todas as pessoas dos fechamentos (sem repetir). Devolve tambem o que foi entendido de cada um, para o diagnostico.
function lerFechamentos_() {
  var vistos = {}, linhas = [], diag = [];
  idsDoFechamento_().forEach(function (id) {
    var r;
    try { r = lerUmFechamento_(id); } catch (e) { diag.push({ id: id, erro: e.message }); return; }
    diag.push({ id: id, ok: r.ok, aba: r.aba, abasVistas: r.abasVistas, linhaCabecalho: r.linhaCabecalho, colunas: r.colunas, pessoas: r.pessoas.length, resumo: resumoDoFechamento_(r.pessoas), valoresLoja: r.valoresLoja });
    r.pessoas.forEach(function (p) {
      var chave = slug_(p.nome);
      if (vistos[chave]) return;
      vistos[chave] = true;
      linhas.push({ nome: p.nome, sobrenome: '', desligamento: '', cargo: p.cargo, equipe: p.equipe, motivo: '' });
    });
  });
  return { linhas: linhas, diag: diag };
}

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

// Traz as pessoas do fechamento (ultima aba) e monta a lista de responsaveis. Roda sozinho todo dia, e pode rodar quando quiser:
// PIN, papel e gestor que voce editou na aba Lideres, e o "responsavel" que voce preencheu na aba Colaboradores, ficam.
function atualizarColaboradores() {
  var fonte = 'fechamento', fech = { linhas: [], diag: [] };
  try { fech = lerFechamentos_(); } catch (e) { fech.diag.push({ erro: e.message }); }
  var linhas = fech.linhas;
  if (!linhas.length) { fonte = 'Factorial (plano B)'; linhas = lerFactorial_(); }
  var novos = colaboradoresDoFactorial_(linhas);
  var antigos = {};
  ler_('colabs').forEach(function (c) { antigos[c.id] = c; });
  novos.forEach(function (c) { if (antigos[c.id]) c.responsavel = antigos[c.id].responsavel || ''; });
  var existentes = ler_('lideres');
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('PINS_REMOVIDOS')) { // o acesso agora e sem PIN: limpa os PINs que a versao antiga gerou (so uma vez)
    existentes.forEach(function (l) { l.pin = ''; });
    props.setProperty('PINS_REMOVIDOS', '1');
  }
  var lideres = mesclarLideres_(existentes, novos, function () { return ''; }); // sem PIN por padrao; quem tiver PIN na planilha continua com ele
  escreverAba_('colabs', novos);
  escreverAba_('lideres', lideres);
  return { colaboradores: novos.length, lideres: lideres.length, fonte: fonte };
}

// Mostra, sem nomes nem valores, o que o app entendeu do fechamento: abas, cabecalho, colunas e quantos por cargo e setor.
function diagnosticarFechamento() {
  var fech = lerFechamentos_(), out = [];
  fech.diag.forEach(function (d) {
    if (d.erro) { out.push('Arquivo ' + (d.id || '') + ': ERRO - ' + d.erro); return; }
    out.push('Arquivo ' + d.id + ': ' + (d.ok ? 'aba "' + d.aba + '", cabeçalho na linha ' + d.linhaCabecalho + ', colunas nome="' + d.colunas.nome + '" cargo="' + d.colunas.cargo + '" loja="' + d.colunas.loja + '", ' + d.pessoas + ' pessoas'
      : 'NÃO achei tabela com colunas Nome e Cargo. Abas vistas: ' + (d.abasVistas || []).join(', ')));
    if (d.ok) {
      out.push('  Por cargo: ' + Object.keys(d.resumo.porCargo).sort().map(function (k) { return k + ' (' + d.resumo.porCargo[k] + ')'; }).join('; '));
      out.push('  Sem loja identificada: ' + d.resumo.semLoja + ' de ' + d.pessoas + ' (essas ficam em "Outros")');
      out.push('  Valores de loja/setor lidos: ' + Object.keys(d.valoresLoja || {}).sort().slice(0, 40).map(function (k) { return k + ' (' + d.valoresLoja[k] + ')'; }).join('; '));
      out.push('  Por setor: ' + Object.keys(d.resumo.porSetor).sort().map(function (k) { return k + ' (' + d.resumo.porSetor[k] + ')'; }).join('; '));
    }
  });
  var texto = out.join('\n');
  Logger.log(texto);
  return texto;
}

// Liga a atualizacao automatica (todo dia, de madrugada). Pode rodar de novo sem duplicar.
function ligarAtualizacaoDiaria() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'atualizarColaboradores') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('atualizarColaboradores').timeBased().everyDays(1).atHour(5).create();
  return 'Atualização diária ligada (todo dia por volta das 5h).';
}

// ---------- fotos das anotacoes (ficam numa pasta privada do Drive; so o app e o dono enxergam) ----------
function pastaFotos_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('FOTOS_PASTA_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { /* pasta apagada: cria outra */ } }
  var pasta = DriveApp.createFolder('Acompanhamentos Tintomax - fotos');
  props.setProperty('FOTOS_PASTA_ID', pasta.getId());
  return pasta;
}

function salvarFotos_(fotos, prefixo) {
  var pasta = pastaFotos_(), ids = [];
  (fotos || []).forEach(function (b64, i) {
    if (String(b64).length > 4000000) throw new Error('Uma das fotos é grande demais. Tire outra com menos zoom.');
    var blob = Utilities.newBlob(Utilities.base64Decode(b64), 'image/jpeg', prefixo + '-' + (i + 1) + '.jpg');
    ids.push(pasta.createFile(blob).getId());
  });
  return ids;
}

function fotosComoUri_(idsTexto) {
  return String(idsTexto || '').split(',').map(function (x) { return x.trim(); }).filter(function (x) { return x; }).map(function (id) {
    var blob = DriveApp.getFileById(id).getBlob();
    return 'data:' + (blob.getContentType() || 'image/jpeg') + ';base64,' + Utilities.base64Encode(blob.getBytes());
  });
}

function contaFotos_(idsTexto) { return contaIds_(idsTexto); }

// ---------- documentos (cada acompanhamento salvo vira um PDF guardado no Drive e listado no painel do gestor) ----------
function pastaDocs_(liderNome) {
  var props = PropertiesService.getScriptProperties();
  var raiz = null, id = props.getProperty('DOCS_PASTA_ID');
  if (id) { try { raiz = DriveApp.getFolderById(id); } catch (e) { raiz = null; } }
  if (!raiz) { raiz = DriveApp.createFolder('Acompanhamentos Tintomax - documentos'); props.setProperty('DOCS_PASTA_ID', raiz.getId()); }
  var it = raiz.getFoldersByName(liderNome);
  return it.hasNext() ? it.next() : raiz.createFolder(liderNome);
}

// Gera (ou refaz) o PDF de UM acompanhamento e guarda na pasta do lider. Nao deixa o salvamento falhar se o PDF der erro.
function registrarDocumento_(acompId) {
  var todos = ler_('acomps');
  var a = todos.filter(function (x) { return x.id === acompId; })[0];
  if (!a) return '';
  var pessoa = ler_('colabs').filter(function (p) { return p.id === a.pessoaId; })[0];
  if (!pessoa) return '';
  var meus = acompsDaPessoa_(todos.filter(function (x) { return x.lider === a.lider; }), a.pessoaId);
  var numeros = {}; meus.forEach(function (x, i) { numeros[x.id] = i + 1; });
  a.fotosUri = fotosComoUri_(a.fotos);
  var html = htmlRelatorio_(pessoa, [a], a.lider, (typeof LOGO_B64 !== 'undefined' ? LOGO_B64 : ''), hojeStr_(),
    { numeros: numeros, kpis: [[dataBR_(a.data), 'data'], ['nº ' + numeros[a.id], 'acompanhamento'], [a.lider, 'líder']] });
  var blob = HtmlService.createHtmlOutput(html).getBlob().getAs('application/pdf');
  blob.setName(a.data + ' - ' + pessoa.nome + ' - acompanhamento ' + numeros[a.id] + '.pdf');
  if (a.documento) { try { DriveApp.getFileById(a.documento).setTrashed(true); } catch (e) { /* ja apagado */ } }
  var id = pastaDocs_(a.lider).createFile(blob).getId();
  atualizarCampo_('acomps', a._linha, 'documento', id);
  return id;
}

// Guarda no Drive o PDF que o proprio navegador do lider montou (o mesmo que ele baixou). Nao usa o conversor do Google.
function salvarPdf_(liderNome, nomeArquivo, base64) {
  if (String(base64).length > 12000000) throw new Error('PDF grande demais.');
  var bytes = Utilities.base64Decode(base64);
  if (bytes.length < 100 || String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) !== '%PDF') throw new Error('Arquivo PDF inválido.');
  var blob = Utilities.newBlob(bytes, 'application/pdf', nomeArquivo);
  return pastaDocs_(liderNome).createFile(blob).getId();
}

// ---------- acesso (nome + PIN) ----------
function autenticar_(nome, pin) {
  var achou = ler_('lideres').filter(function (l) { return String(l.nome).trim() === String(nome).trim(); })[0];
  if (!achou) throw new Error('Responsável não encontrado.');
  // O app NAO usa PIN. So se voce ligar de proposito (propriedade de script PIN_ATIVO = 1) e so para quem tem PIN na planilha.
  var pinAtivo = PropertiesService.getScriptProperties().getProperty('PIN_ATIVO') === '1';
  var pinDaLinha = String(achou.pin == null ? '' : achou.pin).trim();
  if (pinAtivo && pinDaLinha) {
    if (!String(pin || '').trim()) throw new Error('Esse acesso pede o PIN. Digite o seu PIN.');
    if (pinDaLinha !== String(pin).trim()) throw new Error('PIN incorreto.');
  }
  return { nome: String(achou.nome).trim(), papel: String(achou.papel || 'lider').toLowerCase().trim(), gestor: achou.gestor, setor: achou.setor, lojas: achou.lojas };
}

function ehGestor_(u) { return u.papel === 'gestor' || u.papel === 'rh'; }

function equipeDoUsuario_(u) { return equipeDe_(u, ler_('colabs')); }

// ---------- funcoes chamadas pelo site ----------
// Para a tela de entrada: setores e, em cada um, os responsaveis (so nomes).
function api_setores() {
  var mapa = {};
  ler_('lideres').forEach(function (l) {
    var nome = String(l.nome).trim();
    if (!nome) return;
    var setor = String(l.setor || '').trim() || 'Outros';
    (mapa[setor] = mapa[setor] || []).push(nome);
  });
  var ordem = function (s) { var i = ORDEM_SETORES.indexOf(s); return i < 0 ? 98 : i; };
  return Object.keys(mapa).sort(function (a, b) { return ordem(a) - ordem(b) || (a < b ? -1 : 1); }).map(function (s) { return { setor: s, nomes: mapa[s].sort() }; });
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
    return { id: a.id, data: a.data, pessoaId: a.pessoaId, conversado: a.conversado || '', missao: a.missao || '', resultado: a.resultado, fotos: contaFotos_(a.fotos) };
  });
  return { nome: u.nome, papel: u.papel, hoje: hoje, pessoas: pessoas, acomps: lista, ultimas: ultimasMissoes_(acomps) };
}

// Missao do ultimo acompanhamento de cada pessoa (o formulario mostra para pedir o resultado).
function ultimasMissoes_(acomps) {
  var m = {};
  ordenarAcomps_(acomps).forEach(function (a) { m[a.pessoaId] = { data: a.data, missao: a.missao || (contaFotos_(a.fotos) ? '(está nas anotações da foto desse dia)' : ''), resultado: a.resultado || '' }; });
  return m;
}

function api_salvarAcomp(nome, pin, a) {
  var u = autenticar_(nome, pin);
  a = a || {};
  var erros = validarAcomp_(a);
  if (erros.length) throw new Error(erros.join(' '));
  garantirCabecalho_('acomps');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var pessoa = equipeDoUsuario_(u).filter(function (p) { return p.id === a.pessoaId; })[0];
    if (!pessoa) throw new Error('Essa pessoa não é da sua equipe.');
    var todos = ler_('acomps').filter(function (x) { return x.lider === u.nome; });
    var anterior = ultimoDaPessoa_(todos, a.pessoaId);
    if (anterior && String(a.resultadoAnterior || '').trim()) {
      atualizarCampo_('acomps', anterior._linha, 'resultado', String(a.resultadoAnterior).trim());
    }
    var idNovo = novoId_('a');
    var fotoIds = salvarFotos_(a.fotos, a.data + '-' + a.pessoaId + '-' + idNovo);
    var numero = acompsDaPessoa_(todos, a.pessoaId).length + 1;
    var docId = '';
    if (a.pdf) { // PDF feito no navegador do lider: guarda exatamente esse
      try { docId = salvarPdf_(u.nome, a.data + ' - ' + pessoa.nome + ' - acompanhamento ' + numero + '.pdf', a.pdf); } catch (e) { Logger.log('PDF do navegador nao guardado: ' + e.message); }
    }
    var novo = {
      id: idNovo, data: a.data, pessoaId: a.pessoaId, lider: u.nome,
      intencao: String(a.intencao || '').trim(), conversado: String(a.conversado || '').trim(),
      gravou: a.gravou ? 'sim' : '', resumo: a.gravou ? String(a.resumo).trim() : '',
      missao: String(a.missao || '').trim(), resultado: '', criadoEm: new Date().toISOString(), fotos: fotoIds.join(','), documento: docId
    };
    anexar_('acomps', novo);
    var documento = !!docId;
    if (!docId) { try { documento = !!registrarDocumento_(novo.id); } catch (e) { Logger.log('Documento nao gerado: ' + e.message); } } // plano B: conversor do Google
    return { ok: true, id: novo.id, total: numero, documento: documento };
  } finally { lock.releaseLock(); }
}

function api_painel(nome, pin) {
  var u = autenticar_(nome, pin);
  if (!ehGestor_(u)) throw new Error('O painel é só para gestores.');
  return painelGestor_(u, ler_('lideres'), ler_('colabs'), ler_('acomps'), hojeStr_());
}

// Abre o documento de UM acompanhamento (o do proprio lider, ou de qualquer lider que o gestor/rh enxergue).
function api_documento(nome, pin, acompId) {
  var u = autenticar_(nome, pin);
  var a = ler_('acomps').filter(function (x) { return x.id === acompId; })[0];
  if (!a) throw new Error('Acompanhamento não encontrado.');
  if (u.papel !== 'rh' && nomesVisiveis_(u, ler_('lideres')).indexOf(a.lider) === -1) throw new Error('Você não tem acesso a esse documento.');
  var fileId = a.documento;
  if (!fileId) fileId = registrarDocumento_(a.id);
  if (!fileId) throw new Error('Não consegui gerar o documento.');
  var blob = DriveApp.getFileById(fileId).getBlob();
  var pessoa = ler_('colabs').filter(function (p) { return p.id === a.pessoaId; })[0];
  return { nome: a.data + ' - ' + (pessoa ? pessoa.nome : 'acompanhamento') + '.pdf', base64: Utilities.base64Encode(blob.getBytes()) };
}

// Dados do historico de uma pessoa (com as fotos), para o navegador montar o PDF. Mesma regra de acesso do api_pdf.
function api_dadosPessoa(nome, pin, pessoaId) {
  var u = autenticar_(nome, pin);
  var lideres = ler_('lideres'), colabs = ler_('colabs'), acomps = ler_('acomps');
  var pessoa = colabs.filter(function (p) { return p.id === pessoaId; })[0];
  if (!pessoa) throw new Error('Pessoa não encontrada.');
  if (!podeVerPessoa_(u, lideres, colabs, acomps, pessoa)) throw new Error('Você não tem acesso a essa pessoa.');
  var visiveis = nomesVisiveis_(u, lideres);
  var dela = acompsDaPessoa_(acomps.filter(function (a) { return u.papel === 'rh' || visiveis.indexOf(a.lider) !== -1; }), pessoaId);
  return {
    hoje: hojeStr_(), lider: dela.length ? dela[dela.length - 1].lider : u.nome,
    pessoa: { nome: pessoa.nome, lojas: pessoa.lojas, cargo: String(pessoa.cargo || '').split(',')[0] },
    acomps: dela.map(function (a) {
      return { id: a.id, data: a.data, intencao: a.intencao || '', conversado: a.conversado || '', resumo: a.resumo || '', missao: a.missao || '', resultado: a.resultado || '', fotosUri: fotosComoUri_(a.fotos) };
    })
  };
}

// Gera o PDF da pessoa (plano B: conversor do Google). Devolve o arquivo em texto (base64) para o site baixar.
function api_pdf(nome, pin, pessoaId) {
  var u = autenticar_(nome, pin);
  var lideres = ler_('lideres'), colabs = ler_('colabs'), acomps = ler_('acomps');
  var pessoa = colabs.filter(function (p) { return p.id === pessoaId; })[0];
  if (!pessoa) throw new Error('Pessoa não encontrada.');
  if (!podeVerPessoa_(u, lideres, colabs, acomps, pessoa)) throw new Error('Você não tem acesso a essa pessoa.');
  var visiveis = nomesVisiveis_(u, lideres);
  var dela = acomps.filter(function (a) { return a.pessoaId === pessoaId && (u.papel === 'rh' || visiveis.indexOf(a.lider) !== -1); });
  var lider = dela.length ? dela[dela.length - 1].lider : u.nome;
  dela.forEach(function (a) { a.fotosUri = fotosComoUri_(a.fotos); });
  var html = htmlRelatorio_(pessoa, dela, lider, (typeof LOGO_B64 !== 'undefined' ? LOGO_B64 : ''), hojeStr_());
  var blob = HtmlService.createHtmlOutput(html).getBlob().getAs('application/pdf');
  var arquivo = 'Acompanhamento - ' + pessoa.nome + '.pdf';
  return { nome: arquivo, base64: Utilities.base64Encode(blob.getBytes()) };
}
