// Sistema Coleve · Imposto de renda (Manu 18/12/2026, checklist oficial da Coleve)
// Lista de declarações, checklist de cada uma, marcar recebido, conferido, dispensado ou recusado (com motivo).
// O acesso Gov.br é só um marcador: a senha NUNCA é guardada. Arquivos chegam pelo WhatsApp (função whatsapp_docs).
import { banco, quemSou } from '../conexao.js?v=2';
import { enviarChecklist } from '../checklist/enviar.js?v=2';

const eu = await quemSou().catch(() => null);
if (!eu?.pessoa?.ativo || eu.pessoa.tipo !== 'equipe') { location.replace('../../entrar/'); throw 0; }
const P = eu.pessoa;
if (P.area === 'marketing' && !['admin', 'gestor'].includes(P.papel)) { location.replace('../'); throw 0; }

const FUNCAO = 'https://hnuxwonsaijfxeqojlie.supabase.co/functions/v1/whatsapp_docs';
const $ = id => document.getElementById(id);
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const dia = d => d ? new Date(d).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '';
const fone = t => { const d = String(t || '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, ''); return d.length >= 10 ? `(${d.slice(0, 2)}) ${d.slice(2, -4)}-${d.slice(-4)}` : t || ''; };
const cpfBR = c => c ? c.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4') : '';
let avisoT; const avisa = t => { $('aviso').textContent = t; clearTimeout(avisoT); avisoT = setTimeout(() => { $('aviso').textContent = ''; }, 6000); };
const SIT = { coletando: 'Coletando documentos', conferencia: 'Em conferência', transmitida: 'Transmitida', cancelada: 'Cancelada' };
const ST = { pendente: 'Falta', recebido: 'Recebido', conferido: 'Conferido', recusado: 'Recusado', dispensado: 'Não se aplica' };

$('nome').textContent = P.nome;
$('avatar').textContent = (P.nome || '?').split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase();
$('papel').textContent = P.papel === 'admin' ? 'Acesso total' : 'Equipe';
$('sair').onclick = async () => { await banco.auth.signOut(); location.replace('../../entrar/'); };
document.querySelectorAll('[data-fecha]').forEach(b => { b.onclick = () => b.closest('dialog').close(); });

const [{ data: emps }, { data: equipe }, { data: tipos }] = await Promise.all([
  banco.from('empresa').select('id,razao_social,nome_fantasia,codigo_dominio').eq('ativo', true).order('razao_social'),
  banco.from('pessoa').select('id,nome').eq('tipo', 'equipe').eq('ativo', true).order('nome'),
  banco.from('ir_item_tipo').select('*').order('ordem')
]);
const TIPO = Object.fromEntries((tipos || []).map(t => [t.codigo, t]));
const anoPadrao = new Date().getFullYear() - 1;
$('f-ano').innerHTML = [anoPadrao + 1, anoPadrao, anoPadrao - 1, anoPadrao - 2].map(a => `<option value="${a}"${a === anoPadrao ? ' selected' : ''}>Ano-base ${a} (IR ${a + 1})</option>`).join('');
$('f-ano').onchange = carrega;

let vista = 'abertas', decls = [];
async function carrega() {
  let q = banco.from('v_ir_declaracao').select('*').eq('ano_base', +$('f-ano').value).order('nome');
  q = vista === 'abertas' ? q.in('status', ['coletando', 'conferencia']) : q.eq('status', vista);
  const { data, error } = await q;
  if (error) { $('lista').innerHTML = '<p class="gu-vazio">Não deu para carregar. Atualize a página.</p>'; return; }
  decls = data || [];
  $('total').textContent = decls.length ? `${decls.length} ${decls.length === 1 ? 'declaração' : 'declarações'}` : '';
  $('lista').innerHTML = decls.length ? `<section class="gu-card">${decls.map(d => `<div class="ir-linha" data-id="${d.id}" role="button" tabindex="0">
      <div><b>${esc(d.nome)}</b><small>${[cpfBR(d.cpf), fone(d.telefone), d.empresa_nome && 'sócio de ' + d.empresa_nome, d.responsavel_nome].filter(Boolean).map(esc).join(' · ')}</small></div>
      <div><div class="ir-barra"><i style="width:${d.itens ? Math.round(100 * d.recebidos / d.itens) : 0}%"></i></div><small>${d.recebidos} de ${d.itens} itens${d.faltam ? ' · faltam ' + d.faltam : ''}</small></div>
      <small>${esc(SIT[d.status])}</small></div>`).join('')}</section>`
    : `<p class="gu-vazio">${vista === 'abertas' ? 'Nenhuma declaração em andamento neste ano-base.' : 'Nada aqui.'}</p>`;
}
$('lista').addEventListener('click', e => { const id = e.target.closest('[data-id]')?.dataset.id; if (id) abre(id); });
$('lista').addEventListener('keydown', e => { if (e.key === 'Enter') { const id = e.target.closest('[data-id]')?.dataset.id; if (id) abre(id); } });

// ===== uma declaração =====
let atual, itens = [];
async function abre(id) {
  const [{ data: d }, { data: its }, { data: arqs }] = await Promise.all([
    banco.from('v_ir_declaracao').select('*').eq('id', id).single(),
    banco.from('ir_item').select('*').eq('declaracao_id', id),
    banco.from('ir_arquivo').select('id,item_id,nome,origem,criado_em,ir_item!inner(declaracao_id)').eq('ir_item.declaracao_id', id).order('criado_em')
  ]);
  if (!d) return avisa('Declaração não encontrada.');
  atual = d;
  itens = (its || []).sort((a, b) => (TIPO[a.tipo]?.ordem ?? 0) - (TIPO[b.tipo]?.ordem ?? 0)).map(i => ({ ...i, arquivos: (arqs || []).filter(a => a.item_id === i.id) }));
  $('dl-t').textContent = d.nome;
  $('dl-sub').textContent = [`IR ${d.ano_base + 1} (ano-base ${d.ano_base})`, cpfBR(d.cpf), fone(d.telefone), d.email, d.empresa_nome && 'sócio de ' + d.empresa_nome].filter(Boolean).join(' · ');
  $('dl-status').value = d.status;
  $('dl-resp').innerHTML = '<option value="">Sem responsável</option>' + (equipe || []).map(p => `<option value="${p.id}"${p.id === d.responsavel_id ? ' selected' : ''}>${esc(p.nome)}</option>`).join('');
  desenhaItens();
  if (!$('d-decl').open) $('d-decl').showModal();
  history.replaceState(null, '', '#' + id);
}
function desenhaItens() {
  $('dl-itens').innerHTML = itens.map(i => {
    const t = TIPO[i.tipo] || { nome: i.tipo };
    const b = (acao, rot) => `<button class="ui-btn" type="button" data-acao="${acao}">${rot}</button>`;
    const acoes = t.marcador
      ? (i.status === 'pendente' ? b('recebido', i.tipo === 'acesso_govbr' ? 'Já passou' : 'Tem') : b('pendente', 'Desfazer')) + (i.status !== 'dispensado' ? b('dispensado', 'Não se aplica') : '')
      : [i.status !== 'conferido' && i.status !== 'dispensado' && b('conferido', 'Conferido'), i.status === 'pendente' && b('recebido', 'Recebido'),
         i.status !== 'recusado' && i.status !== 'pendente' && i.status !== 'dispensado' && b('recusado', 'Recusar'),
         i.status !== 'dispensado' && i.status === 'pendente' && b('dispensado', 'Não se aplica'), i.status !== 'pendente' && b('pendente', 'Voltar a faltar')].filter(Boolean).join('');
    return `<div class="ir-item" data-item="${i.id}"><div><b>${esc(t.nome)}</b><span class="ir-st ir-st--${i.status}">${ST[i.status]}</span>
        <small>${esc(i.observacao || t.explica || '')}${i.atualizado_em && i.status !== 'pendente' ? ' · ' + dia(i.atualizado_em) : ''}</small>${i.resposta ? `<p class="ir-resp">O cliente escreveu: ${esc(i.resposta)}</p>` : ''}</div>
      <div class="ir-acoes">${acoes}</div>
      ${i.arquivos.length ? `<div class="ir-arqs">${i.arquivos.map(a => `<button type="button" data-arq="${a.id}" title="${a.origem === 'whatsapp' ? 'Chegou pelo WhatsApp' : a.origem === 'cliente' ? 'O cliente mandou pelo checklist' : 'Entrou pela equipe'}">${esc(a.nome)}</button>`).join('')}</div>` : ''}</div>`;
  }).join('');
}

let pendente;
$('dl-itens').addEventListener('click', async e => {
  const arq = e.target.closest('[data-arq]'); if (arq) return ver(arq.dataset.arq, arq.textContent);
  const bt = e.target.closest('[data-acao]'); if (!bt) return;
  const i = itens.find(x => x.id === bt.closest('[data-item]').dataset.item), acao = bt.dataset.acao;
  if (acao === 'dispensado' || acao === 'recusado') {
    pendente = { i, acao };
    $('m-t').textContent = acao === 'dispensado' ? 'Não se aplica' : 'Recusar';
    $('m-item').textContent = TIPO[i.tipo]?.nome || i.tipo;
    $('m-obs').value = ''; $('m-obs').placeholder = acao === 'dispensado' ? 'Ex.: não tem dependentes' : 'Ex.: informe ilegível, pedir de novo';
    return $('d-motivo').showModal();
  }
  await marca(i, acao, acao === 'pendente' ? null : i.observacao && !['dispensado', 'recusado'].includes(i.status) ? i.observacao : null);
});
$('f-motivo').onsubmit = async e => {
  e.preventDefault();
  if ($('m-obs').value.trim().length < 3) return avisa('Escreva o motivo.');
  $('m-ok').disabled = true;
  const ok = await marca(pendente.i, pendente.acao, $('m-obs').value.trim());
  $('m-ok').disabled = false;
  if (ok) $('d-motivo').close();
};
async function marca(i, status, observacao) {
  const { error } = await banco.from('ir_item').update({ status, observacao }).eq('id', i.id);
  if (error) { avisa('Não salvou: ' + error.message); return false; }
  await abre(atual.id); carrega();
  return true;
}
$('dl-status').onchange = async () => {
  const { error } = await banco.from('ir_declaracao').update({ status: $('dl-status').value }).eq('id', atual.id);
  if (error) return avisa('Não salvou: ' + error.message);
  avisa('Situação: ' + SIT[$('dl-status').value]); carrega();
};
$('dl-resp').onchange = async () => {
  const { error } = await banco.from('ir_declaracao').update({ responsavel_id: $('dl-resp').value || null }).eq('id', atual.id);
  if (error) return avisa('Não salvou: ' + error.message);
  avisa('Responsável salvo.'); carrega();
};
$('dl-checklist').onclick = () => enviarChecklist('ir', atual.id, atual.telefone || '');
$('d-decl').addEventListener('close', () => history.replaceState(null, '', location.pathname));

let verUrl;
async function ver(id, nome) {
  avisa('Abrindo o documento...');
  try {
    const { data: { session } } = await banco.auth.getSession();
    const r = await fetch(FUNCAO, { method: 'POST', headers: { Authorization: 'Bearer ' + session.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ acao: 'ver', id, de: 'ir' }) });
    if (!r.ok) throw 0;
    const blob = await r.blob(); verUrl = URL.createObjectURL(blob);
    if (!/pdf|image/.test(blob.type)) { const a = document.createElement('a'); a.href = verUrl; a.download = nome; a.click(); $('aviso').textContent = ''; return; }
    $('ver-nome').textContent = nome; $('ver-pdf').src = verUrl; $('aviso').textContent = '';
    $('d-ver').showModal();
  } catch { avisa('Não deu para abrir o documento.'); }
}
$('d-ver').addEventListener('close', () => { $('ver-pdf').src = 'about:blank'; URL.revokeObjectURL(verUrl); });

// ===== nova declaração =====
$('nova').onclick = () => {
  $('f-nova').reset(); $('n-ano').value = +$('f-ano').value;
  $('n-emp').innerHTML = '<option value="">Nenhum</option>' + (emps || []).map(e => `<option value="${e.id}">${esc((e.codigo_dominio ? e.codigo_dominio + ' · ' : '') + (e.nome_fantasia || e.razao_social))}</option>`).join('');
  $('d-nova').showModal();
};
function cpfValido(c) {
  if (!/^\d{11}$/.test(c) || /^(\d)\1+$/.test(c)) return false;
  const dv = n => { let s = 0; for (let i = 0; i < n; i++) s += +c[i] * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
  return dv(9) === +c[9] && dv(10) === +c[10];
}
$('f-nova').onsubmit = async e => {
  e.preventDefault();
  const cpf = $('n-cpf').value.replace(/\D/g, '') || null, tel = $('n-tel').value.trim();
  if (cpf && !cpfValido(cpf)) return avisa('CPF inválido.');
  if (tel && tel.replace(/\D/g, '').length < 10) return avisa('WhatsApp com DDD, por favor.');
  $('n-ok').disabled = true;
  const { data, error } = await banco.from('ir_declaracao').insert({
    nome: $('n-nome').value.trim(), cpf, telefone: tel || null, email: $('n-email').value.trim() || null, ano_base: +$('n-ano').value,
    primeira_declaracao: $('n-primeira').checked, empresa_id: $('n-emp').value || null, responsavel_id: P.id
  }).select('id').single();
  $('n-ok').disabled = false;
  if (error) return avisa(error.code === '23505' ? 'Já existe declaração deste CPF neste ano-base.' : 'Não criou: ' + error.message);
  $('d-nova').close();
  if (+$('f-ano').value !== +$('n-ano').value) $('f-ano').value = $('n-ano').value;
  await carrega(); abre(data.id);
};

document.querySelectorAll('[data-v]').forEach(b => { b.onclick = () => {
  vista = b.dataset.v;
  document.querySelectorAll('[data-v]').forEach(x => { x.classList.toggle('is-on', x === b); x.setAttribute('aria-pressed', x === b); });
  carrega();
}; });

await carrega();
document.body.classList.remove('carregando');
if (location.hash.length > 30) abre(location.hash.slice(1));
