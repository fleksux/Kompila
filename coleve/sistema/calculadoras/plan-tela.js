// Sistema Coleve · Calculadoras · planejamento tributário (Simples puro e híbrido, Presumido, Real e comparativo).
// Uma entrada só para as quatro telas. A conta mora em motor-regimes.js; tabelas e alíquotas vêm de plan_parametro.
import { simular, issDaCidade, REGIMES, TRIBUTOS, MESES } from './motor-regimes.js?v=2';
import { lerNumero } from './icms-tela.js?v=2';
import { brl, pct, diaBR, CALCULOS, EXPLICA, GLOSSARIO, naoDefinido, FORA_DA_CONTA, AVISO, fraseAtual, frasePrazo, frasesSensibilidade, frasesBase, fraseMargem, frasesSocio, faltaPeso } from './plan-textos.js?v=2';

const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const sem = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const nEmp = e => (e.nome_fantasia || e.razao_social || '').replace(/\s*\*{3}\d+\*{3}\s*/g, ' ').trim();
const mostraN = (v, tipo) => v === '' || v == null ? '' : Number(v).toLocaleString('pt-BR', tipo === 'reais' ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 4 });
const REL = { comparar: 'comparativo', simples: 'simples', presumido: 'presumido', real: 'real' };
const NOME_REL = { comparativo: 'Comparativo', simples: 'Simples Nacional', presumido: 'Lucro Presumido', real: 'Lucro Real' };
const REG_ATUAL = { simples: 'Simples Nacional', simples_hibrido: 'Simples híbrido', presumido: 'Lucro Presumido', real: 'Lucro Real' };

const novo = () => ({ e: { atividades: [{}] }, para: { tipo: 'avulso', id: null, nome: '' }, salva: null, relatorios: [] });
let S = novo();                     // a mesma entrada vale nas quatro telas

