// Sistema Coleve · Tarefas · vista Linha do tempo (02/12/2026, pedido do Alex: "uma timeline com o que tem pra fazer e o que está sendo feito")
// Sai das mesmas tarefas e dos mesmos filtros da Lista e do Quadro: nada a manter à parte.
// Uma faixa por pessoa (quem está logado primeiro), cada tarefa é uma barra do início até o prazo, linha de hoje.
// Cor só de status: azul fazendo/conferência, cinza a fazer, vermelho atrasada, verde concluída (últimos 14 dias).
// Sem prazo não tem onde desenhar: fica em "Sem data" no pé da faixa, para alguém pôr prazo.

const DIA = 864e5;
const COR = { fazendo: '#1A71FF', conferencia: '#1A71FF', a_fazer: '#C5CAD3', atraso: '#E5484D', feita: '#2F9E66' };
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const dia = s => { const [a, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(a, m - 1, d); };
const br = d => `${d.getDate()}/${d.getMonth() + 1}`;

export function desenhaTempo(el, ts, { eu, nomeDe, esc, hoje, nomeSt }) {
  const H = dia(hoje);
  const ini = new Date(H.getTime() - 14 * DIA), fim = new Date(H.getTime() + 35 * DIA);
  const N = Math.round((fim - ini) / DIA);
  const pos = d => Math.max(0, Math.min(N, (d - ini) / DIA)) / N * 100;
  const feita = t => t.status === 'pronto' || t.status === 'enviado';

  // só tarefa principal; concluída entra se terminou nos últimos 14 dias
  const lista = ts.filter(t => !t.pai_id && (!feita(t) || (t.concluido_em && dia(t.concluido_em) >= ini)));
  const donos = [...new Set(lista.map(t => t.responsavel_id || '-'))]
    .sort((a, b) => (b === eu) - (a === eu) || (a === '-') - (b === '-') || nomeDe(a).localeCompare(nomeDe(b)));

  // cabeçalho: um traço por dia, rótulo às segundas, "hoje" destacado
  const dias = Array.from({ length: N }, (_, i) => new Date(ini.getTime() + i * DIA));
  const cab = dias.map((d, i) => `<span class="tl-d${d.getDay() === 0 || d.getDay() === 6 ? ' tl-d--fds' : ''}${+d === +H ? ' tl-d--hoje' : ''}" style="left:${i / N * 100}%;width:${100 / N}%">${d.getDay() === 1 || i === 0 ? `<b>${d.getDate()} ${MES[d.getMonth()]}</b>` : ''}</span>`).join('');
  const linhaHoje = `<i class="tl-hoje" style="left:${pos(H) + 100 / N / 2}%"></i>`;

  const barra = t => {
    const criou = t.criado_em ? dia(t.criado_em) : null;
    const prazo = t.prazo ? dia(t.prazo) : null;
    let a, b, cor, rot;
    if (feita(t)) { b = dia(t.concluido_em); a = criou && criou < b ? criou : new Date(b.getTime() - 2 * DIA); cor = COR.feita; rot = 'concluída em ' + br(b); }
    else if (prazo && prazo < H) { a = criou && criou < prazo ? criou : new Date(prazo.getTime() - 2 * DIA); b = H; cor = COR.atraso; rot = 'atrasada, prazo ' + br(prazo); }
    else { b = prazo; a = criou && criou < prazo ? criou : H; if (a > b) a = b; cor = COR[t.status] || COR.a_fazer; rot = (nomeSt[t.status] || '').toLowerCase() + ', prazo ' + br(prazo); }
    const x1 = pos(a), x2 = pos(new Date(b.getTime() + DIA));
    const corta = a < ini;
    return `<span class="tl-barra${corta ? ' tl-barra--corta' : ''}${cor === COR.a_fazer ? ' tl-barra--clara' : ''}" style="left:${x1}%;width:${Math.max(x2 - x1, 100 / N)}%;background:${cor}" title="${esc(t.titulo)} · ${rot}"></span>`;
  };

  const linha = t => `<div class="tl-lin tf-lin" data-id="${t.id}" tabindex="0" role="button" aria-label="${esc(t.titulo)}">
      <span class="tl-nome"><span class="tl-ponto" style="background:${feita(t) ? COR.feita : t.atrasada ? COR.atraso : COR[t.status] || COR.a_fazer}"></span><span class="tl-nome__t">${esc(t.titulo)}</span>${t.empresa_nome && !t.demanda ? `<small>${esc(t.empresa_nome)}</small>` : ''}</span>
      <span class="tl-trilho">${barra(t)}</span></div>`;

  const faixas = donos.map(id => {
    const doDono = lista.filter(t => (t.responsavel_id || '-') === id);
    const comData = doDono.filter(t => feita(t) || t.prazo)
      .sort((a, b) => feita(a) - feita(b) || (a.prazo || '9').localeCompare(b.prazo || '9'));
    const semData = doDono.filter(t => !feita(t) && !t.prazo);
    const fazendo = doDono.filter(t => ['fazendo', 'conferencia'].includes(t.status)).length;
    const atr = doDono.filter(t => !feita(t) && t.atrasada).length;
    const nome = id === '-' ? 'Sem responsável' : nomeDe(id) || 'Alguém';
    return `<section class="tl-faixa">
      <header class="tl-faixa__cab"><b>${esc(nome)}${id === eu ? ' <small>(você)</small>' : ''}</b>
        <span>${fazendo} fazendo · ${doDono.filter(t => !feita(t)).length} em aberto${atr ? ` · <em>${atr} atrasada${atr > 1 ? 's' : ''}</em>` : ''}</span></header>
      ${comData.map(linha).join('')}
      ${semData.length ? `<details class="tl-sem"><summary>Sem data · ${semData.length} <small>ponha um prazo para aparecer na linha</small></summary>
        <div class="tl-sem__l">${semData.map(t => `<button type="button" class="tl-chip tf-lin" data-id="${t.id}"><span class="tl-ponto" style="background:${COR[t.status] || COR.a_fazer}"></span>${esc(t.titulo)}</button>`).join('')}</div></details>` : ''}
    </section>`;
  }).join('');

  el.innerHTML = `<div class="tl">
    <ul class="gf-leg tl-leg">${[['Fazendo', COR.fazendo], ['A fazer', COR.a_fazer], ['Atrasada', COR.atraso], ['Concluída (14 dias)', COR.feita]].map(([n, c]) => `<li><i style="background:${c}"></i>${n}</li>`).join('')}
      <li class="tl-leg__hoje"><i></i>Hoje, ${SEM[H.getDay()]} ${br(H)}</li></ul>
    <div class="tl-rola"><div class="tl-grade">
      <div class="tl-cab"><span class="tl-nome tl-nome--cab">Tarefa</span><span class="tl-trilho tl-trilho--cab">${cab}</span></div>
      <div class="tl-corpo">${faixas || '<p class="tf-nada">Nenhuma tarefa aqui.</p>'}<div class="tl-hoje-cam" aria-hidden="true"><span></span><span class="tl-trilho">${linhaHoje}</span></div></div>
    </div></div></div>`;
}
