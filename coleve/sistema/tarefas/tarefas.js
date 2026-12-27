// Sistema Coleve · Tarefas no molde do ClickUp (27/11/2026)
// Lateral com listas (áreas), vista Lista agrupada por status ou Quadro, subtarefas, descrição, prioridade, etiquetas.
import { banco, quemSou } from '../conexao.js?v=2';
import { anexar, baixar, TIPOS, reais } from '../documentos.js?v=4';

const eu = await quemSou().catch(() => null);
if (!eu?.pessoa?.ativo || eu.pessoa.tipo !== 'equipe') { location.replace('../../entrar/'); throw 0; }
const P = eu.pessoa;

// listas = áreas, na ordem em que a Coleve trabalha
const LISTAS = [
  ['fiscal', 'Fiscal', '#1A71FF'], ['contabil', 'Contábil', '#2F9E66'], ['dp', 'Departamento pessoal', '#E8A33D'],
  ['bpo', 'BPO financeiro', '#1E9AAE'], ['paralegal', 'Paralegal', '#7C5CDB'], ['atendimento', 'Atendimento', '#E5484D'],
  ['gestao', 'Gestão interna', '#4B5563'], ['comercial', 'Comercial', '#C2410C'], ['marketing', 'Marketing', '#D6409F'],
  ['tecnologia', 'Sistema', '#0E7490']
];
const AREA = Object.fromEntries(LISTAS.map(([k, n, c]) => [k, { n, c }]));
const STATUS = [['a_fazer', 'A fazer'], ['fazendo', 'Fazendo'], ['conferencia', 'Conferência'], ['pronto', 'Pronto'], ['enviado', 'Enviado']];
const NOME_ST = Object.fromEntries(STATUS);
const MISTA = ['todas', 'minhas', 'atrasadas', 'paradas'];   // visões que juntam áreas
const FECHADO = s => s === 'pronto' || s === 'enviado';
const PRIO = { 1: 'Urgente', 2: 'Alta', 3: 'Normal', 4: 'Baixa' };

const $ = id => document.getElementById(id);
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const dataBR = d => d ? d.split('-').reverse().join('/') : '';
const curta = d => { if (!d) return ''; const [a, m, dd] = d.split('-'); const ano = new Date().getFullYear() == a ? '' : '/' + a.slice(2); return `${dd}/${m}${ano}`; };
const iniciais = n => (n || '?').split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase();
const hojeISO = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const hora = d => new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
let avisoT; const avisa = t => { $('aviso').textContent = t; clearTimeout(avisoT); avisoT = setTimeout(() => { $('aviso').textContent = ''; }, 3500); };
const avisaFixo = t => { $('aviso').textContent = t; clearTimeout(avisoT); avisoT = setTimeout(() => { $('aviso').textContent = ''; }, 12000); };   // mensagem longa (resultado do envio)
const ICO_FLAG = '<svg viewBox="0 0 16 16"><path d="M3.5 14V2.5M3.5 3h8.5l-2 3 2 3H3.5" fill="currentColor" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>';
const ICO_SETA = '<svg viewBox="0 0 10 10"><path d="M3 1.5L7 5l-4 3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ICO_SUB = '<svg viewBox="0 0 12 12"><path d="M3 2v4.5a1.5 1.5 0 0 0 1.5 1.5H9M7 6l2 2-2 2" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// barra de cima
$('nome').textContent = P.nome;
$('avatar').textContent = iniciais(P.nome);
$('papel').textContent = P.papel === 'admin' ? 'Acesso total' : (AREA[P.area]?.n || 'Equipe');
$('sair').onclick = async () => { await banco.auth.signOut(); location.replace('../../entrar/'); };

// gerar guias do mês: admin e gestor
if (['admin', 'gestor'].includes(P.papel)) {
  const d = new Date(); d.setMonth(d.getMonth() - 1);
  $('gerar-mes').value = d.toISOString().slice(0, 7);
  $('gerar').hidden = false;
  $('gerar-btn').onclick = async () => {
    const comp = $('gerar-mes').value + '-01';
    const [t, p] = await Promise.all([banco.rpc('gerar_tarefas_mes', { p_competencia: comp }), banco.rpc('gerar_pendencias_mes', { p_competencia: comp })]);
    if (t.error || p.error) return avisa('Não deu para gerar: ' + (t.error || p.error).message);
    avisa(`${t.data} tarefa(s) e ${p.data} pendência(s) novas. O que já existia não duplicou.`);
    carrega();
  };
}

// equipe e clientes
let equipe = [], emps = [], tarefas = [], acompanha = new Map(), travas = new Map();   // travas = por que a tarefa está parada (0130)
const nomeDe = id => equipe.find(p => p.id === id)?.nome || '';
const [{ data: pes }, { data: es }] = await Promise.all([
  banco.from('pessoa').select('id,nome,acompanha_tudo').eq('tipo', 'equipe').eq('ativo', true).order('nome'),
  banco.from('empresa').select('id,razao_social,nome_fantasia').eq('ativo', true).order('razao_social')
]);
equipe = pes || []; emps = es || [];
const optsPessoas = equipe.map(p => `<option value="${p.id}">${esc(p.nome)}</option>`).join('');
const optsEmps = emps.map(e => `<option value="${e.id}">${esc(e.nome_fantasia || e.razao_social)}</option>`).join('');
const optsListas = LISTAS.map(([k, n]) => `<option value="${k}">${n}</option>`).join('');
['f-resp', 'n-resp', 'd-resp', 'd-trava-p'].forEach(id => $(id).insertAdjacentHTML('beforeend', optsPessoas));
['f-emp', 'n-emp'].forEach(id => $(id).insertAdjacentHTML('beforeend', optsEmps));
$('n-area').innerHTML = optsListas; $('d-area').innerHTML = optsListas;
$('d-status').innerHTML = STATUS.map(([k, n]) => `<option value="${k}">${n}</option>`).join('');

// envolvidos: responsável, quem acompanha o card e quem acompanha tudo
const envolvidos = t => {
  const ids = [t.responsavel_id, ...(acompanha.get(t.id) || []), ...equipe.filter(p => p.acompanha_tudo).map(p => p.id)];
  if (t.demanda) ids.push(t.demanda.pedido_por);
  return [...new Set(ids.filter(Boolean))];
};

