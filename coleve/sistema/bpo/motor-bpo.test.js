// node --test coleve/sistema/bpo/motor-bpo.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { numero, lerOfx, sugerir, provisao, porCategoria, saldoCaixa, textoDoArquivo } from './motor-bpo.js';
const OFX = `OFXHEADER:100
<OFX><BANKACCTFROM><ACCTID>123-4</BANKACCTFROM><BANKTRANLIST>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261201120000[-3:BRT]<TRNAMT>-150.00<FITID>A1<MEMO>PAG ENEL &amp; CIA
</STMTTRN><STMTTRN><TRNTYPE>CREDIT</TRNTYPE><DTPOSTED>20261202</DTPOSTED><TRNAMT>1.500,25</TRNAMT><NAME>PIX JOAO</NAME></STMTTRN>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261203<TRNAMT>9.90<MEMO>TARIFA</STMTTRN><STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261203<TRNAMT>9.90<MEMO>TARIFA</STMTTRN>
</BANKTRANLIST><LEDGERBAL><BALAMT>2000.10<DTASOF>20261203</LEDGERBAL></OFX>`;
test('número em português e em inglês', () => {
  assert.equal(numero('1.234,56'), 1234.56); assert.equal(numero('1234.56'), 1234.56); assert.equal(numero('R$ 1.234'), 1234); assert.equal(numero('abc'), null); assert.equal(numero(''), null);
});
test('OFX: sinal, vírgula, acento e linhas iguais', () => {
  const r = lerOfx(OFX);
  assert.deepEqual(r.linhas.map(l => l.valor), [-150, 1500.25, -9.9, -9.9]);
  assert.equal(r.linhas[0].descricao, 'PAG ENEL & CIA'); assert.equal(r.linhas[0].data, '2026-12-01');
  assert.equal(new Set(r.linhas.map(l => l.chave)).size, 4);
  assert.deepEqual(lerOfx(OFX.replace('A1', 'ZZ')).linhas.map(l => l.chave), r.linhas.map(l => l.chave));
  assert.equal(r.saldo, 2000.1); assert.equal(r.saldoEm, '2026-12-03');
  assert.throws(() => lerOfx('data;valor')); assert.throws(() => lerOfx(OFX.replace('</OFX>', '<ACCTID>999</OFX>')));
  assert.equal(textoDoArquivo(new Uint8Array([0xe7])), 'ç');
});
test('sugestão: valor igual, sentido certo, mais perto primeiro', () => {
  const linha = { conta_id: 'k', data: '2026-12-10', valor: -150, resta: 150, descricao: 'PAG ENEL' };
  const L = [{ id: 1, natureza: 'P', favorecido: 'Outro', vencimento: '2026-12-10', aberto: 150, situacao: 'previsto' }, { id: 2, natureza: 'P', favorecido: 'Enel', vencimento: '2026-12-09', aberto: 150, situacao: 'previsto' },
    { id: 3, natureza: 'R', favorecido: 'Enel', vencimento: '2026-12-10', aberto: 150, situacao: 'previsto' }, { id: 4, natureza: 'P', favorecido: 'Enel', vencimento: '2026-12-10', aberto: 149.99, situacao: 'previsto' }];
  assert.deepEqual(sugerir(linha, L, []).map(s => s.id), [2, 1]);
  const B = [{ id: 'b', conta_id: 'k', natureza: 'P', total: 150, data: '2026-12-10', favorecido: 'Enel', extrato_id: null }, { id: 'c', conta_id: 'outra', natureza: 'P', total: 150, data: '2026-12-10', favorecido: 'Enel' }];
  assert.equal(sugerir(linha, L, B)[0].id, 'b'); assert.equal(sugerir(linha, [], B).length, 1);
});
test('provisão: vencido entra no primeiro período e o saldo acumula', () => {
  const p = { hoje: '2026-12-23', contas: [{ tipo: 'banco', saldo: 1000 }, { tipo: 'cartao', saldo: -500 }], abertos: [
    { natureza: 'P', vencimento: '2026-12-01', aberto: 100.1 }, { natureza: 'R', vencimento: '2026-12-30', aberto: 50 }, { natureza: 'P', vencimento: '2027-01-31', aberto: 900.2 }] };
  assert.equal(saldoCaixa(p.contas), 1000);
  const s = provisao(p); assert.equal(s[0].saldo, 899.9); assert.equal(s[1].saldo, 949.9); assert.equal(s.at(-1).saldo, 49.7);
  const m = provisao(p, 'mes'); assert.equal(m[0].ate, '2026-12-31'); assert.equal(m[1].de, '2027-01-01'); assert.equal(m[1].ate, '2027-01-31'); assert.equal(m[1].saldo, 49.7); assert.equal(m.length, 6);
});
test('categoria soma e ordena', () => assert.deepEqual(porCategoria([{ natureza: 'P', categoria: 'A', total: 0.1 }, { natureza: 'P', categoria: 'A', total: 0.2 }, { natureza: 'P', categoria: null, total: 5 }, { natureza: 'R', categoria: 'A', total: 9 }], 'P'), [{ nome: 'Sem categoria', valor: 5 }, { nome: 'A', valor: 0.3 }]));