export function montarPlano(el, id, ctx) {
  const { banco, avisa } = ctx, calc = CALCULOS[id], tem = (...l) => l.some(k => calc.ids.includes(k)), comp = id === 'comparar', P0 = ctx.P;
  let r = null, Pusado = null, historico = [];
  if (!P0) { el.innerHTML = '<p class="ca-info">Não deu para carregar as tabelas de 2027. Atualize a página para tentar de novo.</p>'; return; }

  // ---------- campos ----------
  const campo = (k, rot, tipo = 'reais', dica = '', ph = '') => `<label class="cx-campo"><span>${rot}</span><span class="cx-in cx-in--${tipo}"><input class="ui-in" data-k="${k}" data-t="${tipo}" inputmode="decimal" autocomplete="off" placeholder="${ph || (tipo === 'reais' ? '0,00' : '0')}" value="${mostraN(S.e[k], tipo)}"></span>${dica ? `<small>${dica}</small>` : ''}</label>`;
  const escolha = (k, rot, ops, dica = '') => `<label class="cx-campo"><span>${rot}</span><select class="ui-in" data-k="${k}">${ops.map(([v, n]) => `<option value="${v}"${String(S.e[k] ?? '') === String(v) ? ' selected' : ''}>${n}</option>`).join('')}</select>${dica ? `<small>${dica}</small>` : ''}</label>`;
  const chk = (k, rot) => `<label class="cx-chk"><input type="checkbox" data-k="${k}"${S.e[k] ? ' checked' : ''}> <span>${rot}</span></label>`;
  const aberto = {};
  // margem: estimada (10% a 90%) para quem não tem contabilidade; exata, por percentual ou pelo lucro do ano, para quem tem
  const modo = () => S.e.margemModo || (S.e.margemEstimada ? '' : S.e.lucroAno ? 'lucro' : S.e.margem != null && S.e.margem !== '' ? 'margem' : '');
  function margemHTML() {
    const est = Number(S.e.margemEstimada ? S.e.margem : P0.estimativas.margem), ops = [...new Set([10, 20, 30, 40, 50, 60, 70, 80, 90, est])].sort((a, b) => a - b), m = modo();
    return `<label class="cx-campo"><span>Margem antes dos impostos</span><select class="ui-in" data-margem><optgroup label="Sem contabilidade: estimativa">${ops.map(v => `<option value="${v}"${!m && v === est ? ' selected' : ''}>${pct(v)} estimada</option>`).join('')}</optgroup><optgroup label="Com contabilidade: valor exato"><option value="margem"${m === 'margem' ? ' selected' : ''}>Digitar a margem</option><option value="lucro"${m === 'lucro' ? ' selected' : ''}>Digitar o lucro do ano</option></optgroup></select><small>O que sobra, tirando custos e folha.</small></label>`;
  }
  const exatas = () => el.querySelectorAll('[data-exata]').forEach(c => { c.hidden = c.dataset.exata !== modo(); });

  // ISS da cidade: as linhas de iss_municipio da cidade digitada (sem estado, só se o nome não se repete em outro)
  function linhasISS() { const l = (ctx.iss || []).filter(x => sem(x.cidade) === sem(S.e.cidade) && (!S.e.uf || x.uf === S.e.uf)); return new Set(l.map(x => x.uf)).size > 1 ? [] : l; }
  const servicoISS = (a, i, b) => {
    if (b.local !== 'iss') return '';
    if (!S.e.cidade) return '<button type="button" class="pt-link pt-iss" data-cidade>Informar a cidade para puxar o ISS</button>';
    const l = linhasISS(), d = issDaCidade(l, a.tipo, a.issLinha); if (!d) return `<small class="pt-dica">Sem ISS cadastrado para ${esc(S.e.cidade)}. A conta usa ${pct(P0.iss_cidades.padrao)}, o teto.</small>`;
    const x = d.linha, nome = z => `${z.item ? z.item + ' · ' : ''}${z.servico} · ${pct(z.aliquota, 2)}`, meus = l.filter(z => z.tipo === a.tipo), ops = [...meus, ...l.filter(z => !meus.includes(z))];
    return `<label class="cx-campo pt-iss"><span>Serviço, para o ISS de ${esc(x.cidade)}</span><select class="ui-in" data-a="${i}" data-k="issLinha"><option value="">${d.duvida ? `Escolha o serviço (por enquanto, ${pct(x.aliquota, 2)})` : esc(`Automático: ${nome(x)}`)}</option>${ops.map(z => `<option value="${z.id}"${z.id === a.issLinha ? ' selected' : ''}>${esc(nome(z))}</option>`).join('')}</select><small>${esc(x.lei || '')}${x.lei ? '. ' : ''}${x.situacao === 'confirmada' ? 'Confirmada' : 'Falta o Manu confirmar'}.</small></label>`;
  };

  function atividadesHTML() {
    const varias = S.e.atividades.length > 1;
    return S.e.atividades.map((a, i) => { const b = P0.atividades.find(x => x.id === a.tipo);
      const c = (k, rot, ph, dica = '') => `<label class="cx-campo"><span>${rot}</span><span class="cx-in cx-in--pct"><input class="ui-in" data-a="${i}" data-k="${k}" data-t="pct" inputmode="decimal" autocomplete="off" placeholder="${mostraN(ph)}" value="${mostraN(a[k])}"></span>${dica ? `<small>${dica}</small>` : ''}</label>`;
      const aj = b ? [b.local === 'iss' ? c('iss', 'ISS da cidade', issDaCidade(linhasISS(), a.tipo, a.issLinha)?.linha.aliquota ?? P0.iss_cidades.padrao) : '', b.local === 'icms' ? c('icms', 'ICMS na venda', ufICMS()?.aliquota_interna ?? P0.estimativas.icms) : '',
        b.local === 'icms' ? c('st', 'Venda com ST já paga', b.st || 0, 'Parte da venda em que o ICMS foi pago antes.') : '', c('exportacao', 'Exportação', 0), b.local === 'icms' ? c('mono', 'CBS já paga na origem', b.mono || 0, 'Combustíveis, por exemplo.') : '',
        c('reducao', 'Redução de CBS e IBS', b.reducao || 0, '30%, 50%, 60%, 70% ou 100%, conforme a LC 214.'), tem('presumido') ? c('irpj', 'Lucro presumido, IRPJ', b.irpj) + c('csll', 'Lucro presumido, CSLL', b.csll) : ''].join('') : '';
      return `<div class="pt-ativ"><div class="pt-ativ__l"><label class="cx-campo"><span>${varias ? `Atividade ${i + 1}` : 'Atividade'}</span><select class="ui-in" data-a="${i}" data-k="tipo"><option value="">Escolha</option>${P0.atividades.map(x => `<option value="${x.id}"${x.id === a.tipo ? ' selected' : ''}>${esc(x.nome)}</option>`).join('')}</select></label>
        ${varias ? c('parte', 'Parte', 0) + `<button class="ui-btn ui-btn--fan" type="button" data-tira="${i}" aria-label="Tirar atividade ${i + 1}">Tirar</button>` : ''}</div>
        ${b ? `<small class="pt-dica">${esc(b.exemplos)}</small>${servicoISS(a, i, b)}<details class="pt-aj" data-d="a${i}"${aberto['a' + i] ? ' open' : ''}><summary>Ajustar impostos desta atividade</summary><div class="cx-grade">${aj}</div></details>` : ''}</div>`; }).join('')
      + (S.e.atividades.length < 4 ? '<button class="ui-btn ui-btn--fan pt-mais" type="button" data-nova-ativ>Adicionar atividade</button>' : '');
  }
  const mesesHTML = () => `<div class="pt-meses">${MESES.map((m, i) => `<label class="cx-campo"><span>${m}</span><input class="ui-in" data-mes="${i}" inputmode="decimal" autocomplete="off" aria-label="Faturamento de ${m}" placeholder="0,00" value="${mostraN(S.e.receita?.[i], 'reais')}"></label>`).join('')}</div>`;

  el.innerHTML = `<div class="pt">
    <form class="cx-form pt-form" novalidate>
      <label class="cx-campo"><span>Para quem</span><input class="ui-in" data-para list="pt-quem" autocomplete="off" placeholder="Empresa, lead do CRM ou outro nome" value="${esc(S.para.rotulo || S.para.nome)}"><small data-quem></small></label>
      <datalist id="pt-quem">${[...ctx.empresas.map(x => rotulo('empresa', x)), ...ctx.leads.map(x => rotulo('lead', x))].map(x => `<option value="${esc(x)}">`).join('')}</datalist>
      <div class="cx-grade">
        ${campo('receitaMes', 'Faturamento por mês', 'reais', '<button type="button" class="pt-link" data-por-mes>Digitar mês a mês</button>')}
        ${escolha('regimeAtual', 'Regime de hoje', [['', 'Não informado'], ...Object.entries(REG_ATUAL)])}
      </div>
      <div data-meses${S.e.receita ? '' : ' hidden'}>${mesesHTML()}</div>
      <div data-ativs>${atividadesHTML()}</div>
      <div class="cx-grade">
        ${campo('folha', 'Folha por mês', 'reais', 'Salários brutos.')}
        ${campo('prolabore', 'Pró-labore por mês', 'reais', 'Soma dos sócios.')}
        ${campo('compras', 'Compras por mês', 'reais', 'Mercadoria e insumo.')}
        ${campo('despesas', 'Despesas com nota', 'reais', 'Aluguel, energia, software, serviços.')}
        ${campo('b2b', 'Venda para empresas', 'pct', 'As que aproveitam crédito.')}
        ${tem('real') ? `${margemHTML()}<label class="cx-campo" data-exata="margem"><span>Margem exata</span><span class="cx-in cx-in--pct"><input class="ui-in" data-k="margem" data-t="pct" inputmode="decimal" autocomplete="off" placeholder="0" value="${modo() === 'margem' ? mostraN(S.e.margem) : ''}"></span><small>Lucro antes dos impostos, dividido pelo faturamento.</small></label>${campo('lucroAno', 'Lucro do ano', 'reais', 'Antes dos impostos. Prejuízo com sinal de menos.').replace('class="cx-campo"', 'class="cx-campo" data-exata="lucro"')}` : ''}
      </div>
      <details class="cx-mais" data-d="mais"><summary>Mais opções <small>faturamento anterior, cidade, encargos${tem('real') ? ', prejuízo' : ''}</small></summary>
        <div class="cx-grade">
          ${campo('rbt12', 'Faturamento dos 12 meses anteriores')}
          ${escolha('inicio', 'Empresa nova em 2027', [['', 'Não'], ...MESES.map((m, i) => [i + 1, `Abre em ${m}`])])}
          <label class="cx-campo"><span>Estado</span><select class="ui-in" data-k="uf"><option value="">Escolha</option>${ctx.ufs.map(u => `<option${S.e.uf === u.uf ? ' selected' : ''}>${u.uf}</option>`).join('')}</select></label>
          <label class="cx-campo"><span>Cidade</span><input class="ui-in" data-k="cidade" data-t="txt" list="pt-cidades" autocomplete="off" value="${esc(S.e.cidade)}"><datalist id="pt-cidades">${[...new Set((ctx.iss || []).map(x => x.cidade))].map(x => `<option value="${esc(x)}">`).join('')}</datalist></label>
          ${campo('comprasSimples', 'Compras de fornecedor do Simples', 'pct')}
          ${campo('icmsCompras', 'ICMS nas compras', 'pct')}
          ${campo('redCompras', 'Redução de CBS e IBS nas compras', 'pct')}
          ${campo('rat', 'RAT', 'pct', '1%, 2% ou 3%.', mostraN(P0.folha.rat))}
          ${campo('fap', 'FAP', 'num', 'De 0,5 a 2.', '1')}
          ${tem('presumido', 'real') ? campo('terceiros', 'Terceiros', 'pct', 'Sesc, Senac, Sebrae e outros.', mostraN(P0.folha.terceiros)) : ''}
          ${tem('puro') ? campo('fatorR', 'Fator R, se já souber', 'pct', 'O do PGDAS.') + escolha('hibridoDesde', 'Híbrido a partir de', [['', 'Janeiro'], [7, 'Julho']]) : ''}
          ${campo('socios', 'Sócios que recebem', 'num', '', '1')}
          ${tem('real') ? campo('prejuizo', 'Prejuízo fiscal de anos anteriores') + campo('adicoes', 'Adições no ano', 'reais', 'Despesa que não abate imposto.') + campo('exclusoes', 'Exclusões no ano', 'reais', 'Receita que não paga imposto.') : ''}
        </div>
        ${chk('porFora', 'Nas vendas para empresas, somar CBS e IBS ao preço')}
        ${tem('puro') ? chk('impedido', 'A empresa tem impedimento para o Simples (sócio empresa, sócio no exterior, débito sem acordo)') : ''}
      </details>
      <button class="ui-btn ui-btn--fan" type="button" data-limpar>Começar de novo</button>
    </form>
    <div class="pt-dir"><section class="pt-res" aria-live="polite"></section><section class="pt-hist"></section></div></div>`;
  const $ = s => el.querySelector(s), res = $('.pt-res'), hist = $('.pt-hist');

  function rotulo(tipo, x) { return tipo === 'empresa' ? `${nEmp(x)} · cliente${x.cnpj ? ' ' + x.cnpj : ''}` : `${x.empresa_nome} · lead${x.cidade ? ' ' + x.cidade : ''}`; }
  function ufICMS() { return ctx.ufs.find(u => u.uf === S.e.uf); }

  function escolhePara(txt) {
    const t = txt.trim(), emp = ctx.empresas.find(x => rotulo('empresa', x) === t), lead = !emp && ctx.leads.find(x => rotulo('lead', x) === t), antes = S.para.id;
    if (emp) { S.para = { tipo: 'empresa', id: emp.id, nome: nEmp(emp), rotulo: t }; if (antes !== emp.id) { if (REG_ATUAL[emp.regime]) S.e.regimeAtual = emp.regime; S.e.uf = emp.uf || ''; S.e.cidade = emp.municipio || ''; } }
    else if (lead) { S.para = { tipo: 'lead', id: lead.id, nome: lead.empresa_nome, rotulo: t, tel: lead.telefone }; if (antes !== lead.id) { S.e.uf = lead.uf || ''; S.e.cidade = lead.cidade || ''; } }
    else S.para = { tipo: 'avulso', id: null, nome: t };
    if (antes !== S.para.id) { for (const k of ['regimeAtual', 'uf', 'cidade']) { const c = el.querySelector(`[data-k=${k}]`); if (c) c.value = S.e[k] || ''; } ativs(); carregaHistorico(); }
    mostraPara();
  }
  const mostraPara = () => { $('[data-quem]').textContent = S.para.tipo === 'empresa' ? 'Cliente do cadastro. O relatório pode ir para a Área do cliente.' : S.para.tipo === 'lead' ? 'Lead do CRM.' : S.para.nome ? 'Nome avulso.' : ''; };

  // ---------- conta ----------
  function parametros() {
    const P = structuredClone(P0), u = ufICMS();
    if (u) { P.estimativas.icms = Number(u.aliquota_interna); P.estimativas.icms_origem = `a alíquota geral de ${u.uf}`; }
    P.iss_cidades.cidade = S.e.cidade || ''; P.iss_cidades.linhas = linhasISS().map(({ id, cidade, uf, item, servico, tipo, aliquota, lei, situacao }) => ({ id, cidade, uf, item, servico, tipo, aliquota, lei, situacao }));
    return P;
  }
  function mexeu() { if (S.salva) { S.salva = null; S.relatorios = []; } clearTimeout(mexeu.t); mexeu.t = setTimeout(desenha, 120); }

  function desenha() {
    if (!el.isConnected) return;
    if (S.salva) { r = S.salva.resultado; Pusado = S.salva.parametros; } else { Pusado = parametros(); r = simular({ ...S.e, receita: S.e.receita }, Pusado); }
    if (r.erros) { const vazio = !S.e.receitaMes && !S.e.receita; res.innerHTML = `<div class="cx-vazio"><b>O resultado aparece aqui</b><ul>${r.erros.map(x => `<li>${esc(x)}</li>`).join('')}</ul>${vazio ? '<p class="pt-dica">Com o faturamento e a atividade já sai uma estimativa. Cada dado a mais deixa a conta mais perto da empresa.</p>' : ''}</div>`; r = null; return; }
    const ids = calc.ids, G = r.regimes, podem = ids.filter(k => G[k].pode).sort((a, b) => G[a].liquido - G[b].liquido), foco = podem[0], x = foco && G[foco], falta = faltaPeso(r, ids), extra = ids.some(k => G[k].extra);
    const dets = [...res.querySelectorAll('details[open]')].map(d => d.dataset.d);
    const max = Math.max(...ids.map(k => G[k].liquido), 1), cel = f => ids.map(k => `<td${k === foco && ids.length > 1 ? ' class="is-foco"' : ''}>${f(G[k], k)}</td>`).join('');
    const linha = (n, f, cls = '') => `<tr${cls ? ` class="${cls}"` : ''}><th scope="row">${n}</th>${cel(f)}</tr>`;
    res.innerHTML = `
      ${S.salva ? `<p class="pt-salva">Simulação salva em ${diaBR(S.salva.criado_em)}. Mudar qualquer campo começa outra.</p>` : ''}
      <div class="cx-topo">${x ? `<small>${ids.length > 1 ? `O menor nesta simulação: <b>${x.nome}</b>` : x.nome}</small><strong>${brl(x.liquido)} <em>no ano</em></strong><p>${brl(x.liquido / r.entrada.meses)} por mês, ${pct(x.carga, 2)} do faturamento. ${comp ? esc(fraseAtual(r)) : esc(EXPLICA[foco])}</p>`
        : `<small>${calc.nome}</small><strong>Não disponível</strong><p>${esc(G[ids[0]].motivos.join(' '))}</p>`}</div>
      ${comp && frasePrazo(r) ? `<p class="pt-alerta">${esc(frasePrazo(r))}</p>` : id === 'simples' && G.puro.pode && G.puro.prazo.length ? `<p class="pt-alerta">${esc(G.puro.prazo[0])}</p>` : ''}
      ${falta.length ? `<p class="pt-alerta">Estimativa inicial. Para chegar perto da empresa, falta: ${falta.join(', ')}.${tem('real') && fraseMargem(r) ? ' ' + fraseMargem(r) : ''}</p>` : ''}
      ${r.entrada.issAConfirmar?.length ? `<p class="pt-alerta">Falta o Manu confirmar o ISS usado: ${esc(r.entrada.issAConfirmar.join('; '))}. <a href="#iss-cidades">Abrir ISS por cidade</a></p>` : ''}
      <div class="pt-rola" tabindex="0" role="region" aria-label="Impostos por regime"><table class="pt-tab pt-tab--${ids.length}"><thead><tr><td></td>${ids.map(k => `<th scope="col"${k === foco && ids.length > 1 ? ' class="is-foco"' : ''}>${REGIMES[k]}${G[k].pode ? '' : '<small>Não pode</small>'}</th>`).join('')}</tr></thead><tbody>
        ${linha(extra ? 'Custo no ano' : 'Total no ano', g => `<b>${brl(g.liquido)}</b>${ids.length > 1 ? `<i style="--w:${(g.liquido / max * 100).toFixed(1)}%"></i>` : ''}`, 'pt-total')}
        ${linha('Por mês', g => brl(g.liquido / r.entrada.meses))}${linha('Do faturamento', g => pct(g.carga, 2))}
        ${Object.entries(TRIBUTOS).filter(([t]) => ids.some(k => G[k].tributos[t])).map(([t, n], i) => linha(n, g => brl(g.tributos[t]), i ? '' : 'pt-corte')).join('')}
        ${extra ? linha('Total de impostos', g => brl(g.total), 'pt-corte') + linha('Somado ao preço das empresas', g => g.extra ? '- ' + brl(g.extra) : brl(0)) : ''}
        ${tem('real') ? linha('Sobra depois dos impostos', g => brl(g.sobra), 'pt-corte') : ''}
        ${r.entrada.b2b ? linha('Crédito para seus clientes', g => `${brl(g.creditoCliente)}<small>${pct(g.creditoPct, 2)} da venda</small>`, tem('real') ? '' : 'pt-corte') : ''}
      </tbody></table></div>
      ${ids.filter(k => !G[k].pode).length && x ? `<ul class="cx-avisos">${[...new Set(ids.filter(k => !G[k].pode).flatMap(k => G[k].motivos))].map(m => `<li>${esc(m)}</li>`).join('')}</ul>` : ''}
      ${id === 'simples' ? `<p class="pt-nota"><b>Crédito do seu cliente:</b> ${r.entrada.b2b ? `a empresa que compra desconta ${pct(G.puro.creditoPct, 2)} da venda no puro e ${pct(G.hibrido.creditoPct, 2)} no híbrido.` : 'no puro, a empresa que compra desconta só a CBS e o IBS que estão na guia. No híbrido, desconta o imposto cheio. Preencha Venda para empresas para ver o valor.'} ${esc(G.hibrido.prazo.at(-1) || '')}</p>` : ''}
      ${id === 'real' && r.margens ? `<div class="pt-sens"><h3>Total no ano em cada margem, em reais</h3><dl class="pt-margens">${r.margens.map(m => `<div${Math.abs(m.margem - r.entrada.margem) < 0.05 ? ' class="is-foco"' : ''}><dt>${m.margem}%</dt><dd>${m.total == null ? 'Não cabe' : `<span>R$ </span>${Math.round(m.total).toLocaleString('pt-BR')}`}</dd></div>`).join('')}</dl>${r.margens.some(m => m.total == null) ? '<small class="pt-dica">Não cabe: as compras, despesas e folha digitadas não deixam essa sobra.</small>' : ''}</div>` : ''}
      ${sens(ids)}
      ${r.avisos.length ? `<ul class="cx-avisos">${r.avisos.map(a => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}
      <div class="pt-dets">
        <details class="cx-conta" data-d="pres"><summary>O que foi presumido (${premissas(ids).length})</summary><ul class="pt-lista">${premissas(ids).map(q => `<li>${esc(q.texto)}</li>`).join('')}<li>${r.entrada.porFora ? 'O preço ao cliente fica igual em todos os regimes, menos nas vendas para empresas, em que CBS e IBS são somados.' : 'O preço final ao cliente fica igual em todos os regimes.'}</li></ul></details>
        ${ids.map(k => `<details class="cx-conta" data-d="m-${k}"><summary>Como chegamos: ${REGIMES[k]}</summary><ol>${G[k].memoria.map(m => `<li><div><b>${esc(m.nome)}</b><span>${esc(m.explica)}.</span><small>${esc(m.lei)}</small></div>${m.valor ? `<strong>${brl(m.valor)}</strong>` : ''}</li>`).join('')}</ol></details>`).join('')}
        ${id === 'simples' ? `<details class="cx-conta" data-d="mes"><summary>Guia do Simples mês a mês</summary><div class="pt-rola"><table class="pt-tab pt-tab--mes"><thead><tr><td></td><th scope="col">RBT12</th><th scope="col">Tabela</th><th scope="col">Alíquota</th><th scope="col">Puro</th><th scope="col">Híbrido, só a guia</th></tr></thead><tbody>${G.puro.meses.map((m, i) => `<tr><th scope="row">${MESES[m.mes]}</th><td>${brl(m.rbt12)}</td><td>${m.anexo}, ${m.faixa}ª</td><td>${pct(m.efetiva, 3)}</td><td>${brl(m.das)}</td><td>${brl(G.hibrido.meses[i].das)}</td></tr>`).join('')}</tbody></table></div></details>` : ''}
        <details class="cx-conta" data-d="socio"><summary>Sócio: pró-labore e lucro</summary><ul class="pt-lista">${frasesSocio(r, ids).map(t => `<li>${esc(t)}</li>`).join('')}</ul></details>
        <details class="cx-conta" data-d="nd"><summary>O que a lei ainda não definiu</summary><ul class="pt-lista">${naoDefinido(r).map(t => `<li>${esc(t)}</li>`).join('')}<li>Fora da conta: ${esc(FORA_DA_CONTA)}</li></ul></details>
        <details class="cx-conta" data-d="glo"><summary>O que quer dizer cada imposto</summary><ul class="pt-lista">${GLOSSARIO.map(([a, b]) => `<li><b>${a}</b>: ${b}</li>`).join('')}</ul></details>
      </div>
      <p class="pt-dica">${AVISO}</p>
      <div class="pt-acoes"></div>`;
    for (const d of dets) res.querySelector(`details[data-d="${d}"]`)?.setAttribute('open', '');
    desenhaAcoes();
  }
  const premissas = ids => r.premissas.filter(q => ids.includes('real') || q.campo !== 'margem');
  const sens = ids => { const l = frasesSensibilidade(r).filter(([n]) => comp || (id === 'simples' && n !== 'Margem da empresa') || (id === 'real' && n === 'Margem da empresa')); if (comp) l.push(...frasesBase(r)); return l.length ? `<div class="pt-sens"><h3>O que mais muda a resposta</h3>${l.map(([n, t]) => `<p><b>${n}</b>${esc(t)}</p>`).join('')}</div>` : ''; };

  // ---------- relatórios: baixar, publicar, retirar ----------
  function desenhaAcoes() {
    const a = res.querySelector('.pt-acoes'); if (!a || !r) return;
    const quais = comp ? ['comparativo', 'simples', 'presumido', 'real'] : [REL[id]], emp = S.para.tipo === 'empresa';
    a.innerHTML = `<h3>Relatório</h3>
      ${ctx.pode ? `<div class="pt-linha"><button class="ui-btn ${S.salva ? '' : 'ui-btn--pri'}" type="button" data-salvar${S.salva ? ' disabled' : ''}>${S.salva ? 'Simulação salva' : 'Salvar simulação'}</button>${S.para.nome ? '' : '<small>Preencha Para quem antes de salvar.</small>'}</div>` : ''}
      <ul>${quais.map(q => { const pub = S.relatorios.find(z => z.tipo === q && !z.retirado_em); return `<li><b>${NOME_REL[q]}</b>${pub ? `<small>Na Área do cliente desde ${diaBR(pub.publicado_em)}</small>` : ''}<span>
        <button class="ui-btn" type="button" data-pdf="${q}">Baixar PDF</button>
        ${emp && ctx.pode ? pub ? `${ctx.envio ? `<button class="ui-btn" type="button" data-zap="${pub.id}">Mandar no WhatsApp</button>` : ''}<button class="ui-btn ui-btn--fan" type="button" data-retira="${pub.id}">Tirar do cliente</button>` : `<button class="ui-btn" type="button" data-publica="${q}"${S.salva ? '' : ' disabled title="Salve a simulação antes"'}>Publicar para o cliente</button>` : ''}</span></li>`; }).join('')}</ul>
      ${S.para.tipo === 'lead' ? leadHTML() : ''}`;
  }
  const leadHTML = () => { const t = String(S.para.tel || '').replace(/\D/g, ''); return `<p class="pt-dica">Para o lead: baixe o PDF e anexe na conversa. ${t.length >= 10 ? `<a href="https://wa.me/${t.length <= 11 ? '55' + t : t}" target="_blank" rel="noopener">Abrir o WhatsApp do lead</a>` : 'O card não tem WhatsApp.'} <a href="../crm/#${S.para.id}">Voltar ao card</a></p>`; };
  const pdfDe = async tipo => { const { gerarPDF } = await import('./relatorio-pdf.js?v=2'); return gerarPDF({ r, nome: S.para.nome || 'Simulação', tipo, data: S.salva?.criado_em || new Date().toISOString(), conferido: ctx.conferido, fontes: ctx.fontes }); };
  const arquivo = t => `planejamento-2027-${t}-${sem(S.para.nome || 'simulacao').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50)}.pdf`;

  async function salvar() {
    if (S.salva) return true;
    if (S.para.nome.length < 2) { avisa('Diga para quem é a simulação.'); $('[data-para]').focus(); return false; }
    const linha = { ano: 2027, nome: S.para.nome, empresa_id: S.para.tipo === 'empresa' ? S.para.id : null, oportunidade_id: S.para.tipo === 'lead' ? S.para.id : null, entrada: S.e, resultado: r, parametros: Pusado };
    const { data, error } = await banco.from('plan_simulacao').insert(linha).select('*').single();
    if (error) { avisa('Não deu para salvar. Tente de novo.'); return false; }
    S.salva = data; S.relatorios = []; avisa('Simulação salva.'); desenha(); carregaHistorico(); return true;
  }
  const relatorios = async () => { const { data } = await banco.from('plan_relatorio').select('*').eq('simulacao_id', S.salva.id).order('publicado_em', { ascending: false }); S.relatorios = data || []; desenhaAcoes(); };

  res.addEventListener('click', async ev => {
    const b = ev.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset, txt = b.textContent;
    const ocupa = async (t, f) => { b.disabled = true; b.textContent = t; try { await f(); } catch (e) { console.error(e); avisa(e.message && e.code === 'P0001' ? e.message[0].toUpperCase() + e.message.slice(1) + '.' : 'Não deu certo. Tente de novo.'); } finally { b.disabled = false; b.textContent = txt; } };
    if ('salvar' in d) await ocupa('Salvando', salvar).then(desenhaAcoes);
    if (d.pdf) await ocupa('Gerando', async () => { const u = URL.createObjectURL(new Blob([await pdfDe(d.pdf)], { type: 'application/pdf' })), a = document.createElement('a'); a.href = u; a.download = arquivo(d.pdf); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); });
    if (d.publica) { if (!confirm(`Publicar o relatório ${NOME_REL[d.publica]} na Área do cliente de ${S.para.nome}? O cliente passa a ver em Documentos.`)) return;
      await ocupa('Publicando', async () => { const cam = `planejamento/${S.salva.id}/${d.publica}-${Date.now()}.pdf`, up = await banco.storage.from('onboarding').upload(cam, new Blob([await pdfDe(d.publica)], { type: 'application/pdf' }), { contentType: 'application/pdf' }); if (up.error) throw up.error;
        const { error } = await banco.rpc('plan_publicar', { p_simulacao: S.salva.id, p_tipo: d.publica, p_arquivo: cam }); if (error) throw error; avisa('Publicado na Área do cliente.'); await relatorios(); }); }
    if (d.retira) { if (!confirm('Tirar este relatório da Área do cliente?')) return; await ocupa('Tirando', async () => { const { error } = await banco.rpc('plan_retirar', { p_relatorio: d.retira }); if (error) throw error; avisa('O cliente não vê mais este relatório.'); await relatorios(); }); }
    if (d.zap) { if (!confirm(`Mandar o relatório agora para o WhatsApp de ${S.para.nome}?`)) return; await ocupa('Mandando', async () => { const { error } = await banco.rpc('plan_enviar', { p_relatorio: d.zap }); if (error) throw error; avisa('Relatório na fila do WhatsApp.'); }); }
  });

  // ---------- histórico ----------
  async function carregaHistorico() {
    if (!ctx.pode) return;
    let q = banco.from('plan_simulacao').select('id,nome,empresa_id,oportunidade_id,criado_em,melhor:resultado->>melhor').is('arquivada_em', null).order('criado_em', { ascending: false }).limit(S.para.id ? 20 : 8);
    if (S.para.tipo === 'empresa') q = q.eq('empresa_id', S.para.id); if (S.para.tipo === 'lead') q = q.eq('oportunidade_id', S.para.id);
    const de = S.para.id, { data } = await q; if (de !== S.para.id || !el.isConnected) return; historico = data || [];
    hist.innerHTML = historico.length ? `<h3>${S.para.id ? 'Simulações de ' + esc(S.para.nome) : 'Últimas simulações'}</h3><ul>${historico.map(h => `<li><button type="button" class="pt-link" data-abre="${h.id}">${esc(h.nome)}</button><small>${diaBR(h.criado_em)}${h.melhor ? ` · menor: ${REGIMES[h.melhor]}` : ''}</small><button class="ui-btn ui-btn--fan" type="button" data-arquiva="${h.id}" aria-label="Arquivar simulação de ${esc(h.nome)}">Arquivar</button></li>`).join('')}</ul>` : '';
  }
  hist.addEventListener('click', async ev => {
    const a = ev.target.closest('[data-abre]'), x = ev.target.closest('[data-arquiva]');
    if (a) abreSimulacao(a.dataset.abre);
    if (x) { x.disabled = true; const { error } = await banco.from('plan_simulacao').update({ arquivada_em: new Date().toISOString() }).eq('id', x.dataset.arquiva); if (error) { x.disabled = false; return avisa('Não deu para arquivar.'); } avisa('Simulação arquivada.'); carregaHistorico(); }
  });
  async function abreSimulacao(sid) {
    const { data, error } = await banco.from('plan_simulacao').select('*').eq('id', sid).maybeSingle(); if (error || !data) return avisa('Não achei essa simulação.');
    const emp = ctx.empresas.find(z => z.id === data.empresa_id), lead = ctx.leads.find(z => z.id === data.oportunidade_id);
    S = { e: data.entrada, salva: data, relatorios: [], para: emp ? { tipo: 'empresa', id: emp.id, nome: data.nome, rotulo: rotulo('empresa', emp) } : lead ? { tipo: 'lead', id: lead.id, nome: data.nome, rotulo: rotulo('lead', lead), tel: lead.telefone } : { tipo: 'avulso', id: null, nome: data.nome } };
    await (async () => { const { data: z } = await banco.from('plan_relatorio').select('*').eq('simulacao_id', sid).order('publicado_em', { ascending: false }); S.relatorios = z || []; })();
    montarPlano(el, id, ctx); scrollTo({ top: 0 });
  }

  // ---------- eventos do formulário ----------
  const f = $('form');
  f.addEventListener('submit', e => e.preventDefault());
  f.addEventListener('input', ev => {
    const i = ev.target, d = i.dataset;
    if ('margem' in d) { const ex = ['margem', 'lucro'].includes(i.value); S.e.margemModo = ex ? i.value : ''; S.e.margemEstimada = !ex; S.e.margem = ex ? '' : Number(i.value); S.e.lucroAno = ''; for (const k of ['margem', 'lucroAno']) el.querySelector(`[data-k=${k}]`).value = ''; exatas(); if (ex) el.querySelector(`[data-exata=${i.value}] input`).focus(); return mexeu(); }
    if ('para' in d) return escolhePara(i.value), S.salva ? mexeu() : desenhaAcoes();
    if (d.mes != null) { S.e.receita ||= Array(12).fill(''); S.e.receita[d.mes] = lerNumero(i.value); return mexeu(); }
    if (!d.k) return;
    const v = i.type === 'checkbox' ? i.checked : i.tagName === 'SELECT' || d.t === 'txt' ? i.value : lerNumero(i.value);
    if (d.a != null) { if (d.k === 'tipo') { S.e.atividades[d.a] = { tipo: v, parte: S.e.atividades[d.a].parte }; ativs(`[data-a="${d.a}"][data-k=tipo]`); } else { S.e.atividades[d.a][d.k] = v; if (d.k === 'issLinha') ativs(`[data-a="${d.a}"][data-k=issLinha]`); } }
    else { S.e[d.k] = v; if (d.k === 'uf' || d.k === 'cidade') ativs(); }
    mexeu();
  });
  f.addEventListener('change', ev => { const i = ev.target; if (i.dataset.t && i.dataset.t !== 'txt') i.value = mostraN(lerNumero(i.value), i.dataset.t); if (i.dataset.mes != null) i.value = mostraN(lerNumero(i.value), 'reais'); });
  f.addEventListener('toggle', ev => { if (ev.target.dataset?.d) aberto[ev.target.dataset.d] = ev.target.open; }, true);
  const ativs = foco => { $('[data-ativs]').innerHTML = atividadesHTML(); if (foco) $(foco)?.focus(); };
  const mes = () => { const por = !!S.e.receita; $('[data-meses]').hidden = !por; const c = $('[data-k=receitaMes]'); c.disabled = por; $('[data-por-mes]').textContent = por ? 'Usar um valor só' : 'Digitar mês a mês'; };
  f.addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b) return;
    if ('porMes' in b.dataset) { ev.preventDefault(); S.e.receita = S.e.receita ? null : Array(12).fill(S.e.receitaMes || ''); $('[data-meses]').innerHTML = mesesHTML(); mes(); mexeu(); }
    if ('cidade' in b.dataset) { $('[data-d=mais]').open = true; $('[data-k=cidade]').focus(); }
    if ('novaAtiv' in b.dataset) { if (S.e.atividades.length === 1 && !S.e.atividades[0].parte) S.e.atividades[0].parte = 50; S.e.atividades.push({ parte: Math.max(0, 100 - S.e.atividades.reduce((t, a) => t + (Number(a.parte) || 0), 0)) }); ativs(`[data-a="${S.e.atividades.length - 1}"][data-k=tipo]`); mexeu(); }
    if (b.dataset.tira) { S.e.atividades.splice(Number(b.dataset.tira), 1); if (S.e.atividades.length === 1) S.e.atividades[0].parte = 100; ativs(); mexeu(); }
    if ('limpar' in b.dataset) { S = novo(); montarPlano(el, id, ctx); }
  });

  if (ctx.abrir) { const a = ctx.abrir; ctx.abrir = null; if (a.sim) { abreSimulacao(a.sim); return; } const x = a.lead ? ctx.leads.find(z => z.id === a.lead) : ctx.empresas.find(z => z.id === a.empresa); if (x) { const t = rotulo(a.lead ? 'lead' : 'empresa', x); $('[data-para]').value = t; escolhePara(t); } }
  mes(); exatas(); mostraPara(); desenha(); carregaHistorico();
}
