// node --test coleve/sistema/calculadoras/motor-regimes.test.js
// Valores conferidos à mão nas tabelas oficiais. testes/parametros-2027.json é cópia de plan_parametro (migrações 0107 e 0111).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { simular, partilha, consumo, faixaDe, irrfMensal, issDaCidade } from './motor-regimes.js';
const P = JSON.parse(readFileSync(new URL('./testes/parametros-2027.json', import.meta.url))), R = P.simples_regras, A = P.simples_anexos;
const perto = (a, b, m = '', d = 0.011) => assert.ok(Math.abs(a - b) <= d, `${m} ${a} <> ${b}`);
const sim = (o = {}, at = {}) => { const r = simular({ receitaMes: 100000, atividades: [{ tipo: 'comercio', ...at }], ...o }, P); assert.equal(r.erros, undefined, r.erros?.join()); return r; };
const soma = o => Object.values(o).reduce((a, b) => a + b, 0);

test('as partilhas somam 100% em todas as faixas', () => {
  for (const [k, a] of Object.entries(A)) { assert.equal(a.faixas.length, 6); for (const f of a.faixas) perto(f.partilha.reduce((x, y) => x + y, 0), 100, k, 0.0051); }
});
test('faixas e fronteiras: o valor do teto fica na faixa de baixo', () => {
  for (const [rb, f] of [[180000, 1], [180000.01, 2], [360000, 2], [360000.01, 3], [720000, 3], [720000.01, 4], [1800000, 4], [1800000.01, 5], [3600000, 5], [3600000.01, 6], [4800000, 6]]) assert.equal(faixaDe(A.I, rb) + 1, f);
});
test('alíquota efetiva no teto de cada faixa', () => {
  const casos = { I: [4, 5.65, 7.575, 9.45, 11.875, 11.025], II: [4.5, 6.15, 8.075, 9.95, 12.325, 14.9], III: [6, 8.6, 11.05, 14.02, 17.51, 19.4], IV: [4.5, 6.75, 8.475, 11.79, 16.895, 15.65], V: [15.5, 16.75, 18.125, 19.55, 21.275, 19.15] };
  for (const [k, l] of Object.entries(casos)) l.forEach((v, i) => perto(partilha(A[k], A[k].faixas[i].ate, R).efetiva, v, k + (i + 1), 1e-9));
});
test('a soma dos tributos é a alíquota efetiva até a 5ª faixa', () => {
  for (const k of ['I', 'II', 'III', 'IV', 'V']) for (const rb of [100000, 300000, 600000, 1500000, 1900000, 3600000]) { const p = partilha(A[k], rb, R); perto(soma(p.t), p.efetiva, k + rb, 0.002); }
});
test('Anexo III, 5ª faixa: ISS para em 5% e o resto se redistribui', () => {
  const p = partilha(A.III, 3600000, R); perto(p.t.iss, 5); perto(p.t.cpp, 12.51 * 0.6526, 'cpp', 1e-6); perto(p.t.cbs, 12.51 * 0.232, 'cbs', 1e-6);
});
test('Anexo IV, 5ª faixa: ISS para em 5%', () => { const p = partilha(A.IV, 3600000, R); perto(p.t.iss, 5); perto(p.t.irpj, 11.895 * 0.3133, 'irpj', 1e-6); });
test('6ª faixa: ICMS sai pela conta da 5ª faixa', () => { const p = partilha(A.I, 4000000, R); perto(p.t.icms, (14.3 - 8730000 / 4000000) * 0.335, 'icms', 1e-6); });

