// Testes do app de acompanhamentos com pessoas INVENTADAS. Rodar: node tests/acompanhamento.test.js
const assert = require('node:assert/strict');
const path = require('node:path');
const L = require('../app-acompanhamento/Logica.gs');
const { carregarApp, FACTORIAL_TESTE, FECHAMENTO_TESTE, sal } = require('./fake-google.js');

let ok = 0;
function t(nome, fn) { fn(); ok++; console.log('ok -', nome); }
const A = (id, pessoaId, data, extra) => Object.assign({ id, pessoaId, lider: 'Lia Supervisora Teste', data, conversado: 'c', missao: 'm', resultado: '', criadoEm: data }, extra || {});

// ---- regras puras ----
t('validacao pede pessoa, data, conversa e missao; gravou exige resumo', () => {
  assert.equal(L.validarAcomp_({}).length, 4);
  assert.deepEqual(L.validarAcomp_({ pessoaId: 'p1', data: '2026-11-10', conversado: 'x', missao: 'y' }), []);
  assert.equal(L.validarAcomp_({ pessoaId: 'p1', data: '2026-11-10', conversado: 'x', missao: 'y', gravou: true }).length, 1);
});

t('lojas, setor e papel pelo cargo (mesmo mapa do painel de RH)', () => {
  assert.deepEqual(L.lojasDe_('Loja 04, Loja 18, Zeladoria'), [4, 18]);
  assert.equal(L.setorDasLojas_([7]), 'Sul');
  assert.equal(L.setorDasLojas_([12]), 'Sul');
  assert.equal(L.setorDasLojas_([]), L.SETOR_BASE);
  assert.equal(L.setorDasLojas_([99]), L.SETOR_BASE);
  assert.equal(L.papelPeloCargo_('SUPERVISOR COMERCIAL, Nivel 1'), 'lider');
  assert.equal(L.papelPeloCargo_('MULTIPLICADOR DE CAIXA, Auxiliar - 1'), 'lider');
  assert.equal(L.papelPeloCargo_('GESTOR DE TI, Nivel 2'), 'gestor');
  assert.equal(L.papelPeloCargo_('RH (RECURSOS HUMANOS), Analista - 2'), 'rh');
  assert.equal(L.papelPeloCargo_('APOIO COMERCIAL, Auxiliar - 2'), '');
});

const linhasF = FACTORIAL_TESTE.slice(1).map((l) => ({ nome: l[0], sobrenome: l[1], desligamento: l[3], cargo: l[5], equipe: l[6], motivo: l[8] }));
t('colaboradores: tira desligados, perfis de teste e o perfil do DP; nome completo e id sem acento', () => {
  const c = L.colaboradoresDoFactorial_(linhasF);
  const nomes = c.map((x) => x.nome);
  assert.ok(nomes.includes('Ana Apoio Teste'));
  assert.ok(!nomes.includes('Dani Sai Teste') && !nomes.includes('Eva Contabilidade DP') && !nomes.includes('Perfil Sem Uso'));
  assert.equal(c.find((x) => x.nome === 'Ana Apoio Teste').setor, 'Sul');
  const dup = L.colaboradoresDoFactorial_([{ nome: 'Joao', sobrenome: 'Silva', equipe: 'Loja 07' }, { nome: 'João', sobrenome: 'Silva', equipe: 'Loja 07' }]);
  assert.notEqual(dup[0].id, dup[1].id);
});

let seq = 1000; const gerar = () => String(++seq);
t('lideres: automaticos pelo cargo, com PIN, setor, gestor da loja; edicoes manuais ficam', () => {
  const colabs = L.colaboradoresDoFactorial_(linhasF);
  const l = L.mesclarLideres_([], colabs, gerar);
  const por = (n) => l.find((x) => x.nome === n);
  assert.equal(l.length, 4); // Lia, Leo, Gil, Rita
  assert.equal(por('Lia Supervisora Teste').papel, 'lider');
  assert.equal(por('Lia Supervisora Teste').setor, 'Sul');
  assert.equal(por('Lia Supervisora Teste').gestor, 'Gil Gestor Teste');
  assert.equal(por('Leo Multiplicador Teste').gestor, 'Gil Gestor Teste');
  assert.equal(por('Gil Gestor Teste').setor, 'Sul'); assert.equal(por('Rita RH Teste').setor, 'RH');
  assert.ok(por('Lia Supervisora Teste').pin);
  // rodar de novo mantem PIN e edicao; adicionar a mao uma pessoa vira lider com lojas/setor preenchidos
  const editado = l.map((x) => (x.nome === 'Lia Supervisora Teste' ? Object.assign({}, x, { pin: '4321', gestor: 'Outro Gestor' }) : x)).concat([{ nome: 'Ana Apoio Teste', pin: '', papel: 'lider', gestor: '', setor: '', lojas: '' }]);
  const l2 = L.mesclarLideres_(editado, colabs, gerar);
  assert.equal(l2.find((x) => x.nome === 'Lia Supervisora Teste').pin, '4321');
  assert.equal(l2.find((x) => x.nome === 'Lia Supervisora Teste').gestor, 'Outro Gestor');
  const ana = l2.find((x) => x.nome === 'Ana Apoio Teste');
  assert.equal(ana.lojas, 'Loja 07'); assert.equal(ana.setor, 'Sul'); assert.ok(ana.pin);
});

