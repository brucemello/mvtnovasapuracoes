// Calendário especial de dezembro/2026: envio 21/12, prazo e cobrança 23/12, apuração 30/12,
// e os disparos normais de janeiro/2027 pulados.
const assert = require('assert');
const ctx = require('./mock');
const D = (d, m, y) => new Date(y, m - 1, d, 8);
const resumo = data => JSON.stringify(ctx.acoesDoDia_(data).map(a => a.pular ? 'pula ' + a.tipo : a.tipo + ':' + (a.ref || (a.tri && a.tri.chave) || '')));
const caso = (nome, fn) => { fn(); console.log('  ✓ ' + nome); };

// Situação em 14/12/2026: rodada de novembro aberta em 01/12
ctx.props.MVT_REF_ATUAL = '2026-11';
ctx.props.MVT_REF_INICIO = D(1, 12, 2026).toISOString();
delete ctx.props.MVT_REF_PRAZO;

caso('21/12: abre a votação de dezembro (entregas até 20/12, prazo 23/12)', () => {
  const a = ctx.acoesDoDia_(D(21, 12, 2026));
  assert.strictEqual(resumo(D(21, 12, 2026)), JSON.stringify(['envio:2026-12']));
  assert.strictEqual(a[0].antecipacao.entregasAte, '2026-12-20');
  assert.strictEqual(a[0].antecipacao.prazo, '2026-12-23');
});
caso('22/12: nada', () => assert.strictEqual(resumo(D(22, 12, 2026)), '[]'));
caso('23/12 sem a rodada de dezembro aberta: cobrança pulada', () => assert.strictEqual(resumo(D(23, 12, 2026)), JSON.stringify(['pula cobranca'])));
caso('30/12: apuração do 4º trimestre', () => assert.strictEqual(resumo(D(30, 12, 2026)), JSON.stringify(['apuracao:2026-T4'])));
caso('próximos disparos na Central', () => {
  const p = ctx.proximosDisparos_(D(14, 12, 2026));
  assert.strictEqual(JSON.stringify(p), JSON.stringify({ envio: '21/12/2026', cobranca: '23/12/2026', apuracao: '30/12/2026' }));
});

// Depois do envio de 21/12
ctx.props.MVT_REF_ATUAL = '2026-12';
ctx.props.MVT_REF_INICIO = D(21, 12, 2026).toISOString();
ctx.props.MVT_REF_PRAZO = JSON.stringify({ ref: '2026-12', prazo: '2026-12-23' });
caso('4º trimestre fica em andamento até o prazo e encerra em 24/12', () => {
  const t4 = ctx.trimestreDaRef_('2026-12');
  assert.strictEqual(ctx.trimestreEncerrado_(t4, D(23, 12, 2026)), false);
  assert.strictEqual(ctx.trimestreEncerrado_(t4, D(24, 12, 2026)), true);
  assert.strictEqual(ctx.ultimoTrimestreEncerrado_(D(30, 12, 2026)).chave, '2026-T4');
});

caso('23/12 com a rodada de dezembro aberta: cobrança', () => assert.strictEqual(resumo(D(23, 12, 2026)), JSON.stringify(['cobranca:'])));

// Depois da apuração oficial de 30/12
ctx.props['MVT_APURACAO_2026-T4'] = '30/12/2026';
caso('04/01/2027: envio normal pulado (dezembro já foi votado)', () => assert.strictEqual(resumo(D(4, 1, 2027)), JSON.stringify(['pula envio'])));
caso('06/01/2027: cobrança normal pulada (prazo já passou)', () => assert.strictEqual(resumo(D(6, 1, 2027)), JSON.stringify(['pula cobranca'])));
caso('08/01/2027: apuração normal pulada (já apurado)', () => assert.strictEqual(resumo(D(8, 1, 2027)), JSON.stringify(['pula apuracao'])));
caso('01/02/2027: volta ao normal com a sprint de janeiro', () => assert.strictEqual(resumo(D(1, 2, 2027)), JSON.stringify(['envio:2027-01'])));

