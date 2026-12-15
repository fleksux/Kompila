// Sistema Coleve · Agenda comercial (09/12/2026). Lê v_crm_agenda (0051): compromissos marcados + próximas
// ações do CRM com data. Contabilidade online: reunião é por vídeo, então o compromisso pede o link, não endereço.
import { banco, quemSou } from '../conexao.js?v=2';

const eu = await quemSou().catch(() => null);
if (!eu?.pessoa?.ativo || eu.pessoa.tipo !== 'equipe') { location.replace('../../entrar/'); throw 0; }
const P = eu.pessoa;
const $ = id => document.getElementById(id);
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const iniciais = n => (n || '?').split(' ').filter(Boolean).map(x => x[0]).slice(0, 2).join('').toUpperCase();
const iso = d => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
const hm = d => new Date(d).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
let avisoT; const avisa = t => { $('aviso').textContent = t; clearTimeout(avisoT); avisoT = setTimeout(() => { $('aviso').textContent = ''; }, 4500); };

$('nome').textContent = P.nome; $('avatar').textContent = iniciais(P.nome);
$('papel').textContent = P.papel === 'admin' ? 'Acesso total' : P.papel === 'gestor' ? 'Gestão' : 'Equipe';
$('sair').onclick = async () => { await banco.auth.signOut(); location.replace('../../entrar/'); };
if (!['admin', 'gestor'].includes(P.papel) && P.area === 'marketing') { $('corpo').innerHTML = '<p class="pl-sem">A agenda comercial fica com a equipe comercial.</p>'; document.body.classList.remove('carregando'); throw 0; }

const TIPO = { reuniao: ['Reunião', '#1A71FF'], ligacao: ['Ligação', '#7C5CDB'], followup: ['Follow-up', '#CA8A04'], tarefa: ['Tarefa', '#0EA5E9'], outro: ['Outro', '#8A919C'] };
const [{ data: equipe }, { data: opsT }] = await Promise.all([
  banco.from('pessoa').select('id,nome').eq('tipo', 'equipe').eq('ativo', true).order('nome'),
  banco.from('crm_oportunidade').select('id,empresa_nome,etapa').eq('ativo', true).order('empresa_nome')
]);
const ops = opsT || [];
// agenda que o cliente marca (0067): de quem é e a janela da tarde; o resto do dia fica travado para cliente
const { data: AC } = await banco.from('agenda_cliente').select('pessoa_id,hora_ini,hora_fim').maybeSingle();
const H_INI = 8, H_FIM = 19;   // time box de 1 hora, 8h às 19h
$('c-op').insertAdjacentHTML('beforeend', ops.map(o => `<option value="${o.id}">${esc(o.empresa_nome)}</option>`).join(''));
const optsPes = sel => '<option value="">Ninguém</option>' + (equipe || []).map(p => `<option value="${p.id}"${p.id === sel ? ' selected' : ''}>${esc(p.nome)}</option>`).join('');

let quem = localStorage.getItem('coleve_ag_quem') || 'eu';
let mostra = JSON.parse(localStorage.getItem('coleve_ag_mostra') || '{"compromisso":true,"acao":true,"feitos":false}');
let inicio = segunda(new Date());
let itens = [];
function segunda(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; }

function desenhaLado() {
  const li = (attr, k, nome, on) => `<li><button type="button" data-${attr}="${k}" class="${on ? 'is-on' : ''}"><span class="ui-ponto" style="--cor:#8A919C"></span><span>${nome}</span></button></li>`;
  $('quem').innerHTML = li('q', 'eu', 'Só a minha', quem === 'eu') + li('q', 'todos', 'Do time todo', quem === 'todos') +
    (equipe || []).filter(p => p.id !== P.id).map(p => li('q', p.id, esc(p.nome), quem === p.id)).join('');
  $('tipos').innerHTML = [['compromisso', 'Compromissos marcados'], ['acao', 'Próximas ações do CRM'], ['feitos', 'Mostrar os feitos']]
    .map(([k, n]) => `<li><button type="button" data-m="${k}" class="${mostra[k] ? 'is-on' : ''}"><span class="ui-ponto" style="--cor:${mostra[k] ? '#1A71FF' : '#C9CED6'}"></span><span>${n}</span></button></li>`).join('');
}
document.querySelector('.tf-lado').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.q) { quem = b.dataset.q; localStorage.setItem('coleve_ag_quem', quem); }
  else if (b.dataset.m) { mostra[b.dataset.m] = !mostra[b.dataset.m]; localStorage.setItem('coleve_ag_mostra', JSON.stringify(mostra)); }
  else return;
  desenhaLado(); carrega();
});

