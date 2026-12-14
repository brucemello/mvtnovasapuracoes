// Testa o servidor da Central MVT com planilha, Forms e e-mail simulados.
const ctx=require('./mock');
const assert=require('assert');
const r=ctx.centralCarregar();
assert.strictEqual(r.refAtual,'2026-10');
assert.strictEqual(JSON.stringify(r.trimestres.map(t=>[t.chave,t.status])),JSON.stringify([['2026-T4','andamento'],['2026-T3','fechado']]));
assert.strictEqual(r.trimestres[1].ranking[0].nome,'Yasmim Lira');
assert.strictEqual(r.envios.length,7,'logs lidos');
assert.ok(/^\d{2}\/\d{2}\/\d{4}$/.test(r.proximas.envio),'próximo envio calculado');
assert.doesNotThrow(()=>JSON.stringify(r));
assert.ok(!JSON.stringify(r).includes('"data":{}'),'datas convertidas em texto');
console.log('  ✓ carga da Central');
// reconhecimento oficial: bloqueado em trimestre aberto e sem reenvio acidental
let x=ctx.centralReconhecimento({chave:'2026-T4',modoTeste:false,vencedor:'Jose Riquelmo'});
assert.ok(!x.sucesso && /andamento/.test(x.msg)); console.log('  ✓ oficial bloqueado em trimestre em andamento');
x=ctx.centralReconhecimento({chave:'2026-T3',modoTeste:false});
assert.ok(!x.sucesso && x.jaEnviado); console.log('  ✓ reenvio exige confirmação');
assert.strictEqual(ctx.enviados.length,0,'nenhum e-mail real nesses casos');
// teste manda tudo só para o gestor
x=ctx.centralReconhecimento({chave:'2026-T3',modoTeste:true});
assert.ok(x.sucesso && ctx.enviados.length>0 && ctx.enviados.every(e=>e.to==='bruce.mello@totvs.com.br' && !e.cc && !e.bcc));
console.log('  ✓ modo teste envia só para o gestor');
// reenvio oficial confirmado: vencedor com squad em cópia, gestor em cópia oculta, ganhador registrado
ctx.enviados.length=0;
x=ctx.centralReconhecimento({chave:'2026-T3',modoTeste:false,reenviar:true});
assert.ok(x.sucesso);
const venc=ctx.enviados.find(e=>/Parabéns/.test(e.subject));
assert.strictEqual(venc.to,'yasmim.castro@totvs.com.br'); assert.strictEqual(venc.cc,'squad.tributos@totvs.com.br'); assert.strictEqual(venc.bcc,'bruce.mello@totvs.com.br');
assert.ok(ctx.enviados.filter(e=>/lembrado/.test(e.subject)).every(e=>!e.cc));
assert.strictEqual(ctx.centralCarregar().trimestres[1].oficial.vencedor,'Yasmim Lira');
console.log('  ✓ envio oficial e registro na aba Ganhadores');
// Pelo link do Web App não existe planilha ativa: tudo deve funcionar pelo ID
ctx.semPlanilhaAtiva=true;
assert.strictEqual(ctx.centralCarregar().refAtual,'2026-10');
ctx.semPlanilhaAtiva=false;
console.log('  ✓ Central funciona pelo link (sem planilha ativa)');
// Apuração antecipada: rodada de dezembro aberta e com prazo vencido
ctx.props.MVT_REF_ATUAL='2026-12'; ctx.props.MVT_REF_PRAZO=JSON.stringify({ref:'2026-12',prazo:'2026-12-01'}); ctx.formAberto=true; ctx.enviados.length=0;
const t4=ctx.centralCarregar().trimestres.find(t=>t.chave==='2026-T4');
assert.strictEqual(t4.status,'fechado','4º trimestre encerrado após o prazo de dezembro');
x=ctx.processarApuracaoTrimestral_(false, ctx.trimestreDaRef_('2026-12'));
assert.ok(x.sucesso, x.msg);
assert.ok(/^\d{2}\/\d{2}\/\d{4}$/.test(ctx.props['MVT_APURACAO_2026-T4']));
assert.strictEqual(ctx.formAberto,false,'votação fechada após o resultado oficial');
assert.ok(ctx.enviados.length===1 && ctx.enviados[0].to==='bruce.mello@totvs.com.br' && /Outubro, Novembro e Dezembro/.test(ctx.enviados[0].subject));
console.log('  ✓ apuração antecipada do 4º trimestre registra o resultado e fecha a votação');
