// Sistema Coleve · Calculadoras · motor do planejamento tributário (2027).
// Conta pura, sem tela e sem banco: entra o que a pessoa digitou e os parâmetros (tabela plan_parametro), sai o resultado com a memória.
// Regras, fontes e o que ainda não está definido: coleve-sistema/docs/planejamento_tributario_2027_2026-12-19.md
// Preço: o valor digitado é o que o cliente final paga hoje. CBS e IBS saem de dentro dele, em todos os regimes,
// menos na parcela vendida a empresas quando a pessoa marca "cobrar CBS e IBS por fora".

export const REGIMES = { puro: 'Simples puro', hibrido: 'Simples híbrido', presumido: 'Lucro Presumido', real: 'Lucro Real' };
export const TRIBUTOS = { irpj: 'IRPJ', csll: 'CSLL', cbs: 'CBS', ibs: 'IBS', ipi: 'IPI', icms: 'ICMS', iss: 'ISS', cpp: 'INSS da empresa' };
export const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const ZERO = () => ({ irpj: 0, csll: 0, cbs: 0, ibs: 0, ipi: 0, icms: 0, iss: 0, cpp: 0 });
const soma = l => l.reduce((a, b) => a + b, 0);
const total = t => soma(Object.values(t));
export const centavos = v => Math.round((v + Number.EPSILON * Math.sign(v)) * 100) / 100;
const preenchido = v => v !== '' && v != null && Number.isFinite(Number(v));
const brl = v => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/\u00a0/g, ' ');
const num = (v, d = 2) => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: d });
const pc = (v, d = 2) => num(v, d) + '%';

// ---------- Simples: alíquota efetiva e partilha ----------
export function faixaDe(anexo, rbt12) { const i = anexo.faixas.findIndex(f => rbt12 <= f.ate); return i < 0 ? anexo.faixas.length - 1 : i; }
export const efetiva = (f, rbt12) => rbt12 > 0 ? (rbt12 * f.aliq - f.pd * 100) / rbt12 : f.aliq;

// percentuais de cada tributo sobre a receita; regras: LC 123, art. 18, §§ 1º-A e 1º-B; art. 21, IV (ICMS, ISS e IBS na 6ª faixa)
export function partilha(anexo, rbt12, R) {
  const i = faixaDe(anexo, rbt12), f = anexo.faixas[i], ef = efetiva(f, rbt12), t = ZERO();
  anexo.tributos.forEach((k, n) => { t[k] = ef * f.partilha[n] / 100; });
  const ultima = anexo.faixas.length - 1;
  if (i === ultima) {
    const f5 = anexo.faixas[ultima - 1], ef5 = efetiva(f5, rbt12);
    for (const k of ['icms', 'iss', 'ibs']) { const n = anexo.tributos.indexOf(k); if (n >= 0) t[k] = ef5 * f5.partilha[n] / 100; }
    t.iss = Math.min(t.iss, R.iss_max);
  } else if (t.iss > R.iss_max && anexo.redistribuicao_iss) {
    for (const [k, p] of Object.entries(anexo.redistribuicao_iss)) t[k] = (ef - R.iss_max) * p / 100;
    t.iss = R.iss_max;
  }
  return { faixa: i + 1, aliq: f.aliq, pd: f.pd, efetiva: ef, t };
}

// ---------- CBS, IBS, ICMS e ISS fora do DAS ----------
// valor = o que o cliente paga; fora = parcela em que CBS e IBS são somados ao preço; L = ICMS + ISS, por dentro
export function consumo(valor, L, t, inclui, porFora) {
  const base = porFora ? (inclui ? valor * (1 - L) / (1 + L * t) : valor * (1 - L))
    : inclui ? valor * (1 - L) / (1 + t) : valor * (1 - L) / (1 + t * (1 - L));
  const novos = base * t, pago = porFora ? valor + novos : valor;
  return { base, novos, local: L * (inclui ? pago : pago - novos), extra: porFora ? novos : 0 };
}

function vendas(N, mes, X, { cbs = true, ibs = true, local = true } = {}) {
  const r = { ...ZERO(), extra: 0, creditoCliente: 0, dentro: 0, porAtividade: [] };
  const tc = cbs ? X.cbs : 0, ti = ibs ? X.ibs : 0;
  for (const a of N.atividades) {
    const v = N.receita[mes] * a.parte, interna = v * (1 - a.exportacao), x = { novos: 0, dentro: 0 };
    for (const [st, ws] of [[1, a.st], [0, 1 - a.st]]) for (const [mono, wm] of [[1, a.mono], [0, 1 - a.mono]]) for (const [b2b, wb] of [[1, N.b2b], [0, 1 - N.b2b]]) {
      const parte = interna * ws * wm * wb; if (!parte) continue;
      const icms = a.local === 'icms' && !st && local ? a.icms : 0, iss = a.local === 'iss' && local ? a.iss : 0;
      const k = mono ? 0 : 1 - a.reducao, t = (tc + ti) * k, c = consumo(parte, icms + iss, t, a.local === 'iss' ? X.incluiIss : X.incluiIcms, b2b && N.porFora);
      r.cbs += c.base * tc * k; r.ibs += c.base * ti * k; r.icms += icms ? c.local : 0; r.iss += iss ? c.local : 0;
      r.extra += c.extra; if (b2b) r.creditoCliente += c.novos;
      x.novos += c.novos; x.dentro += c.novos - c.extra;
    }
    r.dentro += x.dentro; r.porAtividade.push({ a, v, receita: v - x.dentro });
  }
  return r;
}

