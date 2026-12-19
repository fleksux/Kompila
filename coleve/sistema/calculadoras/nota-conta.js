// Sistema Coleve · Calculadoras · da nota lida à conta: qual cálculo cabe em cada item, o que falta perguntar e o total.
// Só conta, não lê tela nem banco. Usa o mesmo motor-icms.js da conta digitada.
import { calcular, interestadual, TIPOS } from './motor-icms.js?v=1';
import { ehImportado } from './nota-ler.js?v=1';

const c2 = x => Math.round(x * 100) / 100;
const CFOP_FORA = [
  [/^.2|^.41[0-8]$|^.50[34]$|^.55[36]$|^.66[0-2]$/, 'é devolução'],
  [/^.15|^.40[89]$|^.55[27]$|^.6(58|59)$/, 'é transferência entre estabelecimentos da mesma empresa'],
  [/^.9/, 'é remessa, retorno, bonificação ou outra saída que não é venda']
];
// linha da tabela de alíquotas que vale na data
export const linhaDaUF = (tabela, uf, d) => tabela.filter(l => l.uf === uf && (l.vigencia_inicio || '') <= d && (!l.vigencia_fim || l.vigencia_fim >= d)).sort((a, b) => (b.vigencia_inicio || '').localeCompare(a.vigencia_inicio || ''))[0];

export const temST = i => ['10', '30', '70'].includes(i.cst) || ['201', '202', '203'].includes(i.csosn) || /^.40[1-3]$/.test(i.cfop) || (i.st || 0) > 0;
const jaRetida = i => i.cst === '60' || i.csosn === '500' || /^.40[45]$/.test(i.cfop);
export const grupoDe = i => [i.ncm, i.cest].filter(Boolean).join(' / ');

// o que a própria nota já responde, com a origem de cada resposta
export function doQueANotaDiz(n) {
  const r = { contribuinte: ['', ''], uso: ['', ''], regimeEmit: ['', ''] };
  const naoC = n.itens.some(i => ['6107', '6108'].includes(i.cfop));
  if (n.dest.indIE === '1') r.contribuinte = ['sim', 'a nota marca quem compra como contribuinte do ICMS'];
  else if (n.dest.indIE === '9') r.contribuinte = ['nao', 'a nota marca quem compra como não contribuinte'];
  else if (naoC) r.contribuinte = ['nao', 'o CFOP da nota é de venda a não contribuinte'];
  else if (n.fonte === 'pdf' && n.dest.pf && !n.dest.ie) r.contribuinte = ['nao', 'quem compra é pessoa física, sem inscrição estadual na nota'];
  else if (n.fonte === 'pdf' && /^\d+$/.test(n.dest.ie)) r.contribuinte = ['sim', 'a nota traz a inscrição estadual de quem compra'];
  if (n.consumidorFinal === '1') r.uso = ['final', 'a nota marca a operação como consumidor final'];
  const csosn = n.itens.some(i => i.csosn), cst = n.itens.some(i => i.cst);
  if (n.emit.crt) r.regimeEmit = [{ 1: 'simples', 2: 'sublimite', 3: 'normal', 4: 'mei' }[n.emit.crt] || '', 'regime informado na nota'];
  else if (csosn && !cst) r.regimeEmit = ['simples', 'os itens usam CSOSN, código do Simples'];
  else if (cst && !csosn) r.regimeEmit = ['normal', 'os itens usam CST, código do regime normal'];
  return r;
}
// regime da nota → regime do motor. Presumido e Real dão a mesma conta; Simples acima do sublimite recolhe ICMS como o regime normal.
export const REGIME_NOTA = { mei: 'MEI', simples: 'Simples Nacional', sublimite: 'Simples acima do sublimite', normal: 'Lucro Presumido ou Real' };
const paraMotor = r => ({ normal: 'presumido', sublimite: 'presumido' }[r] || r);