// ===== estado da tela (lista escolhida, vista, grupos fechados, subtarefas abertas) =====
const guarda = (k, v) => { try { localStorage.setItem('coleve_tf_' + k, JSON.stringify(v)); } catch {} };
const lembra = (k, d) => { try { return JSON.parse(localStorage.getItem('coleve_tf_' + k)) ?? d; } catch { return d; } };
const empDaFicha = new URLSearchParams(location.search).get('emp');
let lista = empDaFicha ? 'todas' : lembra('lista', ['tecnologia', 'marketing'].includes(P.area) ? 'minhas' : (P.area && AREA[P.area] ? P.area : 'todas'));
let vista = lembra('vista', 'lista');
const { desenhaTempo } = await import('./linha-tempo.js?v=1');
const fechados = new Set(lembra('fechados', ['pronto', 'enviado']));
const abertas = new Set();
if (empDaFicha) $('f-emp').value = empDaFicha;

// pedido de marketing vira card que anda sozinho com o fluxo do Marketing
const ST_DEMANDA = { pedido: 'a_fazer', ajuste: 'a_fazer', produzindo: 'fazendo', aprovacao: 'conferencia', aprovado: 'pronto', publicado: 'enviado' };
const FORMATO = { feed: 'Post', carrossel: 'Carrossel', story: 'Story', reels: 'Reels', outro: 'Peça' };
const comoCard = d => ({
  id: 'd:' + d.id, demanda: d, titulo: d.titulo, area: 'marketing', status: ST_DEMANDA[d.status] || 'a_fazer',
  empresa_nome: FORMATO[d.formato] + ' · pedido por ' + (d.pedido_por_nome || '').split(' ')[0],
  prazo: d.data_prevista, responsavel_id: d.responsavel_id, prioridade: d.status === 'ajuste' ? 1 : null, etiquetas: [],
  ajuste: d.status === 'ajuste', sub_total: 0, sub_feitas: 0,
  atrasada: !!d.data_prevista && d.data_prevista < hojeISO() && !['aprovado', 'publicado'].includes(d.status)
});

async function carrega() {
  const { data, error } = await banco.from('v_tarefa').select('*').neq('status', 'cancelado')
    .order('prazo', { ascending: true, nullsFirst: false }).order('criado_em').limit(1000);
  if (error) return avisa('Não deu para carregar as tarefas.');
  const [{ data: ds }, { data: ac }, { data: tv }] = await Promise.all([
    banco.from('v_demanda').select('id,titulo,formato,status,data_prevista,responsavel_id,pedido_por,pedido_por_nome').neq('status', 'cancelado'),
    banco.from('tarefa_acompanha').select('tarefa_id,pessoa_id'),
    banco.from('tarefa_trava').select('tarefa_id,motivo,pessoa_id,texto,desde,por')
  ]);
  travas = new Map((tv || []).map(x => [x.tarefa_id, x]));
  acompanha = new Map(); (ac || []).forEach(a => { if (!acompanha.has(a.tarefa_id)) acompanha.set(a.tarefa_id, new Set()); acompanha.get(a.tarefa_id).add(a.pessoa_id); });
  tarefas = [...data, ...(ds || []).map(comoCard)];
  desenhaLado(); desenha();
  if (aberta) { const t = tarefas.find(x => x.id === aberta.id); if (t) { aberta = t; if (!$('d-subs').contains(document.activeElement)) desenhaSubs(); if (!$('d-trava').contains(document.activeElement)) desenhaTrava(); } }
}

// ===== lateral =====
// 13/12 Emmanuel: as rotinas fixas do mês (guias e obrigações do fiscal e contábil geradas pelo calendário) ficam em Rotinas fiscais, fora das listas de tarefas avulsas
const FIXA = t => t.origem === 'calendario' && ['fiscal', 'contabil'].includes(t.area);
const parada = t => travas.has(t.id) && !FECHADO(t.status);
const naLista = (t, l) => l === 'paradas' ? parada(t) && !t.empresa_teste : !FIXA(t) && (l === 'todas' ? true : l === 'minhas' ? (t.responsavel_id === P.id || (acompanha.get(t.id)?.has(P.id))) : l === 'atrasadas' ? t.atrasada && !t.empresa_teste : t.area === l);
const abertasDe = l => tarefas.filter(t => (!t.pai_id || l === 'paradas') && !t.empresa_teste && !FECHADO(t.status) && naLista(t, l)).length;   // só principal, igual ao Painel (subtarefa aparece dentro do pai)
const ICO_V = {
  todas: '<svg viewBox="0 0 16 16"><rect x="2.5" y="2.5" width="4.5" height="4.5" rx="1" fill="none" stroke="currentColor" stroke-width="1.4"/><rect x="9" y="2.5" width="4.5" height="4.5" rx="1" fill="none" stroke="currentColor" stroke-width="1.4"/><rect x="2.5" y="9" width="4.5" height="4.5" rx="1" fill="none" stroke="currentColor" stroke-width="1.4"/><rect x="9" y="9" width="4.5" height="4.5" rx="1" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>',
  minhas: '<svg viewBox="0 0 16 16"><circle cx="8" cy="5.5" r="2.8" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M2.8 13.5c.8-2.6 2.8-4 5.2-4s4.4 1.4 5.2 4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
  paradas: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M6.5 6v4M9.5 6v4" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
  atrasadas: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M8 5v3.2l2 1.3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>'
};
function desenhaLado() {
  const it = (k, nome, ico) => `<li><button type="button" data-l="${k}" class="${lista === k ? 'is-on' : ''}">${ico}<span>${nome}</span><b>${abertasDe(k) || ''}</b></button></li>`;
  const fixas = tarefas.filter(t => FIXA(t) && !t.empresa_teste && !FECHADO(t.status)).length;
  $('visoes').innerHTML = it('minhas', 'Minhas tarefas', ICO_V.minhas) + it('todas', 'Todas', ICO_V.todas) + it('atrasadas', 'Atrasadas', ICO_V.atrasadas) + it('paradas', 'Paradas', ICO_V.paradas)
    + `<li><a href="fiscal/" class="tf-rotinas"><svg viewBox="0 0 16 16"><rect x="2.5" y="3" width="11" height="10.5" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M2.5 6.5h11M5.5 1.8v2.4M10.5 1.8v2.4M5 9.5h2M9 9.5h2M5 11.8h2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg><span>Rotinas fiscais</span><b>${fixas || ''}</b></a></li>`;
  $('listas').innerHTML = LISTAS.map(([k, n, c]) => it(k, n, `<span class="ui-ponto" style="--cor:${c}"></span>`)).join('');
  $('lista-cel').innerHTML = [['minhas', 'Minhas tarefas'], ['todas', 'Todas'], ['atrasadas', 'Atrasadas'], ['paradas', 'Paradas'], ...LISTAS].map(([k, n]) => `<option value="${k}">${n} (${abertasDe(k)})</option>`).join('');
  $('lista-cel').value = lista;
}
const trocaLista = l => { lista = l; guarda('lista', l); desenhaLado(); desenha(); };
document.querySelector('.tf-lado').addEventListener('click', e => { const b = e.target.closest('button[data-l]'); if (b) trocaLista(b.dataset.l); });
$('lista-cel').onchange = () => trocaLista($('lista-cel').value);