const colabs = L.colaboradoresDoFactorial_(linhasF);
const lideres = L.mesclarLideres_([], colabs, gerar);
const lia = lideres.find((x) => x.nome === 'Lia Supervisora Teste');
t('equipe: pela coluna responsavel; senao pela loja; senao pelo setor; ele mesmo nunca; rh ve todos', () => {
  const nomes = (l, c) => L.equipeDe_(l, c).map((x) => x.nome).sort();
  assert.deepEqual(nomes(lia, colabs), ['Ana Apoio Teste', 'Beto Consultor Teste']); // loja 07
  assert.deepEqual(nomes(lideres.find((x) => x.nome === 'Leo Multiplicador Teste'), colabs), ['Cris Caixa Teste']); // loja 12
  const gil = lideres.find((x) => x.nome === 'Gil Gestor Teste');
  assert.ok(nomes(gil, colabs).includes('Lia Supervisora Teste') && !nomes(gil, colabs).includes('Gil Gestor Teste'));
  // coluna responsavel manda sobre a loja
  const manual = colabs.map((c) => (c.nome === 'Cris Caixa Teste' ? Object.assign({}, c, { responsavel: 'Lia Supervisora Teste' }) : c));
  assert.deepEqual(nomes(lia, manual), ['Cris Caixa Teste']);
  // sem loja: cai no setor (Base)
  const rh = lideres.find((x) => x.papel === 'rh');
  assert.ok(nomes(rh, colabs).length >= 6);
});

t('quem ve quem: lider so ele, gestor os dele, rh todos', () => {
  const gil = lideres.find((x) => x.nome === 'Gil Gestor Teste'), rh = lideres.find((x) => x.papel === 'rh');
  assert.deepEqual(L.nomesVisiveis_(lia, lideres), ['Lia Supervisora Teste']);
  assert.deepEqual(L.nomesVisiveis_(gil, lideres).sort(), ['Gil Gestor Teste', 'Leo Multiplicador Teste', 'Lia Supervisora Teste']);
  assert.equal(L.nomesVisiveis_(rh, lideres).length, 4);
});

t('painel do gestor conta equipe, mes, atrasados e nunca acompanhados', () => {
  const gil = lideres.find((x) => x.nome === 'Gil Gestor Teste');
  const ana = colabs.find((c) => c.nome === 'Ana Apoio Teste'), beto = colabs.find((c) => c.nome === 'Beto Consultor Teste');
  const ac = [A('1', ana.id, '2026-11-20'), A('2', beto.id, '2026-10-01')];
  const p = L.painelGestor_(gil, lideres, colabs, ac, '2026-11-25');
  const l = p.lideres.find((x) => x.nome === 'Lia Supervisora Teste');
  assert.equal(l.resumo.pessoas, 2); assert.equal(l.resumo.emDia, 1); assert.equal(l.resumo.atrasados, 1); assert.equal(l.resumo.acompanhamentosMes, 1);
  assert.equal(l.setor, 'Sul');
  assert.equal(p.totais.lideres, 3);
});

t('status da pessoa: nunca, em dia, atrasado e missao pendente', () => {
  const ac = [A('1', 'p1', '2026-11-01', { resultado: 'fez' }), A('2', 'p1', '2026-11-20', { missao: 'estudar' })];
  assert.equal(L.statusPessoa_(ac, 'p9', '2026-11-25').status, 'nunca');
  const s = L.statusPessoa_(ac, 'p1', '2026-11-25');
  assert.equal(s.total, 2); assert.equal(s.dias, 5); assert.equal(s.status, 'em dia'); assert.equal(s.missaoPendente, 'estudar');
  assert.equal(L.statusPessoa_(ac, 'p1', '2026-12-10').status, 'atrasado');
});

t('relatorio em HTML: escapa texto, mostra resumo da gravacao e "aguardando"', () => {
  const ac = [A('1', 'p1', '2026-11-10', { conversado: 'falou <b>x</b>', gravou: 'sim', resumo: 'resumo da gravação', resultado: 'fez o curso' }), A('2', 'p1', '2026-11-24', { intencao: 'ficar mais clara' })];
  const h = L.htmlRelatorio_({ id: 'p1', nome: 'Ana', lojas: 'Loja 07', cargo: 'Apoio' }, ac, 'Lia', '', '2026-11-25');
  assert.ok(h.includes('falou &lt;b&gt;x&lt;/b&gt;') && h.includes('Resumo da gravação') && h.includes('fez o curso'));
  assert.ok(h.includes('Aguardando o próximo acompanhamento') && h.includes('Acompanhamento 2') && h.includes('10/11/2026') && h.includes('Loja 07'));
});

