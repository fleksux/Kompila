// Sistema Coleve · CRM comercial (09/12/2026). Pipeline do quadro "Parceria Coleve - Proxy Energy" do Trello,
// com agenda, materiais (vídeos), repasse ao parceiro e histórico. Banco: migração 0051 (crm_*).
// Etapa muda direto na linha; o gatilho do banco grava etapa_desde, fechado_em e o histórico.
import { banco, quemSou } from '../conexao.js?v=2';
import { enviarChecklist } from '../checklist/enviar.js?v=2';
// 0101 (Manu 18/12 22h33): dois funis, Empresas e IR Pessoa Física; card de IR liga a declaração e mostra o checklist

const eu = await quemSou().catch(() => null);
if (!eu?.pessoa?.ativo || eu.pessoa.tipo !== 'equipe') { location.replace('../../entrar/'); throw 0; }
const P = eu.pessoa;
const CHEFE = ['admin', 'gestor'].includes(P.papel);

const $ = id => document.getElementById(id);
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const dataBR = d => d ? String(d).slice(0, 10).split('-').reverse().join('/') : '';
const curta = d => { if (!d) return ''; const [a, m, dd] = String(d).slice(0, 10).split('-'); return `${dd}/${m}${new Date().getFullYear() == a ? '' : '/' + a.slice(2)}`; };
const hora = d => new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const iniciais = n => (n || '?').split(' ').filter(Boolean).map(x => x[0]).slice(0, 2).join('').toUpperCase();
const hojeISO = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const reais = v => v == null ? '' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
let avisoT; const avisa = t => { $('aviso').textContent = t; clearTimeout(avisoT); avisoT = setTimeout(() => { $('aviso').textContent = ''; }, 4500); };
const erro = e => e?.message || 'erro';

$('nome').textContent = P.nome;
$('avatar').textContent = iniciais(P.nome);
$('papel').textContent = P.papel === 'admin' ? 'Acesso total' : P.papel === 'gestor' ? 'Gestão' : 'Equipe';
$('sair').onclick = async () => { await banco.auth.signOut(); location.replace('../../entrar/'); };

if (!CHEFE && P.area === 'marketing') {
  $('corpo').innerHTML = '<p class="pl-sem">O CRM tem dados de clientes e fica com a equipe comercial.</p>';
  $('novo').hidden = true; document.body.classList.remove('carregando'); throw 0;
}

const ORIGEM = { parceiro: 'Parceiro', checkup: 'Check-up Fiscal', indicacao: 'Indicação', site: 'Site', whatsapp: 'WhatsApp', evento: 'Evento', outro: 'Outro' };
const ETIQ = { avancada: ['Negociação avançada', '#1A71FF'], provavel: ['Fechamento provável', '#16A34A'], nutricao: ['Nutrição / Follow-up', '#CA8A04'], remarcar: ['Remarcar reunião', '#EA580C'] };
const TIPO_AG = { reuniao: 'Reunião', ligacao: 'Ligação', followup: 'Follow-up', tarefa: 'Tarefa', outro: 'Outro' };

const [rE, rP, rEm, rT] = await Promise.all([
  banco.from('crm_etapa').select('*').order('ordem'),
  banco.from('pessoa').select('id,nome').eq('tipo', 'equipe').eq('ativo', true).order('nome'),
  banco.from('empresa').select('id,razao_social,nome_fantasia').eq('ativo', true).order('razao_social'),
  banco.from('ir_item_tipo').select('codigo,nome,ordem').order('ordem')
]);
if (rE.error) { $('corpo').innerHTML = '<p class="pl-sem">Não deu para abrir o CRM.</p>'; document.body.classList.remove('carregando'); throw 0; }
const ETAPAS_TODAS = rE.data, equipe = rP.data || [], emps = rEm.data || [];
const ETAPA = Object.fromEntries(ETAPAS_TODAS.map(e => [e.codigo, e]));
const IR_TIPO = Object.fromEntries((rT.data || []).map(t => [t.codigo, t]));
const FUNIS = { empresas: 'Empresas', ir_pf: 'IR Pessoa Física' };
let funil = 'empresas', ETAPAS = [];
const IR = () => funil === 'ir_pf';
const IR_ST = { pendente: 'Falta', recebido: 'Recebido', conferido: 'Conferido', recusado: 'Recusado', dispensado: 'Não se aplica' };
const IR_SIT = { coletando: 'Coletando documentos', conferencia: 'Em preenchimento e conferência', transmitida: 'Transmitida', finalizada: 'Finalizada', cancelada: 'Cancelada' };
const nomeDe = id => equipe.find(p => p.id === id)?.nome || '';
const optsPes = (sel, vazio = 'Ninguém') => `<option value="">${vazio}</option>` + equipe.map(p => `<option value="${p.id}"${p.id === sel ? ' selected' : ''}>${esc(p.nome)}</option>`).join('');
$('f-resp').insertAdjacentHTML('beforeend', equipe.map(p => `<option value="${p.id}">${esc(p.nome)}</option>`).join(''));
$('n-origem').innerHTML = Object.entries(ORIGEM).map(([k, n]) => `<option value="${k}">${n}</option>`).join('');

// ===== estado =====
const guarda = (k, v) => { try { localStorage.setItem('coleve_crm_' + k, JSON.stringify(v)); } catch {} };
const lembra = (k, d) => { try { return JSON.parse(localStorage.getItem('coleve_crm_' + k)) ?? d; } catch { return d; } };
let visao = lembra('visao', 'pipeline'), vista = lembra('vista', 'quadro'), origem = null, etiq = null;
let ops = [], todas = [], aberto = null, decl = {};
funil = FUNIS[lembra('funil', 'empresas')] ? lembra('funil', 'empresas') : 'empresas';
function poeFunil(f) {
  funil = f; guarda('funil', f);
  ETAPAS = ETAPAS_TODAS.filter(e => (e.funil || 'empresas') === f);
  $('f-funil').querySelectorAll('button').forEach(b => { b.classList.toggle('is-on', b.dataset.funil === f); b.setAttribute('aria-selected', b.dataset.funil === f); });
  $('novo').lastChild.textContent = IR() ? 'Cliente de IR' : 'Oportunidade';
  ops = todas.filter(o => (o.funil || 'empresas') === f);
}
$('f-funil').addEventListener('click', e => { const b = e.target.closest('[data-funil]'); if (!b || b.dataset.funil === funil) return; fecha(); origem = etiq = null; poeFunil(b.dataset.funil); desenhaLado(); desenha(); });