// ===== filtros =====
function filtradas() {
  const b = $('f-busca').value.trim().toLowerCase(), r = $('f-resp').value, e = $('f-emp').value, pr = $('f-pr').value,
    at = $('f-atraso').checked;
  return tarefas.filter(t =>
    naLista(t, lista) &&
    (!b || (t.titulo + ' ' + (t.empresa_nome || '') + ' ' + (t.descricao || '') + ' ' + (t.etiquetas || []).join(' ')).toLowerCase().includes(b)) &&
    (!r || (r === '-' ? !t.responsavel_id : t.responsavel_id === r)) &&
    (!e || (e === 'interno' ? !t.empresa_id && !t.demanda : t.empresa_id === e)) &&
    (!pr || String(t.prioridade) === pr) &&
    (!at || t.atrasada));
}

// pedaços de linha
function prazoHTML(t) {
  if (!t.prazo) return '<span class="tf-vazio-c">·</span>';
  const hoje = hojeISO();
  const cls = t.atrasada ? ' tf-prazo--atraso' : t.prazo === hoje ? ' tf-prazo--hoje' : '';
  return `<span class="tf-prazo${cls}" title="${dataBR(t.prazo)}">${t.prazo === hoje ? 'Hoje' : curta(t.prazo)}</span>`;
}
const prioHTML = t => t.prioridade ? `<span class="tf-pr" data-pr="${t.prioridade}">${ICO_FLAG}${PRIO[t.prioridade]}</span>` : '<span class="tf-vazio-c">·</span>';
function rostos(t, max = 3) {
  const ids = [...new Set([t.responsavel_id, ...(acompanha.get(t.id) || [])].filter(Boolean))].slice(0, max);
  if (!ids.length) return '<span class="ui-mini ui-mini--vazio" title="Sem responsável">+</span>';
  return ids.map(id => `<span class="ui-mini${id === t.responsavel_id ? '' : ' mini--seg'}" title="${esc(nomeDe(id))}${id === t.responsavel_id ? ' · responsável' : ' · acompanha'}">${iniciais(nomeDe(id))}</span>`).join('');
}
const TRAVA = { pessoa: 'Falta alguém', bug: 'Bug', espera: 'Esperando' };
const travaHTML = t => { if (!parada(t)) return ''; const x = travas.get(t.id), quem = x.pessoa_id && nomeDe(x.pessoa_id).split(' ')[0];
  return `<span class="tf-tag tf-tag--trava" data-m="${x.motivo}" title="${esc(x.texto || '')}">${x.motivo === 'pessoa' && quem ? 'Falta ' + esc(quem) : TRAVA[x.motivo]}</span>`; };
const tagsHTML = t => [
  travaHTML(t),
  ...(t.etiquetas || []).slice(0, 2).map(g => `<span class="tf-tag">${esc(g)}</span>`),
  t.ajuste ? '<span class="tf-tag tf-tag--mk">ajuste pedido</span>' : '',
  t.demanda && t.status === 'conferencia' ? '<span class="tf-tag tf-tag--mk">esperando aprovação</span>' : '',
  t.empresa_teste ? '<span class="tf-tag tf-tag--teste">teste</span>' : ''
].join('');
const subHTML = t => t.sub_total ? `<span class="tf-contador" title="Subtarefas">${ICO_SUB}${t.sub_feitas}/${t.sub_total}</span>` : '';
const empHTML = t => t.empresa_id || t.demanda ? esc(t.empresa_nome) : '<span class="tf-vazio-c">·</span>';

