// Sistema Coleve · Painel do cliente (02/12/2026)
// Uma chamada (painel_cliente) traz tudo; a tela só desenha. Regras de acesso valem no banco.
import { banco } from './conexao.js?v=2';
import { colunas, legenda, barraPartes } from './graficos.js?v=4';
import { marcarMenu, nomeEmpresa, empresaAtiva, guardaEmpresa } from './moldura.js?v=21';
import { baixar, reais, TIPOS } from './documentos.js?v=4';
import { montarAjuda } from './ajuda-cliente.js?v=1';

const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MES_L = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const mesCurto = d => MES[+d.slice(5, 7) - 1];
const mesAno = d => MES[+d.slice(5, 7) - 1] + '/' + d.slice(2, 4);
const dm = d => d ? d.slice(8, 10) + '/' + d.slice(5, 7) : '';
const real0 = v => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const REGIME = { simples: 'Simples Nacional', presumido: 'Lucro Presumido', real: 'Lucro Real', mei: 'MEI' };
const COR = { prazo: '#2F9E66', atraso: '#E8A33D', falta: '#C5CAD3', azul: '#1A71FF' };
const BASE = new URL('./', import.meta.url).href;

export async function painelCliente(main, empresaId = null) {
  main.className = 'pn';
  main.innerHTML = '<p class="pn-vazio">Carregando o painel…</p>';
  empresaId = empresaId || empresaAtiva();
  let { data: P, error } = await banco.rpc('painel_cliente', { p_empresa: empresaId });
  if (empresaId && (error || !P)) { guardaEmpresa(null); ({ data: P, error } = await banco.rpc('painel_cliente', { p_empresa: null })); }
  if (error || !P) {
    main.innerHTML = `<div class="pn-cab"><div><small>Painel</small><h1>Sua empresa ainda está sendo cadastrada</h1>
      <p>Assim que a Coleve terminar o cadastro, os números aparecem aqui.</p></div></div>`;
    return;
  }
  const E = P.empresa, hoje = P.hoje;
  nomeEmpresa(E.nome);
  marcarMenu('documentos', P.documentos.novos);

  // ---------- números do topo ----------
  const av = P.a_vencer, env = P.envio, an = P.andamento, rg = P.regularidade || {};
  const prox = av.proxima;
  const kGuias = `<a class="pn-kpi" href="${BASE}documentos/cliente.html#recebidos">
      <small>Guias a vencer</small><strong>${reais(av.total)}</strong>
      <span>${av.guias ? `${av.guias} guia${av.guias > 1 ? 's' : ''} · próxima ${esc(nomeDoc(prox.nome))} em ${dm(prox.vencimento)}` : 'Nenhuma guia em aberto'}</span></a>`;
  const falt = env.total - env.recebidos;
  const stEnv = !env.total ? '' : !falt ? '<span class="pn-st pn-st--ok">tudo enviado</span>' : env.atrasados ? `<span class="pn-st pn-st--ruim">${env.atrasados} atrasado${env.atrasados > 1 ? 's' : ''}</span>` : '<span class="pn-st pn-st--neutro">em dia</span>';
  const kEnvio = `<a class="pn-kpi" href="${BASE}documentos/cliente.html#mandar">
      <small>Documentos de ${env.competencia ? MES_L[+env.competencia.slice(5, 7) - 1] : 'este mês'} ${stEnv}</small>
      <strong>${env.recebidos}<sub>de ${env.total} enviados</sub></strong>
      ${env.total ? barraPartes([{ valor: env.recebidos, cor: COR.prazo, nome: 'Enviados' }, { valor: falt, cor: COR.falta, nome: 'Faltam' }]) : ''}
      <span>${falt ? `Próximo prazo: ${dm(env.proximo_prazo)}` : 'Nada pendente com você'}</span></a>`;
  const stAnd = an.atrasados ? `<span class="pn-st pn-st--at">${an.atrasados} fora do prazo</span>` : '';
  const kAnd = `<a class="pn-kpi" href="${BASE}pedidos/cliente.html#andamento">
      <small>Com a Coleve agora ${stAnd}</small><strong>${an.abertos}<sub>entrega${an.abertos === 1 ? '' : 's'}</sub></strong>
      <span>${an.esperando_voce ? `${an.esperando_voce} esperando algo seu · ` : ''}${an.concluidos_30d} concluída${an.concluidos_30d === 1 ? '' : 's'} em 30 dias</span></a>`;
  let regTxt, regSt;
  if (!rg.orgaos || rg.sem_consulta === rg.orgaos) { regTxt = 'Primeira consulta'; regSt = '<span class="pn-st pn-st--neutro">em preparo</span>'; }
  else if (rg.irregulares) { regTxt = `${rg.irregulares} órgão${rg.irregulares > 1 ? 's' : ''} com pendência`; regSt = '<span class="pn-st pn-st--ruim">atenção</span>'; }
  else { regTxt = 'Em dia'; regSt = '<span class="pn-st pn-st--ok">regular</span>'; }
  const kReg = `<a class="pn-kpi" href="${BASE}regularidade/cliente.html">
      <small>Regularidade fiscal ${regSt}</small><strong>${regTxt}</strong>
      <span>${rg.orgaos ? `${rg.regulares || 0} de ${rg.orgaos} órgãos em dia · ${rg.certidoes_vigentes || 0} ${rg.certidoes_vigentes === 1 ? 'certidão válida' : 'certidões válidas'}` : 'A Coleve consulta os órgãos e publica aqui'}</span></a>`;

  // ---------- impostos ----------
  const imp = P.impostos || [];
  const tot12 = imp.reduce((a, m) => a + Number(m.valor), 0);
  const comValor = imp.filter(m => Number(m.valor) > 0);
  const media = comValor.length ? tot12 / comValor.length : 0;
  const ult = comValor.at(-1), pen = comValor.at(-2);
  const varia = ult && pen && Number(pen.valor) ? (Number(ult.valor) / Number(pen.valor) - 1) * 100 : null;

  // ---------- agenda ----------
  const ag = (P.agenda || []).filter(a => a.data >= hoje || a.atrasado).slice(0, 7);
  const corTipo = { guia: COR.azul, envio: COR.atraso, reuniao: '#7C5CDB' };
  const nomeTipo = { guia: 'Guia a pagar', envio: 'Você envia', reuniao: 'Reunião' };
  const agHtml = ag.length ? `<ul class="pn-lista">${ag.map(a => `<li>
      <span class="pn-data${a.atrasado ? ' pn-data--alerta' : ''}"><b>${a.data.slice(8, 10)}</b><small>${mesCurto(a.data)}</small></span>
      <span class="t"><b>${esc(a.tipo === 'guia' ? nomeDoc(a.titulo) : a.titulo)}</b><small><i class="pn-tipo" style="display:inline-block;background:${corTipo[a.tipo]};margin-right:5px;vertical-align:1px"></i>${nomeTipo[a.tipo]}${a.hora ? ' · ' + a.hora : ''}${a.atrasado ? ' · atrasado' : ''}</small></span>
      ${a.valor != null ? `<span class="v">${reais(a.valor)}</span>` : ''}</li>`).join('')}</ul>`
    : '<p class="pn-vazio">Nada marcado para as próximas semanas.</p>';

  // ---------- andamento ----------
  const anHtml = an.itens?.length ? `<ul class="pn-lista">${an.itens.map(i => `<li>
      <span class="t"><b>${esc(i.titulo)}</b><small>${i.prazo ? 'prazo ' + dm(i.prazo) : 'sem prazo'}${i.falta?.length ? ' · falta: ' + esc(i.falta.join(', ').toLowerCase()) : ''}</small></span>
      <span class="pn-st ${i.atrasado ? 'pn-st--at' : 'pn-st--neutro'}">${esc(i.atrasado ? 'fora do prazo' : (i.status || '').toLowerCase())}</span></li>`).join('')}</ul>`
    : '<p class="pn-vazio">Nada em andamento agora. <a href="' + BASE + 'pedidos/cliente.html#pedir">Fazer um pedido</a></p>';

  // ---------- envio (histórico) ----------
  const hist = env.historico || [];
  const enviadosTot = hist.reduce((a, h) => a + h.no_prazo + h.atrasado, 0);
  const noPrazoTot = hist.reduce((a, h) => a + h.no_prazo, 0);
  const pont = enviadosTot ? Math.round(noPrazoTot / enviadosTot * 100) : null;

  // ---------- documentos ----------
  const docs = P.documentos.ultimos || [];
  const docHtml = docs.length ? `<ul class="pn-lista">${docs.map(d => `<li><button type="button" class="pn-doc" data-id="${d.id}">
      <span class="t"><b>${esc(nomeDoc(d.nome))}</b><small>${[TIPOS[d.tipo] || 'Documento', d.competencia ? 'ref. ' + mesAno(d.competencia) : null, d.vencimento ? 'vence ' + dm(d.vencimento) : null].filter(Boolean).join(' · ')}</small></span>
      ${d.novo ? '<span class="pn-novo">novo</span>' : ''}${d.valor != null ? `<span class="v">${reais(d.valor)}</span>` : ''}</button></li>`).join('')}</ul>`
    : '<p class="pn-vazio">Quando a Coleve enviar uma guia ou documento, ele aparece aqui.</p>';

  // ---------- processos ----------
  const pr = P.processos || [];
  const prHtml = pr.length ? `<ul class="pn-lista">${pr.map(p => `<li><span class="t"><b>${esc(p.tipo)} · ${esc(p.numero || '')}</b>
      <small>Etapa atual: ${esc(p.etapa || '')}${p.aguardando_cliente ? ' · esperando você' : ''}</small>
      <span class="pn-etapas" aria-label="${p.feitas} de ${p.total} etapas">${Array.from({ length: p.total }, (_, k) => `<i class="${k < p.feitas ? 'f' : k === p.feitas ? 'a' : ''}"></i>`).join('')}</span></span>
      <span class="v">${p.feitas}/${p.total}</span></li>`).join('')}</ul>`
    : `<p class="pn-vazio">Nenhuma abertura ou alteração em andamento. <a href="${BASE}pedidos/cliente.html#pedir">Pedir uma alteração</a></p>`;

  const info = [E.cnpj, REGIME[E.regime] || E.regime, E.municipio && `${E.municipio}/${E.uf}`, E.plano && `Plano ${E.plano}`, E.desde && `Cliente desde ${mesAno(E.desde)}`].filter(Boolean);
  main.innerHTML = `
    <div class="pn-cab">
      <div><small>Painel · ${dm(hoje)}/${hoje.slice(0, 4)}</small><h1>${esc(E.nome)}</h1><p>${info.map(t => `<span>${esc(t)}</span>`).join('')}</p></div>
      <div class="pn-acoes">
        ${P.empresas.length > 1 ? `<select class="ui-in" id="pn-emp" aria-label="Empresa">${P.empresas.map(x => `<option value="${x.id}"${x.id === E.id ? ' selected' : ''}>${esc(x.nome)}</option>`).join('')}</select>` : ''}
        <a class="ui-btn" href="${BASE}documentos/cliente.html#mandar">Enviar documento</a>
        <a class="ui-btn ui-btn--pri" href="${BASE}pedidos/cliente.html#pedir">Fazer um pedido</a>
      </div>
    </div>
    <section class="pn-kpis" aria-label="Resumo">${kGuias}${kEnvio}${kAnd}${kReg}</section>
    <details class="pn-mais"><summary>Ver o painel completo</summary>
    <section class="pn-grade">
      <article class="pn-c pn-c--8">
        <header><h2>Impostos por mês</h2><p>guias enviadas pela Coleve, pela competência</p><a href="${BASE}documentos/cliente.html#recebidos">Ver guias</a></header>
        <div class="pn-resumo">
          <div><small>Últimos 12 meses</small><b>${reais(tot12)}</b></div>
          <div><small>Média por mês</small><b>${reais(media)}</b></div>
          ${varia != null ? `<div><small>${mesCurto(ult.mes)} contra ${mesCurto(pen.mes)}</small><b>${varia >= 0 ? '+' : ''}${varia.toFixed(1).replace('.', ',')}%</b></div>` : ''}
        </div>
        <div id="gf-imp"></div>
      </article>
      <article class="pn-c pn-c--4">
        <header><h2>Agenda</h2><p>próximas semanas</p></header>${agHtml}
      </article>
      <article class="pn-c">
        <header><h2>Envio de documentos</h2><p>o que você mandou nos últimos meses</p><a href="${BASE}documentos/cliente.html#mandar">Enviar</a></header>
        <div class="pn-resumo"><div><small>Enviados no prazo</small><b>${pont == null ? 'sem histórico' : pont + '%'}</b></div>
          <div><small>Este mês</small><b>${env.recebidos} de ${env.total}</b></div></div>
        ${legenda([{ nome: 'No prazo', cor: COR.prazo }, { nome: 'Com atraso', cor: COR.atraso }, { nome: 'Faltando', cor: COR.falta }])}
        <div id="gf-env"></div>
      </article>
      <article class="pn-c">
        <header><h2>Com a Coleve agora</h2><p>${an.abertos} em andamento</p><a href="${BASE}pedidos/cliente.html#andamento">Ver tudo</a></header>${anHtml}
      </article>
      <article class="pn-c">
        <header><h2>Últimos documentos</h2>${P.documentos.novos ? `<p>${P.documentos.novos} novo${P.documentos.novos > 1 ? 's' : ''}</p>` : ''}<a href="${BASE}documentos/cliente.html#recebidos">Ver todos</a></header>${docHtml}
      </article>
      <article class="pn-c">
        <header><h2>Abertura e alterações</h2><a href="${BASE}paralegal/cliente.html">Acompanhar</a></header>${prHtml}
      </article>
    </section></details>`;
  // 20/12 (Manu): a caixa de conversa vem primeiro; o painel completo fica a um clique
  montarAjuda(main.querySelector('.pn-cab'), BASE);
  const mais = main.querySelector('.pn-mais');
  if (sessionStorage.getItem('coleve_painel_aberto')) mais.open = true;
  mais.addEventListener('toggle', () => mais.open ? sessionStorage.setItem('coleve_painel_aberto', '1') : sessionStorage.removeItem('coleve_painel_aberto'));

  // 18/12 (Manu): checklist digital de imposto de renda e abertura de empresa, no topo quando tiver algo para mandar
  banco.rpc('checklist_do_cliente').then(({ data: ck }) => {
    if (!ck?.length) return;
    const sec = document.createElement('section');
    sec.className = 'pn-ck';
    sec.setAttribute('aria-label', 'Checklists');
    sec.innerHTML = ck.map(c => `<a class="pn-ck__i" href="${esc(c.url)}"><span><small>Checklist para você</small><b>${esc(c.titulo)}</b></span>
      <span class="pn-st ${c.faltam ? 'pn-st--at' : 'pn-st--ok'}">${c.faltam ? `falta${c.faltam > 1 ? 'm' : ''} ${c.faltam}` : 'tudo enviado'}</span><i aria-hidden="true">›</i></a>`).join('');
    main.querySelector('.pn-kpis')?.before(sec);
  });

  const ultimoIdx = imp.length - 1;
  colunas(document.getElementById('gf-imp'), {
    titulo: 'Impostos por mês, últimos 12 meses',
    dados: imp.map(m => ({ rotulo: mesCurto(m.mes), valores: [Number(m.valor)],
      dica: `<b>${MES_L[+m.mes.slice(5, 7) - 1]} de ${m.mes.slice(0, 4)}</b><span>${reais(m.valor)} em ${m.guias} guia${m.guias === 1 ? '' : 's'}</span>` })),
    series: [{ nome: 'Impostos', cor: COR.azul }],
    formato: v => v >= 1000 ? 'R$ ' + (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil' : 'R$ ' + Math.round(v),
    destaque: ultimoIdx, altura: 210
  });
  colunas(document.getElementById('gf-env'), {
    titulo: 'Envio de documentos por mês',
    dados: hist.map(h => ({ rotulo: mesCurto(h.mes), valores: [h.no_prazo, h.atrasado, h.faltando] })),
    series: [{ nome: 'No prazo', cor: COR.prazo }, { nome: 'Com atraso', cor: COR.atraso }, { nome: 'Faltando', cor: COR.falta }],
    formato: v => String(Math.round(v)), altura: 170
  });

  main.querySelectorAll('.pn-doc').forEach(b => b.addEventListener('click', async () => {
    const d = docs.find(x => x.id === b.dataset.id);
    const t = b.querySelector('.t small'), velho = t.textContent;
    t.textContent = 'baixando…';
    try { await baixar(d); b.querySelector('.pn-novo')?.remove(); t.textContent = velho; }
    catch { t.textContent = 'não deu pra baixar, tente de novo'; }
  }));
  document.getElementById('pn-emp')?.addEventListener('change', e => { guardaEmpresa(e.target.value); painelCliente(main, e.target.value); });
}

// "DAS 11-2026.pdf" -> "DAS 11-2026"
function nomeDoc(n) { return String(n || '').replace(/\.(pdf|png|jpe?g|xml|txt|zip)$/i, '').replace(/_/g, ' '); }
