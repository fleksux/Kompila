// node --test motor-icms.test.js
// "OFICIAL" = exemplo publicado por SEFAZ; os demais foram calculados à mão (conta no comentário).
import test from 'node:test';
import assert from 'node:assert/strict';
import { calcular, interestadual, mvaAjustada, centavos, UFS } from './motor-icms.js';

const base = { regime: 'presumido', origem: 'SP', destino: 'CE', produtos: 1000, inter: 7, interna: 20, fcp: 0, data: '2026-12-19' };
const c = o => calcular({ ...base, ...o });
const total = (o, esperado) => { const r = c(o); assert.equal(r.erros, undefined, String(r.erros)); assert.equal(r.aplica, true, r.motivo); assert.equal(r.total, esperado); return r; };
const linha = (r, nome) => r.linhas.find(l => l[0] === nome)?.[1];
const passo = (r, nome) => r.passos.find(x => x.nome === nome)?.valor;
const fora = (o, trecho) => { const r = c(o); assert.equal(r.aplica, false); assert.match(r.motivo, trecho); assert.equal(r.total, undefined); };

test('alíquota interestadual: 4, 7 e 12', () => {
  assert.equal(interestadual('SP', 'BA'), 7); assert.equal(interestadual('SP', 'ES'), 7);
  assert.equal(interestadual('ES', 'SP'), 12); assert.equal(interestadual('SP', 'RJ'), 12);
  assert.equal(interestadual('BA', 'SP'), 12); assert.equal(interestadual('SP', 'BA', true), 4);
  assert.equal(interestadual('SP', 'SP'), null); assert.equal(UFS.length, 27);
});
test('centavos: meio centavo sobe, sem erro de ponto flutuante', () => {
  assert.equal(centavos(1.005), 1.01); assert.equal(centavos(1075.2688), 1075.27); assert.equal(centavos(0.285), 0.29);
});

// ---------- DIFAL não contribuinte ----------
test('OFICIAL SEFAZ-CE (cartilha, 2.1.1): SP para CE, 1.000 sem ICMS = 162,50; BA = 100; importado = 200', () => {
  total({ tipo: 'difal_venda', sem_icms: true }, 162.5);
  total({ tipo: 'difal_venda', sem_icms: true, origem: 'BA', inter: 12 }, 100);
  total({ tipo: 'difal_venda', sem_icms: true, importado: true, inter: 4 }, 200);
});
test('OFICIAL SEFAZ-CE: com FECOP 2% = 166,67 + 25,64', () => {
  const r = total({ tipo: 'difal_venda', sem_icms: true, fcp: 2 }, 192.31);
  assert.equal(linha(r, 'DIFAL'), 166.67); assert.equal(linha(r, 'FCP'), 25.64);
});
test('OFICIAL SEFAZ-CE: redução de base de 65% = 56,88 e 35,00', () => {
  total({ tipo: 'difal_venda', sem_icms: true, red_destino: 65 }, 56.88);
  total({ tipo: 'difal_venda', sem_icms: true, red_destino: 65, inter: 12, origem: 'BA' }, 35);
});
test('não contribuinte com frete e IPI na base: (1000+100+50) x (20-7)% = 149,50', () => { total({ tipo: 'difal_venda', frete: 100, ipi: 50 }, 149.5); });
test('Simples e MEI não pagam na venda a não contribuinte; acima do sublimite paga', () => {
  fora({ tipo: 'difal_venda', regime: 'simples' }, /STF/); fora({ tipo: 'difal_venda', regime: 'mei', sublimite: true }, /STF/);
  total({ tipo: 'difal_venda', regime: 'simples', sublimite: true }, 130);
});

