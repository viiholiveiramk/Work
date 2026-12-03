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

// Devolve a lista de erros (em portugues). Lista vazia = pode salvar.
function validarAcomp_(a) {
  var erros = [];
  a = a || {};
  if (!a.pessoaId) erros.push('Escolha a pessoa.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(a.data || '')) erros.push('Coloque a data.');
  if (!String(a.conversado || '').trim()) erros.push('Escreva o que foi conversado.');
  if (!String(a.missao || '').trim()) erros.push('Escreva a missão de campo dos próximos 15 dias.');
  if (a.gravou && !String(a.resumo || '').trim()) erros.push('Você marcou que gravou: cole o resumo da gravação (ou desmarque).');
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

function podeVerPessoa_(usuario, lideres, pessoa) {
  return nomesVisiveis_(usuario, lideres).indexOf(pessoa.lider) !== -1;
}

// Painel do gestor: por lider, as pessoas e a situacao de cada uma.
function painelGestor_(usuario, lideres, pessoas, acomps, hoje) {
  var visiveis = nomesVisiveis_(usuario, lideres);
  var mes = hoje.slice(0, 7);
  var saida = { hoje: hoje, lideres: [], totais: { lideres: 0, pessoas: 0, acompanhamentosMes: 0, atrasados: 0, nunca: 0 } };
  visiveis.forEach(function (nome) {
    var ps = pessoas.filter(function (p) { return p.lider === nome && String(p.ativo || 'sim').toLowerCase() !== 'não' && String(p.ativo || 'sim').toLowerCase() !== 'nao'; });
    var linhas = ps.map(function (p) {
      var s = statusPessoa_(acomps, p.id, hoje);
      return { id: p.id, nome: p.nome, loja: p.loja, cargo: p.cargo, total: s.total, ultimo: s.ultimo, dias: s.dias, status: s.status, missaoPendente: s.missaoPendente };
    });
    var doMes = acomps.filter(function (a) { return a.lider === nome && String(a.data).slice(0, 7) === mes; }).length;
    var resumo = {
      pessoas: linhas.length,
      acompanhamentosMes: doMes,
      emDia: linhas.filter(function (x) { return x.status === 'em dia'; }).length,
      atrasados: linhas.filter(function (x) { return x.status === 'atrasado'; }).length,
      nunca: linhas.filter(function (x) { return x.status === 'nunca'; }).length
    };
    saida.lideres.push({ nome: nome, resumo: resumo, pessoas: linhas });
    saida.totais.lideres++;
    saida.totais.pessoas += resumo.pessoas;
    saida.totais.acompanhamentosMes += doMes;
    saida.totais.atrasados += resumo.atrasados;
    saida.totais.nunca += resumo.nunca;
  });
  return saida;
}

// HTML do relatorio de uma pessoa (vira PDF). Um bloco por acompanhamento, do mais antigo ao mais novo.
function htmlRelatorio_(pessoa, acomps, liderNome, logo, hoje) {
  var l = acompsDaPessoa_(acomps, pessoa.id);
  var blocos = l.map(function (a, i) {
    var partes = [];
    if (a.intencao) partes.push('<div class="rot">O que eu queria que mudasse</div><p>' + esc_(a.intencao) + '</p>');
    partes.push('<div class="rot">O que foi conversado</div><p>' + esc_(a.conversado) + '</p>');
    if (a.resumo) partes.push('<div class="rot">Resumo da gravação</div><p>' + esc_(a.resumo) + '</p>');
    partes.push('<div class="rot">Missão de campo (15 dias)</div><p>' + esc_(a.missao) + '</p>');
    var res = a.resultado
      ? '<div class="res"><div class="rot">Resultado que a pessoa trouxe</div><p>' + esc_(a.resultado) + '</p></div>'
      : '<div class="res vazio"><div class="rot">Resultado que a pessoa trouxe</div><p>Aguardando o próximo acompanhamento.</p></div>';
    return '<div class="bloco"><div class="topo"><span class="n">Acompanhamento ' + (i + 1) + '</span><span class="d">' + dataBR_(a.data) + '</span></div>' +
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
    '.res.vazio p,.vazio{color:#778}.rodape{font-size:10px;color:#778;text-align:center;margin-top:10px}';
  return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><style>' + css + '</style></head><body>' +
    '<header>' + (logo ? '<img src="' + logo + '">' : '<b>TINTOMAX</b>') + '<div class="ttl">Relatório de Acompanhamento</div></header>' +
    '<div class="ident"><b>Nome:</b> ' + esc_(pessoa.nome) + ' &nbsp; <b>Loja:</b> ' + esc_(pessoa.loja) +
    (pessoa.cargo ? ' &nbsp; <b>Cargo:</b> ' + esc_(pessoa.cargo) : '') + ' &nbsp; <b>Líder:</b> ' + esc_(liderNome) + '</div>' +
    '<div class="kpis"><div class="kpi"><div class="v">' + l.length + '</div><div class="t">acompanhamentos</div></div>' +
    '<div class="kpi"><div class="v">' + pri + '</div><div class="t">primeiro</div></div>' +
    '<div class="kpi"><div class="v">' + ult + '</div><div class="t">último</div></div></div>' +
    blocos + '<div class="rodape">Gerado em ' + dataBR_(hoje) + '</div></body></html>';
}

if (typeof module !== 'undefined') {
  module.exports = { DIAS_ALERTA: DIAS_ALERTA, hojeStr_: hojeStr_, diasEntre_: diasEntre_, dataBR_: dataBR_, esc_: esc_, novoId_: novoId_,
    validarAcomp_: validarAcomp_, ordenarAcomps_: ordenarAcomps_, acompsDaPessoa_: acompsDaPessoa_, ultimoDaPessoa_: ultimoDaPessoa_,
    statusPessoa_: statusPessoa_, nomesVisiveis_: nomesVisiveis_, podeVerPessoa_: podeVerPessoa_, painelGestor_: painelGestor_, htmlRelatorio_: htmlRelatorio_ };
}
