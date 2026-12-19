// Sistema Coleve · Calculadoras · motor do ICMS (19/12/2026, pedido do Manu)
// Só conta: não lê tela nem banco. A equipe e o cliente usam este mesmo arquivo.
// Cada valor em reais é arredondado em centavos no próprio passo e segue arredondado, como na nota fiscal.
// Fontes e decisões: coleve-sistema/docs/calculadoras_icms_2026-12-19.md. Testes: node --test motor-icms.test.js

export const UFS = ['AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA', 'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO'];
const SUL_SUDESTE = ['MG', 'PR', 'RJ', 'RS', 'SC', 'SP'];   // sem o ES (Resolução do Senado 22/1989)

export const TIPOS = {
  difal_venda: 'DIFAL na venda para consumidor final não contribuinte',
  difal_compra: 'DIFAL na compra para uso, consumo ou ativo',
  entrada_simples: 'Diferença de alíquota na compra para revenda ou industrialização',
  st: 'ICMS-ST',
  difal_st: 'DIFAL-ST'
};
export const REGIMES = { mei: 'MEI', simples: 'Simples Nacional', presumido: 'Lucro Presumido', real: 'Lucro Real' };

export const LEIS = {
  cf: ['Constituição, art. 155, § 2º, VII e VIII', 'https://www.planalto.gov.br/ccivil_03/constituicao/constituicao.htm'],
  lc87: ['LC 87/1996, art. 13', 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp87.htm'],
  lc87st: ['LC 87/1996, art. 8º', 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp87.htm'],
  lc123: ['LC 123/2006, art. 13, § 1º, XIII, e § 5º', 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm'],
  c236: ['Convênio ICMS 236/2021', 'https://www.confaz.fazenda.gov.br/legislacao/convenios/2021/CV236_21'],
  c153: ['Convênio ICMS 153/2015', 'https://www.confaz.fazenda.gov.br/legislacao/convenios/2015/CV153_15'],
  c142: ['Convênio ICMS 142/2018', 'https://www.confaz.fazenda.gov.br/legislacao/convenios/2018/CV142_18'],
  adi: ['STF, ADI 5469 e ADI 5464', 'https://noticias.stf.jus.br/?p=52608'],
  t517: ['STF, Temas 517 e 1284', 'https://portal.stf.jus.br/jurisprudenciaRepercussao/tema.asp?num=517'],
  sen22: ['Resolução do Senado 22/1989', 'https://legis.senado.leg.br/norma/590017'],
  sen13: ['Resolução do Senado 13/2012', 'https://legis.senado.leg.br/norma/588133'],
  cgsn: ['LC 123/2006, art. 18-A, e Resolução CGSN 140/2018, art. 103, V', 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm'],
  sp: ['SEFAZ-SP, RC 29830/2024 e RC 33241/2026', 'https://legislacao.fazenda.sp.gov.br/Paginas/RC33241_2026.aspx']
};

// ---------- números ----------
const acerta = x => Number(x.toPrecision(13));           // tira a sujeira do ponto flutuante antes de arredondar
export const centavos = x => Math.round(acerta(x * 100)) / 100;
const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const p = v => num(v) / 100;
export const reais = v => 'R$ ' + num(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const pct = v => acerta(num(v)).toLocaleString('pt-BR', { maximumFractionDigits: 4 }) + '%';

// 4% importado, 7% do Sul e Sudeste (menos ES) para Norte, Nordeste, Centro-Oeste e ES, 12% no resto
export function interestadual(origem, destino, importado) {
  if (!origem || !destino || origem === destino) return null;
  if (importado) return 4;
  return SUL_SUDESTE.includes(origem) && !SUL_SUDESTE.includes(destino) ? 7 : 12;
}

export const mvaAjustada = (mva, inter, interna) => centavos((((1 + p(mva)) * (1 - p(inter))) / (1 - p(interna)) - 1) * 100);

/* entrada (porcentagens em número: 18 = 18%):
   tipo, regime, sublimite, origem, destino, importado, data
   produtos, frete, seguro, outras, desconto, ipi, tributos_novos (IBS, CBS e Seletivo), sem_icms
   inter, interna, fcp, icms_destacado, red_origem, red_destino, reducao ('carga' ou 'proporcional'), base ('unica', 'dupla' ou 'dupla_dif')
   revenda_uf ('nao' = o destino não cobra do Simples na revenda; 'so_4' = só cobra quando a interestadual é 4%)
   mva, ajustar ('auto', 'sim', 'nao'), mva_com_fcp, pauta, quantidade, uso ('revenda', 'industria', 'final'), acordo ('sim', 'nao', '')
   saída: { erros } ou { aplica:false, motivo, leis } ou { aplica:true, total, linhas, passos, avisos, quem, leis } */
export function calcular(e) {
  const t = e.tipo, dentro = !!e.origem && e.origem === e.destino, ehST = t === 'st' || t === 'difal_st';
  const simples = e.regime === 'simples' || e.regime === 'mei';
  const erros = [];
  if (!TIPOS[t]) erros.push('Escolha o que você quer calcular.');
  if (!REGIMES[e.regime]) erros.push('Escolha o regime da empresa.');
  if (!UFS.includes(e.origem) || !UFS.includes(e.destino)) erros.push('Escolha o estado de origem e o de destino.');
  if (erros.length) return { erros };

  const nao = (motivo, leis) => ({ aplica: false, motivo, leis: leis.map(l => LEIS[l]), avisos: [], linhas: [], passos: [] });

  // ---------- quando a regra não alcança a operação ----------
  if (dentro && t !== 'st')
    return nao('A origem e o destino são o mesmo estado. A diferença de alíquotas só existe quando a mercadoria vem de outro estado.', ['cf']);
  if (t === 'difal_venda' && simples && !(e.regime === 'simples' && e.sublimite))
    return nao(`Empresa ${e.regime === 'mei' ? 'MEI' : 'do Simples Nacional'} não recolhe esse DIFAL quando vende para consumidor final não contribuinte de outro estado. O STF derrubou a regra que cobrava (cláusula nona do Convênio ICMS 93/2015), e nem a LC 190/2022 nem o Convênio ICMS 236/2021 trouxeram a cobrança de volta. O ICMS da venda segue no DAS.`, ['adi', 'c236', 'lc123']);
  if (t === 'entrada_simples' && !simples)
    return nao('Empresa do Lucro Presumido ou Real não paga essa diferença como regra geral: ela usa o ICMS da nota como crédito e paga o imposto na venda. Alguns estados cobram antecipação na entrada por lei própria, então confira a regra do estado de destino. Se o produto tem substituição tributária, use o cálculo de ICMS-ST.', ['lc87']);
  if (t === 'entrada_simples' && (e.revenda_uf === 'nao' || (e.revenda_uf === 'so_4' && num(e.inter) > 4)))
    return nao(e.revenda_uf === 'nao' ? `Pela regra que conferimos, ${e.destino} não cobra essa diferença do Simples na compra para revenda. O ICMS segue no DAS.`
      : `Pela regra que conferimos, ${e.destino} só cobra essa diferença do Simples quando a alíquota interestadual é de 4% (produto importado).`, ['lc123', 't517']);
  if (ehST && e.regime === 'mei')
    return nao('Quem vende é MEI, e MEI não pode ser responsável por reter o imposto dos outros. Se o produto tem ST no estado de destino, quem recolhe é o comprador, na entrada. Para ver esse valor, troque o regime de quem vende para Simples Nacional.', ['cgsn', 'c142']);
  if (t === 'st' && e.uso === 'industria')
    return nao('A mercadoria vai ser usada como matéria-prima, produto intermediário ou embalagem. Nesse caso a substituição tributária não se aplica, desde que a indústria não revenda o mesmo produto.', ['c142']);
  if (t === 'st' && e.uso === 'final')
    return nao('Quem compra é o consumidor final, então não existe venda seguinte para antecipar. Se o comprador é contribuinte do ICMS, use o DIFAL-ST. Se não é, use o DIFAL na venda.', ['c142', 'c236']);

  // ---------- números informados ----------
  const V = k => num(e[k]);
  const porPauta = t === 'st' && V('pauta') > 0;
  if (V('produtos') <= 0) erros.push('Informe o valor dos produtos.');
  if (e.interna === '' || e.interna == null) erros.push('Informe a alíquota interna do estado de destino.');
  if (!dentro && (e.inter === '' || e.inter == null)) erros.push('Informe a alíquota interestadual.');
  if (porPauta && V('quantidade') <= 0) erros.push('Informe a quantidade para usar o preço de pauta.');
  if (t === 'st' && !porPauta && (e.mva === '' || e.mva == null)) erros.push('Informe a MVA do produto. Ela está na legislação do estado de destino.');
  for (const k of ['produtos', 'frete', 'seguro', 'outras', 'desconto', 'ipi', 'tributos_novos', 'icms_destacado', 'mva', 'pauta', 'quantidade'])
    if (V(k) < 0) { erros.push('Os valores não podem ser negativos.'); break; }
  for (const k of ['inter', 'interna', 'fcp', 'red_origem', 'red_destino']) if (V(k) < 0 || V(k) > 100) { erros.push('As porcentagens vão de 0 a 100.'); break; }
  if (V('interna') + V('fcp') >= 100) erros.push('A alíquota interna está alta demais.');
  if (V('desconto') >= V('produtos') && V('produtos') > 0) erros.push('O desconto precisa ser menor que o valor dos produtos.');
  if (erros.length) return { erros };

  const interna = V('interna'), fcp = V('fcp'), inter = dentro ? interna : V('inter'), redD = V('red_destino'), redO = V('red_origem');
  const passos = [], avisos = [];
  const passo = (nome, formula, conta, valor, lei, tipo = 'reais') => { passos.push({ nome, formula, conta, valor, tipo, lei: lei ? LEIS[lei] : null }); return valor; };
  const leis = new Set();
  const usa = (...k) => k.forEach(x => leis.add(x));
  if (!dentro) usa(inter === 4 ? 'sen13' : 'sen22');

  // ---------- valor da operação ----------
  // o IPI só fica fora da base do ICMS próprio quando a venda é entre contribuintes para revenda ou indústria (LC 87, art. 13, § 2º)
  const revenda = t === 'st' || t === 'entrada_simples';
  const partes = [['produtos', ''], ['frete', ' + '], ['seguro', ' + '], ['outras', ' + '], ['desconto', ' - '], ['tributos_novos', ' + '], ...(revenda ? [] : [['ipi', ' + ']])];
  const usadas = partes.filter(([k]) => k === 'produtos' || V(k) > 0);
  let oper = centavos(usadas.reduce((s, [k, sinal]) => s + (sinal === ' - ' ? -V(k) : V(k)), 0));
  const contaOper = usadas.map(([k, sinal]) => sinal + reais(V(k))).join('');
  passo('Valor da operação', 'produtos + frete, seguro e outras despesas - desconto' + (revenda ? ' (sem o IPI)' : ' + IPI'), contaOper, oper, 'lc87');
  usa('lc87');
  if (e.sem_icms && !ehST) {
    const dentroDe = t === 'difal_venda' ? interna + fcp : inter;
    oper = passo('Valor com o ICMS dentro', `valor sem ICMS ÷ (1 - ${t === 'difal_venda' ? 'alíquota interna - FCP' : 'alíquota interestadual'})`,
      `${reais(oper)} ÷ (1 - ${pct(dentroDe)})`, centavos(oper / (1 - p(dentroDe))), 'lc87');
  }

  const ano = +String(e.data || '').slice(0, 4);
  if (ano >= 2027 && !V('tributos_novos'))
    avisos.push('Em 2027 a CBS passa a ser cobrada. SEFAZ de São Paulo e do Espírito Santo já responderam que IBS e CBS entram na base do ICMS a partir daí, e há decisão judicial contrária. Se a nota tiver esses tributos, informe o valor em Mais opções.');
  if (ano === 2026 && V('tributos_novos') > 0)
    avisos.push('Em 2026 IBS e CBS são só informativos e não entram na base do ICMS (SEFAZ-SP, RC 33083/2026). Confira se o valor digitado deve mesmo ser somado.');

  // ---------- ICMS da operação própria ----------
  const simplesVende = ehST && simples;
  const baseOrigem = redO && !simplesVende ? passo('Base do ICMS de origem com redução', 'valor da operação × (1 - redução)', `${reais(oper)} × (1 - ${pct(redO)})`, centavos(oper * (1 - p(redO))), 'lc87') : oper;
  let icmsO;
  const rotuloO = dentro ? 'alíquota interna' : 'alíquota interestadual';
  if (V('icms_destacado') > 0 && !simplesVende) icmsO = passo('ICMS da operação própria', 'valor destacado na nota', reais(V('icms_destacado')), centavos(V('icms_destacado')), 'lc87');
  else icmsO = passo(dentro ? 'ICMS da operação própria' : 'ICMS do estado de origem', `base × ${rotuloO}`, `${reais(baseOrigem)} × ${pct(inter)}`, centavos(baseOrigem * p(inter)), simplesVende ? 'c142' : 'lc87');
  if (simplesVende) {
    usa('c142');
    avisos.push('Quem vende é do Simples: desconta-se o ICMS calculado pela alíquota cheia da operação, mesmo sem destaque na nota (Convênio ICMS 142/2018, cláusula décima terceira, § 1º).');
  }

  const saida = (total, linhas, quem) => ({ aplica: true, total, linhas, passos, avisos, quem, leis: [...leis].map(l => LEIS[l]), inter, interna, fcp });
  const diferenca = (alvo, nome) => {
    if (alvo > inter) return null;
    return nao(`A alíquota interna do destino (${pct(alvo)}${redD ? ', já com a redução de base' : ''}) não é maior que a interestadual (${pct(inter)}). Sem diferença entre as duas, não há ${nome} a recolher.`, ['cf', 'lc87']);
  };

  // ---------- DIFAL na venda para não contribuinte: base única ----------
  if (t === 'difal_venda') {
    usa('cf', 'c236'); if (redD) usa('c153');
    const fora = diferenca(interna, 'DIFAL'); if (fora && !fcp) return fora;
    const base = redD ? passo('Base do DIFAL com redução', 'valor da operação × (1 - redução do destino)', `${reais(oper)} × (1 - ${pct(redD)})`, centavos(oper * (1 - p(redD))), 'c153') : oper;
    const dif = Math.max(0, interna - inter);
    const difal = passo('DIFAL do estado de destino', 'base × (alíquota interna - alíquota interestadual)', `${reais(base)} × (${pct(interna)} - ${pct(inter)})`, centavos(base * p(acerta(dif))), 'c236');
    const vFcp = fcp ? passo('FCP do estado de destino', 'base × FCP', `${reais(base)} × ${pct(fcp)}`, centavos(base * p(fcp)), 'c236') : 0;
    return saida(centavos(difal + vFcp), [['DIFAL', difal], ...(fcp ? [['FCP', vFcp]] : []), ['ICMS do estado de origem (pago à parte)', icmsO, 'info']],
      'Quem recolhe é a empresa que vende, para o estado de destino, por GNRE ou guia do próprio estado.');
  }

  // ---------- diferença na compra: uso e consumo, revenda do Simples e DIFAL-ST ----------
  if (t !== 'st') {
    usa('cf');
    if (t === 'difal_st') usa('c142');
    if (t === 'entrada_simples' || (t === 'difal_compra' && simples)) {
      usa('lc123', 't517'); if (e.destino === 'SP') usa('sp');
      avisos.push('Para empresa do Simples ou MEI, a cobrança depende de lei do estado de destino (STF, Tema 1284). Confira se ele cobra e se há isenção ou redução própria.');
    }
    const prop = redD && e.reducao === 'proporcional';
    const carga = redD && !prop ? acerta(interna * (1 - p(redD))) : interna;
    const cFcp = redD && !prop ? acerta(fcp * (1 - p(redD))) : fcp;
    if (redD && !prop) passo('Carga interna com a redução de base', 'alíquota interna × (1 - redução)', `${pct(interna)} × (1 - ${pct(redD)})`, carga, 'lc87', 'pct');
    const fora = diferenca(carga, t === 'difal_st' ? 'DIFAL-ST' : 'diferença'); if (fora && !cFcp) return fora;
    const nome = t === 'difal_st' ? 'DIFAL-ST' : t === 'entrada_simples' ? 'Diferença de alíquota' : 'DIFAL';
    const lei = t === 'difal_st' ? 'c142' : t === 'entrada_simples' ? 'lc123' : 'lc87';
    const dupla = t !== 'entrada_simples' && (e.base === 'dupla' || e.base === 'dupla_dif');   // na revenda do Simples a lei proíbe agregar valor
    let valor, vFcp = 0, baseD = oper;
    if (dupla) {
      const sem = passo('Valor sem o ICMS da origem', 'valor da operação - ICMS da origem', `${reais(oper)} - ${reais(icmsO)}`, centavos(oper - icmsO), lei);
      baseD = passo('Base do estado de destino', `valor sem ICMS ÷ (1 - ${redD && !prop ? 'carga interna' : 'alíquota interna'}${cFcp ? ' - FCP' : ''})`,
        `${reais(sem)} ÷ (1 - ${pct(carga)}${cFcp ? ' - ' + pct(cFcp) : ''})`, centavos(sem / (1 - p(carga) - p(cFcp))), lei);
      if (e.base === 'dupla_dif') {   // letra da lei de PB e PE
        valor = passo(nome, 'base do destino × (alíquota interna - alíquota interestadual)', `${reais(baseD)} × (${pct(carga)} - ${pct(inter)})`, centavos(baseD * p(acerta(Math.max(0, carga - inter)))), lei);
        avisos.push('A lei deste estado manda aplicar a diferença de alíquotas sobre a base do destino. Outros estados aplicam a alíquota cheia e descontam o ICMS da origem, o que dá um valor maior. Confirme com a SEFAZ qual conta ela aceita.');
      } else {
        const cheio = passo('ICMS total no destino', 'base do destino × alíquota interna', `${reais(baseD)} × ${pct(carga)}`, centavos(baseD * p(carga)), lei);
        valor = passo(nome, 'ICMS total no destino - ICMS da origem', `${reais(cheio)} - ${reais(icmsO)}`, Math.max(0, centavos(cheio - icmsO)), lei);
      }
    } else {
      valor = passo(nome, 'valor da operação × (alíquota interna - alíquota interestadual)', `${reais(oper)} × (${pct(carga)} - ${pct(inter)})`, centavos(oper * p(acerta(Math.max(0, carga - inter)))), lei);
    }
    if (cFcp) vFcp = passo('FCP', 'base do destino × FCP', `${reais(baseD)} × ${pct(cFcp)}`, centavos(baseD * p(cFcp)), lei);
    if (prop) {
      valor = passo(`${nome} com a redução de base`, 'valor × (1 - redução)', `${reais(valor)} × (1 - ${pct(redD)})`, centavos(valor * (1 - p(redD))), lei);
      if (vFcp) vFcp = passo('FCP com a redução de base', 'valor × (1 - redução)', `${reais(vFcp)} × (1 - ${pct(redD)})`, centavos(vFcp * (1 - p(redD))), lei);
    }
    if (t === 'difal_compra' && simples && e.destino === 'SP' && dupla)
      avisos.push('São Paulo orienta empresa do Simples a usar base única, sem recolocar o ICMS na base (RC 29830/2024). Você escolheu base dupla.');
    if (t === 'entrada_simples') avisos.push('Vale para produto sem substituição tributária. Se tiver ST, use o cálculo de ICMS-ST.');
    const quem = t !== 'difal_st' ? 'Quem recolhe é a empresa que compra, para o estado dela, no prazo e na guia desse estado.'
      : e.acordo === 'sim' ? 'Com convênio ou protocolo entre os estados, quem recolhe é a empresa que vende, por GNRE ou guia do estado de destino.'
      : e.acordo === 'nao' ? 'Sem convênio ou protocolo entre os estados, a empresa que vende não retém: quem recolhe o DIFAL é a empresa que compra.'
      : 'Se houver convênio ou protocolo entre os estados para esse produto, quem recolhe é a empresa que vende. Se não houver, é a empresa que compra.';
    return saida(centavos(valor + vFcp), [[nome, valor], ...(vFcp ? [['FCP', vFcp]] : []), ['ICMS do estado de origem (já na nota)', icmsO, 'info']], quem);
  }

  // ---------- ICMS-ST ----------
  usa('lc87st', 'c142');
  let baseST;
  if (porPauta) baseST = passo('Base da ST pelo preço de pauta', 'preço de pauta (PMPF) × quantidade', `${reais(V('pauta'))} × ${num(e.quantidade).toLocaleString('pt-BR')}`, centavos(V('pauta') * V('quantidade')), 'c142');
  else {
    const comIpi = V('ipi') ? passo('Valor com o IPI', 'valor da operação + IPI', `${reais(oper)} + ${reais(V('ipi'))}`, centavos(oper + V('ipi')), 'lc87st') : oper;
    const carga = acerta(interna * (1 - p(redD))) + (e.mva_com_fcp ? fcp : 0);
    const ajusta = !dentro && (e.ajustar === 'sim' || (e.ajustar !== 'nao' && !simples && carga > inter));
    let mva = V('mva');
    if (ajusta) mva = passo('MVA ajustada', '((1 + MVA original) × (1 - interestadual) ÷ (1 - interna)) - 1', `((1 + ${pct(mva)}) × (1 - ${pct(inter)}) ÷ (1 - ${pct(carga)})) - 1`, mvaAjustada(mva, inter, carga), 'c142', 'pct');
    else if (!dentro && simples && e.ajustar !== 'nao') avisos.push('Quem vende é do Simples: usa-se a MVA original, sem ajuste (Convênio ICMS 142/2018, cláusula décima primeira, § 1º).');
    baseST = passo('Base da ST', 'valor com IPI, frete e despesas × (1 + MVA)', `${reais(comIpi)} × (1 + ${pct(mva)})`, centavos(comIpi * (1 + p(mva))), 'lc87st');
  }
  if (redD) baseST = passo('Base da ST com redução', 'base da ST × (1 - redução)', `${reais(baseST)} × (1 - ${pct(redD)})`, centavos(baseST * (1 - p(redD))), 'c142');
  const cheio = passo('ICMS até o consumidor final', 'base da ST × alíquota interna', `${reais(baseST)} × ${pct(interna)}`, centavos(baseST * p(interna)), 'c142');
  const bruto = centavos(cheio - icmsO);
  const st = passo('ICMS-ST', 'ICMS até o consumidor final - ICMS da operação própria', `${reais(cheio)} - ${reais(icmsO)}`, Math.max(0, bruto), 'c142');
  if (bruto <= 0) avisos.push('O ICMS da operação própria já cobre o imposto da cadeia toda, por isso não sobra ICMS-ST a recolher.');
  let vFcp = 0;
  if (fcp) {
    const doFcp = centavos(baseST * p(fcp));
    if (dentro) {
      const propria = centavos(baseOrigem * p(fcp));
      vFcp = passo('FCP-ST', 'base da ST × FCP - FCP da operação própria', `${reais(doFcp)} - ${reais(propria)}`, Math.max(0, centavos(doFcp - propria)), 'c142');
    } else vFcp = passo('FCP-ST', 'base da ST × FCP', `${reais(baseST)} × ${pct(fcp)}`, doFcp, 'c142');
  }
  const quem = dentro ? 'Quem recolhe é a empresa que a lei do estado aponta como substituta, em geral a indústria ou o importador.'
    : e.acordo === 'sim' ? 'Com convênio ou protocolo entre os estados, quem recolhe é a empresa que vende, por GNRE ou guia do estado de destino.'
    : e.acordo === 'nao' ? 'Sem convênio ou protocolo entre os estados, quem recolhe é a empresa que compra, na entrada da mercadoria, pela regra do estado dela.'
    : 'Se houver convênio ou protocolo entre os estados para esse produto, quem recolhe é a empresa que vende. Se não houver, é a empresa que compra, na entrada.';
  const total = centavos(st + vFcp);
  return saida(total, [['ICMS-ST', st], ...(fcp ? [['FCP-ST', vFcp]] : []), ['ICMS da operação própria (pago à parte)', icmsO, 'info'], ['Total da nota com a ST', centavos(oper + V('ipi') + total), 'info']], quem);
}