// ===== vista lista =====
function linha(t, sub = false) {
  const filhos = tarefas.filter(x => x.pai_id === t.id);
  const temFilhos = !sub && filhos.length;
  const aberto = abertas.has(t.id);
  const mostraLista = MISTA.includes(lista);
  let h = `<tr class="tf-lin${sub ? ' is-sub' : ''}${FECHADO(t.status) ? ' is-feita' : ''}" data-id="${t.id}" data-st="${t.status}" tabindex="0">
    <td class="c-nome"><div class="tf-nome">
      ${sub ? '' : `<button type="button" class="tf-sub-ico${temFilhos ? (aberto ? ' is-aberto' : '') : ' tf-sub-ico--vazio'}" data-abre="${t.id}" aria-label="Mostrar subtarefas" ${temFilhos ? '' : 'tabindex="-1"'}>${ICO_SETA}</button>`}
      <span class="tf-bol" title="${NOME_ST[t.status]}"></span>
      <span class="tf-nome__t">${esc(t.titulo)}</span>${subHTML(t)}${tagsHTML(t)}
    </div></td>
    ${mostraLista ? `<td class="c-lista"><span class="tf-emp"><span class="ui-ponto" style="color:${AREA[t.area]?.c};display:inline-block;margin-right:6px"></span>${AREA[t.area]?.n || ''}</span></td>` : ''}
    <td class="c-resp"><div class="tf-resp">${rostos(t)}</div></td>
    <td class="c-prazo">${prazoHTML(t)}</td>
    <td class="c-pr">${prioHTML(t)}</td>
    <td class="c-emp"><span class="tf-emp">${empHTML(t)}</span></td>
  </tr>`;
  if (temFilhos && aberto) h += filhos.map(f => linha(f, true)).join('');
  return h;
}
function desenhaLista(ts) {
  const mostraLista = MISTA.includes(lista);
  const ids = new Set(ts.map(t => t.id));
  // subtarefa aparece dentro do pai; sozinha só se o pai não estiver na tela
  const topo = ts.filter(t => !t.pai_id || !ids.has(t.pai_id));
  const fe = $('f-fechadas').checked;
  const grupos = STATUS.filter(([st]) => !FECHADO(st) || fe || topo.some(t => t.status === st));
  const html = grupos.map(([st, nome]) => {
    const cs = topo.filter(t => t.status === st);
    if (!cs.length && FECHADO(st)) return '';
    const fechado = fechados.has(st);
    return `<section class="tf-grupo${fechado ? ' is-fechado' : ''}" data-st="${st}">
      <button type="button" class="tf-grupo__cab" data-grupo="${st}" aria-expanded="${!fechado}"><svg class="tf-seta" viewBox="0 0 12 12"><path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg><span class="tf-st">${nome}</span><small>${cs.length}</small></button>
      <table class="tf-tab"><colgroup><col class="c-nome">${mostraLista ? '<col class="c-lista">' : ''}<col class="c-resp"><col class="c-prazo"><col class="c-pr"><col class="c-emp"></colgroup>
        <thead><tr><th>Nome</th>${mostraLista ? '<th>Lista</th>' : ''}<th>Responsável</th><th>Prazo</th><th>Prioridade</th><th>Cliente</th></tr></thead>
        <tbody>${cs.map(t => linha(t)).join('')}
        ${st === 'a_fazer' ? `<tr class="tf-add-lin"><td colspan="${mostraLista ? 6 : 5}" data-nova>+ Nova tarefa</td></tr>` : ''}</tbody>
      </table></section>`;
  }).join('');
  $('corpo').innerHTML = html || '<p class="tf-nada">Nenhuma tarefa aqui.</p>';
}

// ===== vista quadro =====
function desenhaQuadro(ts) {
  $('corpo').innerHTML = `<div class="tf-quadro">${STATUS.map(([st, nome]) => {
    const cs = ts.filter(t => t.status === st && (!t.pai_id || lista === 'paradas'));
    return `<div class="tf-col" data-status="${st}" data-st="${st}">
      <div class="tf-col__cab"><span class="tf-st">${nome}</span><small>${cs.length}</small></div>
      ${cs.map(t => `<article class="tf-card${t.atrasada ? ' tf-card--atraso' : ''}" draggable="true" data-id="${t.id}" tabindex="0">
        <p class="tf-card__t">${esc(t.titulo)}</p>
        <p class="tf-card__emp">${MISTA.includes(lista) ? (AREA[t.area]?.n || '') + ' · ' : ''}${t.empresa_id || t.demanda ? esc(t.empresa_nome) : 'Interno · Coleve'}</p>
        <div class="tf-card__meta">${tagsHTML(t)}${subHTML(t)}</div>
        <div class="tf-card__pe">${prazoHTML(t)}${t.prioridade ? prioHTML(t) : ''}<div class="tf-resp">${rostos(t)}</div></div>
      </article>`).join('')}
    </div>`;
  }).join('')}</div>`;
}

function desenha() {
  const nome = lista === 'todas' ? 'Todas as tarefas' : lista === 'minhas' ? 'Minhas tarefas' : lista === 'atrasadas' ? 'Atrasadas' : lista === 'paradas' ? 'Paradas' : AREA[lista].n;
  $('t-nome').textContent = nome;
  $('t-ponto').style.setProperty('--cor', AREA[lista]?.c || '#8A919C');
  $('t-ponto').hidden = !AREA[lista];
  document.querySelectorAll('.tf-vistas button').forEach(b => b.classList.toggle('is-on', b.dataset.v === vista));
  const ts = filtradas();
  const abertasN = ts.filter(t => (!t.pai_id || lista === 'paradas') && !t.empresa_teste && !FECHADO(t.status)).length;
  $('total').textContent = `${abertasN} em aberto`;
  vista === 'quadro' ? desenhaQuadro(ts) : vista === 'tempo' ? desenhaTempo($('corpo'), ts, { eu: P.id, nomeDe, esc, hoje: hojeISO(), nomeSt: NOME_ST }) : desenhaLista(ts);
}
['f-busca', 'f-resp', 'f-emp', 'f-pr', 'f-atraso', 'f-fechadas'].forEach(id => $(id).addEventListener('input', () => {
  if (id === 'f-fechadas') { ['pronto', 'enviado'].forEach(s => $('f-fechadas').checked ? fechados.delete(s) : fechados.add(s)); guarda('fechados', [...fechados]); }
  desenha();
}));
document.querySelector('.tf-vistas').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; vista = b.dataset.v; guarda('vista', vista); desenha(); });

// cliques no corpo: grupo, seta de subtarefa, linha, nova
$('corpo').addEventListener('click', e => {
  const g = e.target.closest('[data-grupo]');
  if (g) { const st = g.dataset.grupo; fechados.has(st) ? fechados.delete(st) : fechados.add(st); guarda('fechados', [...fechados]); desenha(); return; }
  const s = e.target.closest('[data-abre]');
  if (s) { const id = s.dataset.abre; abertas.has(id) ? abertas.delete(id) : abertas.add(id); desenha(); return; }
  if (e.target.closest('[data-nova]')) { novaTarefa(); return; }
  const l = e.target.closest('.tf-lin,.tf-card'); if (l) abre(l.dataset.id);
});
$('corpo').addEventListener('keydown', e => { if (e.key === 'Enter') { const l = e.target.closest('.tf-lin,.tf-card'); if (l) abre(l.dataset.id); } });

