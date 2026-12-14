// Sistema Coleve · reuniões comerciais (pedido do Manu, 14/12/2026)
// Reunião com quem ainda não é cliente = oportunidade do CRM. Agendada → feita (o que foi tratado vai pro WhatsApp da pessoa)
// → proposta (botão "Fazer proposta" liga a proposta ao lead; ao enviar, o banco passa o lead para Proposta / Negociação).
import { banco, quemSou } from '../../../conexao.js?v=2';

const eu = await quemSou().catch(() => null);
if (!eu?.pessoa?.ativo || eu.pessoa.tipo !== 'equipe') { location.replace('../../../../entrar/'); throw 0; }
const P = eu.pessoa;

const $ = id => document.getElementById(id);
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const iniciais = n => (n || '?').split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase();
const soDig = t => String(t || '').replace(/\D/g, '');
const avisa = t => { $('aviso').textContent = t; if (t) setTimeout(() => { if ($('aviso').textContent === t) $('aviso').textContent = ''; }, 6000); };
const ETAPA = { reuniao_agendada: ['Agendada', 'st--novo'], reuniao_realizada: ['Reunião feita', 'st--env'], proposta: ['Proposta enviada', 'st--lido'] };
const ETAPAS = Object.keys(ETAPA);
const local = d => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); };
const quando = d => new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

$('nome').textContent = P.nome;
$('avatar').textContent = iniciais(P.nome);
$('papel').textContent = P.papel === 'admin' ? 'Equipe · acesso total' : 'Equipe';
$('sair').onclick = async () => { await banco.auth.signOut(); location.replace('../../../../entrar/'); };

const { data: equipe } = await banco.from('pessoa').select('id,nome').eq('tipo', 'equipe').eq('ativo', true).order('nome');
$('c-resp').innerHTML = (equipe || []).map(p => `<option value="${p.id}"${p.id === P.id ? ' selected' : ''}>${esc(p.nome)}</option>`).join('');

let lista = [], atual = null;
async function carrega() {
  const { data, error } = await banco.from('crm_oportunidade')
    .select('id,empresa_nome,contato_nome,contato_cargo,telefone,email,cidade,uf,etapa,reuniao_em,responsavel_id,reuniao_resumo,reuniao_resumo_enviado_em,proposta_id,valor_proposta')
    .eq('ativo', true).in('etapa', ETAPAS).is('empresa_id', null).order('reuniao_em', { ascending: false, nullsFirst: false });
  if (error) return avisa('Não deu para carregar: ' + error.message);
  lista = data || [];
  $('total').textContent = `· ${lista.length}`;
  const nomes = new Map((equipe || []).map(p => [p.id, p.nome]));
  $('lista').innerHTML = lista.map(o => {
    const d = o.reuniao_em ? new Date(o.reuniao_em) : null;
    const [et, cor] = ETAPA[o.etapa];
    const resp = nomes.get(o.responsavel_id);
    return `<button type="button" class="rn-card" data-id="${o.id}">
      <span class="rn-card__topo"><span class="rn-data">${d ? `<b>${d.toLocaleDateString('pt-BR', { day: '2-digit' })}</b>${d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}` : '<b>?</b>'}</span><em class="st ${cor}">${et}</em></span>
      <b class="rn-card__t">${esc(o.empresa_nome)}</b>
      <small>${esc(o.contato_nome || 'contato a preencher')}${o.contato_cargo ? ' · ' + esc(o.contato_cargo) : ''}</small>
      <small class="rn-card__tel">${esc(o.telefone || 'sem WhatsApp')}</small>
      <span class="rn-card__pe"><span>${o.reuniao_resumo_enviado_em ? 'Resumo enviado' : o.reuniao_resumo ? 'Resumo a enviar' : 'Sem resumo'}${o.proposta_id ? ' · proposta' + (o.valor_proposta ? ' R$ ' + Number(o.valor_proposta).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '') : ''}</span>${resp ? `<span class="mini" title="${esc(resp)}">${iniciais(resp)}</span>` : ''}</span>
    </button>`;
  }).join('') || '<p class="fv">Nenhuma reunião comercial ainda. Use "+ Reunião comercial" para marcar a reunião com quem ainda não é cliente: ela entra no CRM como lead.</p>';
}

function abre(o) {
  atual = o || null;
  $('c-h').textContent = o ? o.empresa_nome : 'Nova reunião comercial';
  $('c-etapa').textContent = o ? 'Reunião comercial · ' + ETAPA[o.etapa][0] : 'Reunião comercial · entra no CRM como lead';
  $('c-empresa').value = o?.empresa_nome || '';
  $('c-contato').value = o?.contato_nome || '';
  $('c-cargo').value = o?.contato_cargo || '';
  $('c-tel').value = o?.telefone || '';
  $('c-email').value = o?.email || '';
  $('c-cidade').value = o?.cidade || '';
  $('c-resp').value = o?.responsavel_id || P.id;
  $('c-quando').value = o?.reuniao_em ? local(o.reuniao_em) : local(new Date());
  $('c-resumo').value = o?.reuniao_resumo || '';
  $('c-enviado').textContent = o?.reuniao_resumo_enviado_em ? 'Resumo enviado em ' + quando(o.reuniao_resumo_enviado_em) + '.' : '';
  $('c-whats').hidden = !o;
  $('c-crm').hidden = !o;
  $('c-proposta').hidden = !o;
  if (o) {
    $('c-crm').href = '../../../crm/#' + o.id;
    $('c-proposta').textContent = o.proposta_id ? 'Ver proposta' : 'Fazer proposta';
    $('c-proposta').href = o.proposta_id ? '../../../propostas/#' + o.proposta_id
      : '../../../propostas/?nova=1&' + new URLSearchParams({ op: o.id, razao: o.empresa_nome, contato: o.contato_nome || '', tel: o.telefone || '', email: o.email || '', municipio: o.cidade || '', uf: o.uf || '' });
  }
  $('gaveta').hidden = false;
  $('c-empresa').focus();
}
function fecha() { $('gaveta').hidden = true; atual = null; }