const VISOES = [['pipeline', 'Pipeline aberto'], ['minhas', 'Minhas'], ['atrasadas', 'Ação atrasada'], ['sem_acao', 'Sem próxima ação'],
  ['convertidos', 'Convertidos'], ['retomar', 'Retomar'], ['perdidos', 'Não convertidos'], ['todas', 'Todas']];
const naVisao = (o, v) => v === 'pipeline' ? o.etapa_papel === 'aberto'
  : v === 'minhas' ? o.etapa_papel === 'aberto' && (o.responsavel_id === P.id || o.proxima_resp_id === P.id)
  : v === 'atrasadas' ? o.atrasada
  : v === 'sem_acao' ? o.etapa_papel === 'aberto' && !o.proxima_em && !o.prox_compromisso
  : v === 'convertidos' ? o.etapa_papel === 'ganho' : v === 'retomar' ? o.etapa_papel === 'pausa'
  : v === 'perdidos' ? o.etapa_papel === 'perdido' : true;

async function carrega() {
  const { data, error } = await banco.from('v_crm').select('*').order('ordem');
  if (error) return avisa('Não deu para carregar: ' + erro(error));
  todas = data || [];
  const ids = todas.filter(o => o.ir_declaracao_id).map(o => o.ir_declaracao_id);
  decl = {};
  if (ids.length) { const { data: ds } = await banco.from('v_ir_declaracao').select('id,status,itens,recebidos,faltam,checklist_enviado_em,honorario_pago_em,ano_base').in('id', ids); (ds || []).forEach(d => { decl[d.id] = d; }); }
  poeFunil(funil);
  const ufs = [...new Set(ops.map(o => o.uf).filter(Boolean))].sort();
  const ufSel = $('f-uf').value;
  $('f-uf').innerHTML = '<option value="">Estado</option>' + ufs.map(u => `<option${u === ufSel ? ' selected' : ''}>${u}</option>`).join('');
  desenhaLado(); desenha();
  if (aberto) { const o = ops.find(x => x.id === aberto.id); if (o) { aberto = o; desenhaGaveta(false); } }
}

function desenhaLado() {
  const it = (attr, k, nome, ico, n, on) => `<li><button type="button" data-${attr}="${k}" class="${on ? 'is-on' : ''}">${ico}<span title="${nome}">${nome}</span><b>${n || ''}</b></button></li>`;
  const ponto = c => `<span class="ui-ponto" style="--cor:${c}"></span>`;
  $('visoes').innerHTML = VISOES.map(([k, n]) => it('v', k, n, ponto(k === 'atrasadas' ? '#DC2626' : '#8A919C'), ops.filter(o => naVisao(o, k)).length, visao === k)).join('');
  const base = ops.filter(o => naVisao(o, visao));
  $('origens').innerHTML = Object.entries(ORIGEM).map(([k, n]) => [k, n, base.filter(o => o.origem === k).length]).filter(x => x[2])
    .map(([k, n, c]) => it('o', k, n, ponto('#7C5CDB'), c, origem === k)).join('');
  $('etiquetas').innerHTML = Object.entries(ETIQ).map(([k, [n, c]]) => it('e', k, n, ponto(c), base.filter(o => o.etiqueta === k).length, etiq === k)).join('');
  $('visao-cel').innerHTML = VISOES.map(([k, n]) => `<option value="${k}"${k === visao ? ' selected' : ''}>${n}</option>`).join('');
  $('t-nome').textContent = VISOES.find(v => v[0] === visao)?.[1] || 'CRM';
  const filtro = origem ? ORIGEM[origem] : etiq ? ETIQ[etiq][0] : '';
  $('f-ativo').hidden = !filtro;
  if (filtro) $('f-ativo').innerHTML = `<span class="pl-ind" style="--ind:#7C5CDB">${filtro}</span><button type="button" id="f-x" aria-label="Tirar filtro">×</button>`;
  document.querySelectorAll('.tf-vistas button').forEach(b => b.classList.toggle('is-on', b.dataset.v === vista));
}
document.querySelector('.tf-lado').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.v) { visao = b.dataset.v; guarda('visao', visao); origem = etiq = null; }
  else if (b.dataset.o) origem = origem === b.dataset.o ? null : b.dataset.o;
  else if (b.dataset.e) etiq = etiq === b.dataset.e ? null : b.dataset.e;
  else return;
  desenhaLado(); desenha();
});
$('visao-cel').onchange = () => { visao = $('visao-cel').value; guarda('visao', visao); desenhaLado(); desenha(); };
$('f-ativo').addEventListener('click', e => { if (e.target.id === 'f-x') { origem = etiq = null; desenhaLado(); desenha(); } });
['f-busca', 'f-resp', 'f-uf'].forEach(id => $(id).addEventListener('input', desenha));
document.querySelector('.tf-vistas').addEventListener('click', e => {
  const b = e.target.closest('button[data-v]'); if (!b) return;
  vista = b.dataset.v; guarda('vista', vista); desenhaLado(); desenha();
});

function filtrados() {
  const b = $('f-busca').value.trim().toLowerCase(), r = $('f-resp').value, uf = $('f-uf').value;
  return ops.filter(o => naVisao(o, vista === 'quadro' && ['pipeline', 'todas'].includes(visao) ? 'todas' : visao) &&
    (vista !== 'quadro' || visao !== 'pipeline' || o.etapa_papel === 'aberto') &&
    (!origem || o.origem === origem) && (!etiq || o.etiqueta === etiq) && (!uf || o.uf === uf) &&
    (!b || [o.empresa_nome, o.contato_nome, o.cidade, o.uf, o.telefone, o.email, o.demanda, o.parceiro, o.parceiro_resp].join(' ').toLowerCase().includes(b)) &&
    (!r || (r === '-' ? !o.responsavel_id : o.responsavel_id === r || o.proxima_resp_id === r)));
}