// crédito das compras e despesas no regime regular
function creditos(N, mes, X, { cbs = true, ibs = true, icms = true } = {}) {
  const k = N.media ? N.receita[mes] / N.media : 0, t = (cbs ? X.cbs : 0) + (ibs ? X.ibs : 0), T = X.cbs + X.ibs, r = { cbs: 0, ibs: 0, icms: 0 };
  const C = N.compras * k, D = N.despesas * k, sn = N.comprasSimples;
  const cIcms = C * N.icmsCompras * (1 - N.stCompras);
  if (icms) r.icms = cIcms;
  if (t) {
    const tr = T * (1 - N.redCompras), bens = (C - C * N.icmsCompras) / (1 + tr) * tr, serv = D / (1 + T) * T;
    const cheio = (bens * (1 - N.monoCompras) + serv) * (1 - sn), doSimples = (C * (1 - N.monoCompras) + D) * sn * N.creditoSimples, tot = cheio + doSimples;
    if (cbs) r.cbs = tot * X.cbs / T; if (ibs) r.ibs = tot * X.ibs / T;
  }
  return r;
}
// débito menos crédito, levando a sobra para o mês seguinte
function conta(deb, cred) { let s = 0; const pago = deb.map((d, i) => { const x = d - cred[i] - s; s = Math.max(0, -x); return Math.max(0, x); }); return { pago, sobra: s }; }

// ---------- ISS da cidade ----------
// linhas = iss_municipio de uma cidade só. Escolhida a linha, vale ela. Sem escolha, vale a maior entre as linhas da atividade;
// nas atividades que juntam serviços diferentes, a linha "demais serviços" também entra na disputa. Sem linha, null (a conta usa o teto).
const MISTAS = ['servico', 'servico_r', 'servico_iv', 'educacao'];
export function issDaCidade(linhas, tipo, id) {
  const l = linhas || [], certa = id && l.find(x => x.id === id); if (certa) return { linha: certa, duvida: false };
  const doTipo = l.filter(x => x.tipo === tipo), geral = l.filter(x => !x.item), cand = !doTipo.length ? geral : MISTAS.includes(tipo) ? [...doTipo, ...geral] : doTipo;
  if (!cand.length) return null;
  return { linha: cand.reduce((a, b) => Number(b.aliquota) > Number(a.aliquota) ? b : a), duvida: new Set(cand.map(x => Number(x.aliquota))).size > 1 };
}
const nomeLinha = x => `${x.item ? `item ${x.item}, ` : ''}${x.servico[0].toLowerCase()}${x.servico.slice(1)}`;

