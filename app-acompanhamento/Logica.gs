// Acompanhamentos Tintomax - regras puras (sem Google): datas, validacao, painel do gestor e HTML do relatorio.
// Testadas com pessoas inventadas em tests/acompanhamento.test.js

var DIAS_ALERTA = 15; // passou disso sem novo acompanhamento = "atrasado"

function hojeStr_(d) {
  d = d || new Date();
  var m = d.getMonth() + 1, dia = d.getDate();
  return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (dia < 10 ? '0' : '') + dia;
}

function diasEntre_(a, b) {
  return Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 86400000);
}

function dataBR_(s) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
  return m ? m[3] + '/' + m[2] + '/' + m[1] : (s || '');
}

function esc_(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/\n/g, '<br>');
}

function novoId_(prefixo) {
  return prefixo + '_' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
}


// ---------- setores, lideres e equipes (a partir do Factorial) ----------
// Mesmo mapa de lojas por setor do painel de RH (apps-script/Regras.gs).
var SETORES_LOJAS = {
  'Norte': [2, 9, 16, 21], 'Sul': [5, 7, 8, 17, 12, 19, 22, 26],
  'Sudeste': [6, 10, 11, 13, 23], 'Nordeste': [4, 18, 20, 24], 'Litoral': [3, 14, 15, 25]
};
var SETOR_BASE = 'Outros';
// Ordem dos setores na tela de entrada: comerciais primeiro, depois as areas de apoio.
var ORDEM_SETORES = ['Norte', 'Nordeste', 'Sul', 'Sudeste', 'Litoral', 'Logística', 'Frota', 'Suprimentos', 'TI', 'Finanças', 'RH', 'Marketing', 'Expansão', 'Zeladoria', 'Diretoria', 'Outros'];

function norm_(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim(); }

function slug_(s) { return norm_(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); }

function lojasDe_(texto) {
  var out = [], re = /loja\s*0*(\d+)/gi, m;
  while ((m = re.exec(String(texto == null ? '' : texto))) !== null) {
    var n = Number(m[1]);
    if (out.indexOf(n) === -1) out.push(n);
  }
  return out;
}

// Setor escrito por extenso no texto (ex.: "NORDESTE", "Setor Sul", "Sul Joinville"). Joinville e Praias contam como Sul.
function setorPorNome_(texto) {
  var n = norm_(texto);
  if (/\bnordeste\b/.test(n)) return 'Nordeste';
  if (/\bnorte\b/.test(n)) return 'Norte';
  if (/\bsudeste\b/.test(n)) return 'Sudeste';
  if (/\blitoral\b/.test(n)) return 'Litoral';
  if (/\bsul\b|joinville|praias/.test(n)) return 'Sul';
  return '';
}

// Area de apoio pelo nome do time/setor (ex.: "Frota - TMX", "CDT", "Compras", "T.I.", "Financeiro", "Recursos Humanos").
function areaPorNome_(texto) {
  var n = norm_(texto);
  if (!n) return '';
  if (/frota/.test(n)) return 'Frota';
  if (/\bcdt\b|logistic|expedic|centro de distrib/.test(n)) return 'Logística';
  if (/compras|suprimentos/.test(n)) return 'Suprimentos';
  if (/^t\.?\s?i\.?$|\bti\b|t\.i\.|tecnologia/.test(n)) return 'TI';
  if (/financ|controladoria|contabil/.test(n)) return 'Finanças';
  if (/recursos humanos|\brh\b/.test(n)) return 'RH';
  if (/marketing|\bmkt\b/.test(n)) return 'Marketing';
  if (/expans|arauco/.test(n)) return 'Expansão';
  if (/zeladoria|servicos gerais/.test(n)) return 'Zeladoria';
  if (/diretoria/.test(n)) return 'Diretoria';
  return '';
}