// ---- fluxo completo com Google falso ----
const arqs = ['Logica.gs', 'Codigo.gs'].map((f) => path.join(__dirname, '../app-acompanhamento/', f));
function appPronto(opcoes) {
  const app = carregarApp(arqs, Object.assign({ factorial: FACTORIAL_TESTE }, opcoes || {}));
  app.prepararPlanilha();
  return app;
}
const pinDe = (app, nome) => app.ler_('lideres').find((l) => l.nome === nome).pin;

t('preparar planilha: cria abas, traz colaboradores e responsaveis (sem PIN)', () => {
  const app = appPronto();
  assert.deepEqual(Object.keys(app.ss.abas).sort(), ['Acompanhamentos', 'Colaboradores', 'Lideres']);
  assert.equal(app.ler_('colabs').length, 7); // 11 linhas menos desligado, DP e perfil sem uso... ver fixture
  assert.equal(app.ler_('lideres').length, 4);
  assert.ok(app.ler_('lideres').every((l) => String(l.pin) === ''), 'ninguem tem PIN por padrao');
});

t('tela de entrada: setores com os responsaveis (sem PIN)', () => {
  const s = appPronto().api_setores();
  const sj = s.find((x) => x.setor === 'Sul');
  assert.deepEqual(Array.from(sj.nomes), ['Gil Gestor Teste', 'Leo Multiplicador Teste', 'Lia Supervisora Teste']); // Sul = Joinville + Praias, com o gestor das lojas
  assert.ok(s.find((x) => x.setor === 'Sul').nomes.includes('Gil Gestor Teste') && s.find((x) => x.setor === 'RH').nomes.includes('Rita RH Teste'));
  assert.ok(!JSON.stringify(s).includes('Gestão e RH') && !JSON.stringify(s).includes('Base (apoio)'));
});

t('sem PIN: entra so com o nome, mesmo com PIN guardado na planilha; PIN so vale se ligado (PIN_ATIVO)', () => {
  const app = appPronto();
  assert.equal(app.api_login('Lia Supervisora Teste', '').papel, 'lider');
  assert.equal(app.api_dados('Lia Supervisora Teste', '').pessoas.length, 2);
  assert.throws(() => app.api_login('Pessoa Que Nao Existe', ''), /não encontrado/);
  const gil = app.ler_('lideres').find((l) => l.nome === 'Gil Gestor Teste');
  app.atualizarCampo_('lideres', gil._linha, 'pin', '4321');
  assert.equal(app.api_painel('Gil Gestor Teste', '').totais.lideres, 3); // PIN guardado, mas o app nao usa
  app.PropertiesService.getScriptProperties().setProperty('PIN_ATIVO', '1'); // so agora o PIN vale
  assert.throws(() => app.api_painel('Gil Gestor Teste', ''), /pede o PIN/);
  assert.throws(() => app.api_painel('Gil Gestor Teste', '0000'), /PIN incorreto/);
  assert.equal(app.api_painel('Gil Gestor Teste', '4321').totais.lideres, 3);
  const linha = app.ler_('colabs').find((c) => c.nome === 'Cris Caixa Teste')._linha;
  app.atualizarCampo_('colabs', linha, 'responsavel', 'Lia Supervisora Teste');
  app.atualizarColaboradores();
  assert.equal(String(app.ler_('lideres').find((l) => l.nome === 'Gil Gestor Teste').pin), '4321');
  assert.equal(app.ler_('colabs').find((c) => c.nome === 'Cris Caixa Teste').responsavel, 'Lia Supervisora Teste');
});

t('migracao: PINs gerados pela versao antiga sao limpos uma unica vez', () => {
  const app = appPronto();
  const lia = app.ler_('lideres').find((l) => l.nome === 'Lia Supervisora Teste');
  app.PropertiesService.getScriptProperties().setProperty('PINS_REMOVIDOS', '');
  app.atualizarCampo_('lideres', lia._linha, 'pin', '1111');
  app.atualizarColaboradores();
  assert.equal(String(app.ler_('lideres').find((l) => l.nome === 'Lia Supervisora Teste').pin), '');
  app.atualizarCampo_('lideres', lia._linha, 'pin', '2222');
  app.atualizarColaboradores();
  assert.equal(String(app.ler_('lideres').find((l) => l.nome === 'Lia Supervisora Teste').pin), '2222');
});