// Fluxo normal de um ano sem antecipação não muda
ctx.props.MVT_REF_ATUAL = '2027-02';
ctx.props.MVT_REF_INICIO = D(1, 3, 2027).toISOString();
ctx.props.MVT_REF_PRAZO = JSON.stringify({ ref: '2027-02', prazo: '2027-03-04' });
caso('março/2027: envio 01/03, cobrança 03/03', () => {
  assert.strictEqual(resumo(D(3, 3, 2027)), JSON.stringify(['cobranca:']));
  ctx.props.MVT_REF_ATUAL = '2027-01';
  assert.strictEqual(resumo(D(1, 3, 2027)), JSON.stringify(['envio:2027-02']));
});

// ---------- configuração pela Central ----------
caso('aba Calendario criada com a antecipação de dezembro/2026', () => {
  const c = ctx.centralCalendario().cadastro;
  assert.strictEqual(c.length, 1);
  assert.strictEqual(c[0].ref, '2026-12');
  assert.strictEqual(c[0].envio, '2026-12-21');
  assert.strictEqual(ctx.sheets.Calendario.rows[0][0], 'Sprint (aaaa-mm)');
});
caso('validações', () => {
  const base = { ref: '2026-12', entregasAte: '2026-12-20', envio: '2026-12-21', prazo: '2026-12-23', cobranca: '2026-12-23', apuracao: '2026-12-30', refOriginal: '2026-12' };
  const erro = mudanca => { const r = ctx.centralSalvarAntecipacao(Object.assign({}, base, mudanca)); assert.ok(!r.sucesso, JSON.stringify(mudanca)); return r.msg; };
  erro({ prazo: '2026-12-20' });
  erro({ apuracao: '2026-12-22' });
  erro({ cobranca: '2026-12-28' });
  erro({ entregasAte: '2026-12-22' });
  erro({ ref: '2026-11', entregasAte: '', envio: '2026-11-20', prazo: '2026-11-24', cobranca: '', apuracao: '2026-11-30', refOriginal: '' });
  assert.ok(/Já existe/.test(erro({ refOriginal: '' })));
});
caso('editar para repetir todo ano', () => {
  const r = ctx.centralSalvarAntecipacao({ ref: '2026-12', entregasAte: '2026-12-20', envio: '2026-12-21', prazo: '2026-12-23', cobranca: '2026-12-23', apuracao: '2026-12-30', repetir: true, obs: 'Portal até 30/12', refOriginal: '2026-12' });
  assert.ok(r.sucesso, r.msg);
  assert.strictEqual(ctx.centralCalendario().cadastro[0].repetir, true);
  assert.strictEqual(ctx.sheets.Calendario.rows[1][6], 'Sim');
});
caso('repetição em 2028 move fim de semana para o dia útil anterior', () => {
  const a = ctx.antecipacoesDoAno_(2028)[0];
  assert.strictEqual(a.ref, '2028-12');
  assert.strictEqual(a.envio, '2028-12-21');      // quinta
  assert.strictEqual(a.prazo, '2028-12-22');      // 23 é sábado -> sexta
  assert.strictEqual(a.apuracao, '2028-12-29');   // 30 é sábado -> sexta
  assert.strictEqual(a.entregasAte, '2028-12-20');
});
caso('rotina de 2027 usa a repetição', () => {
  ctx.props.MVT_REF_ATUAL = '2027-11';
  assert.strictEqual(resumo(D(21, 12, 2027)), JSON.stringify(['envio:2027-12']));
  ctx.props.MVT_REF_ATUAL = '2027-12';
  assert.strictEqual(resumo(D(21, 12, 2027)), JSON.stringify(['pula envio']), 'não reenvia sprint já aberta');
});
caso('sprint sem apuração (mês do meio do trimestre)', () => {
  const r = ctx.centralSalvarAntecipacao({ ref: '2027-11', envio: '2027-11-24', prazo: '2027-11-26' });
  assert.ok(r.sucesso, r.msg);
  ctx.props.MVT_REF_ATUAL = '2027-10';
  assert.strictEqual(resumo(D(24, 11, 2027)), JSON.stringify(['envio:2027-11']));
});
caso('excluir', () => {
  assert.ok(ctx.centralExcluirAntecipacao('2027-11').sucesso);
  assert.strictEqual(ctx.centralCalendario().cadastro.length, 1);
  assert.ok(!ctx.centralExcluirAntecipacao('2027-11').sucesso);
});
