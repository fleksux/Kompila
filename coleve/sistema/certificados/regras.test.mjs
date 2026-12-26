import test from 'node:test'; import a from 'node:assert/strict';
import { situacao as s, avisoHoje as v, dias } from './regras.js';
const H = '2026-12-28'; // segunda
const em = n => new Date(Date.UTC(2026, 11, 28 + n)).toISOString().slice(0, 10);
const c = (n, arquivo = 'sim') => ({ precisa: true, arquivo, vencimento: n === null ? null : em(n) });
test('limites da situação', () => {
  a.equal(s(c(46), H), 'valido'); a.equal(s(c(45), H), 'vence'); a.equal(s(c(0), H), 'vence'); a.equal(s(c(-1), H), 'vencido');
  a.equal(s(c(null), H), 'confirmar'); a.equal(s(c(null, 'nao'), H), 'sem'); a.equal(s(c(null, 'antigo'), H), 'vencido');
  a.equal(s({ precisa: false, arquivo: 'nao' }, H), 'dispensado');
});
test('avisa só em 45, 30, 15 e todo dia a partir de 7', () => {
  const quando = []; for (let n = 60; n >= 0; n--) if (v(c(n), H)) quando.push(n);
  a.deepEqual(quando, [45, 30, 15, 7, 6, 5, 4, 3, 2, 1, 0]);
});
test('vencido em dia útil; sem certificado e confirmar na segunda', () => {
  a.ok(v(c(null, 'antigo'), '2026-12-29')); a.equal(v(c(null, 'antigo'), '2026-12-27'), null);
  a.ok(v(c(null, 'nao'), H)); a.equal(v(c(null, 'nao'), '2026-12-29'), null); a.deepEqual(v(c(null), H), ['Alexandre']);
});
test('virada de ano e bissexto', () => { a.equal(dias('2027-01-22', '2026-12-26'), 27); a.equal(dias('2028-03-01', '2028-02-28'), 2); });