t('fluxo: escolhe colaborador da equipe, 2 acompanhamentos, resultado anterior vai para a linha certa', () => {
  const app = appPronto(); const pin = pinDe(app, 'Lia Supervisora Teste');
  const d0 = app.api_dados('Lia Supervisora Teste', pin);
  assert.deepEqual(Array.from(d0.pessoas.map((p) => p.nome).sort()), ['Ana Apoio Teste', 'Beto Consultor Teste']);
  const ana = d0.pessoas.find((p) => p.nome === 'Ana Apoio Teste');
  assert.equal(app.api_salvarAcomp('Lia Supervisora Teste', pin, { pessoaId: ana.id, data: '2026-11-10', conversado: 'primeira', missao: 'fazer curso' }).total, 1);
  const r2 = app.api_salvarAcomp('Lia Supervisora Teste', pin, { pessoaId: ana.id, data: '2026-11-24', conversado: 'segunda', missao: 'atender pintor', gravou: true, resumo: 'resumo gravação', resultadoAnterior: 'concluiu o curso' });
  assert.equal(r2.total, 2);
  const d = app.api_dados('Lia Supervisora Teste', pin);
  assert.equal(d.acomps.find((a) => a.conversado === 'primeira').resultado, 'concluiu o curso');
  assert.equal(d.acomps.find((a) => a.conversado === 'segunda').resultado, '');
  assert.equal(d.pessoas.find((p) => p.id === ana.id).total, 2);
  assert.equal(d.ultimas[ana.id].missao, 'atender pintor');
});

t('lider nao salva acompanhamento de colaborador que nao e da equipe dele', () => {
  const app = appPronto(); const pin = pinDe(app, 'Lia Supervisora Teste');
  const cris = app.ler_('colabs').find((c) => c.nome === 'Cris Caixa Teste'); // loja 12 = equipe do Leo
  assert.throws(() => app.api_salvarAcomp('Lia Supervisora Teste', pin, { pessoaId: cris.id, data: '2026-11-10', conversado: 'x', missao: 'y' }), /não é da sua equipe/);
});

t('painel: lider comum e barrado; gestor ve os lideres dele; rh ve todos', () => {
  const app = appPronto();
  assert.throws(() => app.api_painel('Lia Supervisora Teste', pinDe(app, 'Lia Supervisora Teste')), /só para gestores/);
  assert.equal(app.api_painel('Gil Gestor Teste', pinDe(app, 'Gil Gestor Teste')).totais.lideres, 3);
  assert.equal(app.api_painel('Rita RH Teste', pinDe(app, 'Rita RH Teste')).totais.lideres, 4);
});

t('pdf: dono e gestor podem; lider de outra loja nao', () => {
  const app = appPronto(); const pin = pinDe(app, 'Lia Supervisora Teste');
  const ana = app.ler_('colabs').find((c) => c.nome === 'Ana Apoio Teste');
  app.api_salvarAcomp('Lia Supervisora Teste', pin, { pessoaId: ana.id, data: '2026-11-10', conversado: 'x', missao: 'y' });
  const r = app.api_pdf('Lia Supervisora Teste', pin, ana.id);
  assert.ok(Buffer.from(r.base64, 'base64').toString().startsWith('%PDF') && r.nome.includes('Ana'));
  assert.ok(app.api_pdf('Gil Gestor Teste', pinDe(app, 'Gil Gestor Teste'), ana.id).base64);
  assert.throws(() => app.api_pdf('Leo Multiplicador Teste', pinDe(app, 'Leo Multiplicador Teste'), ana.id), /não tem acesso/);
});

t('fechamento: usa a ULTIMA aba com tabela (pula "Resumo"), converte o Excel, apaga a copia e nunca copia salario', () => {
  const app = carregarApp(arqs, { factorial: FACTORIAL_TESTE, fechamento: FECHAMENTO_TESTE });
  const msg = app.prepararPlanilha();
  assert.ok(msg.includes('Fonte: fechamento'), msg);
  const nomes = Array.from(app.ler_('colabs').map((c) => c.nome)).sort();
  assert.deepEqual(nomes, ['Ana Apoio Teste', 'Bia Apoio Resp Teste', 'Cris Caixa Teste', 'Gil Gestor Teste', 'Leo Multiplicador Teste', 'Lia Supervisora Teste', 'Maria Multiplicadora Teste']);
  assert.deepEqual(Array.from(app.lixeira), ['fechamento-teste']); // copia convertida foi para a lixeira
  const tudo = JSON.stringify([app.ss.abas.Colaboradores.linhas, app.ss.abas.Lideres.linhas]);
  for (let i = 1; i <= 8; i++) assert.ok(!tudo.includes(String(sal(i))), 'salario copiado');
  const l = Array.from(app.ler_('lideres')).map((x) => x.nome + '|' + x.papel);
  assert.ok(l.includes('Bia Apoio Resp Teste|lider') && l.includes('Maria Multiplicadora Teste|lider') && l.includes('Leo Multiplicador Teste|lider') && l.includes('Gil Gestor Teste|gestor') && l.includes('Lia Supervisora Teste|lider'));
  assert.ok(!l.some((x) => x.startsWith('Ana Apoio') || x.startsWith('Cris')));
  const setores = Array.from(app.api_setores().map((s) => s.setor));
  assert.ok(setores.includes('Sul'));
});