// Area de apoio pelo cargo, quando o fechamento nao traz o time (ex.: MOTORISTA = Frota).
function areaPorCargo_(cargo) {
  var n = norm_(cargo);
  if (/motorista/.test(n)) return 'Frota';
  if (/compras/.test(n)) return 'Suprimentos';
  if (/controladoria|financeiro|financas/.test(n)) return 'Finanças';
  if (/^ti\b|\bti\b|tecnologia/.test(n)) return 'TI';
  if (/\brh\b|recursos humanos/.test(n)) return 'RH';
  if (/expansao/.test(n)) return 'Expansão';
  if (/servicos gerais/.test(n)) return 'Zeladoria';
  if (/marketing/.test(n)) return 'Marketing';
  if (/logistic|expedicao/.test(n)) return 'Logística';
  return '';
}

// Setor de uma pessoa: pela(s) loja(s), pelo nome do setor comercial, pela area de apoio (time) ou pelo cargo. Sem nada: Outros.
function setorDoTexto_(texto, cargo) {
  var porLoja = setorDasLojas_(lojasDe_(texto));
  if (porLoja !== SETOR_BASE) return porLoja;
  return setorPorNome_(texto) || areaPorNome_(texto) || areaPorCargo_(cargo) || SETOR_BASE;
}

// Setor pelas lojas. Sem loja = Base. Lojas de setores diferentes: vale o setor da primeira.
function setorDasLojas_(lojas) {
  if (!lojas.length) return SETOR_BASE;
  for (var i = 0; i < lojas.length; i++) {
    for (var k in SETORES_LOJAS) { if (SETORES_LOJAS[k].indexOf(lojas[i]) !== -1) return k; }
  }
  return SETOR_BASE;
}

// Quem aparece como "responsavel" na lista, pelo cargo escrito no fechamento: multiplicador(a), supervisor comercial,
// apoio responsavel (e qualquer cargo com "responsavel") = lider; gestor = gestor; RH = rh. O RH pode corrigir na aba Lideres.
function papelPeloCargo_(cargo) {
  var n = norm_(cargo);
  if (/\brh\b|recursos humanos/.test(n)) return 'rh';
  if (/\bgestor/.test(n)) return 'gestor';
  if (/multiplicador|supervisor|respons[a]vel/.test(n)) return 'lider';
  return '';
}

function setorDoLider_(papel, lojasTexto, cargo) {
  return setorDoTexto_(lojasTexto, cargo);
}

function ativoSim_(v) { var a = norm_(v || 'sim'); return a !== 'nao'; }

// Linhas do Factorial (objetos com nome, sobrenome, desligamento, cargo, equipe, motivo) -> colaboradores ativos.
function colaboradoresDoFactorial_(linhas) {
  var usados = {}, out = [];
  linhas.forEach(function (l) {
    var nome = String(l.nome || '').trim(), sob = String(l.sobrenome || '').trim();
    if (!nome) return;
    if (String(l.desligamento == null ? '' : l.desligamento).trim() !== '') return;
    if (String(l.motivo || '').trim() !== '') return;
    if (/contabilidade dp/i.test(sob)) return;
    var completo = (nome + ' ' + sob).trim();
    var id = slug_(completo) || novoId_('c'), base = id, n = 2;
    while (usados[id]) { id = base + '-' + n++; }
    usados[id] = true;
    var lojas = lojasDe_(l.equipe);
    out.push({ id: id, nome: completo, cargo: String(l.cargo || '').trim(), lojas: String(l.equipe || '').trim(),
      setor: setorDoTexto_(l.equipe, l.cargo), responsavel: '', ativo: 'sim' });
  });
  return out;
}

function intersecta_(a, b) { return a.some(function (x) { return b.indexOf(x) !== -1; }); }

