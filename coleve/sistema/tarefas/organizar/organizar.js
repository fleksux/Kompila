// Sistema Coleve · Organizar minhas tarefas (Emmanuel, 20/12/2026 16h14: "um pouco perdido na quantidade de tarefas")
// Uma tarefa por vez: já fiz, hoje, esta semana, depois. Depois disso a pessoa vê só o dia dela.
// O plano (tarefa_plano, 0116) é pessoal e não mexe no prazo da tarefa.
import { banco, quemSou } from '../../conexao.js?v=2';

const eu = await quemSou().catch(() => null);
if (!eu?.pessoa?.ativo || eu.pessoa.tipo !== 'equipe') { location.replace('../../../entrar/'); throw 0; }
const P = eu.pessoa;
const $ = id => document.getElementById(id);
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let avT; const avisa = (t, desfaz) => {
  $('aviso').textContent = t;
  if (desfaz) { const b = document.createElement('button'); b.type = 'button'; b.className = 'ui-btn'; b.style.marginLeft = '12px'; b.textContent = 'Desfazer'; b.onclick = desfaz; $('aviso').append(b); }
  clearTimeout(avT); avT = setTimeout(() => { $('aviso').textContent = ''; }, desfaz ? 9000 : 4000);
};
$('nome').textContent = P.nome; $('papel').textContent = 'Equipe';
$('avatar').textContent = (P.nome || '?').split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase();
$('sair').onclick = async () => { await banco.auth.signOut(); location.replace('../../../entrar/'); };

const emSP = d => d.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const hoje = emSP(new Date()), emDias = n => emSP(new Date(Date.now() + n * 864e5));
const br = d => d.slice(8, 10) + '/' + d.slice(5, 7) + (d.slice(0, 4) === hoje.slice(0, 4) ? '' : '/' + d.slice(0, 4));
const ABERTA = ['a_fazer', 'fazendo', 'conferencia'];
const { data: equipe } = await banco.from('pessoa').select('id,nome').eq('tipo', 'equipe').eq('ativo', true).order('nome');

let ts = [], travas = new Map(), plano = new Map(), feitas = [], organizando = false, pulei = new Set(), separadas = new Set();
async function carrega() {
  const [a, p, f, v] = await Promise.all([
    banco.from('v_tarefa').select('id,titulo,descricao,prazo,prioridade,status,empresa_nome,empresa_id,empresa_teste,atrasada,criado_em,sub_total,sub_feitas').eq('responsavel_id', P.id).in('status', ABERTA).limit(1000),
    banco.from('tarefa_plano').select('tarefa_id,dia').limit(2000),
    banco.from('v_tarefa').select('id,titulo,empresa_nome,empresa_teste,concluido_em').eq('responsavel_id', P.id).in('status', ['pronto', 'enviado']).gte('concluido_em', new Date(Date.now() - 7 * 864e5).toISOString()).order('concluido_em', { ascending: false }).limit(100),
    banco.from('tarefa_trava').select('tarefa_id,motivo,pessoa_id,texto')
  ]);
  travas = new Map((v.data || []).map(x => [x.tarefa_id, x]));
  if (a.error || p.error) { $('listas').innerHTML = '<p class="or-vazio">Não deu para carregar. Atualize a página.</p>'; return; }
  ts = a.data.filter(t => !t.empresa_teste).sort((x, y) => (x.prazo || '9999').localeCompare(y.prazo || '9999') || (x.prioridade || 9) - (y.prioridade || 9) || x.criado_em.localeCompare(y.criado_em));
  plano = new Map(p.data.map(x => [x.tarefa_id, x.dia])); feitas = (f.data || []).filter(t => !t.empresa_teste);
  desenha();
}
// vence hoje, amanhã ou depois de amanhã sobe sozinha para Hoje, mesmo se a pessoa deixou para depois
const onde = t => {
  if (!plano.has(t.id)) return 'nova';
  if (t.prazo && t.prazo >= hoje && t.prazo <= emDias(2)) return 'hoje';
  const d = plano.get(t.id);
  return !d ? 'depois' : d <= hoje ? 'hoje' : 'semana';
};
// parecidas: mesmo começo antes do traço, 3 ou mais
const chave = t => { const c = t.titulo.split(/\s[\u2013\u2014-]\s|\s·\s/)[0].trim().toLowerCase(); return c.length > 9 && c !== t.titulo.trim().toLowerCase() ? c : null; };
function proxima() {
  const novas = ts.filter(t => onde(t) === 'nova'), fila = novas.filter(t => !pulei.has(t.id)), t = fila[0];
  if (!t) return { novas, juntas: [] };
  const k = chave(t), iguais = k && !separadas.has(k) ? fila.filter(x => chave(x) === k) : [];
  return { novas, juntas: iguais.length >= 3 ? iguais : [t] };
}
// abre a tarefa completa (subtarefas, observações, o que falta) e volta para cá ao fechar
const abre = (t, txt) => `<a class="or-abre" href="../?volta=organizar#${t.id}">${txt || esc(t.titulo)}</a>`;
const trava = t => { const x = travas.get(t.id); if (!x) return ''; const quem = (equipe || []).find(p => p.id === x.pessoa_id)?.nome.split(' ')[0];
  return `<span class="tf-tag tf-tag--trava" data-m="${x.motivo}" title="${esc(x.texto || '')}">${x.motivo === 'pessoa' ? 'Falta ' + esc(quem || 'alguém') : x.motivo === 'bug' ? 'Bug' : 'Esperando'}</span>`; };
