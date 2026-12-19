// node --test nota.test.js
// Todas as notas são FICTÍCIAS (testes/xmls.mjs e testes/gera_danfes.py).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lerXML, lerDanfe, lerCST, chaveValida, numBR, rateia, ehImportado } from './nota-ler.js';
import { palavrasDoPDF } from './pdf-texto.js';
import { contaDaNota, doQueANotaDiz, sugerir } from './nota-conta.js';
import { XML } from './testes/xmls.mjs';

const uf = (u, i, o = {}) => ({ uf: u, aliquota_interna: i, fcp_geral: 0, base_contribuinte: 'dupla', base_simples: null, vigencia_inicio: '2020-01-01', vigencia_fim: null, ...o });
const T = [uf('SP', 18, { base_simples: 'unica' }), uf('BA', 20.5), uf('MG', 18)];
const resp = (n, o = {}) => ({ conta: {}, grupos: {}, contaGeral: '', ...Object.fromEntries(Object.entries(doQueANotaDiz(n)).map(([k, [v]]) => [k, v])), ...o });
const conta = (n, o) => contaDaNota(n, resp(n, o), T, '2026-12-19');
const falha = (e, d) => { throw Object.assign(new Error(e), { codigo: d }); };
const pdf = async a => lerDanfe(await palavrasDoPDF(new Uint8Array(readFileSync(new URL(`./testes/${a}.pdf`, import.meta.url))), falha));
const LAMP = '85395200 / 0900500';

test('XML: compra para uso, um nacional a 12% e um importado a 4%', () => {
  const n = lerXML(XML.uso); assert.equal(n.dest.nome, 'COMPRADOR FICTICIO & CIA'); assert.equal(n.itens[1].ipi, 50);
  assert.deepEqual(conta(n).faltas, ['regimeDest']);   // a nota já diz contribuinte e consumidor final
  // 2000: (2000-240)/0,82 = 2146,34 x18% = 386,34-240 = 146,34. 1050: (1050-42)/0,82 = 1229,27 x18% = 221,27-42 = 179,27
  const o = conta(n, { regimeDest: 'normal' }); assert.equal(o.total, 325.61); assert.deepEqual(o.itens.map(x => x.r.inter), [12, 4]); assert.equal(o.itens[0].tipo, 'difal_compra');
  // Simples em SP: base única. 2000x6% + 1050x14% = 120 + 147
  assert.equal(conta(n, { regimeDest: 'simples' }).total, 267);
});
test('XML: compra para revenda pergunta a finalidade e depois o regime', () => {
  const n = lerXML(XML.revenda); assert.deepEqual(conta(n).faltas, ['uso']); assert.deepEqual(conta(n, { uso: 'revenda' }).faltas, ['regimeDest']);
  assert.equal(conta(n, { uso: 'revenda', regimeDest: 'simples' }).total, 60);
  const o = conta(n, { uso: 'revenda', regimeDest: 'normal' }); assert.equal(o.calculados, 0); assert.match(o.itens[0].r.motivo, /crédito/);
});
test('XML: venda a não contribuinte calcula sem perguntar e bate com o DIFAL da nota', () => {
  const o = conta(lerXML(XML.venda)); assert.equal(o.total, 1350); assert.equal(o.comparar[0].nome, 'DIFAL'); assert.equal(o.comparar[0].bate, true);
});
test('XML: emitente do Simples na venda a não contribuinte não se aplica', () => {
  const o = conta(lerXML(XML.vendaSimples)); assert.equal(o.calculados, 0); assert.match(o.itens[0].r.motivo, /STF/);
});
test('XML: ST nunca inventa MVA; digitada uma vez vale para os itens iguais e bate com a nota', () => {
  const n = lerXML(XML.st), a = conta(n, { uso: 'revenda' }); assert.deepEqual(a.faltas, ['mva']); assert.equal(a.grupos.length, 1); assert.equal(a.grupos[0].mvaNota, 50.24);
  const o = conta(n, { uso: 'revenda', grupos: { [LAMP]: { mva: 40 } } }); assert.equal(o.total, 300.86); assert.equal(o.comparar[0].bate, true);
  assert.equal(conta(n, { uso: 'revenda', grupos: { [LAMP]: { mva: 50.24, mvaPronta: true } } }).total, 300.86);
});
test('XML: ST destacada com MVA sem ajuste mostra a diferença', () => {
  const o = conta(lerXML(XML.stErrada), { uso: 'revenda', grupos: { [LAMP]: { mva: 40 } } }); assert.equal(o.comparar[0].diferenca, 18.43); assert.equal(o.comparar[0].bate, false);
});
test('XML: nota mista separa ST, revenda e brinde; a conta pode ser trocada por item', () => {
  const n = lerXML(XML.mista), base = { uso: 'revenda', regimeDest: 'simples', grupos: { [LAMP]: { mva: 40 } } }, o = conta(n, base);
  assert.deepEqual(o.itens.map(x => x.tipo), ['st', 'entrada_simples', 'nao']); assert.equal(o.total, 180.43); assert.match(o.itens[2].motivo, /6910/);
  assert.equal(conta(n, { ...base, conta: { 3: 'entrada_simples' } }).total, 186.43); assert.equal(conta(n, { ...base, conta: { 1: 'nao' } }).total, 30);
});
test('XML: devolução, venda interna e alíquota errada na nota', () => {
  assert.match(conta(lerXML(XML.devolucao)).itens[0].motivo, /devolução/); assert.match(conta(lerXML(XML.interna)).itens[0].motivo, /mesmo estado/);
  assert.match(conta(lerXML(XML.aliquotaErrada), { regimeDest: 'normal' }).itens[0].alerta, /12%.*4%/);
});
test('arquivo que não serve: mensagem certa, e entidade externa recusada', () => {
  for (const [k, cod] of [['cancelada', 'cancelada'], ['evento', 'cancelada'], ['servico', 'servico'], ['outro', 'nao_e_nota'], ['quebrado', 'xml'], ['entidade', 'xml']])
    assert.throws(() => lerXML(XML[k]), e => e.codigo === cod, k);
});

