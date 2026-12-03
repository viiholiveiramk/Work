// Testes do app de acompanhamentos com pessoas INVENTADAS. Rodar: node tests/acompanhamento.test.js
const assert = require('node:assert/strict');
const path = require('node:path');
const L = require('../app-acompanhamento/Logica.gs');
const { carregarApp } = require('./fake-google.js');

let ok = 0;
function t(nome, fn) { fn(); ok++; console.log('ok -', nome); }

const A = (id, pessoaId, data, extra) => Object.assign({ id, pessoaId, lider: 'Lia Teste', data, conversado: 'c', missao: 'm', resultado: '', criadoEm: data }, extra || {});

t('validacao pede pessoa, data, conversa e missao; gravou exige resumo', () => {
  assert.equal(L.validarAcomp_({}).length, 4);
  assert.deepEqual(L.validarAcomp_({ pessoaId: 'p1', data: '2026-11-10', conversado: 'x', missao: 'y' }), []);
  assert.equal(L.validarAcomp_({ pessoaId: 'p1', data: '2026-11-10', conversado: 'x', missao: 'y', gravou: true }).length, 1);
});

t('status da pessoa: nunca, em dia, atrasado e missao pendente', () => {
  const ac = [A('1', 'p1', '2026-11-01', { resultado: 'fez' }), A('2', 'p1', '2026-11-20', { missao: 'estudar' })];
  assert.equal(L.statusPessoa_(ac, 'p9', '2026-11-25').status, 'nunca');
  const s = L.statusPessoa_(ac, 'p1', '2026-11-25');
  assert.equal(s.total, 2); assert.equal(s.dias, 5); assert.equal(s.status, 'em dia'); assert.equal(s.missaoPendente, 'estudar');
  assert.equal(L.statusPessoa_(ac, 'p1', '2026-12-10').status, 'atrasado'); // 20 dias
});

const lideres = [
  { nome: 'Lia Teste', pin: '1', papel: 'lider', gestor: 'Gil Teste' },
  { nome: 'Leo Teste', pin: '2', papel: 'lider', gestor: 'Outro Gestor' },
  { nome: 'Gil Teste', pin: '3', papel: 'gestor', gestor: '' },
  { nome: 'Rita RH', pin: '4', papel: 'rh', gestor: '' },
];
t('quem ve quem: lider so ele, gestor os dele, rh todos', () => {
  assert.deepEqual(L.nomesVisiveis_(lideres[0], lideres), ['Lia Teste']);
  assert.deepEqual(L.nomesVisiveis_(lideres[2], lideres).sort(), ['Gil Teste', 'Lia Teste']);
  assert.equal(L.nomesVisiveis_(lideres[3], lideres).length, 4);
});

t('painel do gestor conta pessoas, mes, atrasados e nunca acompanhados', () => {
  const pessoas = [
    { id: 'p1', lider: 'Lia Teste', nome: 'Ana', loja: 'Loja 01', ativo: 'sim' },
    { id: 'p2', lider: 'Lia Teste', nome: 'Beto', loja: 'Loja 01', ativo: 'sim' },
    { id: 'p3', lider: 'Lia Teste', nome: 'Cris', loja: 'Loja 02', ativo: 'não' },
    { id: 'p4', lider: 'Leo Teste', nome: 'Dani', loja: 'Loja 03', ativo: 'sim' },
  ];
  const ac = [A('1', 'p1', '2026-11-20'), A('2', 'p2', '2026-10-01'), A('3', 'p4', '2026-11-22', { lider: 'Leo Teste' })];
  const p = L.painelGestor_(lideres[2], lideres, pessoas, ac, '2026-11-25');
  assert.equal(p.lideres.length, 2);
  const lia = p.lideres.find((x) => x.nome === 'Lia Teste');
  assert.equal(lia.resumo.pessoas, 2); assert.equal(lia.resumo.emDia, 1); assert.equal(lia.resumo.atrasados, 1); assert.equal(lia.resumo.acompanhamentosMes, 1);
  assert.equal(p.totais.pessoas, 2); // Leo nao e do Gil
  const rh = L.painelGestor_(lideres[3], lideres, pessoas, ac, '2026-11-25');
  assert.equal(rh.totais.pessoas, 3);
});

t('relatorio em HTML: escapa texto, mostra resumo da gravacao e "aguardando"', () => {
  const ac = [A('1', 'p1', '2026-11-10', { conversado: 'falou <b>x</b>', gravou: 'sim', resumo: 'resumo da gravação', resultado: 'fez o curso' }),
    A('2', 'p1', '2026-11-24', { intencao: 'ficar mais clara' })];
  const h = L.htmlRelatorio_({ id: 'p1', nome: 'Ana', loja: 'Loja 01', cargo: 'Apoio' }, ac, 'Lia Teste', '', '2026-11-25');
  assert.ok(h.includes('falou &lt;b&gt;x&lt;/b&gt;'));
  assert.ok(h.includes('Resumo da gravação') && h.includes('fez o curso'));
  assert.ok(h.includes('Aguardando o próximo acompanhamento'));
  assert.ok(h.includes('Acompanhamento 2') && h.includes('10/11/2026'));
});