// Une a lista de lideres que ja esta na planilha (PIN, papel e gestor editados a mao ficam) com os que vem do Factorial.
// gerarPin: funcao que devolve um PIN novo (texto).
function mesclarLideres_(existentes, colabs, gerarPin) {
  var porNome = {};
  colabs.forEach(function (c) { porNome[c.nome] = c; });
  var vistos = {}, linhas = [];
  function completar(l, c) {
    var papel = String(l.papel || '').trim().toLowerCase() || (c ? (papelPeloCargo_(c.cargo) || 'lider') : 'lider');
    var lojas = String(l.lojas || '').trim() || (c ? c.lojas : '');
    return { nome: String(l.nome).trim(), pin: String(l.pin == null ? '' : l.pin).trim() || gerarPin(), papel: papel,
      gestor: String(l.gestor || '').trim(), setor: setorDoLider_(papel, lojas, c ? c.cargo : ''), lojas: lojas };
  }
  existentes.forEach(function (l) {
    if (!String(l.nome || '').trim()) return;
    var f = completar(l, porNome[String(l.nome).trim()]);
    vistos[f.nome] = true; linhas.push(f);
  });
  colabs.forEach(function (c) {
    var p = papelPeloCargo_(c.cargo);
    if (!p || vistos[c.nome]) return;
    var f = completar({ nome: c.nome, papel: p, lojas: c.lojas }, c);
    vistos[f.nome] = true; linhas.push(f);
  });
  var gestores = linhas.filter(function (l) { return l.papel === 'gestor' && lojasDe_(l.lojas).length; });
  linhas.forEach(function (l) {
    if (l.gestor || l.papel !== 'lider') return;
    var minhas = lojasDe_(l.lojas);
    var g = gestores.filter(function (x) { return intersecta_(minhas, lojasDe_(x.lojas)); })[0];
    if (g) l.gestor = g.nome;
  });
  return linhas.sort(function (a, b) { return (a.setor + a.nome) < (b.setor + b.nome) ? -1 : 1; });
}

// Quem o lider acompanha: 1) quem tem o nome dele na coluna "responsavel"; 2) quem trabalha na(s) mesma(s) loja(s);
// 3) quem e do mesmo setor. O RH ve todos. Ele mesmo nunca entra.
function equipeDe_(lider, colabs) {
  var outros = colabs.filter(function (c) { return c.nome !== lider.nome && ativoSim_(c.ativo); });
  if (String(lider.papel || '').toLowerCase() === 'rh') return outros;
  outros = outros.filter(function (c) { var p = papelPeloCargo_(c.cargo); return p !== 'gestor' && p !== 'rh'; }); // gestores e RH nao sao equipe de ninguem
  var explicita = outros.filter(function (c) { return String(c.responsavel || '').trim() === lider.nome; });
  if (explicita.length) return explicita;
  var minhas = lojasDe_(lider.lojas);
  if (minhas.length) {
    var porLoja = outros.filter(function (c) { return intersecta_(minhas, lojasDe_(c.lojas)); });
    if (porLoja.length) return porLoja;
  }
  return outros.filter(function (c) { return c.setor === lider.setor; });
}

// ---------- fechamento (planilha mensal; a ultima aba com tabela de pessoas e a mais nova) ----------
function nomeBonito_(s) {
  s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  if (s !== s.toUpperCase()) return s;
  return s.toLowerCase().split(' ').map(function (p, i) {
    return (i > 0 && /^(de|da|do|das|dos|e)$/.test(p)) ? p : p.charAt(0).toUpperCase() + p.slice(1);
  }).join(' ');
}

function acharColuna_(celulas, re) {
  for (var i = 0; i < celulas.length; i++) { if (re.test(celulas[i])) return i; }
  return -1;
}