// ===== pedaços =====
const etiqHTML = o => o.etiqueta ? `<span class="pl-ind" style="--ind:${ETIQ[o.etiqueta][1]}">${ETIQ[o.etiqueta][0]}</span>` : '';
const ondeHTML = o => [o.cidade, o.uf].filter(Boolean).join('/');
function acaoHTML(o) {
  if (o.prox_compromisso) return `<span class="crm-quando" title="Próximo compromisso">${ICO.cal}${hora(o.prox_compromisso)}</span>`;
  if (!o.proxima_em) return '';
  const hoje = hojeISO();
  return `<span class="tf-prazo${o.proxima_em < hoje && o.etapa_papel === 'aberto' ? ' tf-prazo--atraso' : o.proxima_em === hoje ? ' tf-prazo--hoje' : ''}" title="Prazo da próxima ação">${o.proxima_em === hoje ? 'Hoje' : curta(o.proxima_em)}</span>`;
}
const ICO = {
  cal: '<svg viewBox="0 0 16 16"><rect x="2.5" y="3.5" width="11" height="10" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M2.5 6.5h11M5.5 2v3M10.5 2v3" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
  clip: '<svg viewBox="0 0 16 16"><path d="M10 4.5L5.5 9a1.6 1.6 0 0 0 2.3 2.3l5-5a3 3 0 0 0-4.3-4.3l-5 5a4.3 4.3 0 0 0 6.1 6.1L13 9.7" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>'
};
function rosto(o) {
  const id = o.responsavel_id;
  return id ? `<span class="ui-mini" title="${esc(nomeDe(id))}">${iniciais(nomeDe(id))}</span>` : '<span class="ui-mini ui-mini--vazio" title="Sem responsável">+</span>';
}
// proposta do lead: já existe, abre a mesma; senão nasce preenchida com os dados do card (Manu 16/12)
const linkProposta = o => o.proposta_id ? '../propostas/#' + o.proposta_id : '../propostas/?lead=' + o.id;
const textoProposta = o => o.proposta_id ? 'Ver proposta' : 'Fazer proposta';
const irMini = o => { const d = decl[o.ir_declaracao_id]; if (!d) return '';
  return `<div class="crm-ir"><div class="crm-ir__barra"><i style="width:${d.itens ? Math.round(100 * d.recebidos / d.itens) : 0}%"></i></div><small>${d.faltam ? `faltam ${d.faltam} de ${d.itens}` : 'documentos completos'}${d.checklist_enviado_em ? '' : ' · checklist não enviado'}${d.honorario_pago_em ? ' · pago' : ''}</small></div>`; };
const botaoProposta = o => (o.funil || 'empresas') === 'ir_pf' ? '' : o.proposta_id || o.etapa_papel !== 'ganho' ? `<a class="ui-btn crm-prop" draggable="false" href="${linkProposta(o)}">${textoProposta(o)}</a>` : '';
function cardHTML(o) {
  return `<article class="tf-card${o.atrasada ? ' tf-card--atraso' : ''}" draggable="true" data-id="${o.id}" tabindex="0">
    ${o.etiqueta ? `<div class="pl-card__top">${etiqHTML(o)}</div>` : ''}
    <p class="tf-card__t">${esc(o.empresa_nome)}</p>
    <p class="tf-card__emp">${esc([o.contato_nome, ondeHTML(o)].filter(Boolean).join(' · '))}</p>
    ${o.proxima_acao && o.etapa_papel !== 'ganho' ? `<p class="pl-prox"><b>Próxima:</b> ${esc(o.proxima_acao)}</p>` : ''}
    <div class="tf-card__pe">${acaoHTML(o)}${o.materiais ? `<span class="pl-docs-mini" title="Materiais">${ICO.clip}${o.materiais}</span>` : ''}${o.parceiro ? `<span class="crm-parc">${esc(o.parceiro)}</span>` : ''}<span class="pl-dias${o.dias_na_etapa > 14 && o.etapa_papel === 'aberto' ? ' is-muito' : ''}" title="Dias nesta etapa">${o.dias_na_etapa}d</span><div class="tf-resp">${rosto(o)}</div></div>
    ${irMini(o)}${botaoProposta(o)}
  </article>`;
}