// ---- fluxo completo com Google falso ----
const arqs = ['Logica.gs', 'Codigo.gs'].map((f) => path.join(__dirname, '../app-acompanhamento/', f));
function appPronto() {
  const app = carregarApp(arqs);
  app.prepararPlanilha();
  const sl = app.ss.abas.Lideres; sl.linhas.length = 1;
  lideres.forEach((l) => sl.appendRow([l.nome, l.pin, l.papel, l.gestor]));
  return app;
}

t('preparar planilha cria as 3 abas e a lista de nomes', () => {
  const app = appPronto();
  assert.deepEqual(Object.keys(app.ss.abas).sort(), ['Acompanhamentos', 'Lideres', 'Pessoas']);
  assert.equal(app.api_nomes().length, 4);
});

t('login: PIN errado nao entra; PIN certo entra', () => {
  const app = appPronto();
  assert.throws(() => app.api_login('Lia Teste', '9'), /incorreto/);
  assert.throws(() => app.api_login('Lia Teste', ''), /incorreto/);
  assert.equal(app.api_login('Lia Teste', '1').papel, 'lider');
});

t('fluxo: cadastrar pessoa, 2 acompanhamentos, resultado anterior vai para a linha certa', () => {
  const app = appPronto();
  const ana = app.api_salvarPessoa('Lia Teste', '1', { nome: 'Ana Teste', loja: 'Loja 01', cargo: 'Apoio' });
  assert.throws(() => app.api_salvarPessoa('Lia Teste', '1', { nome: '', loja: 'x' }), /nome/);
  const r1 = app.api_salvarAcomp('Lia Teste', '1', { pessoaId: ana.id, data: '2026-11-10', conversado: 'primeira', missao: 'fazer curso' });
  assert.equal(r1.total, 1);
  const r2 = app.api_salvarAcomp('Lia Teste', '1', { pessoaId: ana.id, data: '2026-11-24', conversado: 'segunda', missao: 'atender pintor', gravou: true, resumo: 'resumo gravação', resultadoAnterior: 'concluiu o curso' });
  assert.equal(r2.total, 2);
  const d = app.api_dados('Lia Teste', '1');
  const antigo = d.acomps.find((a) => a.conversado === 'primeira');
  assert.equal(antigo.resultado, 'concluiu o curso');
  assert.equal(d.acomps.find((a) => a.conversado === 'segunda').resultado, '');
  assert.equal(d.pessoas[0].total, 2);
  assert.equal(d.ultimas[ana.id].missao, 'atender pintor');
});

t('lider nao salva acompanhamento de pessoa de outro lider', () => {
  const app = appPronto();
  const dani = app.api_salvarPessoa('Leo Teste', '2', { nome: 'Dani', loja: 'Loja 03' });
  assert.throws(() => app.api_salvarAcomp('Lia Teste', '1', { pessoaId: dani.id, data: '2026-11-10', conversado: 'x', missao: 'y' }), /não é da sua equipe/);
});

t('painel: lider comum e barrado; gestor ve so a equipe dele', () => {
  const app = appPronto();
  app.api_salvarPessoa('Lia Teste', '1', { nome: 'Ana', loja: 'Loja 01' });
  app.api_salvarPessoa('Leo Teste', '2', { nome: 'Dani', loja: 'Loja 03' });
  assert.throws(() => app.api_painel('Lia Teste', '1'), /só para gestores/);
  const p = app.api_painel('Gil Teste', '3');
  assert.equal(p.totais.pessoas, 1);
  assert.equal(app.api_painel('Rita RH', '4').totais.pessoas, 2);
});

t('pdf: dono e gestor podem; outro lider nao', () => {
  const app = appPronto();
  const ana = app.api_salvarPessoa('Lia Teste', '1', { nome: 'Ana', loja: 'Loja 01' });
  app.api_salvarAcomp('Lia Teste', '1', { pessoaId: ana.id, data: '2026-11-10', conversado: 'x', missao: 'y' });
  const r = app.api_pdf('Lia Teste', '1', ana.id);
  assert.ok(Buffer.from(r.base64, 'base64').toString().startsWith('%PDF'));
  assert.ok(r.nome.includes('Ana'));
  assert.ok(app.api_pdf('Gil Teste', '3', ana.id).base64);
  assert.throws(() => app.api_pdf('Leo Teste', '2', ana.id), /não tem acesso/);
});

t('projeto independente (fora da planilha) cria a propria planilha', () => {
  const app = carregarApp(arqs, { independente: true });
  const msg = app.prepararPlanilha();
  assert.ok(msg.includes('docs.google.com'));
  assert.deepEqual(Object.keys(app.ss.abas).sort(), ['Acompanhamentos', 'Lideres', 'Pessoas']);
});

console.log('\n' + ok + ' testes ok');