// ---------- entrada: preenche o que falta e conta o que presumiu ----------
export function normaliza(e, P) {
  const erros = [], premissas = [], R = P.simples_regras, E = P.estimativas, diz = (campo, texto) => premissas.push({ campo, texto });
  const n = (k, d = 0) => preenchido(e[k]) ? Number(e[k]) : d;
  const inicio = n('inicio', 0) >= 1 ? Math.min(12, Math.round(n('inicio'))) : 0, meses = inicio ? 13 - inicio : 12;
  let receita = Array.isArray(e.receita) && e.receita.some(preenchido) ? Array.from({ length: 12 }, (_, i) => Number(e.receita[i]) || 0) : Array(12).fill(n('receitaMes'));
  receita = receita.map((v, i) => inicio && i < inicio - 1 ? 0 : Math.max(0, v));
  const ano = soma(receita);
  if (!(ano > 0)) erros.push('Digite o faturamento mensal.');
  const lista = (e.atividades || []).filter(a => a?.tipo), ps = lista.map(a => preenchido(a.parte) ? Number(a.parte) : lista.length === 1 ? 100 : 0), sp = soma(ps);
  if (!lista.length) erros.push('Escolha a atividade.');
  else if (Math.abs(sp - 100) > 0.01) erros.push(`As atividades somam ${pc(sp)} do faturamento. Precisam somar 100%.`);
  const fora = [], issAConfirmar = [];
  for (const [k, nome, max] of [['margem', 'A margem', 100], ['b2b', 'A parte vendida a empresas', 100], ['comprasSimples', 'A parte comprada de fornecedores do Simples', 100], ['redCompras', 'A redução nas compras', 100], ['icmsCompras', 'O ICMS das compras', 60]])
    if (preenchido(e[k]) && (Number(e[k]) > max || (k !== 'margem' && Number(e[k]) < 0))) fora.push(nome);
  for (const k of ['folha', 'prolabore', 'compras', 'despesas', 'rbt12', 'prejuizo', 'adicoes', 'exclusoes']) if (n(k) < 0) fora.push({ folha: 'A folha', prolabore: 'O pró-labore', compras: 'As compras', despesas: 'As despesas', rbt12: 'O faturamento dos últimos 12 meses', prejuizo: 'O prejuízo', adicoes: 'As adições', exclusoes: 'As exclusões' }[k]);
  const atividades = lista.map((a, i) => {
    const b = P.atividades.find(x => x.id === a.tipo); if (!b) { erros.push('Atividade desconhecida.'); return null; }
    const q = (k, d) => preenchido(a[k]) ? Number(a[k]) : d;
    const C = P.iss_cidades, daCidade = b.local === 'iss' && !preenchido(a.iss) ? issDaCidade(C.linhas, a.tipo, a.issLinha) : null;
    const s = { ...b, parte: ps[i] / 100, irpj: q('irpj', b.irpj), csll: q('csll', b.csll), icms: q('icms', E.icms) / 100, iss: q('iss', daCidade ? Number(daCidade.linha.aliquota) : C.padrao) / 100,
      st: q('st', b.st || 0) / 100, exportacao: q('exportacao', 0) / 100, mono: q('mono', b.mono || 0) / 100, reducao: q('reducao', b.reducao || 0) / 100 };
    if (b.local === 'icms' && !preenchido(a.icms) && s.st < 1) diz('icms', `ICMS de ${pc(E.icms)} nas vendas de ${b.nome.toLowerCase()}${E.icms_origem ? ', ' + E.icms_origem : ''}.`);
    if (daCidade) {
      const x = daCidade.linha;
      diz(daCidade.duvida ? 'iss' : x.situacao === 'confirmada' ? 'issCidade' : 'issConfirmar', `ISS de ${pc(x.aliquota)} em ${b.nome.toLowerCase()}, alíquota de ${x.cidade} para ${nomeLinha(x)}${x.lei ? ` (${x.lei})` : ''}.${daCidade.duvida ? ' A cidade cobra outras alíquotas conforme o serviço: usamos a maior até o serviço ser escolhido.' : ''}${x.situacao === 'confirmada' ? '' : ' Alíquota a confirmar na prefeitura.'}`);
      if (x.situacao !== 'confirmada') issAConfirmar.push(`${x.cidade}, ${pc(x.aliquota)}`);
    } else if (b.local === 'iss' && !preenchido(a.iss)) diz('iss', `ISS de ${pc(C.padrao)} em ${b.nome.toLowerCase()}, o teto da lei${C.cidade ? `, porque não há alíquota cadastrada para ${C.cidade}` : ''}. Confira a alíquota da cidade.`);
    if (s.reducao && !preenchido(a.reducao)) diz('reducao', `CBS e IBS com redução de ${pc(s.reducao * 100)} em ${b.nome.toLowerCase()}. Só vale se o serviço e a empresa cumprirem a LC 214/2025${b.reducao === 30 ? ', art. 127' : ''}.`);
    for (const k of ['irpj', 'csll', 'icms', 'iss', 'st', 'exportacao', 'mono', 'reducao']) if (!(s[k] >= 0 && s[k] <= (['irpj', 'csll'].includes(k) ? 100 : 1))) fora.push(`Um percentual de ${b.nome.toLowerCase()}`);
    if (s.icms + s.iss >= 0.6) fora.push('O ICMS ou o ISS');
    return s;
  }).filter(Boolean);
  if (fora.length) erros.push(`${fora[0]} está fora do limite. Confira o valor.`);
  if (erros.length) return { erros };

  const media = ano / meses, folha = n('folha'), prolabore = n('prolabore'), compras = n('compras'), despesas = n('despesas');
  const bens = soma(atividades.filter(a => a.local === 'icms').map(a => a.parte)), pesa = k => bens ? soma(atividades.filter(a => a.local === 'icms').map(a => a.parte * a[k])) / bens : 0;
  let rbt12 = n('rbt12', null);
  if (inicio) rbt12 = 0;
  else if (rbt12 == null) { rbt12 = media * 12; diz('rbt12', `Faturamento dos 12 meses anteriores igual ao de referência: ${brl(rbt12)}.`); }
  const anterior = inicio ? 0 : n('receitaAnterior', rbt12);
  if (!preenchido(e.folha)) diz('folha', 'Sem funcionários (folha zero).');
  if (!preenchido(e.prolabore)) diz('prolabore', 'Sem pró-labore. Sócio que trabalha na empresa precisa ter, então o INSS da empresa deve ser maior.');
  if (!preenchido(e.compras) && !preenchido(e.despesas)) diz('compras', 'Sem compras nem despesas com crédito. Isso aumenta a CBS, o IBS e o ICMS no híbrido, no Presumido e no Real.');
  let icmsCompras = 0;
  if (compras && bens) { icmsCompras = preenchido(e.icmsCompras) ? Number(e.icmsCompras) / 100 : soma(atividades.filter(a => a.local === 'icms').map(a => a.parte * a.icms)) / bens; if (!preenchido(e.icmsCompras)) diz('icmsCompras', `ICMS de ${pc(icmsCompras * 100)} nas compras, igual ao das vendas.`); }
  const redCompras = preenchido(e.redCompras) ? Number(e.redCompras) / 100 : pesa('reducao');
  if (compras && redCompras && !preenchido(e.redCompras)) diz('redCompras', `Compras com a mesma redução de CBS e IBS das vendas: ${pc(redCompras * 100)}.`);
  const rat = n('rat', P.folha.rat), fap = n('fap', 1), terceiros = n('terceiros', P.folha.terceiros);
  if (folha && (!preenchido(e.rat) || !preenchido(e.terceiros))) diz('rat', `RAT de ${pc(rat)} vezes FAP ${num(fap, 4)} e terceiros de ${pc(terceiros)} sobre a folha.`);
  const fgts = folha * P.folha.fgts / 100, conhecidos = compras + despesas + folha + fgts + prolabore, teto = (media - conhecidos) / media * 100;
  // quem tem contabilidade digita a margem ou o lucro do ano; quem não tem escolhe uma margem estimada (10% a 90%)
  const exata = !e.margemEstimada && (preenchido(e.lucroAno) || preenchido(e.margem)), quer = exata ? 0 : n('margem', E.margem);
  let margem = !exata ? Math.min(quer, teto) : preenchido(e.lucroAno) ? Number(e.lucroAno) / ano * 100 : Number(e.margem);
  if (!exata) diz('margem', `Margem estimada de ${pc(margem, 1)} antes dos impostos${quer > margem + 0.005 ? `: com as compras, despesas e folha digitadas não cabem ${pc(quer, 1)}` : ''}. Não é o número da contabilidade. É o que mais pesa no Lucro Real.`);
  else if (margem > teto + 0.005) erros.push(`A margem não fecha: com as compras, despesas e folha digitadas, sobra no máximo ${pc(teto, 1)} do faturamento.`);
  if (erros.length) return { erros };
  const b2b = n('b2b') / 100;
  if (!preenchido(e.b2b)) diz('b2b', 'Nenhuma venda para empresas que aproveitam crédito.');
  const comprasSimples = n('comprasSimples') / 100;
  if ((compras || despesas) && !preenchido(e.comprasSimples)) diz('comprasSimples', 'Nenhum fornecedor do Simples. Comprar do Simples dá menos crédito.');
  let fatorR = preenchido(e.fatorR) ? Number(e.fatorR) : null;
  const folhaR = folha + fgts + prolabore, usaR = atividades.some(a => a.anexo === 'R');
  if (usaR && fatorR == null && !inicio) diz('fatorR', `Fator R calculado com a folha e o pró-labore deste mês repetidos nos 12 anteriores, mais FGTS, sem somar INSS da empresa.`);
  return { premissas, issAConfirmar: [...new Set(issAConfirmar)], inicio, meses, receita, ano, media, atividades, rbt12, anterior, folha, prolabore, fgts, folhaR, fatorR, usaR, compras, despesas, icmsCompras, redCompras, stCompras: pesa('st'), monoCompras: pesa('mono'),
    comprasSimples, creditoSimples: n('creditoSimples', E.credito_fornecedor_simples) / 100, rat, fap, terceiros, margem, margemEstimada: !exata, tetoMargem: teto, sobra: ano * margem / 100, b2b, porFora: !!e.porFora && b2b > 0,
    prejuizo: n('prejuizo'), adicoes: n('adicoes'), exclusoes: n('exclusoes'), hibridoDesde: n('hibridoDesde', 1) === 7 ? 7 : 1, impedido: !!e.impedido, regimeAtual: e.regimeAtual || '', socios: Math.max(1, n('socios', 1)), mesesIdx: receita.map((_, i) => i).filter(i => !inicio || i >= inicio - 1) };
}

