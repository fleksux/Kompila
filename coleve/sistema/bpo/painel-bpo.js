// Sistema Coleve · BPO financeiro: o desenho do painel, igual para a equipe e para o cliente (dados de bpo_painel, 0128)
import { provisao, porCategoria, saldoCaixa, maisDias } from './motor-bpo.js?v=1';
export const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const reais = v => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const dm = d => d ? d.slice(8, 10) + '/' + d.slice(5, 7) : '';
export const dma = d => d ? dm(d) + '/' + d.slice(0, 4) : '';
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const mesNome = m => MES[+m.slice(5, 7) - 1] + ' de ' + m.slice(0, 4);
const mesCurto = m => MES[+m.slice(5, 7) - 1].slice(0, 3) + '/' + m.slice(2, 4);
const cor = v => v < 0 ? 'bp-sai' : '';

export function htmlVisao(P) {
  const lim = maisDias(P.hoje, 30), soma = L => L.reduce((a, x) => a + Number(x.aberto), 0);
  const caixa = saldoCaixa(P.contas);
  const de = n => P.abertos.filter(x => x.natureza === n), venc = L => L.filter(x => x.vencimento < P.hoje), prox = L => L.filter(x => x.vencimento >= P.hoje && x.vencimento <= lim);
  const p = de('P'), r = de('R'), previsto = caixa + soma(venc(r)) + soma(prox(r)) - soma(venc(p)) - soma(prox(p));
  const kpi = (nome, L) => `<div class="pn-kpi"><small>${nome} em 30 dias ${venc(L).length ? `<span class="pn-st pn-st--ruim">${venc(L).length} vencido${venc(L).length > 1 ? 's' : ''}</span>` : ''}</small>
    <strong>${reais(soma(prox(L)))}</strong><span>${venc(L).length ? reais(soma(venc(L))) + ' vencido, fora deste valor' : 'nada vencido'}</span></div>`;
  const lista = (L, vazio) => L.length ? `<ul class="pn-lista">${L.slice(0, 10).map(x => `<li><span class="pn-data${x.vencimento < P.hoje ? ' pn-data--alerta' : ''}"><b>${x.vencimento.slice(8, 10)}</b><small>${MES[+x.vencimento.slice(5, 7) - 1].slice(0, 3)}</small></span>
    <span class="t"><b>${esc(x.favorecido)}</b><small>${[x.natureza === 'R' ? 'a receber' : 'a pagar', x.categoria, x.parcelas ? `${x.parcela} de ${x.parcelas}` : ''].filter(Boolean).map(esc).join(' · ')}</small></span>
    <span class="v ${x.natureza === 'R' ? 'bp-ent' : ''}">${reais(x.aberto)}</span></li>`).join('')}</ul>${L.length > 10 ? `<p class="bp-dica">e mais ${L.length - 10}</p>` : ''}` : `<p class="pn-vazio">${vazio}</p>`;
  const cat = n => { const C = porCategoria(P.pagos, n), max = C[0]?.valor || 1; return C.length ? `<div class="bp-barras">${C.map(c => `<div><span>${esc(c.nome)}</span><b>${reais(c.valor)}</b><i style="width:${c.valor / max * 100}%${n === 'R' ? ';background:#2F9E66' : ''}"></i></div>`).join('')}</div>` : '<p class="pn-vazio">Nada neste mês.</p>'; };
  const tot = n => P.pagos.filter(x => x.natureza === n).reduce((a, x) => a + Number(x.total), 0);
  return `<section class="pn-kpis" aria-label="Resumo">
      <div class="pn-kpi"><small>Saldo hoje</small><strong class="${cor(caixa)}">${reais(caixa)}</strong><span>${P.contas.length ? 'bancos e caixa' : 'nenhuma conta cadastrada'}</span></div>
      ${kpi('A pagar', p)}${kpi('A receber', r)}
      <div class="pn-kpi"><small>Saldo previsto em 30 dias</small><strong class="${cor(previsto)}">${reais(previsto)}</strong><span>contando o que está vencido</span></div></section>
    <section class="pn-grade">
      <article class="pn-c"><header><h2>Vencidos e próximos 30 dias</h2></header>${lista(P.abertos.filter(x => x.vencimento <= lim), 'Nada vencendo nos próximos 30 dias.')}</article>
      <article class="pn-c"><header><h2>Contas</h2></header>${P.contas.length ? `<ul class="pn-lista">${P.contas.map(c => `<li><span class="t"><b>${esc(c.nome)}</b><small>${{ banco: 'banco', caixa: 'dinheiro em caixa', cartao: 'cartão, fora do saldo' }[c.tipo]}</small></span><span class="v ${cor(c.saldo)}">${reais(c.saldo)}</span></li>`).join('')}</ul>` : '<p class="pn-vazio">Nenhuma conta cadastrada.</p>'}</article>
      <article class="pn-c"><header><h2>Saídas do mês</h2><p>${mesNome(P.mes)} · ${reais(tot('P'))}</p></header>${cat('P')}</article>
      <article class="pn-c"><header><h2>Entradas do mês</h2><p>${mesNome(P.mes)} · ${reais(tot('R'))}</p></header>${cat('R')}</article>
      <article class="pn-c pn-c--12"><header><h2>Últimos 6 meses</h2><p>pelo dia do pagamento</p></header><div class="bp-rola"><table class="bp-tab"><thead><tr><th>Mês</th><th class="n">Entrou</th><th class="n">Saiu</th><th class="n">Diferença</th></tr></thead><tbody>
        ${P.meses.map(m => `<tr><td>${mesCurto(m.mes)}</td><td class="n">${reais(m.entrou)}</td><td class="n">${reais(m.saiu)}</td><td class="n ${m.entrou - m.saiu < 0 ? 'bp-sai' : 'bp-ent'}">${reais(m.entrou - m.saiu)}</td></tr>`).join('')}</tbody></table></div></article>
    </section>`;
}
export function htmlProvisao(P, modo) {
  const L = provisao(P, modo), falta = L.find(x => x.saldo < 0);
  return `<article class="pn-c pn-c--12"><header><h2>Provisão de pagamento</h2><p>${falta ? `<span class="bp-sai">o saldo fica negativo no período que começa em ${dma(falta.de)}</span>` : 'o saldo cobre as contas lançadas'}</p></header>
    <div class="bp-rola"><table class="bp-tab"><thead><tr><th>Período</th><th class="n">A receber</th><th class="n">A pagar</th><th class="n">Saldo que sobra</th></tr></thead><tbody>
    ${L.map((x, i) => `<tr><td>${modo === 'mes' ? mesCurto(x.de) : dm(x.de) + ' a ' + dm(x.ate)}${i ? '' : '<small>e vencidos</small>'}</td><td class="n">${reais(x.receber)}</td><td class="n">${reais(x.pagar)}</td><td class="n ${cor(x.saldo)}"><b>${reais(x.saldo)}</b></td></tr>`).join('')}</tbody></table></div>
    <p class="bp-dica" style="margin-top:12px">Conta só o que já está lançado, a partir do saldo de hoje em bancos e caixa.</p></article>`;
}