// arrastar no quadro
let arrastando = null;
$('corpo').addEventListener('dragstart', e => { const c = e.target.closest('.tf-card'); if (c) { arrastando = c.dataset.id; c.classList.add('voando'); } });
$('corpo').addEventListener('dragend', e => { e.target.closest('.tf-card')?.classList.remove('voando'); document.querySelectorAll('.tf-col.alvo').forEach(c => c.classList.remove('alvo')); });
$('corpo').addEventListener('dragover', e => { const col = e.target.closest('.tf-col'); if (col) { e.preventDefault(); document.querySelectorAll('.tf-col.alvo').forEach(c => c !== col && c.classList.remove('alvo')); col.classList.add('alvo'); } });
$('corpo').addEventListener('drop', async e => {
  const col = e.target.closest('.tf-col'); if (!col || !arrastando) return;
  e.preventDefault(); col.classList.remove('alvo');
  await mudaStatus(arrastando, col.dataset.status); arrastando = null;
});

async function mudaStatus(id, status) {
  const t = tarefas.find(x => x.id === id); if (!t || t.status === status) return;
  if (t.demanda) {
    if (status === 'fazendo' && t.status === 'a_fazer') { t.status = 'fazendo'; desenha(); await banco.from('demanda').update({ status: 'produzindo' }).eq('id', t.demanda.id); }
    else avisa('Pedido de marketing anda pelo Marketing: envie a arte e a aprovação por lá.');
    return;
  }
  const antes = t.status; t.status = status; desenha();
  const { error } = await banco.from('tarefa').update({ status }).eq('id', id);
  if (error) { t.status = antes; desenha(); avisa('Não deu para mudar o status.'); }
  else if (FECHADO(status) && travas.delete(id)) { desenhaLado(); desenha(); }   // concluiu: o banco também tira a trava
}

// ===== detalhe =====
let aberta = null;
document.querySelectorAll('[data-fecha]').forEach(x => x.addEventListener('click', fecha));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('gaveta').hidden && !document.querySelector('dialog[open]')) fecha(); });
const VOLTA = new URLSearchParams(location.search).get('volta') === 'organizar';   // veio de Organizar as minhas: fechar devolve para lá
function fecha() { if (VOLTA) { location.href = 'organizar/'; return; } $('gaveta').hidden = true; aberta = null; history.replaceState(null, '', location.pathname + location.search); carrega(); }

async function abre(id) {
  const t = tarefas.find(x => x.id === id); if (!t) return;
  if (t.demanda) { location.href = '../marketing/#' + t.demanda.id; return; }
  aberta = t;
  history.replaceState(null, '', '#' + t.id);
  const a = AREA[t.area] || { n: t.area, c: '#8A919C' };
  $('d-onde').innerHTML = `<span class="ui-ponto" style="--cor:${a.c}"></span>${a.n}${t.clickup_id ? ' · veio do ClickUp' : ''}`;
  const pai = t.pai_id && tarefas.find(x => x.id === t.pai_id);
  $('d-pai').hidden = !pai; if (pai) $('d-pai').textContent = '↑ ' + pai.titulo.slice(0, 40);
  $('d-titulo').textContent = t.titulo;
  $('d-status').value = t.status; $('d-status').closest('dd').dataset.st = t.status; $('d-status').dataset.st = t.status;
  $('d-resp').value = t.responsavel_id || '';
  $('d-prazo').value = t.prazo || '';
  $('d-pr').value = t.prioridade || '';
  $('d-area').value = t.area;
  $('d-empresa').textContent = t.empresa_id ? t.empresa_nome : 'Interno · Coleve';
  $('d-comp-l').hidden = !t.competencia; $('d-comp').textContent = t.competencia ? dataBR(t.competencia).slice(3) : '';
  $('d-tags').value = (t.etiquetas || []).join(', ');
  $('d-visivel-l').hidden = !t.empresa_id; $('d-visivel').checked = t.visivel_cliente;
  $('d-desc').value = t.descricao || '';
  desenhaTrava(); desenhaSubs(); desenhaEnvolvidos(t);
  $('d-ativ').innerHTML = ''; $('d-hist').innerHTML = ''; $('d-hist-n').textContent = '';
  $('d-docs').hidden = !t.empresa_id; $('d-doc-lista').innerHTML = ''; $('d-entregar').hidden = true;
  $('gaveta').hidden = false;
  ['.tf-gav__miolo', '.tf-gav__esq', '.tf-gav__dir'].forEach(c => { $('gaveta').querySelector(c).scrollTop = 0; });
  carregaAtividade(id);
  if (t.empresa_id) carregaDocs(id);
}
$('d-pai').onclick = () => { if (aberta?.pai_id) abre(aberta.pai_id); };

const salva = async (campos, msg = 'Salvo.') => {
  if (!aberta) return;
  const { error } = await banco.from('tarefa').update(campos).eq('id', aberta.id);
  if (error) return avisa('Não deu para salvar.');
  Object.assign(aberta, campos); avisa(msg); desenha();
};
$('d-titulo').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('d-titulo').blur(); } });
$('d-titulo').addEventListener('blur', () => { const v = $('d-titulo').textContent.trim(); if (aberta && v && v !== aberta.titulo) salva({ titulo: v }); else if (aberta) $('d-titulo').textContent = aberta.titulo; });
$('d-status').onchange = async () => { const st = $('d-status').value; $('d-status').dataset.st = st; await mudaStatus(aberta.id, st); desenhaTrava(); carregaAtividade(aberta.id); };
$('d-resp').onchange = async () => { await salva({ responsavel_id: $('d-resp').value || null }); desenhaEnvolvidos(aberta); };
$('d-prazo').onchange = () => salva({ prazo: $('d-prazo').value || null });
$('d-pr').onchange = () => salva({ prioridade: $('d-pr').value ? +$('d-pr').value : null });
$('d-area').onchange = () => salva({ area: $('d-area').value }, 'Movida para ' + AREA[$('d-area').value].n + '.');
$('d-visivel').onchange = () => salva({ visivel_cliente: $('d-visivel').checked });
$('d-tags').onchange = () => salva({ etiquetas: [...new Set($('d-tags').value.split(',').map(s => s.trim().toLowerCase()).filter(Boolean))] });
$('d-desc').addEventListener('blur', () => { const v = $('d-desc').value.trim() || null; if (aberta && v !== (aberta.descricao || null)) salva({ descricao: v }, 'Descrição salva.'); });