const taxas = P => ({ cbs: (P.cbs_ibs.cbs_referencia - P.cbs_ibs.cbs_reducao) / 100, ibs: P.cbs_ibs.ibs / 100, incluiIcms: !!(P.icms_base || P.icms_iss_base).inclui, incluiIss: !!(P.iss_base || P.icms_iss_base).inclui });
const cppMes = (N, P, terceiros = true) => { const f = P.folha; return (N.folha + N.prolabore) * f.patronal / 100 + N.folha * (N.rat * N.fap + (terceiros ? N.terceiros : 0)) / 100; };

// ---------- Simples (puro e híbrido) ----------
function simples(N, P, hibrido) {
  const R = P.simples_regras, X = taxas(P), T = ZERO(), linhas = [], reg = [], deb = { cbs: [], ibs: [], icms: [] }, cred = { cbs: [], ibs: [], icms: [] };
  const limiteSub = N.inicio ? R.inicio_sublimite_mes * N.meses : R.sublimite, folga = 1 + R.excesso_pct / 100;
  let acum = 0, extra = 0, creditoCliente = 0, iss = 0, dasTotal = 0; const daempresa = [];
  for (const m of N.mesesIdx) {
    const ordem = N.inicio ? m - (N.inicio - 1) + 1 : 99, fora = hibrido && m + 1 >= N.hibridoDesde;
    const impedido = N.inicio ? N.ano > limiteSub * folga : N.anterior > R.sublimite || acum > R.sublimite * folga;
    // RBT12: 12 meses antes do mês anterior ao da apuração (Resolução CGSN 140, art. 22, com a 190/2026)
    let rbt, fr;
    if (N.inicio) {
      const jan = daempresa.slice(0, Math.max(0, daempresa.length - 1)).slice(-12);
      rbt = ordem <= 2 ? 0 : soma(jan) / jan.length * 12; fr = ordem <= 2 ? R.fator_r : N.folhaR * 12 / rbt * 100;
    } else {
      const deste = Math.max(0, m - 1), jan = daempresa.slice(0, deste);
      rbt = soma(jan) + N.rbt12 * (12 - deste) / 12; fr = rbt > 0 ? N.folhaR * 12 / rbt * 100 : N.folhaR ? 100 : 0;
    }
    if (N.fatorR != null) fr = N.fatorR;
    const ven = vendas(N, m, X, { cbs: fora, ibs: fora || impedido, local: impedido || (fora && R.hibrido_exclui_icms_iss) });
    const receitaMes = N.receita[m] - (fora ? ven.dentro : 0), t = ZERO(); let cppFora = 0, info = null;
    for (const { a, v, receita } of ven.porAtividade) {
      const base = fora ? receita : v, letra = a.anexo === 'R' ? (fr >= R.fator_r - 1e-9 ? 'III' : 'V') : a.anexo, p = partilha(P.simples_anexos[letra], rbt, R), q = { ...p.t };
      if (a.transporte) q.icms = partilha(P.simples_anexos.I, rbt, R).t.icms;
      if (a.local !== 'iss') q.iss = 0; if (a.local !== 'icms') q.icms = 0;
      if (impedido) { q.icms = 0; q.iss = 0; q.ibs = 0; }
      if (fora) { q.cbs = 0; q.ibs = 0; }
      const dentro = 1 - a.exportacao;
      q.iss *= dentro; q.icms *= dentro * (1 - a.st); q.ipi *= dentro; q.cbs *= dentro * (1 - a.mono); q.ibs *= dentro * (1 - a.mono);
      // a parcela que passa do limite ou do sublimite no próprio ano segue a mesma alíquota efetiva (Resolução CGSN 140, art. 24, com a 190/2026)
      for (const k in q) t[k] += base * q[k] / 100;
      if (letra === 'IV') cppFora += a.parte;
      if (!info || v > info.v) info = { v, letra, ...p };
    }
    if (cppFora) { const c = cppMes(N, P, false) * cppFora; T.cpp += c; info.cppFora = c; }
    const das = total(t); dasTotal += das; for (const k in t) T[k] += t[k];
    if (!fora) creditoCliente += (t.cbs + t.ibs) * N.b2b;
    if (fora || impedido) creditoCliente += ven.creditoCliente;
    extra += ven.extra; if (impedido) iss += ven.iss;
    const c = creditos(N, m, X, { cbs: fora, ibs: fora || impedido, icms: impedido });
    deb.cbs.push(ven.cbs); deb.ibs.push(ven.ibs); deb.icms.push(impedido ? ven.icms : 0); for (const k in cred) cred[k].push(c[k]);
    linhas.push({ mes: m, receita: receitaMes, rbt12: rbt, anexo: info.letra, faixa: info.faixa, nominal: info.aliq, pd: info.pd, efetiva: info.efetiva, fatorR: fr, das, impedido, hibrido: fora, partes: t });
    daempresa.push(receitaMes); acum += receitaMes; reg.push(ven);
  }
  const ap = Object.fromEntries(Object.keys(deb).map(k => [k, conta(deb[k], cred[k])]));
  for (const k of ['cbs', 'ibs', 'icms']) T[k] += soma(ap[k].pago);
  T.iss += iss;
  return { t: T, extra, creditoCliente, meses: linhas, das: dasTotal, apuracao: resumo(deb, cred, ap), porMes: linhas.map((l, i) => l.das + ap.cbs.pago[i] + ap.ibs.pago[i] + ap.icms.pago[i] + (l.impedido ? reg[i].iss : 0)) };
}
const resumo = (deb, cred, ap) => Object.fromEntries(Object.keys(deb).map(k => [k, { debito: soma(deb[k]), credito: soma(cred[k]), pago: soma(ap[k].pago), sobra: ap[k].sobra }]));