function desenhaQuadro(os) {
  const cols = visao === 'pipeline' ? ETAPAS.filter(e => e.papel === 'aberto') : ETAPAS.filter(e => os.some(o => o.etapa === e.codigo) || ['pipeline', 'todas'].includes(visao));
  if (!cols.length) { $('corpo').innerHTML = '<p class="tf-nada">Nada aqui.</p>'; return; }
  $('corpo').innerHTML = `<div class="tf-quadro pl-quadro crm-quadro">${cols.map(e => {
    const cs = os.filter(o => o.etapa === e.codigo);
    return `<section class="tf-col${e.papel === 'ganho' ? ' pl-col--fim' : ''}" data-etapa="${e.codigo}">
      <header class="tf-col__cab"><span class="ui-ponto" style="--cor:${e.cor}"></span><b title="${esc(e.nome)}">${esc(e.nome)}</b><small>${cs.length || ''}</small></header>
      ${cs.map(cardHTML).join('') || '<p class="pl-col__vazio">Arraste um card para cá</p>'}
    </section>`;
  }).join('')}</div>`;
}
function desenhaLista(os) {
  if (!os.length) { $('corpo').innerHTML = '<p class="tf-nada">Nada aqui.</p>'; return; }
  const linhas = ETAPAS.map(e => [e, os.filter(o => o.etapa === e.codigo)]).filter(([, l]) => l.length);
  $('corpo').innerHTML = `<table class="tf-tab crm-tab"><thead><tr><th>Empresa</th><th class="c-cont">Contato</th><th class="c-onde">Onde</th><th class="c-orig">Origem</th><th class="c-prox">Próxima ação</th><th class="c-quando">Quando</th><th class="c-resp">Resp.</th></tr></thead><tbody>
    ${linhas.map(([e, l]) => `<tr class="crm-grupo"><td colspan="7"><span class="tf-st" style="--st:${e.cor}">${esc(e.nome)}</span> <small>${l.length}</small></td></tr>` +
      l.map(o => `<tr data-id="${o.id}" tabindex="0"><td><div class="tf-nome"><span class="tf-nome__t">${esc(o.empresa_nome)}</span>${etiqHTML(o)}</div></td>
        <td class="c-cont">${esc(o.contato_nome)}</td><td class="c-onde">${esc(ondeHTML(o))}</td><td class="c-orig">${esc(o.parceiro || ORIGEM[o.origem])}</td>
        <td class="c-prox">${esc(o.proxima_acao)}</td><td class="c-quando">${acaoHTML(o)}</td><td class="c-resp">${rosto(o)}</td></tr>`).join('')).join('')}
  </tbody></table>`;
}
function desenhaPainel() {
  const abertos = ops.filter(o => o.etapa_papel === 'aberto');
  const ganhos = ops.filter(o => o.etapa_papel === 'ganho');
  const mes = hojeISO().slice(0, 7);
  const n = (t, v, k, alerta) => `<button class="pl-num-c" type="button" data-painel="${k}"${alerta ? ' data-alerta="1"' : ''}><strong>${v}</strong><span>${t}</span></button>`;
  const porEtapa = ETAPAS.map(e => [e, ops.filter(o => o.etapa === e.codigo).length]);
  const max = Math.max(1, ...porEtapa.map(x => x[1]));
  const porOrigem = Object.entries(ORIGEM).map(([k, nm]) => [nm, ops.filter(o => o.origem === k).length, ops.filter(o => o.origem === k && o.etapa_papel === 'ganho').length]).filter(x => x[1]);
  const valor = abertos.reduce((s, o) => s + Number(o.valor_proposta || 0), 0);
  const repasse = ops.reduce((s, o) => s + Number(o.repasse_aberto || 0), 0);
  const taxa = ops.length ? Math.round(100 * ganhos.length / ops.length) : 0;
  $('corpo').innerHTML = `<div class="pl-painel">
    <div class="pl-nums">
      ${n('No pipeline', abertos.length, 'pipeline')}
      ${n('Ação atrasada', ops.filter(o => o.atrasada).length, 'atrasadas', ops.some(o => o.atrasada))}
      ${n('Sem próxima ação', ops.filter(o => naVisao(o, 'sem_acao')).length, 'sem_acao', ops.some(o => naVisao(o, 'sem_acao')))}
      ${n('Convertidos', ganhos.length, 'convertidos')}
      ${n('Convertidos no mês', ganhos.filter(o => String(o.fechado_em || '').startsWith(mes)).length, 'convertidos')}
      ${n('Conversão geral', taxa + '%', 'todas')}
      ${n(IR() ? 'Honorários em aberto (R$)' : 'Propostas em aberto (R$/mês)', valor ? reais(valor) : '·', 'pipeline')}
      ${n('Repasse ao parceiro a pagar', repasse ? reais(repasse) : '·', 'convertidos', repasse > 0)}
    </div>
    <div class="pl-duas">
      <div class="pl-bloco"><h3>Funil por etapa</h3><table class="pl-tab-p"><tbody>
        ${porEtapa.map(([e, c]) => `<tr><td>${esc(e.nome)}</td><td><div class="pl-barra"><i style="width:${100 * c / max}%;background:${e.cor}"></i></div></td><td class="n">${c}</td></tr>`).join('')}
      </tbody></table></div>
      <div class="pl-bloco"><h3>De onde vem <small>total · convertidos</small></h3><table class="pl-tab-p"><tbody>
        ${porOrigem.map(([nm, c, g]) => `<tr><td>${esc(nm)}</td><td class="n">${c}</td><td class="n">${g}</td></tr>`).join('')}
      </tbody></table></div>
    </div>
  </div>`;
}
function desenha() {
  const os = filtrados();
  $('total').textContent = vista === 'painel' ? '' : os.length + (os.length === 1 ? ' oportunidade' : ' oportunidades');
  vista === 'painel' ? desenhaPainel() : vista === 'quadro' ? desenhaQuadro(os) : desenhaLista(os);
  document.body.classList.remove('carregando');
}

$('corpo').addEventListener('click', e => {
  const t = e.target.closest('[data-painel]');
  if (t) { visao = t.dataset.painel; guarda('visao', visao); vista = 'lista'; guarda('vista', vista); desenhaLado(); desenha(); return; }
  if (e.target.closest('.crm-prop')) return;
  const c = e.target.closest('[data-id]'); if (c) abre(c.dataset.id);
});
$('corpo').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.target.closest('.crm-prop')) { const c = e.target.closest('[data-id]'); if (c) abre(c.dataset.id); } });

// arrastar: muda a etapa na hora; o histórico grava sozinho
let arrastando = null;
$('corpo').addEventListener('dragstart', e => { const c = e.target.closest('.tf-card'); if (c) { arrastando = c.dataset.id; c.classList.add('voando'); } });
$('corpo').addEventListener('dragend', e => { e.target.closest?.('.tf-card')?.classList.remove('voando'); document.querySelectorAll('.tf-col.alvo').forEach(x => x.classList.remove('alvo')); });
$('corpo').addEventListener('dragover', e => {
  const col = e.target.closest('.tf-col'); if (!col || !arrastando) return;
  e.preventDefault(); document.querySelectorAll('.tf-col.alvo').forEach(x => x !== col && x.classList.remove('alvo')); col.classList.add('alvo');
});
$('corpo').addEventListener('drop', async e => {
  const col = e.target.closest('.tf-col'); if (!col || !arrastando) return;
  e.preventDefault(); col.classList.remove('alvo');
  const id = arrastando; arrastando = null;
  await mudaEtapa(id, col.dataset.etapa);
});
async function mudaEtapa(id, etapa) {
  const o = ops.find(x => x.id === id); if (!o || o.etapa === etapa) return;
  const mud = { etapa };
  if (ETAPA[etapa].papel === 'perdido') {
    const m = prompt('Por que não converteu?', o.motivo_perda || '');
    if (m === null) return;
    mud.motivo_perda = m.trim() || null;
  }
  const { error } = await banco.from('crm_oportunidade').update(mud).eq('id', id);
  if (error) return avisa('Não moveu: ' + erro(error));
  avisa(`${o.empresa_nome} foi para ${ETAPA[etapa].nome}.`);
  await carrega();
  if (aberto?.id === id) recarregaGaveta();
}