const meta = t => [t.empresa_id ? esc(t.empresa_nome) : 'Coleve', t.prazo ? (t.atrasada ? `<span class="or-atraso">venceu em ${br(t.prazo)}</span>` : t.prazo === hoje ? 'vence hoje' : 'vence em ' + br(t.prazo)) : 'sem prazo', t.prioridade === 1 ? '<b>urgente</b>' : '', t.sub_total ? `${t.sub_feitas} de ${t.sub_total} subtarefas` : '', trava(t)].filter(Boolean).join(' · ');

function desenhaCarta() {
  const { novas, juntas } = proxima();
  $('carta').hidden = !organizando || !juntas.length;
  if (organizando && !juntas.length) { organizando = false; if (novas.length) avisa(`Ficaram ${novas.length} para organizar depois.`); else if (!$('aviso').querySelector('button')) avisa('Tudo organizado.'); pulei.clear(); return desenha(); }
  if (!organizando) return;
  const t = juntas[0], g = juntas.length > 1;
  $('carta').innerHTML = `<header><span>${novas.length === 1 ? 'Falta 1' : `Faltam ${novas.length}`}</span><button type="button" class="ui-btn ui-btn--fan" data-para>Parar por agora</button></header>
    <h2 tabindex="-1">${g ? `${juntas.length} tarefas parecidas: ${esc(t.titulo.split(/\s[\u2013\u2014-]\s|\s·\s/)[0])}` : esc(t.titulo)}</h2>
    ${g ? `<ul class="or-grupo">${juntas.map(x => `<li>${esc(x.titulo)}${x.prazo ? ', ' + (x.atrasada ? 'venceu' : 'vence') + ' em ' + br(x.prazo) : ''}</li>`).join('')}</ul>` : `<p class="or-meta">${meta(t)}</p>${t.descricao ? `<p class="or-desc">${esc(t.descricao)}</p>` : ''}`}
    <div class="or-bts">
      <button type="button" class="ui-btn" data-a="feito">${g ? 'Já fiz todas' : 'Já fiz'}</button>
      <button type="button" class="ui-btn ui-btn--pri" data-a="hoje">Hoje</button>
      <button type="button" class="ui-btn" data-a="semana">Esta semana</button>
      <button type="button" class="ui-btn" data-a="depois">Depois</button>
    </div>
    <div class="or-mais">
      <select data-passa aria-label="Passar para alguém"><option value="">Passar para…</option>${(equipe || []).filter(p => p.id !== P.id).map(p => `<option value="${p.id}">${esc(p.nome)}</option>`).join('')}</select>
      <button type="button" class="ui-btn ui-btn--fan" data-a="cancelar">Não precisa mais</button>
      ${g ? '<button type="button" class="ui-btn ui-btn--fan" data-separa>Ver uma por uma</button>' : ''}
      ${g ? '' : `<a class="ui-btn ui-btn--fan" href="../?volta=organizar#${t.id}">Abrir tarefa</a>`}
      <button type="button" class="ui-btn ui-btn--fan" data-pula>Pular</button>
      <label class="or-venc">Vencimento <input type="date" data-prazo value="${g ? '' : t.prazo || ''}"></label>
    </div>`;
  $('carta').dataset.ids = juntas.map(x => x.id).join(',');
}
const linha = (t, q) => `<div class="or-lin" data-id="${t.id}"><input type="checkbox" class="or-ck" aria-label="Já fiz: ${esc(t.titulo)}"><div>${abre(t)}<small>${meta(t)}</small></div>
  <input type="date" class="or-venc-lin" data-prazo value="${t.prazo || ''}" aria-label="Vencimento: ${esc(t.titulo)}">
  <select aria-label="Quando fazer">${[['hoje', 'Hoje'], ['semana', 'Esta semana'], ['depois', 'Depois']].map(([v, n]) => `<option value="${v}"${v === q ? ' selected' : ''}>${n}</option>`).join('')}</select></div>`;