test('Simples puro, comércio: R$ 100 mil por mês = 8,825% = R$ 105.900 no ano', () => {
  const r = sim().regimes.puro; perto(r.total, 105900); perto(r.tributos.icms, 105900 * 0.335); perto(r.carga, 8.825, 'carga', 1e-6);
});
test('RBT12 anda com um mês de atraso', () => {
  const m = sim({ rbt12: 600000 }).regimes.puro.meses; assert.deepEqual([m[0].rbt12, m[1].rbt12, m[2].rbt12, m[11].rbt12], [600000, 600000, 650000, 1100000]);
});
test('ST tira o ICMS, combustível tira também CBS e IBS, exportação tira os quatro', () => {
  const st = sim({}, { st: 100 }).regimes.puro; assert.equal(st.tributos.icms, 0); perto(st.total, 105900 * 0.665);
  const c = sim({}, { mono: 100, st: 100 }).regimes.puro; assert.equal(c.tributos.cbs + c.tributos.ibs, 0); perto(c.total, 105900 * 0.51);
  const x = sim({}, { exportacao: 100 }).regimes; perto(x.puro.total, 105900 * 0.51); assert.equal(x.real.tributos.cbs + x.real.tributos.icms, 0);
});
test('fator R: 28% exatos é Anexo III, um pouco menos é Anexo V', () => {
  const b = { atividades: [{ tipo: 'servico_r', iss: 5 }], receitaMes: 100000 };
  const a = simular({ ...b, prolabore: 28000 }, P).regimes.puro, v = simular({ ...b, prolabore: 27999 }, P).regimes.puro;
  assert.equal(a.meses[0].anexo, 'III'); assert.equal(v.meses[0].anexo, 'V');
  perto(a.total, 1200000 * 0.1303); perto(v.total, 1200000 * 0.19075);
});
test('fator R soma o FGTS: folha de 25.926 chega a 28%, 25.925 não', () => {
  const b = { atividades: [{ tipo: 'servico_r' }], receitaMes: 100000 };
  assert.equal(simular({ ...b, folha: 25926 }, P).regimes.puro.meses[0].anexo, 'III'); assert.equal(simular({ ...b, folha: 25925 }, P).regimes.puro.meses[0].anexo, 'V');
});
test('Anexo IV: INSS da empresa por fora, com RAT e sem terceiros', () => {
  const r = sim({ atividades: [{ tipo: 'servico_iv', iss: 5 }], folha: 30000, prolabore: 5000, rat: 3 }).regimes;
  perto(r.puro.tributos.cpp, (35000 * 0.2 + 30000 * 0.03) * 12); perto(r.puro.das, 1200000 * 0.10685); perto(r.real.tributos.cpp, (35000 * 0.2 + 30000 * 0.088) * 12);
});
test('CBS e IBS iguais aos da calculadora oficial da Receita (piloto, 19/12/2026)', () => {
  const c = consumo(100000, 0.05, 0.105, true, false); perto(c.base, 85972.85); perto(c.base * 0.104, 8941.18); perto(c.base * 0.001, 85.98, 'ibs', 0.011); perto(c.local, 5000);
  const f = consumo(100000, 0, 0.105, true, true); perto(f.base, 100000); perto(f.extra, 10500);
  const s = consumo(100000, 0.05, 0.105, false, false); perto(s.base + s.local + s.novos, 100000); perto(s.local, (100000 - s.novos) * 0.05);
});
test('híbrido: tira CBS e IBS do DAS e cobra por fora com crédito', () => {
  const r = sim({ compras: 50000, icmsCompras: 0 }, { icms: 18 }).regimes.hibrido, base = 100000 / 1.105, cred = 50000 / 1.105;
  perto(r.tributos.cbs, (base - cred) * 0.104 * 12, 'cbs', 0.02); perto(r.tributos.ibs, (base - cred) * 0.001 * 12, 'ibs', 0.02);
  perto(r.meses[0].das, base * 0.08825 * (1 - 0.155), 'das'); assert.equal(r.meses[0].partes.cbs, 0);
});
test('híbrido a partir de julho: primeiro semestre igual ao puro', () => {
  const r = sim({ hibridoDesde: 7 }).regimes; perto(r.hibrido.meses[5].das, r.puro.meses[5].das); assert.equal(r.hibrido.meses[5].hibrido, false); assert.equal(r.hibrido.meses[6].hibrido, true);
});
test('crédito do cliente: no puro é a parte do DAS, no híbrido é o imposto cheio', () => {
  const r = sim({ b2b: 100 }).regimes; perto(r.puro.creditoCliente, 105900 * 0.155); perto(r.hibrido.creditoCliente, 1200000 / 1.105 * 0.105);
});
test('por fora: a empresa repassa e o custo líquido cai', () => {
  const r = sim({ b2b: 100, porFora: true }).regimes.hibrido; perto(r.extra, 126000); perto(r.liquido, r.total - 126000); perto(r.liquido, 105900 * 0.845, 'só o DAS');
});
test('sublimite: acima de R$ 3,6 mi no ano anterior, ICMS e IBS saem do DAS', () => {
  const r = sim({ receitaMes: 320000 }).regimes.puro; assert.ok(r.pode); assert.ok(r.meses.every(m => m.impedido && m.partes.icms === 0 && m.partes.ibs === 0 && m.partes.cbs > 0)); assert.ok(r.tributos.icms > 600000);
  const n = sim({ receitaMes: 300000 }).regimes.puro; assert.ok(n.meses.every(m => !m.impedido));
});
test('passou 20% do sublimite no ano: sai no mês seguinte', () => {
  const r = sim({ receitaMes: 400000, rbt12: 3600000 }).regimes.puro; const i = r.meses.findIndex(m => m.impedido); assert.equal(i, 11);  // acumula 4,4 mi até novembro
});
test('limite do Simples e do Presumido', () => {
  assert.ok(sim({ receitaMes: 400000 }).regimes.puro.pode); const r = sim({ receitaMes: 400001 }).regimes; assert.equal(r.puro.pode, false); assert.match(r.puro.motivos[0], /4\.800\.000/); assert.ok(r.presumido.pode);
  const g = sim({ receitaMes: 6600000 }); assert.equal(g.regimes.presumido.pode, false); assert.equal(g.melhor, 'real');
  const x = sim({ receitaMes: 500000, rbt12: 4000000 }); assert.equal(x.regimes.puro.pode, false); assert.match(x.regimes.puro.motivos[0], /dez/);
});
test('atividade vedada', () => { const r = simular({ receitaMes: 50000, atividades: [{ tipo: 'locacao_imoveis' }] }, P); assert.equal(r.regimes.puro.pode, false); assert.ok(!r.ordem.includes('hibrido')); });