// ===== diálogos =====
document.querySelectorAll('[data-fecha-dlg]').forEach(b => b.onclick = () => b.closest('dialog').close());
$('novo').onclick = () => {
  $('f-novo').reset(); $('n-resp').innerHTML = optsPes(P.id); $('n-prox').value = IR() ? 'Mandar orçamento do imposto de renda' : 'Agendar 1ª reunião';
  $('n-empresa').placeholder = IR() ? 'Nome do cliente (pessoa física)' : 'Nome da empresa ou do eletroposto';
  $('n-cpf-l').hidden = !IR(); $('n-carga').hidden = IR();
  $('n-demanda').placeholder = IR() ? 'Ex.: declaração completa, tem aluguel e dependentes' : 'Ex.: CNAE, regime e nota da recarga';
  $('dlg-novo').showModal(); $('n-empresa').focus();
};
$('n-origem').onchange = () => { if ($('n-origem').value === 'parceiro' && !$('n-parceiro').value) $('n-parceiro').value = 'Proxy Energy'; };
$('f-novo').onsubmit = async ev => {
  ev.preventDefault();
  const v = id => $(id).value.trim() || null;
  const linha = { empresa_nome: v('n-empresa'), contato_nome: v('n-contato'), telefone: v('n-tel'), email: v('n-email'), cidade: v('n-cidade'),
    uf: v('n-uf')?.toUpperCase() || null, origem: $('n-origem').value, parceiro: v('n-parceiro'), parceiro_resp: v('n-presp'),
    responsavel_id: v('n-resp'), demanda: v('n-demanda'), contexto: v('n-contexto'), proxima_acao: v('n-prox'),
    proxima_resp_id: v('n-resp'), proxima_em: v('n-prox') ? hojeISO() : null, indicado_em: hojeISO(), funil };
  if (IR()) {
    const cpf = ($('n-cpf').value || '').replace(/\D/g, '');
    if (cpf && cpf.length !== 11) return avisa('CPF com 11 números, por favor.');
    linha.cpf = cpf || null; linha.contato_nome = linha.contato_nome || linha.empresa_nome;
  }
  const { data, error } = await banco.from('crm_oportunidade').insert(linha).select('id').single();
  if (error) return avisa('Não criou: ' + erro(error));
  $('dlg-novo').close(); await carrega(); abre(data.id);
};

