// Sistema Coleve · Calculadoras · campos "XML da nota" e "PDF da nota" (19/12/2026, pedido do Manu)
// A nota é lida no navegador, não vai para serviço nenhum e não é guardada. Tudo o que vem dela passa por esc().
import { reais, pct, TIPOS } from './motor-icms.js?v=1';
import { lerArquivo, ErroNota, soma } from './nota-ler.js?v=1';
import { contaDaNota, doQueANotaDiz, REGIME_NOTA } from './nota-conta.js?v=1';

const ICO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M12 18v-6M9.5 14.5 12 12l2.5 2.5"/></svg>';
const CURTO = { difal_venda: 'DIFAL na venda', difal_compra: 'DIFAL na compra para uso', entrada_simples: 'Diferença na compra para revenda', st: 'ICMS-ST', difal_st: 'DIFAL-ST', nao: 'Não calcular' };
const docBR = d => d.length === 14 ? d.replace(/^(.{2})(.{3})(.{3})(.{4})(.{2})$/, '$1.$2.$3/$4-$5') : d.length === 11 ? '***.' + d.slice(3, 6) + '.' + d.slice(6, 9) + '-**' : d;

export function montarNota({ caixa, painel, res, cliente, tabela, empresas, esc, hoje, diaBR, lerNumero, aviso, aoLer, aoManual }) {
  let nota = null, R = null, fonteR = {}, vez = 0, ultimo = null;
  const desc = i => { const d = i.descricao || 'Item ' + i.n; return esc(d.length > 90 ? d.slice(0, 88).trim() + '…' : d); };
  const numero = v => v === '' || v == null ? '' : Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 4 });

  // ---------- receber o arquivo ----------
  const CAMPOS = [['xml', 'XML da nota', 'Mais exato', '.xml,text/xml,application/xml'], ['pdf', 'PDF da nota', 'DANFE com texto, não foto', '.pdf,application/pdf']];
  caixa.innerHTML = `<div class="nf-campos">${CAMPOS.map(([k, t, s, ac]) => `<label class="nf-solta"><input type="file" accept="${ac}" data-tipo="${k}">${ICO}<span><b>${t}</b><small>${s}</small></span></label>`).join('')}</div>
    <p class="nf-erro" role="alert"></p><p class="nf-dica">Solte o arquivo em um dos campos ou clique para escolher. A nota é lida só neste aparelho: não é enviada nem guardada. Se preferir, digite os valores abaixo.</p>`;
  const zonas = [...caixa.querySelectorAll('.nf-solta')], erroEl = caixa.querySelector('.nf-erro'), entradas = [...caixa.querySelectorAll('input')];
  const lendo = v => { caixa.classList.toggle('is-lendo', v); caixa.setAttribute('aria-busy', v); if (v) erroEl.textContent = ''; };
  const limpaErro = () => { erroEl.textContent = ''; };
  async function recebe(arquivos) {
    const lista = [...arquivos]; if (!lista.length) return;
    const arq = lista.find(a => /\.xml$/i.test(a.name)) || lista[0], minhaVez = ++vez;   // XML e PDF juntos: o XML é exato
    limpaErro();
    if (lista.filter(a => /\.xml$/i.test(a.name)).length > 1 || (lista.length > 1 && !lista.some(a => /\.xml$/i.test(a.name)))) { erroEl.textContent = 'Mande uma nota por vez.'; return; }
    lendo(true);
    try {
      const n = await lerArquivo(arq);
      const es = await empresas([n.emit.doc, n.dest.doc].filter(d => d.length === 14)).catch(() => []);
      if (minhaVez !== vez) return;
      comeca(n, es);
    } catch (e) {
      if (minhaVez !== vez) return;
      erroEl.textContent = e instanceof ErroNota ? e.message : 'Não consegui ler este arquivo. Mande o XML da nota ou digite os valores abaixo.';
      fecha();
    } finally {
      if (minhaVez === vez) { lendo(false); entradas.forEach(i => { i.value = ''; }); }
    }
  }
  entradas.forEach(i => i.addEventListener('change', () => recebe(i.files)));   // tipo trocado também vale: quem decide é o conteúdo
  // solto fora do campo, o navegador abriria o PDF por cima da tela
  const raiz = caixa.closest('.calc-icms');
  raiz.addEventListener('dragover', e => { e.preventDefault(); const z = e.target.closest('.nf-solta'); zonas.forEach(x => x.classList.toggle('is-sobre', x === z)); });
  raiz.addEventListener('dragleave', e => { if (!raiz.contains(e.relatedTarget)) zonas.forEach(x => x.classList.remove('is-sobre')); });
  raiz.addEventListener('drop', e => { e.preventDefault(); zonas.forEach(x => x.classList.remove('is-sobre')); recebe(e.dataTransfer.files); });

  function comeca(n, es) {
    perguntadas = new Set(); nota = n; R = { conta: {}, grupos: {}, contaGeral: '', acordo: '', novos: false, regimeDest: '' }; fonteR = {};
    for (const [k, [v, de]] of Object.entries(doQueANotaDiz(n))) { R[k] = v; if (v) fonteR[k] = de; }
    const reg = doc => { const r = es.find(x => (x.cnpj || '').replace(/[^0-9A-Z]/gi, '') === doc)?.regime; return r ? ({ presumido: 'normal', real: 'normal' }[r] || r) : ''; };
    for (const [k, doc] of [['regimeDest', n.dest.doc], ['regimeEmit', n.emit.doc]]) if (!R[k] && doc && reg(doc)) { R[k] = reg(doc); fonteR[k] = 'regime do cadastro na Coleve'; }
    aoLer(true); desenha();
  }
  function fecha() { nota = null; painel.innerHTML = ''; res.innerHTML = ''; aoLer(false); }

  // ---------- painel da nota ----------
  const opcoes = (ops, v) => ops.map(([k, n]) => `<option value="${k}"${k === v ? ' selected' : ''}>${n}</option>`).join('');
  const regimes = (vazio) => [['', vazio], ...Object.entries(REGIME_NOTA)];
  const PERG = {
    contribuinte: ['Quem compra tem inscrição estadual?', () => [['', 'Escolha'], ['sim', 'Sim, é contribuinte do ICMS'], ['nao', 'Não é contribuinte']]],
    uso: ['Para que a mercadoria foi comprada?', () => [['', 'Escolha'], ['revenda', 'Revender'], ['industria', 'Usar como matéria-prima'], ['final', 'Usar na empresa ou em casa']]],
    regimeEmit: ['Regime de quem vende', () => regimes('Escolha')],
    regimeDest: ['Regime de quem compra', () => regimes('Escolha')],
    uf: ['Estado de quem compra', () => [['', 'Escolha'], ...['AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA', 'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO'].map(u => [u, u])]]
  };
  const pergunta = (k, falta) => `<label class="cx-campo${falta ? ' nf-falta' : ''}"><span>${PERG[k][0]}</span><select class="ui-in" data-r="${k}">${opcoes(PERG[k][1](), k === 'uf' ? nota.dest.uf : R[k])}</select>${k === 'uso' && falta && nota.falaEmUso ? '<small>O texto da nota fala em uso e consumo. Confirme.</small>' : ''}${fonteR[k] ? `<small>${esc(fonteR[k][0].toUpperCase() + fonteR[k].slice(1))}.</small>` : ''}</label>`;
  let perguntadas = new Set();   // pergunta respondida continua no lugar, para trocar

  function desenha() {
    if (!nota) return;
    const n = nota, o = n.ok ? contaDaNota(n, R, tabela, hoje()) : null; ultimo = o;
    const t = n.tot, dado = (r, v) => `<div><dt>${r}</dt><dd>${v || '<em>não achei</em>'}</dd></div>`, dinheiro = v => v == null ? '' : reais(v);
    const novos = soma(n.itens, 'novos');
    let html = `<div class="nf-topo"><div><small>${n.fonte === 'xml' ? 'Lido do XML' : 'Lido do PDF, confira os números'}</small><h2>Nota ${esc(n.numero || 'sem número')}</h2>
      <p>${esc(n.emit.nome || docBR(n.emit.doc) || 'Emitente não lido')} (${esc(n.emit.uf) || '?'}) para ${esc(n.dest.nome || docBR(n.dest.doc) || 'destinatário não lido')} (${esc(n.dest.uf) || '?'})</p></div>
      <div class="nf-bts"><button class="ui-btn" type="button" data-trocar>Trocar a nota</button><button class="ui-btn ui-btn--fan" type="button" data-manual>Digitar os valores</button></div></div>`;
    if (!n.ok) html += `<div class="nf-parou" role="alert"><b>Não dá para confiar nesta leitura</b>${n.avisos.map(a => `<p>${esc(a)}</p>`).join('')}<p>Mande o XML da nota, que é exato, ou siga digitando: levo para os campos só os totais que li.</p><button class="ui-btn ui-btn--pri" type="button" data-manual>Digitar com os totais que li</button></div>`;
    else {
      const simples = ['uf', 'contribuinte', 'uso', 'regimeEmit', 'regimeDest'];
      for (const f of o.faltas) if (simples.includes(f)) perguntadas.add(f);
      const pend = simples.filter(k => perguntadas.has(k) && (o.faltas.includes(k) || R[k] || k === 'uf'));
      if (pend.length) html += `<fieldset class="nf-perg"><legend>${o.faltas.some(f => simples.includes(f)) ? 'Falta só isto para calcular' : 'Você respondeu'}</legend><div class="cx-grade">${pend.map(k => pergunta(k, o.faltas.includes(k))).join('')}</div></fieldset>`;
      if (o.grupos.length) html += `<fieldset class="nf-prod"><legend>Alíquotas por produto</legend>${o.grupos.map((g, i) => {
        const v = R.grupos[g.chave] || {}, nomes = n.itens.filter(x => g.itens.includes(x.n));
        const c = (k, r, val, falta) => `<label class="cx-campo${falta ? ' nf-falta' : ''}"><span>${r}</span><span class="cx-in cx-in--pct"><input class="ui-in" inputmode="decimal" autocomplete="off" data-g="${i}" data-k="${k}" value="${numero(val)}"></span></label>`;
        return `<div class="nf-grupo"><p><b>${desc(nomes[0])}</b>${nomes.length > 1 ? ` e mais ${nomes.length - 1} ${nomes.length > 2 ? 'itens' : 'item'}` : ''}<small>${g.ncm ? 'NCM ' + esc(g.ncm) : 'NCM não lido'}${g.cest ? ' · CEST ' + esc(g.cest) : ''}</small></p>
          <div class="cx-grade">${g.pedeMVA ? c('mva', v.mvaPronta ? 'MVA da nota' : 'MVA original', v.mva, true) : ''}${c('interna', `Interna de ${esc(g.uf)}`, v.interna ?? g.internaTab)}${c('fcp', 'FCP', v.fcp ?? g.fcpTab)}
          ${g.pedeOrigem ? `<label class="cx-campo${v.importado ? '' : ' nf-falta'}"><span>O produto é importado?</span><select class="ui-in" data-g="${i}" data-k="importado">${opcoes([['', 'Escolha'], ['nao', 'Não'], ['sim', 'Sim, ou mais de 40% importado']], v.importado || '')}</select></label>` : ''}</div>
          ${g.pedeMVA && g.mvaNota && !v.mvaPronta ? `<button class="ui-btn" type="button" data-mva="${i}">Usar a MVA da nota: ${pct(g.mvaNota)}</button>` : ''}</div>`;
      }).join('')}${o.grupos.some(g => g.pedeMVA) ? '<p class="cx-fonte">A MVA vem da lei do estado de quem compra, por NCM e CEST. <a href="https://www.confaz.fazenda.gov.br/legislacao/substituicao-tributaria" target="_blank" rel="noopener">Onde encontrar</a>. Vendedor do regime normal: digite a original, o ajuste é feito aqui.</p>' : ''}</fieldset>`;
      const so1 = new Set(o.itens.map(x => x.tipo + x.motivo)).size === 1, opc = [['', 'Sugerida pela nota'], ...Object.entries(CURTO).filter(([k]) => k !== 'nao')];
      html += `<fieldset class="nf-conta"><legend>Qual conta cabe</legend>
        ${so1 ? `<p><b>${o.itens[0].tipo ? CURTO[o.itens[0].tipo] : 'Depende da resposta acima'}</b> ${esc(o.itens[0].motivo)}</p>` : ''}
        <label class="cx-campo"><span>Conta para a nota toda</span><select class="ui-in" data-r="contaGeral">${opcoes(opc, R.contaGeral)}</select></label>
        ${n.itens.length > 1 ? `<details${so1 ? '' : ' open'}><summary>Escolher item por item (${n.itens.length})</summary><ul>${o.itens.map(x => `<li><div><b>${desc(x.i)}</b><small>CFOP ${esc(x.i.cfop)} · ${reais(x.i.valor)}${x.motivo ? ' · ' + esc(x.motivo) : ''}</small></div><select class="ui-in" data-item="${x.i.n}" aria-label="Conta do item ${x.i.n}">${opcoes([['', x.sugestao ? CURTO[x.sugestao] + ' (sugerida)' : 'A definir'], ...Object.entries(CURTO).filter(([k]) => k !== x.sugestao)], R.conta[x.i.n] || '')}</select></li>`).join('')}</ul></details>` : ''}
        ${novos && o.data >= '2027' ? `<label class="cx-chk"><input type="checkbox" data-r="novos"${R.novos ? ' checked' : ''}> <span>Somar IBS, CBS e Imposto Seletivo da nota (${reais(novos)}) na base do ICMS</span></label>` : ''}</fieldset>`;
    }
    // o que a nota ou o cadastro já respondeu muda o valor: fica à vista, com a origem, e dá para trocar
    const conf = n.ok ? ['contribuinte', 'uso', 'regimeEmit', 'regimeDest'].filter(k => R[k] && !perguntadas.has(k)) : [];
    if (conf.length) html += `<fieldset class="nf-conf"><legend>Já respondido, confira</legend><div class="cx-grade">${conf.map(k => pergunta(k)).join('')}</div></fieldset>`;
    html += `<details class="cx-mais nf-lido"${n.faltou.length ? ' open' : ''}><summary>O que lemos na nota</summary>
      <dl>${dado('Data', diaBR(n.data))}${dado('Natureza', esc(n.natureza))}${dado('CNPJ de quem vende', esc(docBR(n.emit.doc)))}${dado('CNPJ ou CPF de quem compra', esc(docBR(n.dest.doc)))}${dado('Inscrição estadual de quem compra', esc(n.dest.ie))}
      ${dado('Itens', String(n.itens.length))}${dado('Produtos', dinheiro(t.produtos))}${dado('Frete', dinheiro(t.frete))}${dado('Seguro', dinheiro(t.seguro))}${dado('Outras despesas', dinheiro(t.outras))}${dado('Desconto', dinheiro(t.desconto))}${dado('IPI', dinheiro(t.ipi))}
      ${dado('ICMS destacado', dinheiro(t.icms))}${dado('ICMS-ST destacado', dinheiro(t.st))}${dado('DIFAL destacado', dinheiro(t.difal))}${dado('Total da nota', dinheiro(t.nota))}</dl>
      ${n.faltou.length ? `<p class="cx-fonte cx-fonte--duvida">Não achei no PDF: ${esc(n.faltou.join(', '))}. Confira na nota.</p>` : ''}
</details>`;
    painel.innerHTML = html; resultado();
  }

  // ---------- resultado ----------
  const FALTA = { uf: 'O estado de quem compra.', contribuinte: 'Se quem compra é contribuinte do ICMS.', uso: 'Para que a mercadoria foi comprada.', regimeEmit: 'O regime de quem vende.', regimeDest: 'O regime de quem compra.', importado: 'Se o produto é importado.', mva: 'A MVA do produto.', interna: 'A alíquota interna do estado de quem compra.' };
  function resultado() {
    const n = nota; if (!n.ok) { res.innerHTML = '<div class="cx-vazio"><b>Sem resultado por enquanto</b><ul><li>Mande o XML ou digite os valores.</li></ul></div>'; return; }
    const o = ultimo = contaDaNota(n, R, tabela, hoje());
    if (!o.pronto) { res.innerHTML = `<div class="cx-vazio"><b>Falta responder</b><ul>${o.faltas.map(f => `<li>${FALTA[f]}</li>`).join('')}</ul></div>`; return; }
    const simula = cliente ? `<p class="cx-sim">${aviso}</p>` : '', av = [...n.avisos, ...new Set(o.itens.map(x => x.alerta).filter(Boolean)), ...o.avisos];
    const motivos = [...new Set(o.itens.filter(x => !x.r?.aplica).map(x => x.r?.motivo || x.motivo))];
    const titulo = [...new Set(o.itens.filter(x => x.r?.aplica).map(x => TIPOS[x.tipo]))].join(' e ');
    const conta = x => `<ol>${x.r.passos.map(p => `<li><div><b>${esc(p.nome)}</b><span>${esc(p.formula)}</span><code>${esc(p.conta)}</code></div><strong>${p.tipo === 'pct' ? pct(p.valor) : reais(p.valor)}</strong></li>`).join('')}</ol>`;
    const topo = o.calculados ? `<div class="cx-topo"><small>${esc(titulo)} a recolher</small><strong>${reais(o.total)}</strong>${o.quem.map(q => `<p>${esc(q)}</p>`).join('')}</div>`
      : `<div class="cx-topo cx-topo--nao"><small>Nota ${esc(n.numero)}</small><strong>Não se aplica</strong>${motivos.map(m => `<p>${esc(m)}</p>`).join('')}</div>`;
    const comp = o.comparar.map(c => c.nota == null ? `<div class="nf-comp"><b>${c.nome} na nota: não achei no PDF</b><p>Sem esse número não dá para comparar.</p></div>`
      : c.bate ? `<div class="nf-comp is-bate"><b>Bate com a nota</b><p>${c.nome} destacado: ${reais(c.nota)}.</p></div>`
      : `<div class="nf-comp is-difere"><b>${!c.nota ? `A nota não destaca ${c.nome}` : `Diferença de ${reais(Math.abs(c.diferenca))} no ${c.nome}`}</b><p>Na nota: ${reais(c.nota)}. Nesta conta: ${reais(c.calculado)}.${!c.nota ? ' Pode estar recolhido em guia separada ou ser devido por quem compra.' : ` A nota tem ${c.diferenca > 0 ? 'menos' : 'mais'} do que calculamos. Confira a MVA, a alíquota e a conta escolhida.`}</p>${c.itens.length && n.itens.length > 1 && c.nota ? `<ul>${c.itens.slice(0, 20).map(i => `<li>Item ${i.n}: nota ${reais(i.nota)}, conta ${reais(i.calculado)}</li>`).join('')}</ul>` : ''}</div>`).join('');
    res.innerHTML = `${topo}${simula}
      ${o.calculados ? `<dl class="cx-linhas">${o.linhas.map(([nome, v, info]) => `<div${info ? ' class="is-info"' : ''}><dt>${esc(nome)}</dt><dd>${reais(v)}</dd></div>`).join('')}</dl>` : ''}
      ${comp}${o.calculados && motivos.length ? `<ul class="cx-avisos">${motivos.map(m => `<li>Fora da conta: ${esc(m)}</li>`).join('')}</ul>` : ''}
      ${av.length ? `<ul class="cx-avisos">${av.map(a => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}
      ${o.calculados ? `<div class="cx-conta nf-itens"><h3>Item por item</h3>${o.itens.map(x => `<details${n.itens.length === 1 && !cliente ? ' open' : ''}><summary><span>${desc(x.i)}<small>${CURTO[x.tipo]} · produto ${reais(x.i.valor)}</small></span><strong>${x.r?.aplica ? reais(x.r.total) : 'Não se aplica'}</strong></summary>${x.r?.aplica ? conta(x) : `<p>${esc(x.r?.motivo || x.motivo)}</p>`}</details>`).join('')}</div>` : ''}
      ${o.leis.length ? `<p class="cx-leis"><b>Base legal:</b> ${o.leis.map(([a, u]) => `<a href="${u}" target="_blank" rel="noopener">${esc(a)}</a>`).join(', ')}</p>` : ''}
      <div class="cx-acoes"><button class="ui-btn" type="button" data-copiar>Copiar</button><button class="ui-btn" type="button" data-imprimir>Imprimir</button></div>`;
  }
  const texto = () => { const n = nota, o = ultimo; return [`Nota ${n.numero}, ${n.emit.uf} para ${n.dest.uf}, ${diaBR(o.data)}`, o.calculados ? `A recolher: ${reais(o.total)}` : 'Não se aplica', ...o.linhas.map(([a, v]) => `${a}: ${reais(v)}`), '',
    ...o.itens.map(x => `Item ${x.i.n}, ${x.i.descricao}: ${CURTO[x.tipo]}, ${x.r?.aplica ? reais(x.r.total) : 'não se aplica. ' + (x.r?.motivo || x.motivo)}`), '',
    ...o.comparar.filter(c => c.nota != null).map(c => `${c.nome} na nota ${reais(c.nota)}, nesta conta ${reais(c.calculado)}`), ...n.avisos, ...o.avisos, ...(o.leis.length ? ['Base legal: ' + o.leis.map(l => l[0]).join('; ')] : []), ...(cliente ? ['', aviso] : [])].join('\n'); };

  // ---------- respostas ----------
  const grupo = i => { const k = ultimo.grupos[i].chave; return R.grupos[k] ||= {}; };
  painel.addEventListener('change', e => {
    const a = e.target, foco = a.dataset;
    if (a.tagName === 'INPUT' && a.type !== 'checkbox') { a.value = numero(lerNumero(a.value)); return; }
    if (foco.r === 'uf') { nota.dest.uf = a.value; }
    else if (foco.r) { R[foco.r] = a.type === 'checkbox' ? a.checked : a.value; delete fonteR[foco.r]; if (foco.r === 'contaGeral') R.conta = {}; }
    else if (foco.item) R.conta[foco.item] = a.value;
    else if (foco.k) grupo(foco.g)[foco.k] = a.value;
    const seletor = Object.entries(foco).map(([k, v]) => `[data-${k}="${CSS.escape(v)}"]`).join('');
    desenha(); painel.querySelector(seletor)?.focus();
  });
  // digitar número só refaz o resultado, para o cursor não sair do campo
  painel.addEventListener('input', e => {
    const a = e.target; if (a.tagName !== 'INPUT' || !a.dataset.k) return;
    const g = grupo(a.dataset.g), v = lerNumero(a.value);
    if (v === '') delete g[a.dataset.k]; else g[a.dataset.k] = v;
    if (a.dataset.k === 'mva') g.mvaPronta = false;
    resultado();
  });
  painel.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if ('trocar' in b.dataset) { fecha(); entradas[0].focus(); }
    if ('manual' in b.dataset) { const n = nota, r = R; fecha(); aoManual(n, r, n.ok ? soma(n.itens, 'valor') : n.tot.produtos); }
    if (b.dataset.mva) { const g = ultimo.grupos[b.dataset.mva]; Object.assign(grupo(b.dataset.mva), { mva: g.mvaNota, mvaPronta: true }); desenha(); }
  });
  res.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if ('imprimir' in b.dataset) { res.querySelectorAll('details').forEach(d => { d.open = true; }); print(); }
    if ('copiar' in b.dataset) { let ok = true; try { await navigator.clipboard.writeText(texto()); } catch { ok = false; } b.textContent = ok ? 'Copiado' : 'Não deu para copiar'; setTimeout(() => { b.textContent = 'Copiar'; }, 2000); }
  });
}
