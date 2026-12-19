// Sistema Coleve · Calculadoras · tela do ICMS (DIFAL, ST e DIFAL-ST). Usada pela equipe e pela Área do cliente.
// A conta mora em motor-icms.js; as alíquotas vêm da tabela calc_aliquota_uf e podem ser trocadas na hora.
import { calcular, interestadual, reais, pct, UFS, REGIMES, TIPOS } from './motor-icms.js?v=1';
import { montarNota } from './nota-tela.js?v=1';
import { linhaDaUF } from './nota-conta.js?v=1';

const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const hoje = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const diaBR = d => d ? d.slice(0, 10).split('-').reverse().join('/') : '';
export const AVISO_CLIENTE = 'Simulação. A Coleve confirma o valor antes do pagamento.';
const MVA_URL = 'https://www.confaz.fazenda.gov.br/legislacao/substituicao-tributaria';

const OPCOES = [
  ['difal_venda', 'Vendi para outro estado, para quem vai usar o produto', 'O cliente é pessoa física ou empresa sem inscrição estadual.', 'DIFAL'],
  ['difal_compra', 'Comprei de outro estado para usar na empresa', 'Material de uso e consumo, móveis, máquinas e equipamentos.', 'DIFAL'],
  ['entrada_simples', 'Comprei de outro estado para revender', 'Empresa do Simples ou MEI, produto sem substituição tributária.', 'Diferença de alíquota'],
  ['st', 'Produto com substituição tributária, para revenda', 'O imposto das próximas vendas é pago antes, uma vez só.', 'ICMS-ST'],
  ['difal_st', 'Produto com substituição tributária, para uso de quem compra', 'Quem compra tem inscrição estadual e não vai revender.', 'DIFAL-ST']
];

// "1.234,56", "1234,56" e "1234.56" valem a mesma coisa
export function lerNumero(txt) {
  const s = String(txt ?? '').replace(/[^\d.,-]/g, '');
  if (!/\d/.test(s)) return '';
  const n = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : /^-?\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '') : s;
  const v = Number(n); return Number.isFinite(v) ? v : '';
}
const dinheiro = v => v === '' ? '' : v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const numero = v => v === '' || v == null ? '' : Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 4 });