// qual conta cabe no item e por quê. tipo: um dos cinco, 'nao' (não se calcula) ou '' com o que falta responder
export function sugerir(i, n, R) {
  const nao = motivo => ({ tipo: 'nao', motivo });
  if (n.finalidade === '4') return nao('A nota é de devolução: ela desfaz o imposto da nota original, não gera um novo.');
  if (['2', '3'].includes(n.finalidade)) return nao('A nota é complementar ou de ajuste. Calcule pela nota original.');
  if (n.entrada || /^[123]/.test(i.cfop)) return nao('A nota é de entrada, emitida por quem recebeu a mercadoria.');
  if (n.dest.uf === 'EX' || i.cfop[0] === '7') return nao('Venda para o exterior não tem DIFAL nem ICMS-ST.');
  for (const [re, m] of CFOP_FORA) if (re.test(i.cfop)) return nao(`O CFOP ${i.cfop} ${m}, não venda. Se mesmo assim couber imposto, escolha a conta.`);
  const interna = n.interna ?? (i.cfop[0] === '5' || n.emit.uf === n.dest.uf);
  const st = temST(i), antes = jaRetida(i), sinal = i.st ? 'a nota destaca ICMS-ST' : i.csosn ? `CSOSN ${i.csosn}` : i.cst ? `CST ${i.cst}` : `CFOP ${i.cfop}`;
  if (interna) return antes ? nao('O ICMS-ST deste produto já foi pago antes, dentro do mesmo estado.')
    : st ? { tipo: 'st', interna, motivo: `Venda dentro do mesmo estado com substituição tributária (${sinal}).` } : nao('Venda dentro do mesmo estado, sem substituição tributária na nota: não há DIFAL nem ICMS-ST.');
  if (!R.contribuinte) return { tipo: '', falta: 'contribuinte' };
  if (R.contribuinte === 'nao') return { tipo: 'difal_venda', motivo: `Venda de ${n.emit.uf} para ${n.dest.uf} a quem não é contribuinte do ICMS.` };
  if (!R.uso) return { tipo: '', falta: 'uso' };
  const ondeST = st ? sinal : `${sinal}, ICMS-ST já retido antes na origem`;
  if (R.uso === 'final') return st || antes ? { tipo: 'difal_st', motivo: `Compra para uso de quem é contribuinte, produto com substituição tributária (${ondeST}).` }
    : { tipo: 'difal_compra', motivo: `Compra de outro estado para uso, consumo ou ativo, sem substituição tributária na nota.` };
  if (R.uso === 'revenda' && (st || antes)) return { tipo: 'st', motivo: `Compra para revenda, produto com substituição tributária (${ondeST}).` };
  return { tipo: 'entrada_simples', motivo: `Compra de outro estado para ${R.uso === 'industria' ? 'industrializar' : 'revender'}, sem substituição tributária na nota. Se o produto tem ST no estado de destino, troque a conta.` };
}

/* R (respostas): contribuinte, uso, regimeEmit, regimeDest, acordo, novos (soma IBS, CBS e Seletivo),
   conta { n do item: tipo }, contaGeral, grupos { grupo: { mva, mvaPronta, interna, fcp, importado } } */
