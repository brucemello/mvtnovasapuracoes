/************************************************************
 * CALENDÁRIO ESPECIAL (antecipações de votação/apuração)
 * Guardado na aba "Calendario" da planilha e editado pela Central.
 * Cada linha antecipa as datas de uma sprint. Com "Repetir todo ano",
 * as mesmas datas valem para os anos seguintes; se caírem em fim de
 * semana ou feriado, passam para o dia útil anterior.
 ************************************************************/

const ABA_CALENDARIO = 'Calendario';
const CABECALHO_CALENDARIO = ['Sprint (aaaa-mm)', 'Entregas até', 'Envio', 'Prazo', 'Cobrança', 'Apuração', 'Repetir todo ano', 'Observação'];
const CAMPOS_DATA_CALENDARIO = ['entregasAte', 'envio', 'prazo', 'cobranca', 'apuracao'];

let CACHE_CALENDARIO_ = null; // uma leitura por execução

function obterAbaCalendario_() {
  const ss = planilhaMVT_();
  let aba = ss.getSheetByName(ABA_CALENDARIO);
  if (!aba) {
    aba = ss.insertSheet(ABA_CALENDARIO);
    aba.getRange('A:A').setNumberFormat('@');
    aba.getRange('B:F').setNumberFormat('dd/MM/yyyy');
    aba.getRange(1, 1, 1, CABECALHO_CALENDARIO.length).setValues([CABECALHO_CALENDARIO]).setFontWeight('bold');
    aba.setFrozenRows(1);
    // Primeira vez: traz as antecipações que estavam no código
    const iniciais = (CONFIG.ANTECIPACOES || []).map(normalizarAntecipacao_);
    if (iniciais.length) gravarCalendario_(aba, iniciais, 0);
  }
  return aba;
}

// Aceita Date, 'yyyy-MM-dd' ou 'dd/MM/yyyy'
function dataCalendario_(v) {
  if (!v) return '';
  if (typeof v.getTime === 'function') return isNaN(v.getTime()) ? '' : formatarData_(v, 'yyyy-MM-dd');
  const t = String(v).trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  if (m) return t;
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t);
  if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  return '';
}

function normalizarAntecipacao_(a) {
  const item = { ref: String(a.ref || '').trim(), repetir: a.repetir === true || /^(sim|s|true|x)$/i.test(String(a.repetir || '').trim()), obs: String(a.obs || '').trim() };
  CAMPOS_DATA_CALENDARIO.forEach(c => { item[c] = dataCalendario_(a[c]); });
  return item;
}

// Lista cadastrada (sem expandir repetições)
function lerCalendario_() {
  if (CACHE_CALENDARIO_) return CACHE_CALENDARIO_;
  const aba = obterAbaCalendario_();
  const lista = [];
  if (aba.getLastRow() >= 2) {
    aba.getRange(2, 1, aba.getLastRow() - 1, CABECALHO_CALENDARIO.length).getValues().forEach(l => {
      const ref = refDeCelula_(l[0]);
      if (!/^\d{4}-\d{2}$/.test(ref)) return;
      lista.push(normalizarAntecipacao_({ ref: ref, entregasAte: l[1], envio: l[2], prazo: l[3], cobranca: l[4], apuracao: l[5], repetir: l[6], obs: l[7] }));
    });
  }
  CACHE_CALENDARIO_ = lista.sort((a, b) => a.ref < b.ref ? -1 : 1);
  return CACHE_CALENDARIO_;
}

function gravarCalendario_(aba, lista, linhasAntigas) {
  const paraData = s => s ? new Date(s + 'T00:00:00') : '';
  const linhas = lista.map(a => [a.ref, paraData(a.entregasAte), paraData(a.envio), paraData(a.prazo), paraData(a.cobranca), paraData(a.apuracao), a.repetir ? 'Sim' : 'Não', a.obs || '']);
  const vazia = CABECALHO_CALENDARIO.map(() => '');
  while (linhas.length < linhasAntigas) linhas.push(vazia.slice()); // apaga linhas que sobraram
  if (linhas.length) aba.getRange(2, 1, linhas.length, CABECALHO_CALENDARIO.length).setValues(linhas);
  CACHE_CALENDARIO_ = null;
}

function diaUtilAnterior_(iso) {
  const d = new Date(iso + 'T12:00:00');
  for (let i = 0; i < 10 && !ehDiaUtil_(d); i++) d.setDate(d.getDate() - 1);
  return formatarData_(d, 'yyyy-MM-dd');
}