// o que falta para andar (Manu 27/12: "se falta alguém fazer, se está até algum bug, se está esperando alguma coisa")
const DICA = { pessoa: 'O que essa pessoa precisa fazer (opcional)', bug: 'O que está acontecendo no sistema', espera: 'O que ou quem está sendo esperado' };
function desenhaTrava(motivo) {
  if (!aberta) return;
  const x = travas.get(aberta.id), m = motivo ?? (x?.motivo || '');
  $('d-trava').hidden = FECHADO(aberta.status);
  $('d-trava').dataset.m = m;
  document.querySelectorAll('#d-trava-op button').forEach(b => { const on = b.dataset.m === m; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); });
  $('d-trava-f').hidden = !m; $('d-trava-p').hidden = m !== 'pessoa';
  $('d-trava-t').placeholder = DICA[m] || '';
  $('d-trava-p').value = x?.pessoa_id || ''; $('d-trava-t').value = x && x.motivo === m ? x.texto || '' : '';
  $('d-trava-d').hidden = !x || x.motivo !== m;
  if (x) $('d-trava-d').textContent = `Parada desde ${hora(x.desde)}${x.por ? ', marcada por ' + (nomeDe(x.por).split(' ')[0] || 'alguém da equipe') : ''}.`;
}
$('d-trava-op').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b || !aberta) return;
  if (b.dataset.m) { desenhaTrava(b.dataset.m); (b.dataset.m === 'pessoa' ? $('d-trava-p') : $('d-trava-t')).focus(); return; }
  const id = aberta.id;
  if (travas.has(id)) {
    const { error } = await banco.from('tarefa_trava').delete().eq('tarefa_id', id);
    if (error) return avisa('Não deu para salvar.');
    travas.delete(id); avisa('Voltou a andar.'); desenhaLado(); desenha(); carregaAtividade(id);
  }
  desenhaTrava();
});
$('d-trava-f').onsubmit = async e => {
  e.preventDefault(); if (!aberta) return;
  const id = aberta.id, motivo = $('d-trava').dataset.m, pessoa_id = motivo === 'pessoa' ? $('d-trava-p').value || null : null, texto = $('d-trava-t').value.trim() || null;
  if (motivo === 'pessoa' && !pessoa_id) { avisa('Escolha quem precisa fazer.'); return $('d-trava-p').focus(); }
  if (motivo !== 'pessoa' && !texto) { avisa('Escreva o que está travando.'); return $('d-trava-t').focus(); }
  const { data, error } = await banco.from('tarefa_trava').upsert({ tarefa_id: id, motivo, pessoa_id, texto }).select('tarefa_id,motivo,pessoa_id,texto,desde,por').single();
  if (error) return avisa('Não deu para salvar.');
  travas.set(id, data);
  if (pessoa_id) { if (!acompanha.has(id)) acompanha.set(id, new Set()); acompanha.get(id).add(pessoa_id); }
  avisa(pessoa_id && pessoa_id !== P.id ? 'Salvo. ' + nomeDe(pessoa_id).split(' ')[0] + ' passa a acompanhar esta tarefa.' : 'Salvo.');
  if (aberta?.id === id) { desenhaTrava(); desenhaEnvolvidos(aberta); carregaAtividade(id); }
  desenhaLado(); desenha();
};

// subtarefas
function desenhaSubs() {
  if (!aberta) return;
  const subs = tarefas.filter(x => x.pai_id === aberta.id);
  const feitas = subs.filter(s => FECHADO(s.status)).length;
  $('d-sub-conta').textContent = subs.length ? `${feitas} de ${subs.length}` : '';
  $('d-subs').innerHTML = subs.map(s => `<li class="${FECHADO(s.status) ? 'is-feita' : ''}" data-id="${s.id}" data-st="${s.status}">
    <input type="checkbox" ${FECHADO(s.status) ? 'checked' : ''} aria-label="Concluir">
    <button type="button" class="tf-subs__t">${esc(s.titulo)}</button>${travaHTML(s)}
    <select class="ui-in tf-subs__r" aria-label="Responsável: ${esc(s.titulo)}"><option value="">Ninguém</option>${equipe.map(p => `<option value="${p.id}"${p.id === s.responsavel_id ? ' selected' : ''}>${esc(p.nome.split(' ')[0])}</option>`).join('')}</select>
    <input class="ui-in tf-subs__p${s.atrasada ? ' is-atraso' : ''}" type="date" value="${s.prazo || ''}" aria-label="Prazo: ${esc(s.titulo)}"></li>`).join('');
}
$('d-subs').addEventListener('change', async e => {
  const li = e.target.closest('li'); if (!li) return;
  if (e.target.type === 'checkbox') { await mudaStatus(li.dataset.id, e.target.checked ? 'pronto' : 'a_fazer'); return desenhaSubs(); }
  const s = tarefas.find(x => x.id === li.dataset.id); if (!s) return;
  const campos = e.target.matches('.tf-subs__r') ? { responsavel_id: e.target.value || null } : { prazo: e.target.value || null };
  const { error } = await banco.from('tarefa').update(campos).eq('id', s.id);
  if (error) { avisa('Não deu para salvar.'); return desenhaSubs(); }
  Object.assign(s, campos); if ('prazo' in campos) s.atrasada = !!s.prazo && s.prazo < hojeISO() && !FECHADO(s.status);
  avisa('Salvo.'); desenhaSubs(); desenha();
});
$('d-subs').addEventListener('click', e => { const b = e.target.closest('.tf-subs__t'); if (b) abre(b.closest('li').dataset.id); });
$('d-sub-nova').onsubmit = async e => {
  e.preventDefault();
  const titulo = $('d-sub-titulo').value.trim(); if (!titulo || !aberta) return;
  const { data, error } = await banco.from('tarefa').insert({
    titulo, origem: 'equipe', area: aberta.area, pai_id: aberta.id, empresa_id: aberta.empresa_id,
    responsavel_id: aberta.responsavel_id, visivel_cliente: false, criado_por: P.id
  }).select('id').single();
  if (error) return avisa('Não deu para criar a subtarefa.');
  $('d-sub-titulo').value = '';
  const { data: nova } = await banco.from('v_tarefa').select('*').eq('id', data.id).single();
  if (nova) tarefas.push(nova);
  aberta.sub_total = (aberta.sub_total || 0) + 1;
  abertas.add(aberta.id); desenhaSubs(); desenha();
};