// Le a matriz de valores de UMA aba. Procura nas primeiras linhas o cabecalho (nome + cargo [+ loja]) e le as pessoas abaixo.
// So le nome, cargo e loja: salarios e descontos nunca sao copiados.
function lerFechamento_(m) {
  for (var i = 0; i < Math.min(m.length, 30); i++) {
    var cel = m[i].map(norm_);
    var iNome = acharColuna_(cel, /^(nome|nome completo|colaborador|funcionario|nome do colaborador|nome do funcionario)\b/);
    var iCargo = acharColuna_(cel, /^(cargo|funcao|emprego)\b/);
    if (iNome < 0 || iCargo < 0) continue;
    var iLoja = acharColuna_(cel, /^(loja|setor|equipe|filial|unidade|departamento|local|centro de custo)\b/);
    var pessoas = [], secao = '';
    var ehLojaTexto = function (v) { return /loja\s*0*\d+/i.test(String(v == null ? '' : v)); };
    var ehSetorTexto = function (v) { var t = String(v == null ? '' : v).trim(); return t.length < 40 && (setorPorNome_(t) !== '' || areaPorNome_(t) !== '') && !/\d{3,}/.test(t); };
    for (var r = i + 1; r < m.length; r++) {
      var nome = String(m[r][iNome] == null ? '' : m[r][iNome]).trim();
      var cargo = String(m[r][iCargo] == null ? '' : m[r][iCargo]).trim();
      // linha de titulo de secao ("LOJA 07" sozinha, sem cargo): vale para as pessoas abaixo ate o proximo titulo
      if (!cargo) {
        var tit = m[r].filter(function (v) { return ehLojaTexto(v) || ehSetorTexto(v); })[0];
        if (tit !== undefined) secao = String(tit);
        else if (!nome && m[r].every(function (v) { return String(v == null ? '' : v).trim() === ''; })) { /* linha em branco: mantem a secao */ }
        continue;
      }
      if (!nome || /^(sub)?total\b/i.test(norm_(nome)) || nome.split(' ').length < 2) continue;
      var equipe = '';
      if (iLoja >= 0) {
        var v = m[r][iLoja];
        var texto = (typeof v === 'number' || /^\d{1,2}$/.test(String(v).trim())) ? 'Loja ' + v : String(v == null ? '' : v).trim();
        if (lojasDe_(texto).length || setorPorNome_(texto) || areaPorNome_(texto)) equipe = texto; else equipe = '';
        var bruto = texto;
      }
      if (!equipe) { // 2) qualquer celula da linha com "Loja nn"; 3) titulo de secao acima; 4) o texto da coluna (ex.: Financeiro)
        for (var c = 0; c < m[r].length; c++) { if (c !== iNome && ehLojaTexto(m[r][c])) { equipe = String(m[r][c]); break; } }
        if (!equipe) { for (var c2 = 0; c2 < m[r].length; c2++) { if (c2 !== iNome && c2 !== iCargo && ehSetorTexto(m[r][c2])) { equipe = String(m[r][c2]); break; } } }
        if (!equipe && secao) equipe = secao;
        if (!equipe && typeof bruto === 'string') equipe = bruto;
      }
      pessoas.push({ nome: nomeBonito_(nome), cargo: cargo, equipe: equipe });
    }
    if (!pessoas.length) continue;
    var valores = {}; pessoas.forEach(function (p) { var k = String(p.equipe || '(vazio)').toUpperCase().slice(0, 40); valores[k] = (valores[k] || 0) + 1; });
    return { ok: true, valoresLoja: valores, linhaCabecalho: i + 1, colunas: { nome: String(m[i][iNome]), cargo: String(m[i][iCargo]), loja: iLoja >= 0 ? String(m[i][iLoja]) : '(procurei "Loja nn" em cada linha)' }, pessoas: pessoas };
  }
  return { ok: false, pessoas: [] };
}

// Resumo sem nomes: quantos por cargo e por setor (para conferir se o app entendeu o fechamento).
function resumoDoFechamento_(pessoas) {
  var porCargo = {}, porSetor = {}, semLoja = 0;
  pessoas.forEach(function (p) {
    if (setorDoTexto_(p.equipe, p.cargo) === SETOR_BASE) semLoja++;
    var c = p.cargo.toUpperCase(); porCargo[c] = (porCargo[c] || 0) + 1;
    var s = setorDoTexto_(p.equipe, p.cargo); porSetor[s] = (porSetor[s] || 0) + 1;
  });
  return { porCargo: porCargo, porSetor: porSetor, semLoja: semLoja };
}