t('fechamento: acha a loja pela coluna, por outra coluna da linha ou pelo titulo de secao', () => {
  const nomes = (r) => r.pessoas.map((p) => p.nome + '|' + L.setorDasLojas_(L.lojasDe_(p.equipe)));
  assert.deepEqual(nomes(L.lerFechamento_([['Loja', 'Nome', 'Cargo'], ['LOJA 07', 'ANA SOUZA', 'APOIO COMERCIAL'], [12, 'BETO LIMA', 'MULTIPLICADOR DE CAIXA']])), ['Ana Souza|Sul', 'Beto Lima|Sul']);
  assert.deepEqual(nomes(L.lerFechamento_([['Nome', 'Cargo', 'Salario'], ['LOJA 07', '', ''], ['ANA SOUZA', 'APOIO COMERCIAL', 1], ['', '', ''], ['LOJA 12', '', ''], ['BETO LIMA', 'MULTIPLICADOR DE CAIXA', 2]])), ['Ana Souza|Sul', 'Beto Lima|Sul']);
  assert.deepEqual(nomes(L.lerFechamento_([['Loja', 'Nome', 'Cargo', 'Empresa'], ['', 'ANA SOUZA', 'APOIO COMERCIAL', 'TINTOMAX LOJA 05']])), ['Ana Souza|Sul']);
  const r = L.lerFechamento_([['Nome', 'Cargo'], ['ANA SOUZA', 'APOIO COMERCIAL'], ['BETO LIMA', 'APOIO COMERCIAL']]);
  assert.equal(L.resumoDoFechamento_(r.pessoas).semLoja, 2);
});

t('setor escrito por extenso no fechamento (Norte, Nordeste, Sul...) aparece na tela de entrada', () => {
  assert.equal(L.setorPorNome_('NORDESTE'), 'Nordeste'); assert.equal(L.setorPorNome_('Setor Norte'), 'Norte');
  assert.equal(L.setorPorNome_('SUL JOINVILLE'), 'Sul'); assert.equal(L.setorPorNome_('Financeiro'), '');
  const fech = { Dez: [['FECHAMENTO'], ['Setor', 'Nome', 'Cargo', 'Salário'],
    ['NORTE', 'ANA NORTE TESTE', 'SUPERVISOR COMERCIAL', 1], ['NORDESTE', 'BETO NORDESTE TESTE', 'SUPERVISOR COMERCIAL', 2],
    ['SUL', 'CRIS SUL TESTE', 'MULTIPLICADORA DE CAIXA', 3], ['SUDESTE', 'DANI SUDESTE TESTE', 'APOIO RESPONSÁVEL', 4],
    ['LITORAL', 'EVA LITORAL TESTE', 'MULTIPLICADOR DE EXPEDIÇÃO', 5], ['NORTE', 'GUI APOIO TESTE', 'APOIO COMERCIAL', 6]] };
  const app = carregarApp(arqs, { factorial: FACTORIAL_TESTE, fechamento: fech });
  assert.ok(app.prepararPlanilha().includes('Fonte: fechamento'));
  const setores = Array.from(app.api_setores().map((s) => s.setor));
  for (const s of ['Norte', 'Nordeste', 'Sul', 'Sudeste', 'Litoral']) assert.ok(setores.includes(s), 'falta ' + s + ': ' + setores);
  // a equipe de quem e do Norte e o pessoal do Norte
  const ana = app.ler_('lideres').find((l) => l.nome === 'Ana Norte Teste');
  const d = app.api_dados('Ana Norte Teste', ana.pin);
  assert.deepEqual(Array.from(d.pessoas.map((p) => p.nome)), ['Gui Apoio Teste']);
});