// documentos (vão pro Drive, envio com protocolo)
Object.entries(TIPOS).forEach(([k, v]) => $('d-doc-tipo').insertAdjacentHTML('beforeend', `<option value="${k}">${v}</option>`));
let docs = [];
async function carregaDocs(id) {
  const { data } = await banco.from('documento').select('id,nome,tipo,valor,vencimento,criado_em,vindo_do_cliente,protocolo(canal,enviado_em,lido_em,destinatario,status)').eq('tarefa_id', id).order('criado_em');
  if (aberta?.id !== id) return;
  docs = data || [];
  $('d-doc-lista').innerHTML = docs.map(d => {
    const ps = d.protocolo || [], p = ps.find(x => x.canal === 'whatsapp') || ps.find(x => x.canal === 'email') || ps[0];
    const st = !p ? '<span class="ui-selo">não enviado</span>' : p.canal === 'portal' ? '<span class="ui-selo">só na Área do cliente</span>'
      : p.status === 'pendente' ? `<span class="ui-selo" style="background:#FFF6E5;color:#9A5B00">${p.canal === 'whatsapp' ? 'WhatsApp' : 'e-mail'} na fila</span>`
      : p.status === 'falhou' ? '<span class="ui-selo" style="background:#FDECEC;color:#B42318">falhou</span>' : p.lido_em ? `<span class="ui-selo" style="background:#E7F6EE;color:#1E7A4C">aberto ${hora(p.lido_em)}</span>` : `<span class="ui-selo" style="background:#EAF1FF;color:#155FD9">enviado ${hora(p.enviado_em)}</span>`;
    const meta = [TIPOS[d.tipo], d.valor != null ? reais(d.valor) : null, d.vencimento ? 'vence ' + dataBR(d.vencimento) : null, p ? 'para ' + esc(p.destinatario) : null].filter(Boolean).join(' · ');
    return `<li><span><b>${esc(d.nome)}</b><small>${meta}</small></span>${st}<button type="button" class="ui-btn ui-btn--fan d-baixar" data-id="${d.id}">Baixar</button></li>`;
  }).join('') || '<li><small>Nenhum documento anexado.</small></li>';
  const novos = docs.filter(d => !d.protocolo?.length).length;
  $('d-entregar').hidden = !novos;
  $('d-entregar').textContent = novos > 1 ? `Enviar ${novos} documentos ao cliente` : 'Enviar ao cliente';
  // 0080 (Manu 18/12): o que já foi entregue pode ir de novo pelo WhatsApp/e-mail
  $('d-reenviar').hidden = !docs.some(d => d.protocolo?.length && !d.vindo_do_cliente);
}
$('d-arq').onchange = () => { $('d-arq-nome').textContent = $('d-arq').files[0]?.name || 'Escolher arquivo'; };
$('d-anexo').onsubmit = async e => {
  e.preventDefault();
  const arq = $('d-arq').files[0]; if (!arq || !aberta) return avisa('Escolha o arquivo.');
  const t = aberta, btn = $('d-anexar');
  btn.disabled = true; btn.textContent = 'Enviando…';
  try {
    await anexar(t, arq, { tipo: $('d-doc-tipo').value, valor: $('d-doc-valor').value, vencimento: $('d-doc-venc').value }, p => { btn.textContent = `Enviando ${Math.round(p * 100)}%`; });
    $('d-anexo').reset(); $('d-arq-nome').textContent = 'Escolher arquivo';
    avisa('Anexado. Está na pasta da empresa no Drive.'); carregaDocs(t.id);
  } catch (err) { avisa('Não deu para anexar: ' + err.message); }
  btn.disabled = false; btn.textContent = 'Anexar';
};
$('d-doc-lista').addEventListener('click', async e => {
  const b = e.target.closest('.d-baixar'); if (!b) return;
  b.disabled = true; b.textContent = 'Baixando…';
  try { await baixar(docs.find(d => d.id === b.dataset.id)); } catch (err) { avisa(err.message); }
  b.disabled = false; b.textContent = 'Baixar';
});
$('d-reenviar').onclick = async () => {
  if (!aberta) return;
  const t = aberta, b = $('d-reenviar'); b.disabled = true; b.textContent = 'Reenviando…';
  const { data, error } = await banco.rpc('reenviar_documentos', { p_tarefa: t.id });
  b.disabled = false; b.textContent = 'Reenviar ao cliente';
  if (error) return avisa('Não deu para reenviar: ' + error.message);
  avisa(`Reenviado (${data} envio${data > 1 ? 's' : ''}). O comprovante novo aparece na lista de documentos.`);
  carregaDocs(t.id); carregaAtividade(t.id);
};
$('d-entregar').onclick = async () => {
  if (!aberta) return;
  const t = aberta, b = $('d-entregar'); b.disabled = true;
  const { data, error } = await banco.rpc('entregar_documentos', { p_tarefa: t.id });
  b.disabled = false;
  if (error) return avisa('Não deu para enviar: ' + error.message);
  // 09/12 (Manu: "o sistema informou que o envio tinha sido realizado, mas o documento não chegou ao WhatsApp"):
  // diz o que de fato aconteceu em cada canal, em vez de "enviado" quando só foi publicado na Área do cliente
  const ids = docs.map(d => d.id);
  const [{ data: ps }, { data: cfg }] = await Promise.all([
    banco.from('protocolo').select('canal,destinatario,envio:envio(status,erro)').in('documento_id', ids).in('canal', ['whatsapp', 'email']),
    banco.from('envio_config').select('canal,ativo')
  ]);
  const ligado = c => (cfg || []).some(x => x.canal === c && x.ativo);
  const linha = c => {
    const p = (ps || []).find(x => x.canal === c), nome = c === 'whatsapp' ? 'WhatsApp' : 'E-mail';
    if (!p) return `${nome}: não saiu, o cliente não tem ${c === 'whatsapp' ? 'WhatsApp' : 'e-mail'} no cadastro (Clientes › ficha › Contato).`;
    const st = p.envio?.status;
    if (st === 'enviado' || st === 'entregue' || st === 'lido') return `${nome}: enviado para ${p.destinatario}.`;
    if (st === 'falhou') return `${nome}: falhou (${p.envio?.erro || 'sem motivo'}).`;
    return `${nome}: na fila para ${p.destinatario}${ligado(c) ? '' : ', sai quando o envio for ligado em Envios'}.`;
  };
  avisaFixo(`${data} documento${data > 1 ? 's' : ''} publicado${data > 1 ? 's' : ''} na Área do cliente. ${linha('whatsapp')} ${linha('email')}`);
  t.status = 'enviado'; t.visivel_cliente = true; $('d-visivel').checked = true; $('d-status').value = 'enviado'; $('d-status').dataset.st = 'enviado';
  carregaDocs(t.id); carregaAtividade(t.id); desenha();
};