test('Presumido, serviço: IRPJ, adicional e CSLL de um trimestre', () => {
  const r = simular({ receitaMes: 100000, atividades: [{ tipo: 'servico', iss: 5 }] }, P).regimes.presumido, q = r.trimestres[0];
  perto(q.receita, 272918.55); perto(q.baseIrpj, 87333.94); perto(q.irpj, 13100.09); perto(q.adicional, 2733.39); perto(q.csll, 7860.05); perto(r.tributos.iss, 60000);
});
test('adicional de IRPJ só acima de R$ 60 mil no trimestre', () => {
  const s = v => simular({ receitaMes: v, atividades: [{ tipo: 'servico', exportacao: 100 }] }, P).regimes.presumido.trimestres[0].adicional;
  assert.equal(s(62500), 0); perto(s(62600), (62600 * 3 * 0.32 - 60000) * 0.1);
});
test('acréscimo da LC 224: 20% no IRPJ sobre a receita acima de R$ 1,25 mi no trimestre', () => {
  const r = simular({ receitaMes: 500000, atividades: [{ tipo: 'servico', exportacao: 100 }] }, P).regimes.presumido.trimestres;
  perto(r[1].baseIrpj, 1500000 * 0.32 + 250000 * 0.32 * 0.2); perto(r[1].baseCsll, 480000 + 16000); perto(r[0].baseCsll, 480000 + 80000 * (0.1 * 2 + 0.2) / 3);
});
test('sobra do limite de um trimestre vale no seguinte', () => {
  const rec = [100000, 100000, 100000, 700000, 700000, 700000, 0, 0, 0, 0, 0, 0], r = simular({ receita: rec, rbt12: 3000000, atividades: [{ tipo: 'servico', exportacao: 100 }] }, P).regimes.presumido.trimestres;
  assert.equal(r[1].excesso, 0);
});
test('Real: adicional, prejuízo limitado a 30% e prejuízo no ano', () => {
  const b = { receitaMes: 100000, atividades: [{ tipo: 'comercio', exportacao: 100 }], margem: 30 };
  const r = simular(b, P).regimes.real; perto(r.lucro.base, 360000); perto(r.tributos.irpj, 54000 + 12000); perto(r.tributos.csll, 32400);
  const p = simular({ ...b, prejuizo: 500000 }, P).regimes.real; perto(p.lucro.prejuizo, 108000); perto(p.lucro.base, 252000);
  const z = simular({ ...b, margem: -10 }, P).regimes.real; assert.equal(z.tributos.irpj + z.tributos.csll, 0);
});
test('Real: adições e exclusões', () => { const r = simular({ receitaMes: 100000, atividades: [{ tipo: 'comercio', exportacao: 100 }], margem: 20, adicoes: 10000, exclusoes: 40000 }, P).regimes.real; perto(r.lucro.base, 210000); });
test('margem de virada: no ponto achado o Real empata com o rival', () => {
  const b = { receitaMes: 100000, atividades: [{ tipo: 'servico', iss: 5 }], regimeAtual: 'presumido', impedido: true }, s = simular({ ...b, margem: 30 }, P).sensibilidade.margem;
  const r = simular({ ...b, margem: s.vira }, P).regimes; perto(r.real.liquido, r.presumido.liquido, 'empate', 1);
});
test('só faturamento e atividade já dão resultado e contam o que foi presumido', () => {
  const r = simular({ receitaMes: 50000, atividades: [{ tipo: 'comercio' }] }, P); assert.equal(Object.keys(r.regimes).length, 4);
  const c = r.premissas.map(p => p.campo); for (const k of ['rbt12', 'icms', 'folha', 'prolabore', 'compras', 'margem', 'b2b']) assert.ok(c.includes(k), k);
});
test('entradas erradas param com recado', () => {
  for (const e of [{}, { receitaMes: 1000 }, { receitaMes: 1000, atividades: [{ tipo: 'comercio', parte: 60 }, { tipo: 'servico', parte: 30 }] }, { receitaMes: 100000, atividades: [{ tipo: 'comercio' }], compras: 60000, margem: 50 }, { receitaMes: 100000, atividades: [{ tipo: 'comercio' }], folha: -1 }, { receitaMes: 100000, atividades: [{ tipo: 'comercio' }], b2b: 130 }]) assert.ok(simular(e, P).erros?.length, JSON.stringify(e));
});
test('duas atividades dividem a receita e cada uma usa seu anexo', () => {
  const r = simular({ receitaMes: 100000, atividades: [{ tipo: 'comercio', parte: 60 }, { tipo: 'servico', parte: 40 }] }, P).regimes.puro; perto(r.total, 720000 * 0.08825 + 480000 * 0.1303);
});
test('início de atividade em outubro: 1ª faixa nos dois primeiros meses', () => {
  const r = sim({ inicio: 10, receitaMes: 90000 }), m = r.regimes.puro.meses; assert.equal(m.length, 3); perto(m[0].efetiva, 4); perto(m[1].efetiva, 4); assert.equal(m[2].rbt12, 1080000); assert.ok(r.regimes.puro.pode);
  assert.equal(sim({ inicio: 10, receitaMes: 500000 }).regimes.puro.pode, false);
});
test('prazo: quem está no Presumido não entra no Simples em 2027', () => {
  const r = sim({ regimeAtual: 'presumido' }); assert.equal(r.melhor, 'puro'); assert.ok(['presumido', 'real'].includes(r.noPrazo)); assert.ok(r.regimes.puro.prazo.length); assert.equal(sim({ regimeAtual: 'presumido', inicio: 3 }).regimes.puro.prazo.length, 0);
});
test('economia contra o regime de hoje', () => { const r = sim({ regimeAtual: 'presumido' }); perto(r.economia, r.regimes.presumido.liquido - r.regimes.puro.liquido); assert.equal(sim().economia, null); });
test('crédito que sobra passa adiante e não vira imposto negativo', () => {
  const r = sim({ compras: 95000, margem: 5 }, { icms: 18 }).regimes.real; assert.ok(Object.values(r.tributos).every(v => v >= 0));
});
test('total é a soma dos tributos e nenhum número quebra', () => {
  for (const a of P.atividades) for (const v of [10000, 100000, 390000, 900000]) { const r = simular({ receitaMes: v, atividades: [{ tipo: a.id }], folha: v * .1, prolabore: v * .03, compras: v * .2, despesas: v * .05, b2b: 40, porFora: true }, P);
    for (const x of Object.values(r.regimes)) { perto(soma(x.tributos), x.total, a.id, 0.02); assert.ok(Object.values(x.tributos).every(n => Number.isFinite(n) && n >= 0), a.id); assert.doesNotMatch(JSON.stringify(x.memoria), /NaN|undefined|Infinity|—|–/); } }
});
test('IRRF do sócio: até R$ 5 mil zera, R$ 8.000 paga pela tabela', () => {
  assert.equal(irrfMensal(5000, 550, P.pessoa_fisica), 0); perto(irrfMensal(8000, 880, P.pessoa_fisica), 7120 * 0.275 - 908.73);
});