async function carrega() {
  const fim = new Date(inicio); fim.setDate(fim.getDate() + 7);
  const lim = new Date(); lim.setDate(lim.getDate() + 14);
  const ate = new Date(Math.max(fim, lim));
  let q = banco.from('v_crm_agenda').select('*').lt('inicio', ate.toISOString()).order('inicio');
  const { data, error } = await q;
  if (error) return avisa('Não carregou a agenda.');
  itens = (data || []).filter(x => (quem === 'todos' || x.responsavel_id === (quem === 'eu' ? P.id : quem)) &&
    mostra[x.origem] && (mostra.feitos || !x.feito));
  desenha();
}
// ação do CRM é só data (vem meia-noite UTC): o dia é o texto; compromisso é hora de verdade: o dia é o local
const diaDe = x => x.origem === 'acao' ? x.inicio.slice(0, 10) : iso(x.inicio);
const ehAtraso = x => !x.feito && (x.origem === 'acao' ? diaDe(x) < iso(new Date()) : new Date(x.fim || x.inicio) < new Date());
function itHTML(x) {
  const [n, c] = TIPO[x.tipo] || TIPO.outro;
  const quando = x.origem === 'acao' ? 'Próxima ação' : hm(x.inicio) + (x.fim ? ' às ' + hm(x.fim) : '');
  return `<li><button type="button" class="ag-it${x.feito ? ' is-feito' : ''}${ehAtraso(x) ? ' is-atraso' : ''}" style="--cor:${c}" data-k="${x.chave}">
    <small>${quando} · ${n}${quem === 'eu' ? '' : ' · ' + esc(iniciais(x.responsavel_nome))}</small>
    <span>${esc(x.titulo)}</span>${x.empresa_nome && !String(x.titulo).includes(x.empresa_nome) ? `<i>${esc(x.empresa_nome)}</i>` : ''}</button></li>`;
}
function desenha() {
  const dias = [...Array(7)].map((_, i) => { const d = new Date(inicio); d.setDate(d.getDate() + i); return d; });
  const hoje = iso(new Date());
  const f = d => d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
  $('semana').textContent = `${f(dias[0])} a ${f(dias[6])}`;
  const doDia = d => itens.filter(x => diaDe(x) === iso(d));
  const horaDe = x => new Date(x.inicio).getHours();
  const noGrid = x => x.origem === 'compromisso' && horaDe(x) >= H_INI && horaDe(x) < H_FIM;
  const dela = AC && (quem === AC.pessoa_id || (quem === 'eu' && P.id === AC.pessoa_id));
  const horas = [...Array(H_FIM - H_INI)].map((_, i) => H_INI + i);
  const semana = `<div class="ag-semana">${dias.map(d => { const l = doDia(d), util = d.getDay() % 6 !== 0;
    return `<section class="ag-dia${iso(d) === hoje ? ' is-hoje' : ''}${util ? '' : ' is-fds'}">
      <header><b>${d.getDate()}</b>${d.toLocaleDateString('pt-BR', { weekday: 'short' })}</header>
      <ul class="ag-todo">${l.filter(x => !noGrid(x)).map(itHTML).join('')}</ul>
      <ol class="ag-horas">${horas.map(h => { const aqui = l.filter(x => noGrid(x) && horaDe(x) === h);
        const cli = dela && util && h >= AC.hora_ini && h < AC.hora_fim;
        return `<li class="ag-h${cli ? ' is-cli' : ''}${dela && util && !cli ? ' is-trava' : ''}" data-dia="${iso(d)}" data-h="${h}" title="Marcar às ${h}h"><time>${String(h).padStart(2, '0')}h</time><ul>${aqui.map(itHTML).join('')}${!aqui.length && cli ? '<li class="ag-livre">livre para cliente</li>' : ''}</ul></li>`; }).join('')}</ol></section>`; }).join('')}</div>`;
  const prox = [...Array(14)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return d; })
    .map(d => [d, doDia(d)]).filter(([, l]) => l.length);
  const lista = `<div class="ag-lista so-cel">${prox.map(([d, l]) => `<div><h3>${iso(d) === hoje ? 'Hoje' : d.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' })}</h3><ul>${l.map(itHTML).join('')}</ul></div>`).join('') || '<p class="tf-nada">Nada marcado nos próximos 14 dias.</p>'}</div>`;
  $('corpo').innerHTML = semana + lista;
  const atr = itens.filter(x => ehAtraso(x) && diaDe(x) < hoje);
  $('atrasadas').innerHTML = atr.length ? `<p class="ag-atrasadas"><b>${atr.length} em atraso:</b> ${atr.slice(0, 6).map(x => esc(x.empresa_nome || x.titulo)).join(', ')}${atr.length > 6 ? '…' : ''}. Abra no CRM e marque a nova data.</p>` : '';
  $('total').textContent = itens.length ? `${itens.length} ${itens.length === 1 ? 'item' : 'itens'}` : '';
  document.body.classList.remove('carregando');
}
$('ant').onclick = () => { inicio.setDate(inicio.getDate() - 7); carrega(); };
$('prox').onclick = () => { inicio.setDate(inicio.getDate() + 7); carrega(); };
$('hoje').onclick = () => { inicio = segunda(new Date()); carrega(); };