// atividade: comentários e histórico juntos, como no ClickUp
async function carregaAtividade(id) {
  const [{ data: cs }, { data: hs }] = await Promise.all([
    banco.from('tarefa_comentario').select('texto,criado_em,autor:pessoa(nome)').eq('tarefa_id', id).order('criado_em'),
    banco.from('historico').select('acao,detalhe,criado_em,quem:pessoa(nome)').eq('tarefa_id', id).order('criado_em').limit(60)
  ]);
  if (aberta?.id !== id) return;
  const hist = (hs || []).map(h => `<li><time>${hora(h.criado_em)}</time><span>${esc(h.quem?.nome?.split(' ')[0] || 'Sistema')} ${h.acao === 'status' ? `mudou de <b>${NOME_ST[h.detalhe?.de] || h.detalhe?.de}</b> para <b>${NOME_ST[h.detalhe?.para] || h.detalhe?.para}</b>` : esc(h.acao)}</span></li>`);
  $('d-hist').innerHTML = hist.join('') || '<li>Nada ainda.</li>'; $('d-hist-n').textContent = hist.length || '';
  $('d-ativ').innerHTML = (cs || []).map(c => `<li class="c-coment"><b>${esc(c.autor?.nome || 'Equipe')}</b><time>${hora(c.criado_em)}</time><p>${esc(c.texto)}</p></li>`).join('') || '<li class="tf-ativ__v">Nenhuma observação ainda.</li>';
}
$('d-novo').onsubmit = async e => {
  e.preventDefault();
  const texto = $('d-texto').value.trim(); if (!texto || !aberta) return;
  const { error } = await banco.from('tarefa_comentario').insert({ tarefa_id: aberta.id, autor_id: P.id, texto, interno: true });
  if (error) return avisa('Não deu para salvar a observação.');
  $('d-texto').value = ''; carregaAtividade(aberta.id);
};

function desenhaEnvolvidos(t) {
  const seg = acompanha.get(t.id) || new Set();
  $('d-envolvidos').innerHTML = equipe.map(p => {
    const resp = p.id === t.responsavel_id, tudo = p.acompanha_tudo, on = resp || tudo || seg.has(p.id);
    return `<button type="button" class="${on ? 'is-on' : ''}" data-id="${p.id}" ${resp || tudo ? 'disabled' : ''} title="${resp ? 'Responsável' : tudo ? 'Acompanha tudo' : on ? 'Acompanha: toque para tirar' : 'Toque para incluir'}">
      <span class="ui-mini">${iniciais(p.nome)}</span>${esc(p.nome.split(' ')[0])}${resp ? ' <small>resp.</small>' : ''}</button>`;
  }).join('');
}
$('d-envolvidos').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b || b.disabled || !aberta) return;
  const seg = acompanha.get(aberta.id) || new Set(); acompanha.set(aberta.id, seg);
  const id = b.dataset.id;
  if (seg.has(id)) { seg.delete(id); await banco.from('tarefa_acompanha').delete().eq('tarefa_id', aberta.id).eq('pessoa_id', id); }
  else { seg.add(id); await banco.from('tarefa_acompanha').insert({ tarefa_id: aberta.id, pessoa_id: id }); }
  desenhaEnvolvidos(aberta); desenha();
});

// ===== nova tarefa =====
function novaTarefa() {
  $('f-nova-t').reset();
  $('n-area').value = AREA[lista] ? lista : (AREA[P.area] ? P.area : 'gestao');
  $('n-resp').value = P.id;
  if ($('f-emp').value && $('f-emp').value !== 'interno') $('n-emp').value = $('f-emp').value;
  $('dlg-t').showModal(); $('n-titulo').focus();
}
$('nova-t').onclick = novaTarefa;
$('n-cancela').onclick = () => $('dlg-t').close();
$('f-nova-t').addEventListener('submit', async e => {
  e.preventDefault();
  const titulo = $('n-titulo').value.trim(); if (!titulo) return;
  const empresa = $('n-emp').value || null;
  const { error } = await banco.from('tarefa').insert({
    titulo, descricao: $('n-desc').value.trim() || null, origem: 'equipe', area: $('n-area').value,
    responsavel_id: $('n-resp').value || null, prazo: $('n-prazo').value || null, prazo_original: $('n-prazo').value || null,
    prioridade: $('n-pr').value ? +$('n-pr').value : null, empresa_id: empresa, visivel_cliente: !!empresa, criado_por: P.id
  });
  if (error) return avisa('Não deu para criar a tarefa.');
  $('dlg-t').close(); avisa('Tarefa criada.'); carrega();
});

// tempo real
let espera;
banco.channel('coleve-tarefas')
  .on('postgres_changes', { event: '*', schema: 'public', table: 'tarefa' }, () => { clearTimeout(espera); espera = setTimeout(carrega, 500); })
  .on('postgres_changes', { event: '*', schema: 'public', table: 'demanda' }, () => { clearTimeout(espera); espera = setTimeout(carrega, 500); })
  .on('postgres_changes', { event: '*', schema: 'public', table: 'tarefa_trava' }, () => { clearTimeout(espera); espera = setTimeout(carrega, 500); })
  .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'tarefa_comentario' }, ({ new: c }) => { if (aberta && c.tarefa_id === aberta.id) carregaAtividade(aberta.id); })
  .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'protocolo' }, () => { if (aberta?.empresa_id) carregaDocs(aberta.id); })
  .subscribe();

await carrega();
document.body.classList.remove('carregando');
const doLink = location.hash.slice(1); if (doLink) abre(doLink);