t('areas de apoio viram setor: Logistica, Frota, Suprimentos, TI, Financas, RH (por time ou por cargo)', () => {
  const st = (x, c) => L.setorDoTexto_(x, c);
  assert.deepEqual([st('Frota - TMX', 'MOTORISTA'), st('CDT', 'APOIO LOGÍSTICO'), st('Compras', 'COMPRAS'), st('T.I.', 'TI'), st('Financeiro', 'CONTROLADORIA'), st('Recursos Humanos', 'RH (RECURSOS HUMANOS)'), st('', 'MOTORISTA'), st('', 'xyz')],
    ['Frota', 'Logística', 'Suprimentos', 'TI', 'Finanças', 'RH', 'Frota', 'Outros']);
  const fech = { Dez: [['FECHAMENTO'], ['Setor', 'Nome', 'Cargo', 'Salário'],
    ['FROTA', 'FABIO FROTA TESTE', 'SUPERVISOR', 1], ['LOGÍSTICA', 'GABI LOG TESTE', 'MULTIPLICADOR DE EXPEDIÇÃO', 2], ['SUPRIMENTOS', 'HUGO COMPRAS TESTE', 'GESTOR DE COMPRAS', 3],
    ['TI', 'IVO TI TESTE', 'GESTOR DE TI', 4], ['FINANÇAS', 'JANA FIN TESTE', 'GESTOR DE FINANÇAS', 5], ['RH', 'KIKA RH TESTE', 'RH (RECURSOS HUMANOS), Analista', 6]] };
  const app = carregarApp(arqs, { factorial: FACTORIAL_TESTE, fechamento: fech });
  app.prepararPlanilha();
  const setores = Array.from(app.api_setores().map((s) => s.setor));
  assert.deepEqual(setores, ['Logística', 'Frota', 'Suprimentos', 'TI', 'Finanças', 'RH']); // na ordem da tela, sem Gestao/Base
});

t('diagnostico do fechamento: mostra aba, colunas e contagens, sem nomes nem valores', () => {
  const app = carregarApp(arqs, { factorial: FACTORIAL_TESTE, fechamento: FECHAMENTO_TESTE });
  app.prepararPlanilha();
  const d = app.diagnosticarFechamento();
  assert.ok(d.includes('aba "Dez"') && d.includes('cabeçalho na linha 3') && d.includes('7 pessoas'));
  assert.ok(d.includes('SUPERVISOR COMERCIAL (1)') && d.includes('Sul'));
  assert.ok(!/LIA SUPERVISORA|ANA APOIO|GIL GESTOR/i.test(d), 'nomes no diagnostico');
  for (let i = 1; i <= 8; i++) assert.ok(!d.includes(String(sal(i))));
});

t('atualizacao diaria: liga uma vez so, mesmo rodando duas vezes', () => {
  const app = carregarApp(arqs, { factorial: FACTORIAL_TESTE, fechamento: FECHAMENTO_TESTE });
  app.prepararPlanilha(); app.prepararPlanilha();
  assert.equal(app.gatilhos.length, 1);
  assert.equal(app.gatilhos[0].fn, 'atualizarColaboradores');
});

t('fechamento sem acesso: cai no Factorial do painel e avisa', () => {
  const app = appPronto(); // sem fechamento configurado: os arquivos padrao nao abrem no teste
  assert.ok(app.prepararPlanilha().includes('Fonte: Factorial'));
});

t('foto das anotacoes: pode substituir o texto, vai para uma pasta privada, aparece no PDF do lider e do gestor', () => {
  const app = appPronto(); const pin = pinDe(app, 'Lia Supervisora Teste');
  const ana = app.ler_('colabs').find((c) => c.nome === 'Ana Apoio Teste');
  // sem texto e sem foto: nao salva
  assert.throws(() => app.api_salvarAcomp('Lia Supervisora Teste', pin, { pessoaId: ana.id, data: '2026-11-10' }), /anexe a foto/);
  assert.throws(() => app.api_salvarAcomp('Lia Supervisora Teste', pin, { pessoaId: ana.id, data: '2026-11-10', fotos: ['a', 'b', 'c', 'd', 'e'] }), /no máximo 4/);
  // so foto: salva
  const foto = Buffer.from('FOTO-FALSA-1').toString('base64');
  const r = app.api_salvarAcomp('Lia Supervisora Teste', pin, { pessoaId: ana.id, data: '2026-11-10', fotos: [foto, Buffer.from('FOTO-FALSA-2').toString('base64')] });
  assert.equal(r.total, 1);
  const linha = app.ler_('acomps')[0];
  assert.equal(String(linha.fotos).split(',').length, 2);
  assert.equal(linha.conversado, ''); assert.equal(linha.missao, '');
  // a lista mostra quantas fotos; a "ultima missao" avisa que esta na foto
  const d = app.api_dados('Lia Supervisora Teste', pin);
  assert.equal(d.acomps[0].fotos, 2);
  assert.ok(d.ultimas[ana.id].missao.includes('foto'));
  // PDF do lider e do gestor levam as imagens
  app.api_pdf('Lia Supervisora Teste', pin, ana.id);
  assert.ok(app.ultimoHtml.includes('data:image/jpeg;base64,' + foto) && app.ultimoHtml.includes('Anotações do acompanhamento (foto)'));
  app.api_pdf('Gil Gestor Teste', pinDe(app, 'Gil Gestor Teste'), ana.id);
  assert.ok(app.ultimoHtml.includes('data:image/jpeg;base64,' + foto));
  // outro lider nao ve a foto
  assert.throws(() => app.api_pdf('Leo Multiplicador Teste', pinDe(app, 'Leo Multiplicador Teste'), ana.id), /não tem acesso/);
});