function desenha() {
  const por = { nova: [], hoje: [], semana: [], depois: [] }; ts.forEach(t => por[onde(t)].push(t));
  const sec = (nome, l, q, vazio) => `<section class="or-sec"><h2>${nome} <span>${l.length}</span></h2>${l.map(t => linha(t, q)).join('') || `<p class="or-vazio">${vazio}</p>`}</section>`;
  const fecha = (nome, corpo, n) => n ? `<details class="or-sec"><summary>${nome} <span>${n}</span></summary>${corpo}</details>` : '';
  $('listas').innerHTML = (!organizando && por.nova.length ? `<div class="or-chama"><p><b>${por.nova.length === 1 ? '1 tarefa para organizar.' : por.nova.length + ' tarefas para organizar.'}</b> Uma por vez, você escolhe quando vai fazer e, se precisar, muda o vencimento.</p><button type="button" class="ui-btn ui-btn--pri" id="comeca">Organizar agora</button></div>` : '')
    + (organizando ? '' : sec('Hoje', por.hoje, 'hoje', 'Nada para hoje.') + sec('Esta semana', por.semana, 'semana', 'Nada para esta semana.')
      + fecha('Depois', por.depois.map(t => linha(t, 'depois')).join(''), por.depois.length)
      + fecha('Feitas nos últimos 7 dias', feitas.map(t => `<div class="or-lin" data-id="${t.id}"><div>${abre(t)}<small>${esc(t.empresa_nome || 'Coleve')} · ${new Date(t.concluido_em).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' })}</small></div></div>`).join(''), feitas.length));
  desenhaCarta();
}

// Manu 21/12 9h54: "coloca um campo pra me colocar a data, se eu quiser refazer a data". Muda o prazo da tarefa de verdade.
async function mudaPrazo(ids, prazo) {
  if (!prazo) return;
  const { data, error } = await banco.from('tarefa').update({ prazo }).in('id', ids).eq('responsavel_id', P.id).select('id');
  if (error || !data?.length) { avisa('Não deu para mudar o vencimento. Tente de novo.'); return carrega(); }
  avisa((data.length > 1 ? data.length + ' tarefas: vencimento ' : 'Vencimento ') + 'mudado para ' + br(prazo) + '.');
  await carrega();
}
let ocupado = false;
async function faz(ids, acao, para = null) {
  if (ocupado) return; ocupado = true;
  const { data, error } = await banco.rpc('tarefa_organizar', { p_ids: ids, p_acao: acao, p_para: para });
  ocupado = false;
  if (error || !data) { avisa('Não deu para salvar. Tente de novo.'); return carrega(); }
  const n = ids.length > 1 ? `${data} tarefas: ` : '';
  const nome = { hoje: 'para hoje', semana: 'para esta semana', depois: 'para depois', feito: 'marcada como feita', cancelar: 'tirada da lista', passar: 'passada para ' + (equipe.find(p => p.id === para)?.nome || '').split(' ')[0], reabrir: 'de volta na lista' }[acao];
  avisa(n ? n + nome.replace('marcada como feita', 'feitas').replace('tirada', 'tiradas').replace('passada', 'passadas') : nome[0].toUpperCase() + nome.slice(1) + '.',
    ['feito', 'cancelar'].includes(acao) ? () => faz(ids, 'reabrir') : null);
  await carrega();
  if (organizando) $('carta').querySelector('h2')?.focus({ preventScroll: true });
}
$('carta').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const ids = $('carta').dataset.ids.split(',');
  if (b.dataset.a) {
    if (ids.length > 1 && ['feito', 'cancelar'].includes(b.dataset.a) && !confirm(`${b.dataset.a === 'feito' ? 'Marcar como feitas' : 'Tirar da lista'} as ${ids.length} tarefas?`)) return;
    return faz(ids, b.dataset.a);
  }
  if ('separa' in b.dataset) { separadas.add(chave(ts.find(t => t.id === ids[0]))); return desenhaCarta(); }
  if ('pula' in b.dataset) { ids.forEach(i => pulei.add(i)); return desenhaCarta(); }
  if ('para' in b.dataset) { organizando = false; pulei.clear(); desenha(); }
});
$('carta').addEventListener('change', e => {
  if (e.target.matches('[data-passa]') && e.target.value) faz($('carta').dataset.ids.split(','), 'passar', e.target.value);
  if (e.target.matches('[data-prazo]')) mudaPrazo($('carta').dataset.ids.split(','), e.target.value);
});
$('listas').addEventListener('click', e => { if (e.target.id === 'comeca') { organizando = true; desenha(); scrollTo({ top: 0 }); $('carta').querySelector('h2')?.focus({ preventScroll: true }); } });
$('listas').addEventListener('change', e => {
  const id = e.target.closest('[data-id]')?.dataset.id; if (!id) return;
  if (e.target.matches('.or-ck')) faz([id], 'feito'); else if (e.target.matches('[data-prazo]')) mudaPrazo([id], e.target.value); else if (e.target.matches('select')) faz([id], e.target.value);
});
await carrega();
document.body.classList.remove('carregando');