// CBS, IBS, ICMS e ISS de quem está no Presumido ou no Real
function regular(N, P) {
  const X = taxas(P), deb = { cbs: [], ibs: [], icms: [] }, cred = { cbs: [], ibs: [], icms: [] }, ven = [];
  for (const m of N.mesesIdx) { const v = vendas(N, m, X), c = creditos(N, m, X); ven.push(v); for (const k in deb) { deb[k].push(v[k]); cred[k].push(c[k]); } }
  const ap = Object.fromEntries(Object.keys(deb).map(k => [k, conta(deb[k], cred[k])])), t = ZERO();
  for (const k in deb) t[k] = soma(ap[k].pago);
  t.iss = soma(ven.map(v => v.iss)); t.cpp = cppMes(N, P) * N.mesesIdx.length;
  return { t, ven, extra: soma(ven.map(v => v.extra)), creditoCliente: soma(ven.map(v => v.creditoCliente)), apuracao: resumo(deb, cred, ap) };
}

function presumido(N, P, G = regular(N, P)) {
  const t = { ...G.t }, q = [], L = P.presumido.acrescimo_acima / 12; let acumR = 0, acumL = 0, excAnt = 0;
  const pctDo = (lista, mes) => [...lista].reverse().find(x => mes >= x.desde_mes)?.pct || 0;
  for (let i = 0; i < 4; i++) {
    const idx = N.mesesIdx.map((m, k) => [m, k]).filter(([m]) => Math.floor(m / 3) === i); if (!idx.length) continue;
    let rec = 0, bi = 0, bc = 0, pesoCsll = 0;
    for (const [m, k] of idx) for (const { a, receita } of G.ven[k].porAtividade) { rec += receita; bi += receita * a.irpj / 100; bc += receita * a.csll / 100; pesoCsll += receita * pctDo(P.presumido.acrescimo_csll, m + 1); }
    acumR += rec; acumL += L * idx.length;
    // sobra do limite de um trimestre vale nos seguintes e o total fecha pelo ano (IN RFB 2.305/2025, arts. 14 e 15)
    const exc = Math.max(0, acumR - acumL) - excAnt; excAnt += exc;
    const fr = rec > 0 ? exc / rec : 0, ai = bi * fr * pctDo(P.presumido.acrescimo_irpj, i * 3 + 1) / 100, ac = rec > 0 ? bc * fr * pesoCsll / rec / 100 : 0;
    const baseI = bi + ai, baseC = bc + ac, ir = baseI * P.irpj.aliquota / 100, ad = Math.max(0, baseI - P.irpj.parcela_mes * idx.length) * P.irpj.adicional / 100, cs = baseC * P.csll.aliquota / 100;
    t.irpj += ir + ad; t.csll += cs; q.push({ tri: i + 1, receita: rec, excesso: exc, baseIrpj: baseI, baseCsll: baseC, irpj: ir, adicional: ad, csll: cs });
  }
  return { t, extra: G.extra, creditoCliente: G.creditoCliente, trimestres: q, apuracao: G.apuracao };
}

function real(N, P, G = regular(N, P)) {
  const t = { ...G.t }, a = G.apuracao, liq = k => a[k].debito - a[k].credito;
  // sobra antes dos impostos, menos os impostos que são despesa (crédito que sobra é direito da empresa, não despesa)
  const despesaImp = liq('cbs') + liq('ibs') - G.extra + liq('icms') + t.iss + t.cpp, lucro = N.sobra - despesaImp;
  const ajustado = lucro + N.adicoes - N.exclusoes, usa = Math.min(N.prejuizo, Math.max(0, ajustado) * P.irpj.prejuizo_max / 100), base = Math.max(0, ajustado - usa);
  const ir = base * P.irpj.aliquota / 100, ad = Math.max(0, base - P.irpj.parcela_mes * N.mesesIdx.length) * P.irpj.adicional / 100;
  t.irpj = ir + ad; t.csll = base * P.csll.aliquota / 100;
  return { t, extra: G.extra, creditoCliente: G.creditoCliente, lucro: { sobra: N.sobra, impostos: despesaImp, lucro, adicoes: N.adicoes, exclusoes: N.exclusoes, prejuizo: usa, base, irpj: ir, adicional: ad, csll: t.csll }, apuracao: a };
}

