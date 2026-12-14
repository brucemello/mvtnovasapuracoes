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
caso('23/12: cobrança', () => assert.strictEqual(resumo(D(23, 12, 2026)), JSON.stringify(['cobranca:'])));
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