// ===== gaveta =====
const gav = $('gaveta');
gav.addEventListener('click', e => { if (e.target.closest('[data-fecha]')) fecha(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !gav.hidden && !document.querySelector('dialog[open]')) fecha(); });
function fecha() { gav.hidden = true; aberto = null; if (location.hash) history.replaceState(null, '', location.pathname + location.search); }
function abre(id) {
  const o = ops.find(x => x.id === id); if (!o) return;
  aberto = o; gav.hidden = false; history.replaceState(null, '', '#' + id);
  desenhaGaveta(true); recarregaGaveta(); desenhaIR(); $('d-miolo').scrollTop = 0;
}
const CAMPOS = [
  ['contato_nome', 'Contato', 'txt'], ['contato_cargo', 'Cargo', 'txt'], ['telefone', 'WhatsApp', 'txt'], ['email', 'E-mail', 'txt'],
  ['cidade', 'Cidade', 'txt'], ['uf', 'UF', 'uf'], ['momento', 'Momento', 'txt'], ['carregadores', 'Carregadores', 'num'],
  ['demanda', 'Demanda contábil', 'area'], ['origem', 'Origem', 'orig'], ['origem_detalhe', 'Detalhe da origem', 'txt'],
  ['parceiro', 'Parceiro', 'parc'], ['parceiro_resp', 'Quem indicou', 'txt'], ['responsavel_id', 'Responsável', 'pes'],
  ['indicado_em', 'Indicado em', 'data'], ['reuniao_em', 'Reunião conjunta', 'dh'], ['valor_proposta', 'Proposta (R$/mês)', 'din'],
  ['empresa_id', 'Cliente no sistema', 'emp'], ['fechado_em', 'Fechado em', 'data'], ['motivo_perda', 'Motivo de perda', 'area']
];
const CAMPOS_IR = [
  ['telefone', 'WhatsApp', 'txt'], ['email', 'E-mail', 'txt'], ['cpf', 'CPF', 'txt'], ['ir_ano_base', 'Ano-base', 'num'],
  ['cidade', 'Cidade', 'txt'], ['uf', 'UF', 'uf'], ['demanda', 'O que precisa', 'area'], ['origem', 'Origem', 'orig'],
  ['origem_detalhe', 'Detalhe da origem', 'txt'], ['responsavel_id', 'Responsável', 'pes'], ['indicado_em', 'Chegou em', 'data'],
  ['valor_proposta', 'Honorário (R$)', 'din'], ['fechado_em', 'Entregue em', 'data'], ['motivo_perda', 'Motivo de perda', 'area']
];
const PROX = [['proxima_acao', 'O quê', 'area'], ['proxima_resp_id', 'Quem', 'pes'], ['proxima_em', 'Até', 'data']];
const REP = [['repasse_pct', 'Percentual (%)', 'pct'], ['repasse_validado', 'Percentual validado', 'chk']];
function campoHTML(o, [col, rot, tp]) {
  const v = o[col];
  const opts = (lista, vazio) => `<option value="">${vazio}</option>` + lista.map(([k, n]) => `<option value="${k}"${String(v ?? '') === String(k) ? ' selected' : ''}>${esc(n)}</option>`).join('');
  let ctl;
  if (tp === 'pes') ctl = `<select class="ui-in" data-col="${col}">${optsPes(v)}</select>`;
  else if (tp === 'emp') ctl = `<select class="ui-in" data-col="${col}">${opts(emps.map(e => [e.id, e.nome_fantasia || e.razao_social]), 'Ainda não é cliente')}</select>`;
  else if (tp === 'orig') ctl = `<select class="ui-in" data-col="${col}">${Object.entries(ORIGEM).map(([k, n]) => `<option value="${k}"${v === k ? ' selected' : ''}>${n}</option>`).join('')}</select>`;
  else if (tp === 'num' || tp === 'din' || tp === 'pct') ctl = `<input class="ui-in" type="number" min="0"${tp === 'pct' ? ' max="100"' : ''} step="${tp === 'num' ? 1 : 0.01}" data-col="${col}" value="${esc(v ?? '')}">`;
  else if (tp === 'data') ctl = `<input class="ui-in" type="date" data-col="${col}" value="${esc(v ? String(v).slice(0, 10) : '')}">`;
  else if (tp === 'dh') { let s = ''; if (v) { const d = new Date(v); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); s = d.toISOString().slice(0, 16); } ctl = `<input class="ui-in" type="datetime-local" data-col="${col}" value="${s}">`; }
  else if (tp === 'chk') ctl = `<label class="tf-chk"><input type="checkbox" data-col="${col}"${v ? ' checked' : ''}> sim</label>`;
  else if (tp === 'area') ctl = `<textarea class="ui-in" rows="1" data-col="${col}">${esc(v)}</textarea>`;
  else ctl = `<input class="ui-in" data-col="${col}" value="${esc(v)}"${tp === 'uf' ? ' maxlength="2"' : ''}${tp === 'parc' ? ' list="parceiros"' : ''}>`;
  return `<div${tp === 'area' ? ' class="pl-largo"' : ''}><dt>${rot}</dt><dd>${ctl}</dd></div>`;
}
function desenhaGaveta(tudo) {
  const o = aberto; if (!o) return;
  $('d-onde').textContent = [ETAPA[o.etapa].nome, o.parceiro, `há ${o.dias_na_etapa} dia${o.dias_na_etapa === 1 ? '' : 's'} nesta etapa`].filter(Boolean).join(' · ');
  if (document.activeElement !== $('d-nome')) $('d-nome').textContent = o.empresa_nome;
  $('d-etapas').innerHTML = ETAPAS.map(e => `<button type="button" data-etapa="${e.codigo}" aria-pressed="${e.codigo === o.etapa}" style="--cor:${e.cor}">${esc(e.nome)}</button>`).join('');
  $('d-etiq').innerHTML = Object.entries(ETIQ).map(([k, [n, c]]) => `<button type="button" class="pl-chip" data-etiq="${k}" aria-pressed="${o.etiqueta === k}" style="--ind:${c}">${n}</button>`).join('');
  const tel = String(o.telefone || '').replace(/\D/g, '');
  $('a-whats').hidden = tel.length < 10;
  $('a-whats').href = tel.length >= 10 ? `https://wa.me/${tel.length <= 11 ? '55' + tel : tel}` : '#';
  const ir = (o.funil || 'empresas') === 'ir_pf';
  $('a-proposta').hidden = ir; $('a-proposta').href = linkProposta(o); $('a-proposta').textContent = textoProposta(o);
  $('a-plano').hidden = ir; $('a-plano').href = `../calculadoras/?${o.empresa_id ? 'empresa=' + o.empresa_id : 'lead=' + o.id}#comparar`;
  $('d-ir-sec').hidden = !ir; $('d-etiq-sec').hidden = ir;
  $('d-props-t').textContent = ir ? 'Cliente' : 'Contato e empresa';
  const dentro = el => el.contains(document.activeElement) && document.activeElement.dataset?.col;
  if (tudo || !dentro($('d-props'))) $('d-props').innerHTML = (ir ? CAMPOS_IR : CAMPOS).map(c => campoHTML(o, c)).join('');
  if (tudo || !dentro($('d-prox'))) $('d-prox').innerHTML = PROX.map(c => campoHTML(o, c)).join('');
  if (tudo || !dentro($('d-rep'))) $('d-rep').innerHTML = REP.map(c => campoHTML(o, c)).join('');
  if (tudo || document.activeElement !== $('d-contexto')) $('d-contexto').value = o.contexto || '';
  $('d-rep-sec').hidden = !o.parceiro || ir;
}
// 0101: checklist do imposto de renda dentro do card
async function desenhaIR() {
  const o = aberto; if (!o || (o.funil || 'empresas') !== 'ir_pf') return;
  if (!o.ir_declaracao_id) {
    $('d-ir-conta').textContent = '';
    $('d-ir').innerHTML = `<p class="crm-vazio">Ainda sem declaração. Quando o card for para Aprovado, a declaração do ano-base ${o.ir_ano_base || ''} é ligada sozinha (pelo CPF ou WhatsApp, sem duplicar) e o checklist aparece aqui.</p>
      <button type="button" class="ui-btn" id="ir-ligar">Ligar declaração agora</button>`;
    return;
  }
  const id = o.ir_declaracao_id;
  const [{ data: d }, { data: its }] = await Promise.all([
    banco.from('v_ir_declaracao').select('*').eq('id', id).maybeSingle(),
    banco.from('ir_item').select('id,tipo,status').eq('declaracao_id', id)
  ]);
  if (aberto?.id !== o.id || !d) return;
  const lista = (its || []).filter(i => !(i.status === 'dispensado' && i.tipo === 'documentos_pessoais')).sort((a, b) => (IR_TIPO[a.tipo]?.ordem ?? 0) - (IR_TIPO[b.tipo]?.ordem ?? 0));
  $('d-ir-conta').textContent = `${d.recebidos} de ${d.itens}`;
  $('d-ir').innerHTML = `<p class="crm-ir__sit">IR ${d.ano_base + 1} (ano-base ${d.ano_base}) · ${esc(IR_SIT[d.status] || d.status)} · ${d.checklist_enviado_em ? 'checklist enviado em ' + dataBR(d.checklist_enviado_em) : 'checklist ainda não enviado ao cliente'}</p>
    <div class="crm-ir"><div class="crm-ir__barra"><i style="width:${d.itens ? Math.round(100 * d.recebidos / d.itens) : 0}%"></i></div></div>
    <ul class="crm-ir__itens">${lista.map(i => `<li class="is-${i.status}"><span>${esc(IR_TIPO[i.tipo]?.nome || i.tipo)}</span><b>${IR_ST[i.status] || i.status}</b></li>`).join('')}</ul>
    <div class="pl-acoes"><button type="button" class="ui-btn ui-btn--pri" id="ir-enviar">Enviar checklist ao cliente</button><a class="ui-btn" href="../imposto-de-renda/#${id}">Abrir a declaração</a></div>`;
}
$('d-ir-sec').addEventListener('click', async e => {
  if (!aberto) return;
  if (e.target.closest('#ir-ligar')) {
    const { error } = await banco.rpc('ir_crm_vincular', { p_op: aberto.id });
    if (error) return avisa('Não ligou: ' + erro(error));
    avisa('Declaração ligada.'); await carrega(); desenhaIR(); recarregaGaveta();
  } else if (e.target.closest('#ir-enviar')) {
    await enviarChecklist('ir', aberto.ir_declaracao_id, aberto.telefone || '');
  }
});
document.addEventListener('close', e => { if (e.target.id?.startsWith?.('ckm') || e.target.querySelector?.('#ckm-url')) { carrega().then(desenhaIR); } }, true);
async function recarregaGaveta() {
  if (!aberto) return;
  const id = aberto.id;
  const [h, m, c, r] = await Promise.all([
    banco.from('crm_historico').select('*').eq('oportunidade_id', id).order('criado_em', { ascending: false }),
    banco.from('crm_material').select('*').eq('oportunidade_id', id).order('criado_em'),
    banco.from('crm_compromisso').select('*').eq('oportunidade_id', id).order('inicio'),
    banco.from('crm_recebimento').select('*').eq('oportunidade_id', id).order('competencia', { ascending: false })
  ]);
  if (aberto?.id !== id) return;
  const ms = m.data || [];
  $('d-mat-conta').textContent = ms.length || '';
  $('d-mat').innerHTML = ms.map(x => `<li><span class="crm-mat__tipo" data-t="${x.tipo}">${x.tipo === 'video' ? 'Vídeo' : x.tipo === 'documento' ? 'Doc' : 'Link'}</span><a href="${esc(x.link)}" target="_blank" rel="noopener">${esc(x.nome)}</a><button type="button" class="crm-x" data-mat-x="${x.id}" aria-label="Tirar">×</button></li>`).join('') || '<li class="crm-vazio">Nenhum material ainda.</li>';
  const cs = c.data || [];
  $('d-ag-conta').textContent = cs.filter(x => !x.feito).length || '';
  $('d-agenda').innerHTML = cs.map(x => `<li class="${x.feito ? 'is-feito' : new Date(x.inicio) < new Date() ? 'is-passou' : ''}">
      <label class="tf-chk"><input type="checkbox" data-comp-feito="${x.id}"${x.feito ? ' checked' : ''} aria-label="Feito"></label>
      <span class="crm-ag__q">${hora(x.inicio)}</span><span class="crm-ag__t"><b>${TIPO_AG[x.tipo]}</b> ${esc(x.titulo)}${x.local ? ` · ${/^https?:/.test(x.local) ? `<a href="${esc(x.local)}" target="_blank" rel="noopener">link</a>` : esc(x.local)}` : ''}</span>
      <span class="crm-ag__r">${esc(nomeDe(x.responsavel_id))}</span><button type="button" class="crm-x" data-comp-x="${x.id}" aria-label="Apagar">×</button></li>`).join('')
    + `<li class="crm-vazio"><button type="button" class="ui-btn" data-comp-novo>+ Marcar</button></li>`;
  const rs = r.data || [];
  $('d-rec').innerHTML = rs.map(x => `<li><span>${dataBR(x.competencia).slice(3)}</span><span>Recebido ${reais(x.valor_recebido)}</span><b>Repasse ${reais(x.valor_repasse)} (${Number(x.repasse_pct)}%)</b>
      ${x.repasse_pago_em ? `<span class="crm-pago">Pago ${dataBR(x.repasse_pago_em)}</span>` : `<button type="button" class="ui-btn" data-rec-pago="${x.id}">Marcar pago</button>`}
      ${x.comprovante_link ? `<a href="${esc(x.comprovante_link)}" target="_blank" rel="noopener">comprovante</a>` : ''}</li>`).join('');
  const hs = h.data || [];
  $('d-hist').innerHTML = hs.map(x => {
    const quem = x.autor_nome || nomeDe(x.pessoa_id) || 'Sistema';
    const o = x.tipo === 'etapa' ? `moveu de <b>${esc(ETAPA[x.de_etapa]?.nome)}</b> para <b>${esc(ETAPA[x.para_etapa]?.nome)}</b>`
      : x.tipo === 'criado' ? 'criou a oportunidade' : x.tipo === 'importado' ? 'trouxe do Trello' : '';
    return `<li><span class="ui-mini">${iniciais(quem)}</span><span><b>${esc(quem)}</b> ${o} <small>${hora(x.criado_em)}</small>${x.tipo === 'nota' ? `<em>${esc(x.texto)}</em>` : ''}</span></li>`;
  }).join('');
}