// ---------- regime que a empresa não pode usar, e prazo ----------
function situacao(N, P) {
  const R = P.simples_regras, veda = { simples: [], presumido: [], real: [] }, prazo = { simples: [], hibrido: [] }, folga = 1 + R.excesso_pct / 100;
  const limite = N.inicio ? R.inicio_limite_mes * N.meses : R.limite;
  if (N.anterior > R.limite) veda.simples.push(`Faturou ${brl(N.anterior)} no ano anterior. O limite do Simples é ${brl(R.limite)}.`);
  if (N.ano > limite * folga) {
    let s = 0, mes = 0; N.receita.some((v, i) => { s += v; mes = i; return s > limite * folga; });
    veda.simples.push(`O faturamento do ano passa de ${brl(limite * folga)} (limite mais ${R.excesso_pct}%) em ${MESES[mes]}. A empresa sai do Simples${N.inicio ? ' desde a abertura' : ' no mês seguinte'}.`);
  }
  for (const a of N.atividades) if (a.veda_simples) veda.simples.push(a.veda_simples);
  if (N.impedido) veda.simples.push('A empresa tem um impedimento marcado (sócio pessoa jurídica, sócio no exterior, débito sem acordo ou outro do art. 17 da LC 123).');
  if (N.anterior > P.presumido.limite) veda.presumido.push(`Faturou ${brl(N.anterior)} no ano anterior. O limite do Presumido é ${brl(P.presumido.limite)}.`);
  if (['presumido', 'real'].includes(N.regimeAtual) && !N.inicio) prazo.simples.push(P.prazos.simples_2027);
  prazo.hibrido = [...prazo.simples]; if (!N.inicio) prazo.hibrido.push(N.hibridoDesde === 1 ? P.prazos.hibrido_1 + ' ' + P.prazos.hibrido_2 : P.prazos.hibrido_2);
  return { veda: { puro: veda.simples, hibrido: veda.simples, presumido: veda.presumido, real: veda.real }, prazo: { puro: prazo.simples, hibrido: prazo.hibrido, presumido: [], real: [] }, foraDoPrazo: prazo.simples.length > 0 };
}

function nucleo(N, P) {
  const G = regular(N, P);
  return { puro: simples(N, P, false), hibrido: simples(N, P, true), presumido: presumido(N, P, G), real: real(N, P, G) };
}
const custo = r => total(r.t) - r.extra;

// bisseção: acha onde f cruza zero entre a e b (null se não cruza)
function cruza(f, a, b) {
  let fa = f(a), fb = f(b); if (Math.abs(fa) < 0.005) return a; if (fa * fb > 0) return null;
  for (let i = 0; i < 50; i++) { const m = (a + b) / 2, fm = f(m); if (fa * fm <= 0) { b = m; fb = fm; } else { a = m; fa = fm; } }
  return (a + b) / 2;
}

function sensibilidade(N, P, pode) {
  const out = {}, G = regular(N, P), outros = ['puro', 'hibrido', 'presumido'].filter(k => pode[k]), C = nucleo(N, P);
  if (pode.real && outros.length) {
    const rival = outros.reduce((a, b) => custo(C[a]) <= custo(C[b]) ? a : b), alvo = custo(C[rival]), f = m => custo(real({ ...N, margem: m, sobra: N.ano * m / 100 }, P, G)) - alvo;
    const m = cruza(f, -50, 100);
    out.margem = { atual: N.margem, vira: m, rival, possivel: m != null && m <= N.tetoMargem + 0.005, sempre: m == null ? (f(0) < 0 ? 'real' : 'rival') : null, estimada: N.margemEstimada };
  }
  if (pode.puro && pode.hibrido) {
    const g = b => { const x = { ...N, b2b: b / 100, porFora: b > 0 }; return custo(simples(x, P, true)) - custo(simples(x, P, false)); };
    const v = cruza(g, 0, 100); out.hibrido = { vira: v, sempre: v == null ? (g(50) < 0 ? 'hibrido' : 'puro') : null, atual: N.b2b * 100, porFora: N.porFora };
  }
  if (N.usaR && pode.puro && N.fatorR == null && !N.inicio) {
    const fr = Math.min(...C.puro.meses.map(x => x.fatorR)), quer = P.simples_regras.fator_r;
    const falta = Math.max(0, Math.max(...C.puro.meses.map(x => x.rbt12)) * quer / 100 / 12 - N.folhaR);
    if (fr < quer || falta > 0) { const x = { ...N, prolabore: N.prolabore + falta, folhaR: N.folhaR + falta, sobra: N.sobra - falta * N.mesesIdx.length }; out.fatorR = { atual: fr, falta, economia: custo(C.puro) - custo(simples(x, P, false)), inssSocio: falta * P.pessoa_fisica.inss / 100 * N.mesesIdx.length }; }
    else out.fatorR = { atual: fr, falta: 0, folga: fr - quer };
  }
  return out;
}

// Lucro Real em cada margem de 10% a 90%. null = não cabe nos custos digitados
function porMargem(N, P) {
  const G = regular(N, P);
  return [10, 20, 30, 40, 50, 60, 70, 80, 90].map(m => ({ margem: m, total: m <= N.tetoMargem + 0.005 ? centavos(custo(real({ ...N, margem: m, sobra: N.ano * m / 100 }, P, G))) : null }));
}
// quanto o total do ano muda se a escolha (CBS e IBS dentro da base) for a contrária: uma conta para o ICMS, outra para o ISS
function escolhaBase(N, P, C, pode) {
  const out = {}, menor = c => Object.keys(c).filter(k => pode[k]).sort((a, b) => custo(c[a]) - custo(c[b]))[0] || null;
  for (const k of ['icms', 'iss']) {
    if (!N.atividades.some(a => a.local === k && a[k] > 0)) continue;
    const X = taxas(P), inclui = k === 'icms' ? X.incluiIcms : X.incluiIss, B = nucleo(N, { ...P, icms_base: { inclui: X.incluiIcms }, iss_base: { inclui: X.incluiIss }, [`${k}_base`]: { inclui: !inclui } });
    out[k] = { inclui, dif: Object.fromEntries(Object.keys(C).map(r => [r, centavos(custo(B[r]) - custo(C[r]))])), menor: menor(B), troca: menor(B) !== menor(C) };
  }
  return out;
}