t('planilha criada antes da coluna "fotos": o cabecalho e completado ao salvar', () => {
  const app = appPronto(); const pin = pinDe(app, 'Lia Supervisora Teste');
  app.ss.abas.Acompanhamentos.linhas[0].pop(); // simula planilha antiga sem a coluna fotos
  const ana = app.ler_('colabs').find((c) => c.nome === 'Ana Apoio Teste');
  app.api_salvarAcomp('Lia Supervisora Teste', pin, { pessoaId: ana.id, data: '2026-11-10', conversado: 'x', missao: 'y', fotos: [Buffer.from('f').toString('base64')] });
  assert.equal(app.ss.abas.Acompanhamentos.linhas[0][11], 'fotos');
  assert.equal(String(app.ler_('acomps')[0].fotos).split(',').length, 1);
});

t('documento: cada acompanhamento salvo vira um PDF na pasta do lider, ligado na planilha', () => {
  const app = appPronto(); const pin = pinDe(app, 'Lia Supervisora Teste');
  const ana = app.ler_('colabs').find((c) => c.nome === 'Ana Apoio Teste');
  const r = app.api_salvarAcomp('Lia Supervisora Teste', pin, { pessoaId: ana.id, data: '2026-11-10', conversado: 'primeira conversa', missao: 'fazer curso' });
  assert.equal(r.documento, true);
  const linha = app.ler_('acomps')[0];
  assert.ok(String(linha.documento).startsWith('foto-'));
  const f = app.arquivos[Number(String(linha.documento).slice(5)) - 1];
  assert.equal(f.pasta, 'Lia Supervisora Teste'); assert.ok(f.nome.includes('2026-11-10 - Ana Apoio Teste - acompanhamento 1'));
  assert.ok(app.ultimoHtml.includes('primeira conversa') && app.ultimoHtml.includes('Acompanhamento 1') && app.ultimoHtml.includes('nº 1'));
});

t('PDF feito no navegador: o servidor guarda exatamente esse arquivo (sem usar o conversor do Google) e o gestor abre o mesmo', () => {
  const app = appPronto(); const pin = pinDe(app, 'Lia Supervisora Teste');
  const ana = app.ler_('colabs').find((c) => c.nome === 'Ana Apoio Teste');
  const pdf = Buffer.from('%PDF-1.4\nFEITO-NO-NAVEGADOR ' + 'x'.repeat(200)).toString('base64');
  app.ultimoHtml = '';
  const r = app.api_salvarAcomp('Lia Supervisora Teste', pin, { pessoaId: ana.id, data: '2026-11-10', conversado: 'a', missao: 'b', pdf });
  assert.equal(r.documento, true);
  assert.equal(app.ultimoHtml, '', 'nao devia ter usado o conversor do Google');
  const linha = app.ler_('acomps')[0];
  const f = app.arquivos[Number(String(linha.documento).slice(5)) - 1];
  assert.equal(f.pasta, 'Lia Supervisora Teste'); assert.ok(f.nome.includes('2026-11-10 - Ana Apoio Teste - acompanhamento 1'));
  assert.equal(Buffer.from(f.bytes).toString('base64'), pdf);
  assert.equal(app.api_documento('Gil Gestor Teste', pinDe(app, 'Gil Gestor Teste'), linha.id).base64, pdf);
  // PDF invalido nao quebra o salvamento: cai no plano B
  const r2 = app.api_salvarAcomp('Lia Supervisora Teste', pin, { pessoaId: ana.id, data: '2026-11-24', conversado: 'c', missao: 'd', resultadoAnterior: 'fez', pdf: Buffer.from('nao e pdf nenhum, so texto grande '.repeat(5)).toString('base64') });
  assert.equal(r2.ok, true); assert.equal(r2.documento, true);
  assert.ok(app.ultimoHtml.length > 0, 'plano B do conversor');
  // o documento do primeiro acompanhamento continua o mesmo (nao e refeito)
  assert.equal(app.ler_('acomps').find((l) => l.conversado === 'a').documento, linha.documento);
});

