// Sistema Coleve · Painel da equipe (Área interna, 02/12/2026)
// Uma chamada (painel_equipe) traz tudo; a tela só desenha. Gestor e admin veem o time; o resto vê o próprio.
import { banco } from './conexao.js?v=2';
import { colunas, barrasDeitadas, barraPartes, legenda } from './graficos.js?v=4';

const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const MES_L = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const dm = d => d ? d.slice(8, 10) + '/' + d.slice(5, 7) : '';
const AREA = { fiscal: 'Fiscal', contabil: 'Contábil', dp: 'Dep. pessoal', bpo: 'BPO financeiro', paralegal: 'Paralegal', atendimento: 'Atendimento',
  tecnologia: 'Tecnologia', marketing: 'Marketing', comercial: 'Comercial', gestao: 'Gestão' };
const COR = { azul: '#1A71FF', verm: '#E5484D', verde: '#2F9E66', cinza: '#C5CAD3' };
const reais = v => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const BASE = new URL('./', import.meta.url).href;

export async function painelEquipe(main, eu) {
  const gestor = ['admin', 'gestor'].includes(eu.papel);
  let soMeu = !gestor;
  const desenha = async () => {
    const { data: P, error } = await banco.rpc('painel_equipe', { p_pessoa: soMeu ? eu.id : null });
    if (error || !P) { main.innerHTML = '<p class="pn-vazio">Não deu pra carregar o painel. Atualize a página.</p>'; return; }
    const T = P.tarefas, O = P.obrigacoes, C = P.carteira, comp = MES_L[+P.competencia.slice(5, 7) - 1];
    const sd = P.sem_documento || [];
    const pctObr = O.total ? Math.round(O.entregues / O.total * 100) : null;

    const kpis = `
      <a class="pn-kpi" href="${BASE}tarefas/"><small>Tarefas abertas ${T.atrasadas ? `<span class="pn-st pn-st--ruim">${T.atrasadas} atrasada${T.atrasadas > 1 ? 's' : ''}</span>` : '<span class="pn-st pn-st--ok">em dia</span>'}</small>
        <strong>${T.abertas}</strong><span>${T.sem_dono ? `${T.sem_dono} sem responsável · ` : ''}${T.feitas_7d} concluída${T.feitas_7d === 1 ? '' : 's'} em 7 dias</span></a>
      <a class="pn-kpi" href="${BASE}tarefas/meu-dia/"><small>Vencem nesta semana</small><strong>${T.semana}</strong><span>${T.hoje ? `${T.hoje} vence${T.hoje > 1 ? 'm' : ''} hoje` : 'Nada vence hoje'}</span></a>
      <a class="pn-kpi" href="${BASE}tarefas/"><small>Obrigações de ${comp} ${O.atrasadas ? `<span class="pn-st pn-st--ruim">${O.atrasadas} atrasada${O.atrasadas > 1 ? 's' : ''}</span>` : ''}</small>
        <strong>${O.entregues}<sub>de ${O.total} entregues</sub></strong>
        ${O.total ? barraPartes([{ valor: O.entregues, cor: COR.verde, nome: 'Entregues' }, { valor: O.total - O.entregues, cor: COR.cinza, nome: 'Faltam' }]) : ''}
        <span>${pctObr == null ? 'O mês é gerado no dia 1º' : pctObr + '% da competência'}</span></a>
      <a class="pn-kpi" href="${BASE}clientes/"><small>Carteira ${C.irregulares ? `<span class="pn-st pn-st--ruim">${C.irregulares} irregular${C.irregulares > 1 ? 'es' : ''}</span>` : ''}</small>
        <strong>${C.empresas}<sub>cliente${C.empresas === 1 ? '' : 's'}${C.teste ? ` · ${C.teste} de teste` : ''}</sub></strong>
        <span>${sd.length} sem mandar documento${C.novas_30d ? ` · ${C.novas_30d} nova${C.novas_30d > 1 ? 's' : ''} em 30 dias` : ''}</span></a>`;

    const areas = (P.por_area || []).map(a => ({ rotulo: AREA[a.area] || a.area, valores: [a.em_dia, a.atrasadas] }));
    const pessoas = (P.por_pessoa || []).map(p => ({ rotulo: p.nome.split(' ').slice(0, 2).join(' '), valores: [p.abertas - p.atrasadas, p.atrasadas] }));
    const serieAtraso = [{ nome: 'No prazo', cor: COR.azul }, { nome: 'Atrasadas', cor: COR.verm }];

    const atrasadas = (P.atrasadas || []).length ? `<ul class="pn-lista">${P.atrasadas.map(t => `<li>
        <span class="pn-data pn-data--alerta"><b>${t.prazo.slice(8, 10)}</b><small>${MES_L[+t.prazo.slice(5, 7) - 1].slice(0, 3)}</small></span>
        <span class="t"><b>${esc(t.titulo)}</b><small>${[t.empresa, AREA[t.area] || t.area, t.responsavel ? t.responsavel.split(' ')[0] : 'sem responsável'].filter(Boolean).map(esc).join(' · ')}</small></span></li>`).join('')}</ul>`
      : '<p class="pn-ok"><span class="pn-st pn-st--ok">em dia</span>Nenhuma tarefa atrasada.</p>';

    const semDoc = sd.length ? `<ul class="pn-lista">${sd.map(e => `<li>
        <span class="t"><b>${esc(e.empresa)}${e.teste ? ' <span class="pn-novo" style="background:var(--ui-hover);color:var(--ui-txt-3)">teste</span>' : ''}</b>
          <small>faltam ${e.faltam} de ${e.total}${e.prazo ? ' · próximo prazo ' + dm(e.prazo) : ''}</small>
          ${barraPartes([{ valor: e.total - e.faltam, cor: COR.verde, nome: 'Recebidos' }, { valor: e.faltam, cor: COR.cinza, nome: 'Faltam' }], { alto: 4 })}</span>
        ${e.atrasados ? `<span class="pn-st pn-st--ruim">${e.atrasados} atrasado${e.atrasados > 1 ? 's' : ''}</span>` : '<span class="pn-st pn-st--neutro">no prazo</span>'}</li>`).join('')}</ul>`
      : '<p class="pn-ok"><span class="pn-st pn-st--ok">em dia</span>Todos os clientes mandaram os documentos do mês.</p>';

    const obrAreas = (O.areas || []).map(a => ({ rotulo: AREA[a.area] || a.area, valores: [a.entregues, a.total - a.entregues] }));

    const PL = P.paralegal, PR = P.propostas, H = P.horas || [], CE = P.certidoes || [];
    const mini = (titulo, href, num, sub, vazio) => `<article class="pn-c pn-c--3"><header><h2>${titulo}</h2><a href="${href}">Abrir</a></header>
        ${vazio ? `<p class="pn-vazio">${vazio}</p>` : `<div class="pn-resumo"><div><b style="font-size:22px">${num}</b></div></div><p class="pn-vazio" style="padding-top:0">${sub}</p>`}</article>`;
    const horasTot = H.reduce((a, h) => a + Number(h.real_h), 0), prevTot = H.reduce((a, h) => a + Number(h.previsto_h), 0);

    main.innerHTML = `
      <div class="pn-cab">
        <div><small>Área interna · ${gestor && !soMeu ? 'painel da gestão' : 'meu painel'} · ${dm(P.hoje)}/${P.hoje.slice(0, 4)}</small><h1>Olá, ${esc(eu.nome.split(' ')[0])}.</h1>
          <p><span>${gestor && !soMeu ? 'O time todo' : 'Só o que está com você'}</span><span>obrigações de ${comp}</span></p></div>
        <div class="pn-acoes">
          ${gestor ? `<span class="pn-vista" role="group" aria-label="Ver"><button type="button" class="ui-btn${!soMeu ? ' is-on' : ''}" data-v="time">Time</button><button type="button" class="ui-btn${soMeu ? ' is-on' : ''}" data-v="meu">Só meu</button></span>` : ''}
          <a class="ui-btn" href="${BASE}tarefas/meu-dia/">Meu dia</a>
          <a class="ui-btn ui-btn--pri" href="${BASE}tarefas/">Abrir tarefas</a>
        </div>
      </div>
      <section class="pn-kpis" aria-label="Resumo">${kpis}</section>
      <section class="pn-grade">
        <article class="pn-c"><header><h2>Tarefas por área</h2><p>abertas</p><a href="${BASE}tarefas/">Quadro</a></header>
          ${legenda(serieAtraso)}${areas.length ? barrasDeitadas(areas, serieAtraso) : '<p class="pn-vazio">Nenhuma tarefa aberta.</p>'}</article>
        <article class="pn-c"><header><h2>Carga por pessoa</h2><p>abertas, atrasadas em vermelho</p></header>
          ${legenda(serieAtraso)}${gestor ? barrasDeitadas(pessoas, serieAtraso) : '<p class="pn-vazio">Visível para gestor.</p>'}</article>
        <article class="pn-c pn-c--8"><header><h2>Tarefas concluídas por semana</h2><p>últimas 8 semanas</p></header>
          <div class="pn-resumo"><div><small>Concluídas em 8 semanas</small><b>${P.semanas.reduce((a, s) => a + s.feitas, 0)}</b></div>
            <div><small>Criadas em 8 semanas</small><b>${P.semanas.reduce((a, s) => a + s.criadas, 0)}</b></div></div>
          <div id="gf-sem"></div></article>
        <article class="pn-c pn-c--4"><header><h2>Atrasadas</h2><p>${T.atrasadas}</p><a href="${BASE}tarefas/">Ver todas</a></header>${atrasadas}</article>
        <article class="pn-c"><header><h2>Quem não mandou documento</h2><p>competência mais recente</p><a href="${BASE}clientes/">Clientes</a></header>${semDoc}</article>
        <article class="pn-c"><header><h2>Obrigações de ${comp}</h2><p>por área</p><a href="${BASE}tarefas/">Quadro</a></header>
          ${obrAreas.length ? legenda([{ nome: 'Entregues', cor: COR.verde }, { nome: 'Faltam', cor: COR.cinza }]) + barrasDeitadas(obrAreas, [{ nome: 'Entregues', cor: COR.verde }, { nome: 'Faltam', cor: COR.cinza }]).replace(/<small>\d+ atr\.<\/small>/g, '') : '<p class="pn-vazio">As obrigações do mês são geradas no dia 1º.</p>'}</article>
        ${mini('Paralegal', BASE + 'paralegal/', PL.abertos, `${PL.atrasados} atrasado${PL.atrasados === 1 ? '' : 's'} · ${PL.etapas.map(e => `${esc(e.etapa)} ${e.n}`).join(' · ')}`, PL.abertos ? '' : 'Nenhum processo aberto.')}
        ${mini('Propostas', BASE + 'propostas/', PR.abertas, `${reais(PR.valor_aberto)} em aberto · ${PR.aceitas_mes} aceita${PR.aceitas_mes === 1 ? '' : 's'} e ${PR.assinadas_mes} assinada${PR.assinadas_mes === 1 ? '' : 's'} no mês`, PR.funil.length ? '' : 'Nenhuma proposta ainda.')}
        ${mini('Horas (Time Box)', BASE + 'tarefas/meu-dia/', horasTot.toLocaleString('pt-BR') + ' h', `previsto ${prevTot.toLocaleString('pt-BR')} h nos últimos 7 dias`, H.length ? '' : 'Ninguém registrou horas nos últimos 7 dias.')}
        ${mini('Certidões vencendo', BASE + 'regularidade/', CE.length, CE.map(c => `${esc(c.empresa)} ${esc(c.orgao)} ${dm(c.vence)}`).slice(0, 3).join(' · '), CE.length ? '' : 'Nenhuma certidão vencendo.')}
        <article class="pn-c" id="pn-noticias" data-p="contabil"><header><h2>Notícias · Contabilidade</h2><p>fiscal, DP, societário</p><a href="${BASE}noticias/">Ver todas</a></header><p class="pn-vazio">Carregando…</p></article>
        <article class="pn-c" id="pn-noticias-ev" data-p="eletromobilidade"><header><h2>Notícias · Eletromobilidade</h2><p>regulação, recarga, mercado</p><a href="${BASE}noticias/?p=ev">Ver todas</a></header><p class="pn-vazio">Carregando…</p></article>
        <nav class="pn-c pn-c--12 pn-atalhos" aria-label="Módulos"><span>Módulos</span>
          ${[['Notícias', 'noticias/'], ['Eletromobilidade', 'noticias/?p=ev'], ['Pedidos', 'pedidos/'], ['Envios', 'envios/'], ['Onboarding', 'onboarding/'], ['Reuniões', 'tarefas/reunioes/'], ['Meu dia', 'tarefas/meu-dia/'], ['Transferências', 'clientes/transferencias/'], ['Regularidade', 'regularidade/'], ['Paralegal', 'paralegal/'], ['Propostas', 'propostas/']]
            .map(([n, h]) => `<a class="ui-btn ui-btn--fan" href="${BASE}${h}">${n}</a>`).join('')}</nav>
      </section>`;

    colunas(document.getElementById('gf-sem'), {
      titulo: 'Tarefas concluídas por semana',
      dados: P.semanas.map(s => ({ rotulo: dm(s.semana), valores: [s.feitas],
        dica: `<b>Semana de ${dm(s.semana)}</b><span>${s.feitas} concluída${s.feitas === 1 ? '' : 's'} · ${s.criadas} criada${s.criadas === 1 ? '' : 's'}</span>` })),
      series: [{ nome: 'Concluídas', cor: COR.azul }], formato: v => String(Math.round(v)), destaque: P.semanas.length - 1, altura: 190
    });
    noticiasDoDia(document.getElementById('pn-noticias'));
    noticiasDoDia(document.getElementById('pn-noticias-ev'));
    main.querySelectorAll('[data-v]').forEach(b => b.addEventListener('click', () => { soMeu = b.dataset.v === 'meu'; desenha(); }));
  };
  main.className = 'pn';
  main.innerHTML = '<p class="pn-vazio">Carregando o painel…</p>';
  await desenha();
}

// Notícias do dia (pedido do Emmanuel, 12/12/2026), um bloco por painel: as 6 mais recentes, cada uma com o link da fonte
async function noticiasDoDia(el) {
  if (!el) return;
  const { data, error } = await banco.from('noticia').select('titulo,link,fonte,area,publicado_em').eq('painel', el.dataset.p).order('publicado_em', { ascending: false }).limit(6);
  const corpo = el.querySelector('.pn-vazio');
  if (error || !data?.length) { corpo.textContent = error ? 'Não deu pra carregar as notícias.' : 'As notícias aparecem aqui na próxima coleta.'; return; }
  const hora = d => new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', '');
  corpo.outerHTML = `<ul class="pn-lista">${data.map(n => `<li><span class="t"><b><a href="${esc(n.link)}" target="_blank" rel="noopener" style="color:inherit;text-decoration:none">${esc(n.titulo)}</a></b>
    <small>${esc(n.fonte)} · ${esc(n.area)} · ${hora(n.publicado_em)}</small></span><a class="ui-btn ui-btn--fan" href="${esc(n.link)}" target="_blank" rel="noopener">Ler</a></li>`).join('')}</ul>`;
}