test('PDF leiaute 1: vários itens, importado, IPI, frete e desconto divididos', async () => {
  const n = await pdf('danfe1_varios_itens'); assert.equal(n.ok, true); assert.deepEqual(n.faltou, []); assert.equal(n.emit.uf + n.dest.uf, 'MGSP');
  assert.deepEqual(n.itens.map(i => [i.valor, i.icms, i.ipi, i.origem]), [[3000, 360, 0, '0'], [1002, 40.08, 50.1, '1'], [333.33, 40, 0, '0']]); assert.equal(n.itens[0].cest, '1001700');
  assert.equal(Math.round(n.itens.reduce((s, i) => s + i.frete, 0) * 100), 12000); assert.deepEqual(conta(n).faltas, ['uso']);   // o PDF não diz a finalidade
  assert.equal(conta(n, { uso: 'final', regimeDest: 'simples' }).total, 352.79);   // 3048,44 x 6% = 182,91; 338,72 x 6% = 20,32; 1068,27 x 14% = 149,56
});
test('PDF leiaute 1: Simples pelo CSOSN, pessoa física sem inscrição', async () => {
  const n = await pdf('danfe1_simples_nao_contribuinte'), o = conta(n); assert.deepEqual(o.faltas, []); assert.equal(n.itens[0].csosn, '102'); assert.match(o.itens[0].r.motivo, /STF/);
});
test('PDF leiaute 1: ST destacada no total é comparada', async () => {
  const o = conta(await pdf('danfe1_st'), { uso: 'revenda', grupos: { 85395200: { mva: 40 } } }); assert.equal(o.total, 150.43); assert.equal(o.comparar[0].bate, true);
});
test('PDF leiaute 2 (outro desenho): canhoto, colunas extras e descrição em várias linhas', async () => {
  const n = await pdf('danfe2_outro_emissor'); assert.equal(n.ok, true); assert.deepEqual(n.faltou, []);
  assert.equal(n.dest.doc, '22333444000181'); assert.equal(n.dest.ie, '0621234560089'); assert.equal(n.emit.uf + n.dest.uf, 'SCMG'); assert.equal(n.falaEmUso, true); assert.deepEqual(conta(n).faltas, ['uso']);
  assert.equal(n.itens[0].descricao, 'Torre metálica galvanizada para iluminação externa altura 6 metros'); assert.deepEqual(n.itens.map(i => [i.cfop, i.valor, i.icms, i.ipi, i.aliquota]), [['6101', 1700, 224.4, 170, 12], ['6102', 800, 35.2, 80, 4]]);
});
test('PDF: soma que não bate não vira conta', async () => { const n = await pdf('danfe1_soma_errada'); assert.equal(n.ok, false); assert.match(n.avisos[0], /não bate/); });
test('PDF: escaneado, cancelada, serviço e outro documento', async () => {
  for (const [a, cod] of [['danfe_escaneado', 'escaneado'], ['danfe1_cancelada', 'cancelada'], ['nfse', 'servico'], ['outro_documento', 'nao_e_nota']]) await assert.rejects(pdf(a), e => e.codigo === cod, a);
});

test('peças: CST, chave, número e divisão', () => {
  assert.deepEqual(lerCST('0/00'), { origem: '0', cst: '00', csosn: null }); assert.equal(lerCST('0102').csosn, '102'); assert.deepEqual(lerCST('500', 'CST/CSOSN'), { origem: null, cst: null, csosn: null });
  assert.equal(lerCST('500', 'CSOSN').csosn, '500'); assert.equal(lerCST('500', 'CST').origem, '5');
  assert.equal(chaveValida('31261211222333000181550010000001011000001010'), true); assert.equal(chaveValida('31261211222333000181550010000001011000001011'), false);
  assert.equal(numBR('1.234,56'), 1234.56); assert.equal(numBR('2.5000'), 2.5); assert.equal(ehImportado('6'), false); assert.equal(ehImportado('8'), true);
  const i = [{ valor: 1 }, { valor: 1 }, { valor: 1 }]; rateia(i, 'frete', 10); assert.deepEqual(i.map(x => x.frete), [3.33, 3.33, 3.34]);
});
test('sem origem e sem alíquota na nota, pergunta se é importado', () => {
  const n = lerXML(XML.revenda); Object.assign(n.itens[0], { origem: null, aliquota: null }); assert.deepEqual(conta(n, { uso: 'final', regimeDest: 'normal' }).faltas, ['importado']);
  assert.equal(conta(n, { uso: 'final', regimeDest: 'simples', grupos: { 85044010: { importado: 'sim' } } }).total, 140);
});
test('contribuinte isento de inscrição: pergunta', () => { const n = lerXML(XML.revenda); n.dest.indIE = '2'; assert.equal(sugerir(n.itens[0], n, resp(n)).falta, 'contribuinte'); });