t('historico da pessoa para o navegador montar o PDF: gestor e dono recebem (com fotos), outro lider nao', () => {
  const app = appPronto(); const pin = pinDe(app, 'Lia Supervisora Teste');
  const ana = app.ler_('colabs').find((c) => c.nome === 'Ana Apoio Teste');
  const foto = Buffer.from('FOTO-1').toString('base64');
  app.api_salvarAcomp('Lia Supervisora Teste', pin, { pessoaId: ana.id, data: '2026-11-10', conversado: 'a', missao: 'b' });
  app.api_salvarAcomp('Lia Supervisora Teste', pin, { pessoaId: ana.id, data: '2026-11-24', conversado: 'c', missao: 'd', fotos: [foto], resultadoAnterior: 'fez' });
  const r = app.api_dadosPessoa('Gil Gestor Teste', pinDe(app, 'Gil Gestor Teste'), ana.id);
  assert.equal(r.pessoa.nome, 'Ana Apoio Teste'); assert.equal(r.lider, 'Lia Supervisora Teste');
  assert.deepEqual(Array.from(r.acomps.map((x) => x.data)), ['2026-11-10', '2026-11-24']);
  assert.equal(r.acomps[0].resultado, 'fez'); assert.ok(r.acomps[1].fotosUri[0].startsWith('data:image/jpeg;base64,' + foto));
  assert.equal(app.api_dadosPessoa('Lia Supervisora Teste', pin, ana.id).acomps.length, 2);
  assert.throws(() => app.api_dadosPessoa('Leo Multiplicador Teste', pinDe(app, 'Leo Multiplicador Teste'), ana.id), /não tem acesso/);
});

t('documento: gestor e rh abrem; lider de outro grupo nao; sem documento gerado, o app gera na hora', () => {
  const app = appPronto(); const pin = pinDe(app, 'Lia Supervisora Teste');
  const ana = app.ler_('colabs').find((c) => c.nome === 'Ana Apoio Teste');
  app.api_salvarAcomp('Lia Supervisora Teste', pin, { pessoaId: ana.id, data: '2026-11-10', conversado: 'x', missao: 'y' });
  const acomp = app.ler_('acomps')[0];
  assert.ok(Buffer.from(app.api_documento('Lia Supervisora Teste', pin, acomp.id).base64, 'base64').toString().startsWith('%PDF'));
  assert.ok(app.api_documento('Gil Gestor Teste', pinDe(app, 'Gil Gestor Teste'), acomp.id).nome.includes('Ana Apoio Teste'));
  assert.ok(app.api_documento('Rita RH Teste', pinDe(app, 'Rita RH Teste'), acomp.id).base64);
  assert.throws(() => app.api_documento('Leo Multiplicador Teste', pinDe(app, 'Leo Multiplicador Teste'), acomp.id), /não tem acesso/);
  app.atualizarCampo_('acomps', acomp._linha, 'documento', ''); // simula documento que nao foi gerado
  assert.ok(app.api_documento('Lia Supervisora Teste', pin, acomp.id).base64);
  assert.ok(String(app.ler_('acomps')[0].documento).startsWith('foto-'));
});

t('painel do gestor lista os documentos: recentes (com nome e lider) e as datas de cada pessoa', () => {
  const app = appPronto(); const pin = pinDe(app, 'Lia Supervisora Teste');
  const ana = app.ler_('colabs').find((c) => c.nome === 'Ana Apoio Teste');
  app.api_salvarAcomp('Lia Supervisora Teste', pin, { pessoaId: ana.id, data: '2026-11-10', conversado: 'a', missao: 'b' });
  app.api_salvarAcomp('Lia Supervisora Teste', pin, { pessoaId: ana.id, data: '2026-11-24', conversado: 'c', missao: 'd', fotos: [Buffer.from('f').toString('base64')] });
  const p = app.api_painel('Gil Gestor Teste', pinDe(app, 'Gil Gestor Teste'));
  assert.equal(p.recentes.length, 2);
  assert.equal(p.recentes[0].data, '2026-11-24'); assert.equal(p.recentes[0].pessoa, 'Ana Apoio Teste'); assert.equal(p.recentes[0].lider, 'Lia Supervisora Teste'); assert.equal(p.recentes[0].fotos, 1);
  const pessoa = p.lideres.find((l) => l.nome === 'Lia Supervisora Teste').pessoas.find((x) => x.id === ana.id);
  assert.deepEqual(Array.from(pessoa.docs.map((d) => d.data)), ['2026-11-24', '2026-11-10']);
  // quem nao e gestor de ninguem nao ve documentos de outros no painel (o painel nem abre)
  assert.throws(() => app.api_painel('Leo Multiplicador Teste', pinDe(app, 'Leo Multiplicador Teste')), /só para gestores/);
});

t('projeto independente (fora da planilha) cria a propria planilha', () => {
  const app = carregarApp(arqs, { independente: true, factorial: FACTORIAL_TESTE });
  const msg = app.prepararPlanilha();
  assert.ok(msg.includes('docs.google.com') && msg.includes('Colaboradores:'));
  assert.deepEqual(Object.keys(app.ss.abas).sort(), ['Acompanhamentos', 'Colaboradores', 'Lideres']);
});

console.log('\n' + ok + ' testes ok');