$('d-etapas').addEventListener('click', e => { const b = e.target.closest('[data-etapa]'); if (b && aberto) mudaEtapa(aberto.id, b.dataset.etapa); });
$('d-etiq').addEventListener('click', async e => {
  const b = e.target.closest('[data-etiq]'); if (!b || !aberto) return;
  const v = aberto.etiqueta === b.dataset.etiq ? null : b.dataset.etiq;
  const { error } = await banco.from('crm_oportunidade').update({ etiqueta: v }).eq('id', aberto.id);
  if (error) return avisa('Não salvou.');
  carrega();
});
async function salvaCampo(el) {
  if (!aberto) return;
  const col = el.dataset.col;
  let v = el.type === 'checkbox' ? el.checked : el.value.trim();
  if (v === '') v = null;
  if (['carregadores', 'ir_ano_base'].includes(col) && v != null) v = parseInt(v, 10);
  if (col === 'cpf' && v) { v = v.replace(/\D/g, ''); if (v.length !== 11) return avisa('CPF com 11 números, por favor.'); }
  if (['valor_proposta', 'repasse_pct'].includes(col) && v != null) v = Number(String(v).replace(',', '.'));
  if (col === 'uf' && v) v = v.toUpperCase();
  if (col === 'reuniao_em' && v) v = new Date(v).toISOString();
  const { error } = await banco.from('crm_oportunidade').update({ [col]: v }).eq('id', aberto.id);
  if (error) return avisa('Não salvou: ' + erro(error));
  aberto[col] = v; el.blur?.();
  if (col === 'reuniao_em' && v && ['indicacao', 'contato_feito'].includes(aberto.etapa)) {
    if (confirm('Reunião marcada. Passar para "Reunião agendada" e pôr na agenda?')) {
      await banco.from('crm_compromisso').insert({ oportunidade_id: aberto.id, titulo: 'Reunião conjunta · ' + aberto.empresa_nome, tipo: 'reuniao', inicio: v, fim: new Date(new Date(v).getTime() + 3600e3).toISOString(), responsavel_id: aberto.responsavel_id || P.id });
      await mudaEtapa(aberto.id, 'reuniao_agendada'); return;
    }
  }
  carrega();
}
['d-props', 'd-prox', 'd-rep'].forEach(id => $(id).addEventListener('change', e => { const el = e.target.closest('[data-col]'); if (el) salvaCampo(el); }));
$('d-contexto').addEventListener('change', async () => {
  if (!aberto) return;
  const { error } = await banco.from('crm_oportunidade').update({ contexto: $('d-contexto').value.trim() || null }).eq('id', aberto.id);
  if (error) avisa('Não salvou o contexto.'); else { aberto.contexto = $('d-contexto').value; avisa('Contexto salvo.'); }
});
$('d-nome').addEventListener('blur', async () => {
  const t = $('d-nome').textContent.trim();
  if (!aberto || t.length < 2 || t === aberto.empresa_nome) { if (aberto) $('d-nome').textContent = aberto.empresa_nome; return; }
  const { error } = await banco.from('crm_oportunidade').update({ empresa_nome: t }).eq('id', aberto.id);
  if (error) return avisa('Não salvou o nome.');
  carrega();
});
$('d-nome').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('d-nome').blur(); } });