// ---------- DIFAL contribuinte ----------
test('OFICIAL SEFAZ-CE (NE 1/2024, item 2): base dupla SP 174,73 e BA 113,64', () => {
  const r = total({ tipo: 'difal_compra', base: 'dupla', sem_icms: true }, 174.73);
  assert.equal(passo(r, 'Base do estado de destino'), 1250); assert.equal(passo(r, 'ICMS do estado de origem'), 75.27);
  total({ tipo: 'difal_compra', base: 'dupla', sem_icms: true, origem: 'BA', inter: 12 }, 113.64);
  total({ tipo: 'difal_compra', base: 'dupla', sem_icms: true, inter: 4 }, 208.33);   // a SEFAZ mostra 208,34 porque cortou 1.041,666 em 1.041,66
});
test('OFICIAL SEFAZ-CE: base dupla com redução de 65% proporcional = 61,16', () => {
  total({ tipo: 'difal_compra', base: 'dupla', sem_icms: true, red_destino: 65, reducao: 'proporcional' }, 61.16);
});
test('base única: 1000 x (20-7)% = 130', () => { total({ tipo: 'difal_compra', base: 'unica' }, 130); });
test('base dupla SP, 10.000 a 12%: (10000-1200)/0,82 = 10731,71; x18% = 1931,71; -1200 = 731,71', () => {
  total({ tipo: 'difal_compra', base: 'dupla', origem: 'MG', destino: 'SP', inter: 12, interna: 18, produtos: 10000 }, 731.71);
});
test('SP, Convênio 52/91: carga 8,8% contra 4% (RC 34252/2026): 9600/0,912 = 10526,32; x8,8% = 926,32; -400 = 526,32', () => {
  total({ tipo: 'difal_compra', base: 'dupla', origem: 'MG', destino: 'SP', inter: 4, interna: 18, red_destino: 100 * (1 - 8.8 / 18), produtos: 10000 }, 526.32);
  fora({ tipo: 'difal_compra', base: 'dupla', origem: 'MG', destino: 'SP', inter: 12, interna: 18, red_destino: 100 * (1 - 8.8 / 18) }, /não é maior/);
});
test('base dupla com FCP: 1000 a 12%, 20%+2%: 880/0,78 = 1128,21; 225,64-120 = 105,64; FCP 22,56', () => {
  const r = total({ tipo: 'difal_compra', base: 'dupla', destino: 'RJ', inter: 12, fcp: 2 }, 128.2);
  assert.equal(linha(r, 'FCP'), 22.56);
});
test('Simples que compra para uso em SP: base única, 1000 x (18-12)% = 60', () => {
  total({ tipo: 'difal_compra', regime: 'simples', base: 'unica', origem: 'MG', destino: 'SP', inter: 12, interna: 18 }, 60);
});
test('mesmo estado e alíquota igual: não se aplica, com motivo', () => {
  fora({ tipo: 'difal_compra', destino: 'SP' }, /mesmo estado/); fora({ tipo: 'difal_compra', inter: 12, interna: 12 }, /não é maior/);
});

test('OFICIAL SEFAZ-MT (Resposta 18/2026): 203.323,79 a 7% e 17% = 24.496,85; aqui 1 centavo a menos, por arredondar em cada passo', () => {
  total({ tipo: 'difal_compra', base: 'dupla', destino: 'MT', interna: 17, produtos: 203323.79 }, 24496.84);
});
test('SEFAZ-AL (Comunicado SURE 3/2026, antecipação): 1.000 a 7%, 20,5% + 1% = 184,71; aqui 184,72 por arredondar em cada passo', () => {
  const r = total({ tipo: 'difal_compra', base: 'dupla', destino: 'AL', interna: 20.5, fcp: 1 }, 184.72);
  assert.equal(passo(r, 'Base do estado de destino'), 1184.71);
});
test('GO (RCTE, art. 65, III): nota ÷ (1 - interna) x diferença dá o mesmo que a dupla', () => {
  total({ tipo: 'difal_compra', base: 'dupla', destino: 'GO', interna: 19 }, centavos(1000 / 0.81 * 0.12));
});
test('PB e PE, letra da lei: 93/0,80 x 13% = 15,11 (a dupla comum daria 16,25)', () => {
  total({ tipo: 'difal_compra', base: 'dupla_dif', destino: 'PB', produtos: 100 }, 15.11);
  total({ tipo: 'difal_compra', base: 'dupla', destino: 'PB', produtos: 100 }, 16.25);
});

// ---------- revenda do Simples ----------
test('revenda do Simples: MT e DF não cobram; SC e RS só com interestadual de 4%', () => {
  const s = { tipo: 'entrada_simples', regime: 'simples', interna: 17 };
  fora({ ...s, destino: 'MT', revenda_uf: 'nao' }, /MT não cobra/); fora({ ...s, destino: 'RS', inter: 12, revenda_uf: 'so_4' }, /4%/);
  total({ ...s, destino: 'SC', inter: 4, interna: 12, revenda_uf: 'so_4' }, 80);
});
test('Simples que compra para revender: importado 18-4 = 14% (RC 33241/2026), nunca base dupla', () => {
  total({ tipo: 'entrada_simples', regime: 'simples', origem: 'SC', destino: 'SP', inter: 4, interna: 18, base: 'dupla' }, 140);
  total({ tipo: 'entrada_simples', regime: 'mei', origem: 'SC', destino: 'SP', inter: 4, interna: 18 }, 140);
  fora({ tipo: 'entrada_simples', regime: 'real' }, /crédito/);
});