// Devolve a lista de erros (em portugues). Lista vazia = pode salvar.
function validarAcomp_(a) {
  var erros = [];
  a = a || {};
  var temFoto = (a.fotos || []).length > 0;
  if (!a.pessoaId) erros.push('Escolha o colaborador.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(a.data || '')) erros.push('Coloque a data.');
  if (!temFoto && !String(a.conversado || '').trim()) erros.push('Escreva o que foi conversado (ou anexe a foto das anotações).');
  if (!temFoto && !String(a.missao || '').trim()) erros.push('Escreva a missão de campo dos próximos 15 dias (ou anexe a foto).');
  if (a.gravou && !String(a.resumo || '').trim()) erros.push('Você marcou que gravou: cole o resumo da gravação (ou desmarque).');
  if ((a.fotos || []).length > 4) erros.push('Anexe no máximo 4 fotos.');
  return erros;
}

function ordenarAcomps_(acomps) {
  return acomps.slice().sort(function (x, y) {
    return (x.data + (x.criadoEm || '')) < (y.data + (y.criadoEm || '')) ? -1 : 1;
  });
}

function acompsDaPessoa_(acomps, pessoaId) {
  return ordenarAcomps_(acomps.filter(function (a) { return a.pessoaId === pessoaId; }));
}

function contaIds_(texto) { return String(texto || '').split(',').filter(function (x) { return x.trim(); }).length; }

function ultimoDaPessoa_(acomps, pessoaId) {
  var l = acompsDaPessoa_(acomps, pessoaId);
  return l.length ? l[l.length - 1] : null;
}

// Situacao de uma pessoa: quantos acompanhamentos, ultimo, se esta em dia, e a missao que ainda espera resultado.
function statusPessoa_(acomps, pessoaId, hoje) {
  var l = acompsDaPessoa_(acomps, pessoaId);
  if (!l.length) return { total: 0, ultimo: '', dias: null, status: 'nunca', missaoPendente: '' };
  var u = l[l.length - 1];
  var dias = diasEntre_(u.data, hoje);
  return {
    total: l.length,
    ultimo: u.data,
    dias: dias,
    status: dias > DIAS_ALERTA ? 'atrasado' : 'em dia',
    missaoPendente: u.resultado ? '' : (u.missao || '')
  };
}

// Quem o usuario pode ver: rh = todos; gestor = os lideres dele (coluna "gestor") e ele mesmo; lider = so ele.
function nomesVisiveis_(usuario, lideres) {
  var papel = String(usuario.papel || '').toLowerCase();
  return lideres.filter(function (l) {
    if (papel === 'rh') return true;
    if (papel === 'gestor') return l.nome === usuario.nome || String(l.gestor || '') === usuario.nome;
    return l.nome === usuario.nome;
  }).map(function (l) { return l.nome; });
}

// Pode ver a pessoa (e gerar o PDF): rh sempre; os demais, se ela esta na equipe de um lider que ele enxerga ou ja teve acompanhamento com ele.
function podeVerPessoa_(usuario, lideres, colabs, acomps, pessoa) {
  if (String(usuario.papel || '').toLowerCase() === 'rh') return true;
  var visiveis = nomesVisiveis_(usuario, lideres);
  if (acomps.some(function (a) { return a.pessoaId === pessoa.id && visiveis.indexOf(a.lider) !== -1; })) return true;
  return lideres.some(function (l) {
    return visiveis.indexOf(l.nome) !== -1 && equipeDe_(l, colabs).some(function (c) { return c.id === pessoa.id; });
  });
}

// Painel do gestor: por lider, a equipe e a situacao de cada um.
function painelGestor_(usuario, lideres, colabs, acomps, hoje) {
  var visiveis = nomesVisiveis_(usuario, lideres);
  var mes = hoje.slice(0, 7);
  var saida = { hoje: hoje, lideres: [], totais: { lideres: 0, pessoas: 0, acompanhamentosMes: 0, atrasados: 0, nunca: 0 } };
  var nomePessoa = {};
  colabs.forEach(function (c) { nomePessoa[c.id] = c.nome; });
  saida.recentes = ordenarAcomps_(acomps.filter(function (a) { return visiveis.indexOf(a.lider) !== -1; })).reverse().slice(0, 8).map(function (a) {
    return { id: a.id, data: a.data, pessoa: nomePessoa[a.pessoaId] || a.pessoaId, lider: a.lider, fotos: contaIds_(a.fotos) };
  });
  visiveis.forEach(function (nome) {
    var l = lideres.filter(function (x) { return x.nome === nome; })[0];
    var propAcomps = acomps.filter(function (a) { return a.lider === nome; });
    var linhas = equipeDe_(l, colabs).map(function (p) {
      var s = statusPessoa_(propAcomps, p.id, hoje);
      var docs = acompsDaPessoa_(propAcomps, p.id).reverse().map(function (a) { return { id: a.id, data: a.data, fotos: contaIds_(a.fotos) }; });
      return { id: p.id, nome: p.nome, loja: p.lojas, cargo: p.cargo, total: s.total, ultimo: s.ultimo, dias: s.dias, status: s.status, missaoPendente: s.missaoPendente, docs: docs };
    });
    var doMes = propAcomps.filter(function (a) { return String(a.data).slice(0, 7) === mes; }).length;
    var resumo = {
      pessoas: linhas.length, acompanhamentosMes: doMes,
      emDia: linhas.filter(function (x) { return x.status === 'em dia'; }).length,
      atrasados: linhas.filter(function (x) { return x.status === 'atrasado'; }).length,
      nunca: linhas.filter(function (x) { return x.status === 'nunca'; }).length
    };
    saida.lideres.push({ nome: nome, setor: l.setor, resumo: resumo, pessoas: linhas });
    saida.totais.lideres++;
    saida.totais.pessoas += resumo.pessoas;
    saida.totais.acompanhamentosMes += doMes;
    saida.totais.atrasados += resumo.atrasados;
    saida.totais.nunca += resumo.nunca;
  });
  return saida;
}

// HTML do relatorio de uma pessoa (vira PDF). Um bloco por acompanhamento, do mais antigo ao mais novo.
function htmlRelatorio_(pessoa, acomps, liderNome, logo, hoje, opcoes) {
  opcoes = opcoes || {};
  var l = acompsDaPessoa_(acomps, pessoa.id);
  var blocos = l.map(function (a, i) {
    var partes = [];
    if (a.intencao) partes.push('<div class="rot">O que eu queria que mudasse</div><p>' + esc_(a.intencao) + '</p>');
    if (a.conversado) partes.push('<div class="rot">O que foi conversado</div><p>' + esc_(a.conversado) + '</p>');
    if (a.resumo) partes.push('<div class="rot">Resumo da gravação</div><p>' + esc_(a.resumo) + '</p>');
    var fotos = (a.fotosUri || []);
    if (fotos.length) partes.push('<div class="rot">Anotações do acompanhamento (foto)</div><div class="fotos">' + fotos.map(function (u) { return '<img src="' + u + '">'; }).join('') + '</div>');
    if (a.missao) partes.push('<div class="rot">Missão de campo (15 dias)</div><p>' + esc_(a.missao) + '</p>');
    var res = a.resultado
      ? '<div class="res"><div class="rot">Resultado que a pessoa trouxe</div><p>' + esc_(a.resultado) + '</p></div>'
      : '<div class="res vazio"><div class="rot">Resultado que a pessoa trouxe</div><p>Aguardando o próximo acompanhamento.</p></div>';
    return '<div class="bloco' + (fotos.length ? ' comfoto' : '') + '"><div class="topo"><span class="n">Acompanhamento ' + (i + 1) + '</span><span class="d">' + dataBR_(a.data) + '</span></div>' +
      partes.join('') + res + '</div>';
  }).join('');
  if (!l.length) blocos = '<p class="vazio">Ainda não há acompanhamentos registrados.</p>';
  var pri = l.length ? dataBR_(l[0].data) : '-';
  var ult = l.length ? dataBR_(l[l.length - 1].data) : '-';
  var css = '@page{size:A4;margin:14mm}*{box-sizing:border-box}body{font-family:Arial,Helvetica,sans-serif;color:#133A83;margin:0}' +
    'header{background:#EEEEEE;border-radius:8px;padding:8px 14px;display:flex;justify-content:space-between;align-items:center}' +
    'header img{height:34px}.ttl{font-family:Georgia,serif;font-size:21px;color:#EC6A0B}' +
    '.ident{margin:12px 0 6px;font-size:13px}.ident b{color:#EC6A0B}' +
    '.kpis{display:flex;gap:10px;margin:8px 0 14px}.kpi{flex:1;background:#EEEEEE;border-radius:8px;padding:8px 10px;text-align:center}' +
    '.kpi .v{font-size:20px;font-weight:bold}.kpi .t{font-size:10px;color:#556}' +
    '.bloco{border:1.5px solid #EC6A0B;border-radius:10px;padding:10px 14px;margin-bottom:12px;page-break-inside:avoid}' +
    '.topo{display:flex;justify-content:space-between;margin-bottom:4px;font-weight:bold}.n{color:#EC6A0B}' +
    '.rot{font-size:10px;letter-spacing:.6px;text-transform:uppercase;color:#EC6A0B;font-weight:bold;margin-top:7px}' +
    'p{margin:2px 0 0;font-size:12.5px;line-height:1.45}.res{background:#EEEEEE;border-radius:8px;padding:6px 10px;margin-top:8px}' +
    '.res.vazio p,.vazio{color:#778}.comfoto{page-break-inside:auto}.fotos img{display:block;max-width:100%;max-height:230mm;margin-top:4px;border:1px solid #bbb;border-radius:6px;page-break-inside:avoid}.rodape{font-size:10px;color:#778;text-align:center;margin-top:10px}';
  return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><style>' + css + '</style></head><body>' +
    '<header>' + (logo ? '<img src="' + logo + '">' : '<b>TINTOMAX</b>') + '<div class="ttl">Relatório de Acompanhamento</div></header>' +
    '<div class="ident"><b>Nome:</b> ' + esc_(pessoa.nome) + ' &nbsp; <b>Loja:</b> ' + esc_(pessoa.lojas || pessoa.loja) +
    (pessoa.cargo ? ' &nbsp; <b>Cargo:</b> ' + esc_(pessoa.cargo) : '') + ' &nbsp; <b>Líder:</b> ' + esc_(liderNome) + '</div>' +
    (opcoes.kpis ? '<div class="kpis">' + opcoes.kpis.map(function (k) { return '<div class="kpi"><div class="v">' + esc_(k[0]) + '</div><div class="t">' + esc_(k[1]) + '</div></div>'; }).join('') + '</div>' :
    '<div class="kpis"><div class="kpi"><div class="v">' + l.length + '</div><div class="t">acompanhamentos</div></div>' +
    '<div class="kpi"><div class="v">' + pri + '</div><div class="t">primeiro</div></div>' +
    '<div class="kpi"><div class="v">' + ult + '</div><div class="t">último</div></div></div>') +
    blocos + '<div class="rodape">Gerado em ' + dataBR_(hoje) + '</div></body></html>';
}

if (typeof module !== 'undefined') {
  module.exports = { DIAS_ALERTA: DIAS_ALERTA, ORDEM_SETORES: ORDEM_SETORES, areaPorNome_: areaPorNome_, areaPorCargo_: areaPorCargo_, SETOR_BASE: SETOR_BASE, hojeStr_: hojeStr_, diasEntre_: diasEntre_, dataBR_: dataBR_,
    esc_: esc_, novoId_: novoId_, norm_: norm_, slug_: slug_, lojasDe_: lojasDe_, setorDasLojas_: setorDasLojas_, setorPorNome_: setorPorNome_, setorDoTexto_: setorDoTexto_, papelPeloCargo_: papelPeloCargo_, nomeBonito_: nomeBonito_, lerFechamento_: lerFechamento_, resumoDoFechamento_: resumoDoFechamento_,
    colaboradoresDoFactorial_: colaboradoresDoFactorial_, mesclarLideres_: mesclarLideres_, equipeDe_: equipeDe_,
    validarAcomp_: validarAcomp_, ordenarAcomps_: ordenarAcomps_, acompsDaPessoa_: acompsDaPessoa_, contaIds_: contaIds_, ultimoDaPessoa_: ultimoDaPessoa_,
    statusPessoa_: statusPessoa_, nomesVisiveis_: nomesVisiveis_, podeVerPessoa_: podeVerPessoa_, painelGestor_: painelGestor_, htmlRelatorio_: htmlRelatorio_ };
}