// ---------- pró-labore e lucro do sócio (informação, fora da comparação) ----------
export function irrfMensal(renda, inss, Q) {
  const base = renda - Math.max(inss, Q.desconto_simplificado), f = Q.irrf.find(x => x.ate == null || base <= x.ate), imp = Math.max(0, base * f.aliq / 100 - f.ded);
  const red = renda <= Q.reducao.zera_ate ? imp : renda < Q.reducao.fim ? Math.max(0, Q.reducao.fixo - Q.reducao.fator * renda) : 0;
  return Math.max(0, imp - red);
}
function socio(N, P, C) {
  const Q = P.pessoa_fisica, cada = N.prolabore / N.socios, inss = Math.min(cada, Q.inss_teto) * Q.inss / 100, ir = cada ? irrfMensal(cada, inss, Q) : 0;
  const lucros = Object.fromEntries(Object.entries(C).map(([k, r]) => { const mes = (N.sobra - custo(r)) / N.mesesIdx.length / N.socios; return [k, { mes, retido: mes > Q.lucro_mes ? mes * Q.lucro_aliq / 100 : 0 }]; }));
  return { socios: N.socios, prolabore: cada, inss, irrf: ir, lucros };
}

// ---------- memória em linguagem simples ----------
function memoria(k, r, N, P) {
  const X = taxas(P), m = [], R = P.simples_regras, l = (nome, explica, valor, lei) => m.push({ nome, explica, valor: centavos(valor), lei });
  const novos = (nome) => { for (const [c, taxa] of [['cbs', X.cbs], ['ibs', X.ibs]]) { const a = r.apuracao[c]; if (a.debito) l(`${nome}${TRIBUTOS[c]}`, `${pc(taxa * 100)} sobre as vendas sem os impostos: ${brl(a.debito)}, menos ${brl(a.credito)} de crédito das compras${a.sobra > 0.01 ? `. Sobra crédito de ${brl(a.sobra)}, que não entrou na conta` : ''}`, a.pago, 'LC 214/2025, arts. 12, 45, 47, 344 e 347'); } };
  if (k === 'puro' || k === 'hibrido') {
    const a = r.meses[0], z = r.meses.at(-1);
    l('Guia do Simples (DAS) no ano', `Em ${MESES[a.mes]}: Anexo ${a.anexo}, ${a.faixa}ª faixa. ${a.rbt12 > 0 ? `(${brl(a.rbt12)} x ${pc(a.nominal)} menos ${brl(a.pd)}) dividido por ${brl(a.rbt12)} = ${pc(a.efetiva, 4)}` : `Começo de atividade: ${pc(a.efetiva)}`}${Math.abs(z.efetiva - a.efetiva) > 0.0001 ? `. Em ${MESES[z.mes]}: ${pc(z.efetiva, 4)} (Anexo ${z.anexo})` : ''}. É a alíquota da tabela, antes de tirar o que não entra no DAS`, r.das, 'LC 123/2006, art. 18 e Anexos; Resolução CGSN 196/2026');
    if (N.usaR) l('Fator R', `Folha dos 12 meses dividida pelo faturamento: ${pc(a.fatorR)} em ${MESES[a.mes]}${Math.abs(z.fatorR - a.fatorR) > 0.01 ? ` e ${pc(z.fatorR)} em ${MESES[z.mes]}` : ''}. A partir de ${pc(R.fator_r)} vale o Anexo III; abaixo, o Anexo V`, 0, 'LC 123/2006, art. 18, §§ 5º-J, 5º-K, 5º-M e 24');
    const cf = (N.atividades.some(x => x.anexo === 'IV') ? r.t.cpp - soma(r.meses.map(x => x.partes.cpp)) : 0);
    if (cf > 0) l('INSS da empresa fora do DAS', `Anexo IV: ${pc(P.folha.patronal)} sobre folha e pró-labore, mais RAT. Não paga terceiros`, cf, 'LC 123/2006, arts. 13, VI e § 3º, e 18, § 5º-C');
    novos('');
    if (r.meses.some(x => x.impedido)) l('ICMS e ISS fora do DAS', `A empresa passou do sublimite de ${brl(R.sublimite)} e recolhe ICMS, ISS e IBS fora da guia em ${r.meses.filter(x => x.impedido).length} meses`, r.apuracao.icms.pago + Math.max(0, r.t.iss - soma(r.meses.map(x => x.partes.iss))), 'LC 123/2006, arts. 13-A, 19 e 20');
  } else {
    const iguais = k === 'presumido' && r.trimestres.length === 4 && r.trimestres.every(q => Math.abs(q.baseIrpj - r.trimestres[0].baseIrpj) < 0.01 && Math.abs(q.baseCsll - r.trimestres[0].baseCsll) < 0.01);
    if (k === 'presumido') for (const q of iguais ? r.trimestres.slice(0, 1) : r.trimestres) l(iguais ? 'IRPJ e CSLL, 4 trimestres iguais' : `IRPJ e CSLL, ${q.tri}º trimestre`, `${iguais ? 'Em cada um: receita' : 'Receita'} de ${brl(q.receita)}. Lucro presumido para o IRPJ: ${brl(q.baseIrpj)}; para a CSLL: ${brl(q.baseCsll)}${q.excesso > 0.01 ? ` (já com o acréscimo sobre ${brl(q.excesso)} acima do limite)` : ''}. IRPJ ${brl(q.irpj)}, adicional ${brl(q.adicional)}, CSLL ${brl(q.csll)}`, (q.irpj + q.adicional + q.csll) * (iguais ? 4 : 1), 'Lei 9.249/1995, arts. 3º, 15 e 20; LC 224/2025, art. 4º; LC 239/2026');
    else { const x = r.lucro; l('IRPJ e CSLL no ano', `Sobra antes dos impostos ${brl(x.sobra)}, menos ${brl(x.impostos)} de impostos que são despesa = lucro de ${brl(x.lucro)}${x.adicoes || x.exclusoes ? `, mais adições ${brl(x.adicoes)}, menos exclusões ${brl(x.exclusoes)}` : ''}${x.prejuizo ? `, menos ${brl(x.prejuizo)} de prejuízo anterior` : ''}. Base ${brl(x.base)}: IRPJ ${brl(x.irpj)}, adicional ${brl(x.adicional)}, CSLL ${brl(x.csll)}`, r.t.irpj + r.t.csll, 'Lei 9.249/1995, art. 3º; Lei 9.430/1996; Lei 7.689/1988; Lei 9.065/1995, arts. 15 e 16'); }
    novos('');
    if (r.apuracao.icms.debito) l('ICMS', `Nas vendas ${brl(r.apuracao.icms.debito)}, menos ${brl(r.apuracao.icms.credito)} de crédito das compras`, r.t.icms, 'LC 87/1996 e lei do estado');
    if (r.t.iss) l('ISS', 'Alíquota da cidade sobre os serviços', r.t.iss, 'LC 116/2003 e lei do município');
    if (r.t.cpp) l('INSS da empresa', `${pc(P.folha.patronal)} sobre folha e pró-labore, mais RAT de ${pc(N.rat * N.fap)} e terceiros de ${pc(N.terceiros)} sobre a folha`, r.t.cpp, 'Lei 8.212/1991, art. 22');
  }
  return m;
}