// ---------- pedidos de 19/12/2026, 14h51: margem, ISS por cidade, base do ICMS e do ISS ----------
const EXP = { receitaMes: 100000, atividades: [{ tipo: 'comercio', exportacao: 100 }] };   // sem CBS, IBS e ICMS: sobra só IRPJ e CSLL
test('margem: sem nada digitado a partida é 30%, e o resultado diz que é estimada', () => {
  const r = simular(EXP, P); assert.equal(r.entrada.margem, 30); assert.equal(r.entrada.margemEstimada, true); assert.match(r.premissas.find(p => p.campo === 'margem').texto, /^Margem estimada de 30% /);
  perto(r.regimes.real.total, 360000 * 0.24 + 120000 * 0.10);
});
test('margem escolhida na lista é estimada; digitada ou pelo lucro do ano é exata', () => {
  const a = simular({ ...EXP, margem: 50, margemEstimada: true }, P), b = simular({ ...EXP, margem: 50 }, P), c = simular({ ...EXP, lucroAno: 600000 }, P);
  assert.deepEqual([a, b, c].map(x => x.entrada.margemEstimada), [true, false, false]); for (const x of [a, b, c]) perto(x.regimes.real.total, 600000 * 0.24 + 360000 * 0.10);
  assert.ok(!b.premissas.some(p => p.campo === 'margem') && !c.premissas.some(p => p.campo === 'margem'));
  const z = simular({ ...EXP, lucroAno: -60000 }, P); perto(z.entrada.margem, -5); assert.equal(z.regimes.real.total, 0);
});
test('Lucro Real em cada margem de 10% a 90%, conferido à mão, e igual à conta cheia', () => {
  const r = simular(EXP, P); assert.deepEqual(r.margens.map(m => m.margem), [10, 20, 30, 40, 50, 60, 70, 80, 90]);
  perto(r.margens[0].total, 28800); perto(r.margens[2].total, 98400); perto(r.margens[8].total, 343200);
  const b = { receitaMes: 150000, atividades: [{ tipo: 'servico', iss: 5 }], folha: 20000 }; for (const m of simular(b, P).margens.slice(0, 8)) perto(m.total, simular({ ...b, margem: m.margem }, P).regimes.real.liquido, 'margem ' + m.margem);
});
test('margem que não cabe nos custos digitados: a estimada baixa e avisa, a exata dá erro', () => {
  const b = { receitaMes: 100000, atividades: [{ tipo: 'comercio' }], compras: 60000 }, r = simular({ ...b, margem: 70, margemEstimada: true }, P);
  perto(r.entrada.margem, 40); assert.match(r.premissas.find(p => p.campo === 'margem').texto, /não cabem 70%/); assert.deepEqual(r.margens.map(m => m.total != null), [true, true, true, true, false, false, false, false, false]);
  assert.ok(simular({ ...b, margem: 70 }, P).erros?.length); assert.ok(simular({ ...b, lucroAno: 840000 }, P).erros?.length);
});
const LIN = [['a', null, 'Demais serviços', null, 5], ['b', '1.01', 'Informática', 'servico_r', 2], ['c', '17.14', 'Advocacia', 'advocacia', 2], ['d', '4.01', 'Medicina', 'saude', 3], ['e', '4.03', 'Hospitais', 'saude', 4]].map(([id, item, servico, tipo, aliquota]) => ({ id, item, servico, tipo, aliquota, cidade: 'Cidade Exemplo', uf: 'SP', lei: 'Lei 1', situacao: 'a_confirmar' }));
const comISS = linhas => ({ ...P, iss_cidades: { ...P.iss_cidades, linhas, cidade: 'Cidade Exemplo' } });
test('ISS da cidade: linha da atividade, linha escolhida, dúvida, demais serviços e cidade sem linha', () => {
  const q = (...a) => { const x = issDaCidade(LIN, ...a); return [x.linha.id, x.duvida]; };
  assert.deepEqual(q('advocacia'), ['c', false]); assert.deepEqual(q('servico_r'), ['a', true]); assert.deepEqual(q('servico_r', 'b'), ['b', false]); assert.deepEqual(q('contabil'), ['a', false]); assert.deepEqual(q('saude'), ['e', true]);
  assert.equal(issDaCidade([], 'saude'), null); assert.equal(issDaCidade(LIN.slice(1), 'contabil'), null);
});
test('ISS da cidade entra na conta; a confirmar avisa; confirmada não avisa; digitada ganha; sem linha usa 5%', () => {
  const b = { receitaMes: 100000, atividades: [{ tipo: 'advocacia' }] }, iss = (e, l) => { const r = simular(e, comISS(l)); return [r.regimes.presumido.tributos.iss, r.entrada.issAConfirmar.length, r.premissas.find(p => /^iss/.test(p.campo))?.campo]; };
  assert.deepEqual(iss(b, LIN), [24000, 1, 'issConfirmar']); assert.deepEqual(iss(b, LIN.map(x => ({ ...x, situacao: 'confirmada' }))), [24000, 0, 'issCidade']);
  assert.deepEqual(iss({ ...b, atividades: [{ tipo: 'advocacia', iss: 3 }] }, LIN), [36000, 0, undefined]); assert.deepEqual(iss(b, []), [60000, 0, 'iss']);
  assert.match(simular(b, comISS([])).premissas.find(p => p.campo === 'iss').texto, /5% .*não há alíquota cadastrada para Cidade Exemplo/);
});
test('base do ISS sem CBS e IBS: diferença conferida à mão no Presumido', () => {
  const b = { receitaMes: 100000, atividades: [{ tipo: 'servico', iss: 5 }] }, r = simular(b, P), t = 0.105;
  const com = 95000 / (1 + t) * t, sem = 95000 / (1 + t * 0.95) * t, dIss = -sem * 0.05, dNovos = sem - com, dLucro = -dNovos * 0.32 * 0.34;
  perto(r.base.iss.dif.presumido, (dIss + dNovos + dLucro) * 12, 'presumido', 0.03); assert.equal(r.base.iss.dif.puro, 0); assert.equal(r.base.icms, undefined); assert.equal(r.base.iss.inclui, true);
  const outra = simular(b, { ...P, iss_base: { inclui: false } }); perto(outra.regimes.real.liquido, r.regimes.real.liquido + r.base.iss.dif.real, 'troca', 0.03); perto(outra.base.iss.dif.real, -r.base.iss.dif.real, 'volta', 0.03);
});
test('base do ICMS e do ISS são duas escolhas: mexer em uma não mexe na outra', () => {
  const b = { receitaMes: 100000, atividades: [{ tipo: 'comercio', parte: 50 }, { tipo: 'servico', iss: 5, parte: 50 }] }, r = simular(b, P).regimes.presumido.tributos, s = simular(b, { ...P, iss_base: { inclui: false } }).regimes.presumido.tributos;
  assert.equal(r.icms, s.icms); assert.ok(s.iss < r.iss); assert.equal(simular(b, P).base.icms.troca, false);
  const antigo = { ...P, icms_iss_base: { inclui: false } }; delete antigo.icms_base; delete antigo.iss_base; assert.deepEqual([simular(b, antigo).base.icms.inclui, simular(b, antigo).base.iss.inclui], [false, false]);
});