export function contaDaNota(n, R, tabela, hoje) {
  const data = n.data || hoje, faltas = new Set(), grupos = new Map();
  const itens = n.itens.map(i => {
    const s = sugerir(i, n, R), escolhida = R.conta?.[i.n] || R.contaGeral || '';
    const tipo = escolhida || s.tipo;
    if (!tipo) faltas.add(s.falta);
    return { i, tipo, sugestao: s.tipo, motivo: escolhida && escolhida !== s.tipo ? 'Conta escolhida por você.' : s.motivo || '', interna: n.interna ?? (i.cfop[0] === '5' || n.emit.uf === n.dest.uf) };
  });
  for (const x of itens) {
    if (!x.tipo || x.tipo === 'nao') continue;
    const compra = ['difal_compra', 'entrada_simples'].includes(x.tipo);
    if (compra && !R.regimeDest) faltas.add('regimeDest');
    if (!compra && !R.regimeEmit) faltas.add('regimeEmit');
    const k = grupoDe(x.i), g = R.grupos?.[k] || {}, destino = x.interna ? n.emit.uf : n.dest.uf, L = linhaDaUF(tabela, destino, data);
    const regime = paraMotor(compra ? R.regimeDest : R.regimeEmit) || '';
    const G = grupos.get(k) || grupos.set(k, { chave: k, ncm: x.i.ncm, cest: x.i.cest, itens: [], uf: destino, pedeMVA: false, pedeOrigem: false, mvaNota: null }).get(k);
    G.itens.push(x.i.n);
    // 4% depende da origem do item; sem ela, vale a alíquota da nota se for 4%, 7% ou 12%; senão pergunta
    let imp = ehImportado(x.i.origem);
    if (imp == null && x.i.aliquota === 4) imp = true; else if (imp == null && [7, 12].includes(x.i.aliquota)) imp = false;
    if (imp == null && !x.interna) { G.pedeOrigem = true; if (g.importado) imp = g.importado === 'sim'; else faltas.add('importado'); }
    const interTab = x.interna ? null : interestadual(n.emit.uf, destino, !!imp);
    G.internaTab = x.tipo === 'entrada_simples' && L?.simples_interna ? L.simples_interna : L?.aliquota_interna ?? ''; G.fcpTab = L?.fcp_geral ?? '';
    const interna = g.interna ?? G.internaTab, fcp = g.fcp ?? G.fcpTab;
    if (x.tipo === 'st' && regime !== 'mei') { G.pedeMVA = true; if (x.i.mvaNota) G.mvaNota = x.i.mvaNota; if (g.mva == null || g.mva === '') faltas.add('mva'); }
    if (interna === '') faltas.add('interna');
    const normal = ['normal', 'sublimite'].includes(R.regimeEmit);
    x.e = { tipo: x.tipo, regime, sublimite: false, origem: n.emit.uf, destino, importado: !!imp, data, revenda_uf: L?.simples_revenda || '',
      produtos: x.i.valor, frete: x.i.frete, seguro: x.i.seguro, outras: x.i.outras, desconto: x.i.desconto, ipi: x.i.ipi, tributos_novos: R.novos ? x.i.novos : 0, sem_icms: false,
      inter: interTab ?? '', interna, fcp, icms_destacado: normal && x.i.icms > 0 ? x.i.icms : '', red_origem: '', red_destino: '', reducao: destino === 'CE' ? 'proporcional' : 'carga',
      base: (x.tipo === 'difal_compra' && ['simples', 'mei'].includes(R.regimeDest) ? L?.base_simples : '') || L?.base_contribuinte || 'dupla',
      mva: g.mva ?? '', ajustar: g.mvaPronta ? 'nao' : 'auto', mva_com_fcp: false, pauta: '', quantidade: x.i.quantidade, uso: x.tipo === 'st' ? 'revenda' : R.uso, acordo: R.acordo || '' };
    if (!x.interna && x.i.aliquota > 0 && x.i.aliquota !== interTab && imp != null) x.alerta = `A nota usou ${String(x.i.aliquota).replace('.', ',')}% de ICMS e a regra para esta operação dá ${interTab}%. Confira a nota com o fornecedor.`;
  }
  if (!n.emit.uf || !n.dest.uf) faltas.add('uf');
  const ordem = ['uf', 'contribuinte', 'uso', 'regimeEmit', 'regimeDest', 'importado', 'mva', 'interna'].filter(f => faltas.has(f));
  const saida = { itens, grupos: [...grupos.values()], faltas: ordem, data, sugestoes: [...new Set(itens.map(x => x.tipo).filter(t => t && t !== 'nao'))] };
  if (ordem.length) return saida;

  const linhas = new Map(); let total = 0; const avisos = new Set(), quem = new Set(), leis = new Map();
  for (const x of itens) {
    if (!x.e) continue;
    if (!x.i.valor) { x.tipo = 'nao'; x.motivo = 'Item sem valor no total da nota.'; continue; }
    x.r = calcular(x.e);
    if (x.r.erros) { x.r = { aplica: false, motivo: x.r.erros.join(' '), leis: [], avisos: [], linhas: [], passos: [], erro: true }; saida.erro = true; }
    x.r.leis.forEach(l => leis.set(l[0], l));
    if (!x.r.aplica) continue;
    total = c2(total + x.r.total); x.r.avisos.forEach(a => avisos.add(a)); quem.add(x.r.quem);
    for (const [nome, v, info] of x.r.linhas) { if (nome.startsWith('Total da nota')) continue; const l = linhas.get(nome) || linhas.set(nome, [nome, 0, info]).get(nome); l[1] = c2(l[1] + v); }
  }
  // o que a nota já destaca contra o que deu a conta (2 centavos de folga por item, pelo arredondamento)
  const comparar = [];
  for (const [nome, campo, tipos] of [['ICMS-ST', 'st', ['st', 'difal_st']], ['DIFAL', 'difal', ['difal_venda']]]) {
    const dela = itens.filter(x => tipos.includes(x.tipo)), porItem = n.itens.every(i => i[campo] != null);
    const naNota = n.tot[campo] ?? (porItem ? c2(n.itens.reduce((s, i) => s + i[campo], 0)) : null);
    if (!dela.length && !naNota) continue;
    const meu = c2(dela.reduce((s, x) => s + (x.r?.total || 0), 0));
    comparar.push({ nome, nota: naNota, calculado: meu, diferenca: naNota == null ? null : c2(meu - naNota), bate: naNota != null && Math.abs(meu - naNota) <= 0.02 * Math.max(1, dela.length),
      itens: porItem ? dela.map(x => ({ n: x.i.n, nota: x.i[campo], calculado: x.r?.total || 0 })).filter(x => Math.abs(x.nota - x.calculado) > 0.02) : [] });
  }
  return { ...saida, pronto: true, total, linhas: [...linhas.values()], avisos: [...avisos], quem: [...quem], leis: [...leis.values()], comparar, calculados: itens.filter(x => x.r?.aplica).length };
}
export { TIPOS };