export function simular(e, P) {
  const N = normaliza(e, P); if (N.erros) return { erros: N.erros };
  const C = nucleo(N, P), S = situacao(N, P), pode = Object.fromEntries(Object.keys(REGIMES).map(k => [k, !S.veda[k].length])), regimes = {};
  for (const [k, r] of Object.entries(C)) {
    const t = Object.fromEntries(Object.entries(r.t).map(([x, v]) => [x, centavos(v)])), tot = centavos(total(t)), extra = centavos(r.extra), liquido = centavos(tot - extra);
    regimes[k] = { id: k, nome: REGIMES[k], tributos: t, total: tot, mes: centavos(tot / N.meses), extra, liquido, carga: liquido / N.ano * 100, sobra: centavos(N.sobra - liquido),
      creditoCliente: centavos(r.creditoCliente), creditoPct: N.b2b ? r.creditoCliente / (N.ano * N.b2b) * 100 : 0, pode: pode[k], motivos: S.veda[k], prazo: S.prazo[k], memoria: memoria(k, r, N, P), meses: r.meses, trimestres: r.trimestres, lucro: r.lucro, das: r.das == null ? null : centavos(r.das), apuracao: r.apuracao };
  }
  const podem = Object.values(regimes).filter(r => r.pode).sort((a, b) => a.liquido - b.liquido), melhor = podem[0]?.id || null;
  const noPrazo = S.foraDoPrazo ? podem.filter(r => !['puro', 'hibrido'].includes(r.id))[0]?.id || null : melhor;
  const atual = { simples: 'puro', simples_hibrido: 'hibrido', presumido: 'presumido', real: 'real' }[N.regimeAtual] || null;
  const avisos = [];
  const fr = N.usaR ? regimes.puro.meses.map(m => m.fatorR) : [];
  if (fr.length && N.fatorR == null && Math.min(...fr) < 32 && Math.max(...fr) > 24) avisos.push('O fator R está perto de 28%. Confira a folha dos 12 meses no PGDAS: uma diferença pequena troca a tabela.');
  if (regimes.puro.pode && regimes.puro.meses.some(m => m.impedido)) avisos.push('A empresa passa do sublimite: ICMS, ISS e IBS saem da guia do Simples.');
  if (regimes.puro.pode && N.ano > (N.inicio ? P.simples_regras.inicio_limite_mes * N.meses : P.simples_regras.limite)) avisos.push('O faturamento do ano passa do limite do Simples, dentro da folga de 20%. A empresa sai do Simples no ano seguinte.');
  if (N.ano <= 120000 && N.atividades.some(a => a.irpj === 32)) avisos.push('Serviço com receita de até R$ 120 mil no ano pode usar presunção de 16% no IRPJ, se não for profissão regulamentada (Lei 9.250/1995, art. 40). Dá para trocar em Mais opções.');
  if (C.puro.apuracao && Object.values(C.real.apuracao).some(a => a.sobra > 1)) avisos.push('Sobra crédito de ICMS, CBS ou IBS no fim do ano. Ele não foi descontado do resultado.');
  return { entrada: { receita: N.receita, ano: N.ano, media: N.media, meses: N.meses, rbt12: N.rbt12, margem: N.margem, margemEstimada: N.margemEstimada, issAConfirmar: N.issAConfirmar, sobra: N.sobra, folha: N.folha, prolabore: N.prolabore, fgtsAno: N.fgts * N.mesesIdx.length, b2b: N.b2b * 100, porFora: N.porFora, hibridoDesde: N.hibridoDesde, inicio: N.inicio, atividades: N.atividades.map(a => ({ nome: a.nome, parte: a.parte * 100 })) },
    premissas: N.premissas, avisos, regimes, ordem: podem.map(r => r.id), melhor, noPrazo, atual, economia: atual && melhor ? centavos(regimes[atual].liquido - regimes[melhor].liquido) : null, sensibilidade: sensibilidade(N, P, pode), margens: porMargem(N, P), base: escolhaBase(N, P, C, pode), socio: socio(N, P, C) };
}