// Ocorrências concretas de um ano de sprint (cadastradas + repetidas)
function antecipacoesDoAno_(ano) {
  const r = [];
  lerCalendario_().forEach(a => {
    const anoBase = parseInt(a.ref.substring(0, 4), 10);
    if (anoBase === ano) { r.push(Object.assign({ origem: a.ref }, a)); return; }
    if (!a.repetir || ano < anoBase) return;
    const delta = ano - anoBase;
    const item = { ref: ano + a.ref.substring(4), repetir: true, obs: a.obs, origem: a.ref, repeticao: true };
    CAMPOS_DATA_CALENDARIO.forEach(c => {
      if (!a[c]) { item[c] = ''; return; }
      const novo = (parseInt(a[c].substring(0, 4), 10) + delta) + a[c].substring(4);
      item[c] = c === 'entregasAte' ? novo : diaUtilAnterior_(novo);
    });
    // Um ano específico cadastrado prevalece sobre a repetição
    if (!lerCalendario_().some(x => x.ref === item.ref)) r.push(item);
  });
  return r;
}

// Ocorrências que podem cair perto de uma data (sprint do ano anterior, do atual e do seguinte)
function antecipacoesPerto_(data) {
  const ano = data.getFullYear();
  return antecipacoesDoAno_(ano - 1).concat(antecipacoesDoAno_(ano), antecipacoesDoAno_(ano + 1));
}

function validarAntecipacao_(a) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(a.ref)) throw new Error('Informe a sprint no formato aaaa-mm (ex.: 2026-12).');
  ['envio', 'prazo'].forEach(c => { if (!a[c]) throw new Error('Envio e prazo são obrigatórios.'); });
  if (a.envio.substring(0, 7) < a.ref) throw new Error('O envio precisa ser no mês da sprint ou depois.');
  if (a.prazo < a.envio) throw new Error('O prazo precisa ser no dia do envio ou depois.');
  if (a.cobranca && (a.cobranca < a.envio || a.cobranca > a.prazo)) throw new Error('A cobrança precisa ficar entre o envio e o prazo.');
  if (a.apuracao && a.apuracao <= a.prazo) throw new Error('A apuração precisa ser depois do prazo.');
  if (a.entregasAte && (a.entregasAte.substring(0, 7) !== a.ref || a.entregasAte >= a.envio)) throw new Error('"Entregas até" precisa ser no mês da sprint e antes do envio.');
  if (a.apuracao && ['03', '06', '09', '12'].indexOf(a.ref.substring(5)) === -1) {
    throw new Error('A apuração antecipada só vale para a última sprint do trimestre (março, junho, setembro ou dezembro). Para outras sprints, deixe a apuração em branco.');
  }
}

/************************************************************
 * AÇÕES DA CENTRAL
 ************************************************************/
function centralCalendario() {
  const hoje = formatarData_(new Date(), 'yyyy-MM-dd');
  const f = d => d ? d.split('-').reverse().join('/') : '';
  const ano = new Date().getFullYear();
  const proximas = antecipacoesDoAno_(ano).concat(antecipacoesDoAno_(ano + 1))
    .filter(a => (a.apuracao || a.prazo) >= hoje)
    .map(a => ({ ref: a.ref, repeticao: !!a.repeticao, entregasAte: f(a.entregasAte), envio: f(a.envio), prazo: f(a.prazo), cobranca: f(a.cobranca), apuracao: f(a.apuracao) }));
  return { cadastro: lerCalendario_(), proximas: proximas };
}

// dados: { ref, entregasAte, envio, prazo, cobranca, apuracao, repetir, obs, refOriginal }
function centralSalvarAntecipacao(dados) {
  try {
    const a = normalizarAntecipacao_(dados || {});
    validarAntecipacao_(a);
    const aba = obterAbaCalendario_();
    const lista = lerCalendario_().slice();
    const antigas = lista.length;
    const original = String((dados && dados.refOriginal) || '').trim();
    if (a.ref !== original && lista.some(x => x.ref === a.ref)) throw new Error(`Já existe uma antecipação para a sprint ${a.ref}. Edite a existente.`);
    const i = lista.findIndex(x => x.ref === (original || a.ref));
    if (i !== -1) lista[i] = a; else lista.push(a);
    lista.sort((x, y) => x.ref < y.ref ? -1 : 1);
    gravarCalendario_(aba, lista, antigas);
    const msg = `Antecipação da sprint ${a.ref} salva${a.repetir ? ' (repete todo ano)' : ''}.`;
    registrarLog_('MVT_CALENDARIO', 'SUCESSO', msg + ` Envio ${a.envio}, prazo ${a.prazo}, cobrança ${a.cobranca || '-'}, apuração ${a.apuracao}.`);
    return { sucesso: true, msg: msg };
  } catch (e) {
    return { sucesso: false, msg: e.message };
  }
}

function centralExcluirAntecipacao(ref) {
  try {
    const aba = obterAbaCalendario_();
    const lista = lerCalendario_().slice();
    const antigas = lista.length;
    const nova = lista.filter(x => x.ref !== ref);
    if (nova.length === antigas) throw new Error('Antecipação não encontrada.');
    gravarCalendario_(aba, nova, antigas);
    registrarLog_('MVT_CALENDARIO', 'SUCESSO', `Antecipação da sprint ${ref} removida.`);
    return { sucesso: true, msg: `Antecipação da sprint ${ref} removida. Volta a valer o calendário normal.` };
  } catch (e) {
    return { sucesso: false, msg: e.message };
  }
}