function campos() {
  return {
    empresa_nome: $('c-empresa').value.trim(),
    contato_nome: $('c-contato').value.trim() || null,
    contato_cargo: $('c-cargo').value.trim() || null,
    telefone: $('c-tel').value.trim() || null,
    email: $('c-email').value.trim() || null,
    cidade: $('c-cidade').value.trim() || null,
    responsavel_id: $('c-resp').value || P.id,
    reuniao_em: new Date($('c-quando').value).toISOString(),
    reuniao_resumo: $('c-resumo').value.trim() || null
  };
}

// salva; reunião que já passou e tem resumo = reunião feita
async function salva() {
  const c = campos();
  const feita = c.reuniao_resumo || new Date(c.reuniao_em) <= new Date();
  if (atual) {
    if (atual.etapa === 'reuniao_agendada' && feita) c.etapa = 'reuniao_realizada';
    const { error } = await banco.from('crm_oportunidade').update(c).eq('id', atual.id);
    if (error) { avisa('Não salvou: ' + error.message); return null; }
    if (c.reuniao_em !== atual.reuniao_em) {
      await banco.from('crm_compromisso').update({ inicio: c.reuniao_em, fim: new Date(new Date(c.reuniao_em).getTime() + 3600e3).toISOString() })
        .eq('oportunidade_id', atual.id).eq('tipo', 'reuniao').eq('feito', false);
    }
    return atual.id;
  }
  const { data, error } = await banco.from('crm_oportunidade')
    .insert({ ...c, etapa: feita ? 'reuniao_realizada' : 'reuniao_agendada', origem: 'outro', origem_detalhe: 'Reunião comercial' })
    .select('id').single();
  if (error) { avisa('Não salvou: ' + error.message); return null; }
  await banco.from('crm_compromisso').insert({ oportunidade_id: data.id, titulo: 'Reunião comercial · ' + c.empresa_nome, tipo: 'reuniao',
    inicio: c.reuniao_em, fim: new Date(new Date(c.reuniao_em).getTime() + 3600e3).toISOString(), responsavel_id: c.responsavel_id, feito: !!feita });
  return data.id;
}

async function reabre(id) {
  await carrega();
  const o = lista.find(x => x.id === id);
  if (o) abre(o); else fecha();
}

$('f-c').addEventListener('submit', async e => {
  e.preventDefault();
  $('c-salva').disabled = true;
  const id = await salva();
  $('c-salva').disabled = false;
  if (!id) return;
  avisa('Salvo. O lead está no CRM.');
  await reabre(id);
});

// envia o que foi tratado: abre o WhatsApp da pessoa com o texto pronto e marca a reunião como feita
$('c-whats').addEventListener('click', async () => {
  const resumo = $('c-resumo').value.trim();
  if (!resumo) { $('c-resumo').focus(); return avisa('Escreva o que foi tratado antes de enviar.'); }
  const tel = soDig($('c-tel').value);
  if (tel.length < 10) { $('c-tel').focus(); return avisa('Falta o WhatsApp da pessoa (com DDD).'); }
  const id = await salva(); if (!id) return;
  const nome = ($('c-contato').value.trim().split(' ')[0]) || '';
  const txt = `Olá${nome ? ', ' + nome : ''}! Obrigado pela reunião. Segue o que tratamos:\n\n${resumo}\n\nQualquer dúvida, estou à disposição.\n${P.nome} · Coleve`;
  window.open(`https://wa.me/${tel.length <= 11 ? '55' + tel : tel}?text=${encodeURIComponent(txt)}`, '_blank');
  await banco.from('crm_oportunidade').update({ reuniao_resumo_enviado_em: new Date().toISOString(),
    ...(atual?.etapa === 'reuniao_agendada' ? { etapa: 'reuniao_realizada' } : {}) }).eq('id', id);
  await banco.from('crm_historico').insert({ oportunidade_id: id, tipo: 'nota', texto: 'Resumo da reunião enviado pelo WhatsApp:\n' + resumo });
  await banco.from('crm_compromisso').update({ feito: true }).eq('oportunidade_id', id).eq('tipo', 'reuniao');
  avisa('WhatsApp aberto com o resumo. A reunião ficou como feita.');
  await reabre(id);
});

$('nova').onclick = () => abre(null);
$('lista').addEventListener('click', e => { const c = e.target.closest('.rn-card'); if (c) abre(lista.find(o => o.id === c.dataset.id)); });
document.querySelectorAll('[data-fecha]').forEach(x => x.addEventListener('click', fecha));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('gaveta').hidden) fecha(); });

await carrega();
if (location.hash.length > 30) { const o = lista.find(x => x.id === location.hash.slice(1)); if (o) abre(o); }
document.body.classList.remove('carregando');