// diálogo
let editando = null;
document.querySelectorAll('[data-fecha-dlg]').forEach(b => b.onclick = () => b.closest('dialog').close());
function abreDlg(x, dia, hora) {
  editando = x; $('f-comp').reset();
  $('c-cab').textContent = x ? 'Compromisso' : 'Marcar na agenda';
  $('c-resp').innerHTML = optsPes(x?.responsavel_id || (quem !== 'eu' && quem !== 'todos' ? quem : P.id));
  const d = x ? new Date(x.inicio) : dia || new Date(Date.now() + 864e5);
  $('c-dia').value = iso(d); $('c-hora').value = x ? hm(x.inicio) : hora != null ? String(hora).padStart(2, '0') + ':00' : '10:00';
  if (!x && hora != null) $('c-tipo').value = 'reuniao';
  if (x) {
    $('c-titulo').value = x.titulo; $('c-tipo').value = x.tipo; $('c-op').value = x.oportunidade_id || '';
    $('c-local').value = x.local || ''; $('c-obs').value = x.observacao || ''; $('c-feito').checked = x.feito;
    if (x.fim) { const m = Math.round((new Date(x.fim) - new Date(x.inicio)) / 60e3); if ([...$('c-dur').options].some(o => +o.value === m)) $('c-dur').value = m; }
  }
  $('c-feito-box').hidden = $('c-apagar').hidden = !x;
  $('c-card').hidden = !x?.oportunidade_id; if (x?.oportunidade_id) $('c-card').href = './#' + x.oportunidade_id;
  $('dlg-comp').showModal(); if (!x) $('c-titulo').focus();
}
$('novo').onclick = () => abreDlg(null);
$('corpo').addEventListener('click', e => {
  const b = e.target.closest('[data-k]');
  // time box editável (Manu 15/12): clicar no espaço da hora marca ali; compromisso do Manu na tarde tira o horário do cliente
  if (!b) { const h = e.target.closest('.ag-h[data-h]'); if (h) abreDlg(null, new Date(h.dataset.dia + 'T12:00'), +h.dataset.h); return; }
  const x = itens.find(i => i.chave === b.dataset.k); if (!x) return;
  if (x.origem === 'acao') location.href = './#' + x.oportunidade_id; else abreDlg(x);
});
$('f-comp').onsubmit = async ev => {
  ev.preventDefault();
  const ini = new Date(`${$('c-dia').value}T${$('c-hora').value}`);
  const linha = { titulo: $('c-titulo').value.trim(), tipo: $('c-tipo').value, inicio: ini.toISOString(),
    fim: new Date(ini.getTime() + 60e3 * +$('c-dur').value).toISOString(), responsavel_id: $('c-resp').value || null,
    oportunidade_id: $('c-op').value || null, local: $('c-local').value.trim() || null, observacao: $('c-obs').value.trim() || null };
  if (editando) linha.feito = $('c-feito').checked;
  const r = editando ? await banco.from('crm_compromisso').update(linha).eq('id', editando.compromisso_id)
    : await banco.from('crm_compromisso').insert(linha);
  if (r.error) return avisa('Não salvou: ' + r.error.message);
  if (!editando && linha.tipo === 'reuniao' && linha.oportunidade_id && ['indicacao', 'contato_feito'].includes(ops.find(o => o.id === linha.oportunidade_id)?.etapa))
    await banco.from('crm_oportunidade').update({ etapa: 'reuniao_agendada', reuniao_em: linha.inicio }).eq('id', linha.oportunidade_id);
  $('dlg-comp').close(); avisa('Salvo.'); carrega();
};
$('c-apagar').onclick = async () => {
  if (!editando || !confirm('Apagar este compromisso?')) return;
  await banco.from('crm_compromisso').delete().eq('id', editando.compromisso_id);
  $('dlg-comp').close(); carrega();
};

// Google Agenda do dono da agenda (0068): o ocupado no Google trava o horário do cliente; a reunião do cliente vai pro Google
let G = null;
async function statusGoogle() {
  const { data } = await banco.functions.invoke('agenda_google', { body: { acao: 'status' } });
  G = data || null;
  const b = $('g-agenda');
  b.hidden = !G?.pode_conectar && !G?.conectado;
  b.textContent = G?.conectado ? 'Google Agenda ligada' : 'Conectar Google Agenda';
  b.title = G?.conectado ? `${G.email || ''}${G.ocupado_em ? ' · lida às ' + hm(G.ocupado_em) : ''}${G.erro ? ' · erro: ' + G.erro : ''}` : 'O que estiver ocupado no seu Google fica indisponível para o cliente';
}
$('g-agenda').onclick = async () => {
  if (G?.conectado) {
    if (!G.pode_conectar || !confirm(`Google Agenda ligada (${G.email || ''}). Desligar?`)) return;
    await banco.functions.invoke('agenda_google', { body: { acao: 'desconectar' } }); return statusGoogle();
  }
  const { data, error } = await banco.functions.invoke('agenda_google', { body: { acao: 'url', volta: location.href.split('?')[0] } });
  if (error || !data?.url) return avisa('Não deu: ' + (data?.erro || error?.message || ''));
  location.href = data.url;
};
const voltaG = new URLSearchParams(location.search).get('google');
if (voltaG) { avisa(voltaG === 'ok' ? 'Google Agenda ligada.' : 'Google Agenda não ligou: ' + (new URLSearchParams(location.search).get('motivo') || '')); history.replaceState(null, '', location.pathname); }
statusGoogle();

desenhaLado();
await carrega();