// ---------- ST ----------
test('OFICIAL SEFAZ-SP (RC 23141/2021): IVA-ST 58%, 12% e 13,3% = 60,37%', () => { assert.equal(mvaAjustada(58, 12, 13.3), 60.37); });
test('MVA ajustada: 40%, 12% e 18% = 50,24%; 4% e 18% = 63,90%', () => { assert.equal(mvaAjustada(40, 12, 18), 50.24); assert.equal(mvaAjustada(40, 4, 18), 63.9); });
const st = { tipo: 'st', origem: 'MG', destino: 'SP', inter: 12, interna: 18, mva: 40 };
test('ST com MVA ajustada: 1000 x 1,5024 = 1502,40; x18% = 270,43; -120 = 150,43', () => {
  const r = total(st, 150.43); assert.equal(linha(r, 'Total da nota com a ST'), 1150.43);
});
test('ST com IPI 50 e frete 100: própria 1100x12% = 132; base 1150x1,5024 = 1727,76; 311,00-132 = 179,00', () => { total({ ...st, ipi: 50, frete: 100 }, 179); });
test('ST, vendedor do Simples: MVA original 1400x18% = 252; desconta 12% cheio = 132; ignora o ICMS digitado', () => {
  total({ ...st, regime: 'simples' }, 132); total({ ...st, regime: 'simples', icms_destacado: 30 }, 132);
});
test('ST importado 4%: 1639,00 x18% = 295,02 - 40 = 255,02', () => { total({ ...st, inter: 4 }, 255.02); });
test('ST com FCP: RJ 20%+2%, MVA 40% ajustada 54%: 1540x20% = 308-120 = 188; FCP-ST 30,80', () => {
  const r = total({ ...st, destino: 'RJ', interna: 20, fcp: 2 }, 218.8); assert.equal(linha(r, 'FCP-ST'), 30.8);
  assert.equal(passo(c({ ...st, destino: 'RJ', interna: 20, fcp: 2, mva_com_fcp: true }), 'MVA ajustada'), 57.95);   // 1,4 x 0,88 / 0,78
});
test('ST dentro do estado: MVA original, 1400x18% - 180 = 72', () => { total({ ...st, origem: 'SP' }, 72); });
test('ST pela pauta: 10 x 160 = 1600 x18% = 288 - 120 = 168, sem MVA', () => { total({ ...st, mva: '', pauta: 160, quantidade: 10 }, 168); });
test('ST: industrialização, consumidor final e vendedor MEI não se aplicam', () => {
  fora({ ...st, uso: 'industria' }, /matéria-prima/); fora({ ...st, uso: 'final' }, /consumidor final/); fora({ ...st, regime: 'mei' }, /MEI/);
});
test('ST que daria negativo mostra zero e explica', () => { const r = total({ ...st, mva: '', pauta: 50, quantidade: 1 }, 0); assert.ok(r.avisos.some(a => /já cobre/.test(a))); });

// ---------- DIFAL-ST ----------
test('DIFAL-ST base dupla (fórmula do Conv. 52/2017): 1000+100 IPI: 1100-132 = 968/0,82 = 1180,49x18% = 212,49-132 = 80,49', () => {
  total({ tipo: 'difal_st', base: 'dupla', origem: 'MG', destino: 'SP', inter: 12, interna: 18, ipi: 100 }, 80.49);
  total({ tipo: 'difal_st', base: 'unica', origem: 'MG', destino: 'SP', inter: 12, interna: 18, ipi: 100 }, 66);
});

// ---------- entrada errada e reforma ----------
test('falta de dado vira pergunta, não conta', () => {
  assert.ok(calcular({}).erros.length); assert.ok(c({ tipo: 'st' }).erros.some(x => /MVA/.test(x)));
  assert.ok(c({ tipo: 'difal_venda', produtos: 0 }).erros.length); assert.ok(c({ tipo: 'difal_venda', desconto: 2000 }).erros.length);
});
test('2027 avisa sobre CBS e IBS; informados, entram na base', () => {
  const r = total({ tipo: 'difal_venda', data: '2027-01-10' }, 130); assert.ok(r.avisos.some(a => /2027/.test(a)));
  total({ tipo: 'difal_venda', data: '2027-01-10', tributos_novos: 100 }, 143);
});
test('nenhum texto com travessão', () => {
  for (const tipo of ['difal_venda', 'difal_compra', 'entrada_simples', 'st', 'difal_st']) for (const regime of ['mei', 'simples', 'presumido'])
    assert.doesNotMatch(JSON.stringify(c({ tipo, regime, mva: 40 })), /[\u2013\u2014]/);
});