$('d-mat-novo').onsubmit = async ev => {
  ev.preventDefault(); if (!aberto) return;
  const { error } = await banco.from('crm_material').insert({ oportunidade_id: aberto.id, nome: $('m-nome').value.trim(), link: $('m-link').value.trim(), tipo: $('m-tipo').value });
  if (error) return avisa('Não adicionou: ' + erro(error));
  $('d-mat-novo').reset(); carrega(); recarregaGaveta();
};
$('d-mat').addEventListener('click', async e => {
  const b = e.target.closest('[data-mat-x]'); if (!b || !confirm('Tirar este material?')) return;
  await banco.from('crm_material').delete().eq('id', b.dataset.matX); carrega(); recarregaGaveta();
});

// agenda do card
function abreComp() {
  if (!aberto) return;
  $('f-comp').reset();
  $('c-titulo').value = (['indicacao', 'contato_feito'].includes(aberto.etapa) ? 'Reunião de diagnóstico · ' : 'Retorno · ') + aberto.empresa_nome;
  const d = new Date(Date.now() + 864e5); d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  $('c-dia').value = d.toISOString().slice(0, 10); $('c-hora').value = '10:00';
  $('c-resp').innerHTML = optsPes(aberto.responsavel_id || P.id);
  $('dlg-comp').showModal();
}
$('a-agenda').onclick = abreComp;
$('d-agenda').addEventListener('click', async e => {
  if (e.target.closest('[data-comp-novo]')) return abreComp();
  const x = e.target.closest('[data-comp-x]');
  if (x && confirm('Apagar da agenda?')) { await banco.from('crm_compromisso').delete().eq('id', x.dataset.compX); carrega(); recarregaGaveta(); }
});
$('d-agenda').addEventListener('change', async e => {
  const c = e.target.closest('[data-comp-feito]'); if (!c) return;
  await banco.from('crm_compromisso').update({ feito: c.checked }).eq('id', c.dataset.compFeito); carrega(); recarregaGaveta();
});
$('f-comp').onsubmit = async ev => {
  ev.preventDefault(); if (!aberto) return;
  const ini = new Date(`${$('c-dia').value}T${$('c-hora').value}`);
  const linha = { oportunidade_id: aberto.id, titulo: $('c-titulo').value.trim(), tipo: $('c-tipo').value, inicio: ini.toISOString(),
    fim: new Date(ini.getTime() + 60e3 * +$('c-dur').value).toISOString(), responsavel_id: $('c-resp').value || null,
    local: $('c-local').value.trim() || null, observacao: $('c-obs').value.trim() || null };
  const { error } = await banco.from('crm_compromisso').insert(linha);
  if (error) return avisa('Não marcou: ' + erro(error));
  $('dlg-comp').close();
  if ($('c-tipo').value === 'reuniao' && ['indicacao', 'contato_feito'].includes(aberto.etapa)) {
    await banco.from('crm_oportunidade').update({ etapa: 'reuniao_agendada', reuniao_em: linha.inicio }).eq('id', aberto.id);
    avisa('Na agenda. O card foi para Reunião agendada.');
  } else avisa('Na agenda.');
  carrega(); recarregaGaveta();
};

// repasse
$('d-rec-novo').onclick = () => {
  if (!aberto) return;
  $('f-rec').reset(); $('r-mes').value = hojeISO().slice(0, 7); $('r-pct').value = aberto.repasse_pct ?? '';
  $('dlg-rec').showModal();
};
$('f-rec').onsubmit = async ev => {
  ev.preventDefault(); if (!aberto) return;
  const { error } = await banco.from('crm_recebimento').insert({ oportunidade_id: aberto.id, competencia: $('r-mes').value + '-01',
    valor_recebido: Number($('r-valor').value), repasse_pct: Number($('r-pct').value), repasse_vence: $('r-vence').value || null,
    comprovante_link: $('r-comp').value.trim() || null });
  if (error) return avisa('Não lançou: ' + erro(error));
  $('dlg-rec').close(); carrega(); recarregaGaveta();
};
$('d-rec').addEventListener('click', async e => {
  const b = e.target.closest('[data-rec-pago]'); if (!b) return;
  const link = prompt('Link do comprovante do Pix (pode deixar vazio):', '');
  if (link === null) return;
  const mud = { repasse_pago_em: hojeISO() }; if (link.trim()) mud.comprovante_link = link.trim();
  await banco.from('crm_recebimento').update(mud).eq('id', b.dataset.recPago); carrega(); recarregaGaveta();
});

$('d-nota').onsubmit = async ev => {
  ev.preventDefault(); const t = $('d-nota-txt').value.trim(); if (!t || !aberto) return;
  const { error } = await banco.from('crm_historico').insert({ oportunidade_id: aberto.id, tipo: 'nota', texto: t });
  if (error) return avisa('Não anotou.');
  $('d-nota-txt').value = ''; recarregaGaveta();
};
$('a-apagar').onclick = async () => {
  if (!aberto || !confirm(`Apagar "${aberto.empresa_nome}" do CRM? Some das listas; o histórico fica guardado.`)) return;
  const { error } = await banco.from('crm_oportunidade').update({ ativo: false }).eq('id', aberto.id);
  if (error) return avisa('Não apagou.');
  fecha(); carrega();
};

await carrega();
if (location.hash.length > 30) { const h = location.hash.slice(1), o = todas.find(x => x.id === h); if (o && (o.funil || 'empresas') !== funil) { poeFunil(o.funil); desenhaLado(); desenha(); } abre(h); }