export function montarICMS(el, { cliente = false, tabela = [], minha = {}, empresas = async () => [] } = {}) {
  const campo = (k, rotulo, { tipo = 'reais', dica = '', extra = '' } = {}) => `<label class="cx-campo" data-c="${k}"><span>${rotulo}</span>
    <span class="cx-in cx-in--${tipo}"><input class="ui-in" name="${k}" inputmode="decimal" autocomplete="off" placeholder="0${tipo === 'reais' ? ',00' : ''}"></span>${dica ? `<small>${dica}</small>` : ''}${extra}</label>`;
  const escolha = (k, rotulo, ops, dica = '') => `<label class="cx-campo" data-c="${k}"><span>${rotulo}</span><select class="ui-in" name="${k}">${ops.map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select>${dica ? `<small>${dica}</small>` : ''}</label>`;
  const ufs = [['', 'Escolha'], ...UFS.map(u => [u, u])];
  el.innerHTML = `<div class="calc-icms">
    <div class="cx-esq"><div class="nf-caixa"></div><div class="nf-painel" hidden></div>
    <form class="cx-form" novalidate>
      <fieldset class="cx-oque"><legend>O que você quer calcular?</legend>
        ${OPCOES.map(([v, t, s, tag], i) => `<label><input type="radio" name="tipo" value="${v}"${i ? '' : ' checked'}><span><b>${t}</b><small>${s}</small></span><em>${tag}</em></label>`).join('')}
      </fieldset>
      <div class="cx-grade">
        ${escolha('regime', '<i data-rot-regime></i>', [['', 'Escolha'], ...Object.entries(REGIMES)])}
        ${escolha('origem', 'Estado de quem vende', ufs)}
        ${escolha('destino', 'Estado de quem compra', ufs)}
        ${campo('produtos', 'Valor dos produtos', { dica: 'Como está na nota, já com o ICMS dentro.' })}
        ${campo('mva', 'MVA do produto', { tipo: 'pct', dica: `A margem de lucro estimada pelo estado. <a href="${MVA_URL}" target="_blank" rel="noopener">Onde encontrar</a>` })}
        ${escolha('uso', 'O que o comprador vai fazer', [['revenda', 'Revender'], ['industria', 'Usar como matéria-prima'], ['final', 'Usar na empresa ou em casa']])}
      </div>
      <label class="cx-chk" data-c="importado"><input type="checkbox" name="importado"> <span>Produto importado, ou com mais de 40% de conteúdo importado</span></label>
      <label class="cx-chk" data-c="sublimite"><input type="checkbox" name="sublimite"> <span>A empresa passou do sublimite do Simples e recolhe o ICMS fora do DAS</span></label>
      <div class="cx-aliq"><h3>Alíquotas usadas</h3>
        <div class="cx-grade cx-grade--3">
          ${campo('inter', 'Interestadual', { tipo: 'pct' })}${campo('interna', 'Interna do destino', { tipo: 'pct' })}${campo('fcp', 'FCP', { tipo: 'pct' })}
        </div><p class="cx-fonte" data-fonte></p></div>
      <details class="cx-mais"><summary>Mais opções <small>frete, IPI, desconto${cliente ? '' : ', redução de base'} e outras</small></summary>
        <div class="cx-grade">
          ${campo('frete', 'Frete cobrado na nota')}${campo('seguro', 'Seguro')}${campo('outras', 'Outras despesas')}${campo('desconto', 'Desconto na nota')}
          ${campo('ipi', 'IPI')}${campo('tributos_novos', 'IBS, CBS e Imposto Seletivo', { dica: 'A partir de 2027, se vierem somados na nota.' })}
          ${campo('icms_destacado', 'ICMS destacado na nota', { dica: 'Deixe vazio para calcular pela alíquota.' })}
          ${campo('red_origem', 'Redução de base na origem', { tipo: 'pct' })}${campo('red_destino', 'Redução de base no destino', { tipo: 'pct' })}
          ${escolha('reducao', 'Como aplicar a redução', [['carga', 'Pela carga efetiva'], ['proporcional', 'Proporcional, também no crédito']])}
          ${escolha('base', 'Forma da base', [['dupla', 'Dupla: troca o ICMS da origem pelo do destino'], ['unica', 'Única: só a diferença das alíquotas'], ['dupla_dif', 'Dupla, com a diferença sobre a base do destino (PB e PE)']])}
          ${escolha('ajustar', 'Ajuste da MVA', [['auto', 'Automático'], ['sim', 'Sempre ajustar'], ['nao', 'Não ajustar']])}
          ${campo('pauta', 'Preço de pauta (PMPF) por unidade', { dica: 'Se houver, vale no lugar da MVA.' })}${campo('quantidade', 'Quantidade', { tipo: 'num' })}
          ${escolha('acordo', 'Convênio ou protocolo entre os estados', [['', 'Não sei'], ['sim', 'Existe'], ['nao', 'Não existe']])}
          <label class="cx-campo" data-c="data"><span>Data da operação</span><input class="ui-in" type="date" name="data"></label>
        </div>
        <label class="cx-chk" data-c="mva_com_fcp"><input type="checkbox" name="mva_com_fcp"> <span>Somar o FCP à alíquota interna no ajuste da MVA</span></label>
        <label class="cx-chk" data-c="sem_icms"><input type="checkbox" name="sem_icms"> <span>O valor dos produtos está sem o ICMS</span></label>
      </details>
      <button class="ui-btn ui-btn--fan" type="reset">Limpar</button>
    </form></div>
    <section class="cx-res" data-res="conta" aria-live="polite"></section><section class="cx-res" data-res="nota" aria-live="polite" hidden></section></div>`;

  const f = el.querySelector('form'), res = el.querySelector('.cx-res'), C = k => f.elements[k];
  const mexido = new Set();   // o que a pessoa digitou por cima da tabela
  let ultimo = null;
  const tipo = () => C('tipo').value;
  const simples = () => ['simples', 'mei'].includes(C('regime').value);
  // linha da tabela que vale na data da operação
  const linhaUF = uf => { const d = C('data').value || hoje(); return linhaDaUF(tabela, uf, d); };

  const mostra = {
    mva: t => t === 'st', uso: t => t === 'st', ...Object.fromEntries(['ajustar', 'pauta', 'quantidade', 'mva_com_fcp'].map(k => [k, t => t === 'st' && !cliente])),
    sublimite: t => t === 'difal_venda' && C('regime').value === 'simples', sem_icms: t => t === 'difal_venda' || t === 'difal_compra',
    // na Área do cliente ficam só os campos que ele sabe responder
    ...Object.fromEntries(['icms_destacado', 'red_origem', 'red_destino', 'tributos_novos'].map(k => [k, () => !cliente])),
    acordo: t => t === 'st' || t === 'difal_st', base: t => !cliente && (t === 'difal_compra' || t === 'difal_st'),
    reducao: t => (t === 'difal_compra' || t === 'difal_st' || t === 'entrada_simples') && lerNumero(C('red_destino').value) > 0
  };

  function arruma() {
    const t = tipo(), L = linhaUF(C('destino').value), mesmo = C('origem').value && C('origem').value === C('destino').value;
    for (const [k, fn] of Object.entries(mostra)) f.querySelector(`[data-c="${k}"]`).hidden = !fn(t);
    f.querySelector('[data-c=importado]').hidden = !!mesmo;
    f.querySelector('[data-c=inter]').hidden = !!mesmo;
    f.querySelector('[data-rot-regime]').textContent = ['difal_venda', 'st', 'difal_st'].includes(t) ? 'Regime de quem vende' : 'Regime de quem compra';
    if (!mexido.has('inter')) C('inter').value = numero(interestadual(C('origem').value, C('destino').value, C('importado').checked));
    if (!mexido.has('interna')) C('interna').value = numero(t === 'entrada_simples' && L?.simples_interna ? L.simples_interna : L?.aliquota_interna);
    if (!mexido.has('fcp')) C('fcp').value = L ? numero(L.fcp_geral) : '';
    const baseTab = L && (t === 'difal_compra' && simples() ? L.base_simples || L.base_contribuinte : L.base_contribuinte);
    if (!mexido.has('base')) C('base').value = baseTab || 'dupla';
    if (!mexido.has('reducao')) C('reducao').value = C('destino').value === 'CE' ? 'proporcional' : 'carga';
    const p = f.querySelector('[data-fonte]');
    p.className = 'cx-fonte' + (L?.a_confirmar ? ' cx-fonte--duvida' : '');
    p.innerHTML = !L ? (C('destino').value ? 'Não achamos a alíquota deste estado. Digite a alíquota interna e o FCP.' : 'Escolha os estados e as alíquotas aparecem aqui. Você pode trocar qualquer uma.')
      : `${L.uf}: alíquota geral ${pct(L.aliquota_interna)}${L.conferido_em ? `, conferida em ${diaBR(L.conferido_em)}` : ''}. ${L.fonte_url ? `<a href="${esc(L.fonte_url)}" target="_blank" rel="noopener">Ver a lei</a>. ` : ''}Alguns produtos têm alíquota própria: se for o caso, troque aqui.${L.fcp_nota && !cliente ? ` <br><b>FCP:</b> ${esc(L.fcp_nota)}` : ''}${L.a_confirmar && !cliente ? ` <br><b>A confirmar:</b> ${esc(L.a_confirmar)}` : ''}`
        + (!cliente && simples() && ['difal_compra', 'entrada_simples'].includes(t) && L.simples_nota ? `<br><b>Simples em ${L.uf}:</b> ${esc(L.simples_nota)}` : '')
        + (mostra.base(t) && !L.base_contribuinte ? ' <b>A forma da base deste estado não foi confirmada</b>: usamos a base dupla, que é a leitura da LC 87/1996. Confira em Mais opções.' : '');
  }

  function entrada() {
    const e = { data: C('data').value || hoje(), revenda_uf: linhaUF(C('destino').value)?.simples_revenda || '' };
    for (const i of f.elements) {
      if (!i.name || i.name === 'data') continue;
      const some = i.closest('[data-c]')?.hidden && i.name !== 'base' && i.name !== 'ajustar';   // escondidos, mas valem com o padrão do estado
      if (i.type === 'checkbox') e[i.name] = !some && i.checked;
      else if (i.type === 'radio') { if (i.checked) e.tipo = i.value; }
      else if (some) e[i.name] = '';
      else e[i.name] = i.tagName === 'SELECT' ? i.value : lerNumero(i.value);
    }
    return e;
  }

  function desenha() {
    arruma();
    const e = entrada(), r = calcular(e); ultimo = { e, r };
    if (r.erros) {
      res.innerHTML = `<div class="cx-vazio"><b>O resultado aparece aqui</b><ul>${r.erros.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
      return;
    }
    const leis = `<p class="cx-leis"><b>Base legal:</b> ${r.leis.map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${esc(n)}</a>`).join(', ')}</p>`;
    const acoes = `<div class="cx-acoes"><button class="ui-btn" type="button" data-copiar>Copiar</button><button class="ui-btn" type="button" data-imprimir>Imprimir</button></div>`;
    const nota = cliente ? `<p class="cx-sim">${AVISO_CLIENTE}</p>` : '';
    const resumo = `<p class="cx-resumo">${esc(descreve(e))}</p>`;
    if (!r.aplica) {
      res.innerHTML = `<div class="cx-topo cx-topo--nao"><small>${esc(TIPOS[e.tipo])}</small><strong>Não se aplica</strong><p>${esc(r.motivo)}</p></div>${resumo}${nota}${leis}${acoes}`;
      return;
    }
    res.innerHTML = `<div class="cx-topo"><small>${esc(TIPOS[e.tipo])} a recolher</small><strong>${reais(r.total)}</strong><p>${esc(r.quem)}</p></div>
      ${nota}
      <dl class="cx-linhas">${r.linhas.map(([n, v, info]) => `<div${info ? ' class="is-info"' : ''}><dt>${esc(n)}</dt><dd>${reais(v)}</dd></div>`).join('')}</dl>
      ${r.avisos.length ? `<ul class="cx-avisos">${r.avisos.map(a => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}
      ${resumo}
      <details class="cx-conta"${cliente ? '' : ' open'}><summary>Como chegamos neste valor</summary><ol>${r.passos.map(x => `<li><div><b>${esc(x.nome)}</b><span>${esc(x.formula)}</span><code>${esc(x.conta)}</code>${x.lei && !cliente ? `<small>${esc(x.lei[0])}</small>` : ''}</div><strong>${x.tipo === 'pct' ? pct(x.valor) : reais(x.valor)}</strong></li>`).join('')}</ol></details>
      ${leis}${acoes}`;
  }
  const quemE = { difal_venda: 'vende', st: 'vende', difal_st: 'vende' };
  const descreve = e => [`${REGIMES[e.regime]} (quem ${quemE[e.tipo] || 'compra'})`, `de ${e.origem} para ${e.destino}`, e.produtos ? `produtos ${reais(e.produtos)}` : '',
    e.origem !== e.destino && e.inter !== '' ? `interestadual ${pct(e.inter)}` : '', e.interna !== '' ? `interna ${pct(e.interna)}` : '', e.fcp ? `FCP ${pct(e.fcp)}` : '',
    e.mva !== '' && !e.pauta ? `MVA ${pct(e.mva)}` : '', `operação em ${diaBR(e.data)}`].filter(Boolean).join(' · ');
  const texto = ({ e, r }) => [TIPOS[e.tipo], descreve(e), '', ...(r.aplica
    ? [`A recolher: ${reais(r.total)}`, ...r.linhas.map(([n, v]) => `${n}: ${reais(v)}`), '', 'Conta:', ...r.passos.map((x, i) => `${i + 1}. ${x.nome}: ${x.conta} = ${x.tipo === 'pct' ? pct(x.valor) : reais(x.valor)}`), '', r.quem, ...r.avisos]
    : ['Não se aplica.', r.motivo]), '', 'Base legal: ' + r.leis.map(l => l[0]).join('; '), ...(cliente ? ['', AVISO_CLIENTE] : [])].join('\n');

  res.addEventListener('click', async ev => {
    const b = ev.target.closest('button'); if (!b) return;
    if ('imprimir' in b.dataset) { res.querySelector('.cx-conta')?.setAttribute('open', ''); print(); }
    if ('copiar' in b.dataset) {
      let ok = true; try { await navigator.clipboard.writeText(texto(ultimo)); } catch { ok = false; }
      b.textContent = ok ? 'Copiado' : 'Não deu para copiar'; setTimeout(() => { b.textContent = 'Copiar'; }, 2000);
    }
  });
  f.addEventListener('submit', ev => ev.preventDefault());
  f.addEventListener('input', ev => {
    const k = ev.target.name;
    if (['inter', 'interna', 'fcp', 'base', 'reducao'].includes(k)) mexido.add(k);
    if (['origem', 'destino'].includes(k)) mexido.add('uf');
    if (k === 'tipo') poeUF();
    if (['origem', 'destino', 'importado', 'tipo'].includes(k)) mexido.delete('inter');
    if (['destino', 'data', 'tipo'].includes(k)) ['interna', 'fcp', 'base', 'reducao'].forEach(x => mexido.delete(x));
    if (k === 'regime') mexido.delete('base');
    desenha();
  });
  f.addEventListener('change', ev => {   // ao sair do campo, 1234,5 vira 1.234,50
    const i = ev.target; if (i.tagName !== 'INPUT' || !i.closest('.cx-in')) return;
    const v = lerNumero(i.value); i.value = i.closest('.cx-in--reais') ? dinheiro(v) : numero(v);
  });
  // a empresa do cliente entra no lado certo: origem quando vende, destino quando compra
  function poeUF() {
    if (!minha.uf || mexido.has('uf')) return;
    const compra = ['difal_compra', 'entrada_simples'].includes(tipo());
    C('origem').value = compra ? '' : minha.uf; C('destino').value = compra ? minha.uf : '';
  }
  const comeca = () => { mexido.clear(); C('data').value = hoje(); C('regime').value = minha.regime || ''; poeUF(); desenha(); };
  f.addEventListener('reset', () => setTimeout(comeca));
  comeca();

  // com a nota lida, a conta digitada sai de cena; "Digitar os valores" volta para ela já preenchida
  const painel = el.querySelector('.nf-painel'), resNota = el.querySelector('[data-res=nota]');
  montarNota({ caixa: el.querySelector('.nf-caixa'), painel, res: resNota, cliente, tabela, empresas, esc, hoje, diaBR, lerNumero, aviso: AVISO_CLIENTE,
    aoLer: lida => { el.querySelector('.nf-caixa').hidden = lida; painel.hidden = resNota.hidden = !lida; f.hidden = res.hidden = lida; },
    aoManual: (n, r, produtos) => {
      for (const i of f.elements) if (i.type === 'checkbox') i.checked = false; else if (i.name && i.type !== 'radio' && i.tagName === 'INPUT') i.value = '';
      mexido.clear(); mexido.add('uf');
      const compra = r.contribuinte === 'sim' && r.uso && r.uso !== 'revenda', t = r.contribuinte === 'nao' ? 'difal_venda' : compra ? 'difal_compra' : r.uso === 'revenda' ? 'entrada_simples' : 'difal_venda';
      const reg = ['difal_compra', 'entrada_simples'].includes(t) ? r.regimeDest : r.regimeEmit;
      f.querySelector(`[name=tipo][value=${t}]`).checked = true;
      const v = { origem: n.emit.uf, destino: n.dest.uf, regime: { normal: '', sublimite: 'simples' }[reg] ?? reg, data: n.data || hoje() };
      for (const [k, x] of Object.entries(v)) C(k).value = x || '';
      if (reg === 'sublimite') C('sublimite').checked = true;
      for (const k of ['frete', 'seguro', 'outras', 'desconto', 'ipi']) C(k).value = n.tot[k] ? dinheiro(n.tot[k]) : '';
      C('produtos').value = produtos ? dinheiro(produtos) : '';
      if (['frete', 'seguro', 'outras', 'desconto', 'ipi'].some(k => C(k).value)) C('frete').closest('details').open = true;   // valor lido da nota nunca fica escondido
      desenha(); C('regime').focus();
    } });
}
