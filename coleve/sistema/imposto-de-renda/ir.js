// Sistema Coleve · Imposto de renda (Manu 18/12/2026, checklist oficial da Coleve; lado do escritório nas migrações 0094 a 0098,
// comparação com os vídeos do fornecedor em coleve-sistema/docs/ir_video_conferir_2026-12-18.md)
// Painel do ano, lista com alertas, e a declaração: documentos, conferência, resultado e Receita, honorário, entrega e mensagens, histórico.
// O acesso gov.br é só um marcador: a senha NUNCA é guardada. Mensagem ao cliente só sai no clique da equipe (ir_enviar).
import { banco, quemSou } from '../conexao.js?v=2';
import { enviarChecklist } from '../checklist/enviar.js?v=2';
import { colunas } from '../graficos.js?v=4';

const eu = await quemSou().catch(() => null);
if (!eu?.pessoa?.ativo || eu.pessoa.tipo !== 'equipe') { location.replace('../../entrar/'); throw 0; }
const P = eu.pessoa;
if (P.area === 'marketing' && !['admin', 'gestor'].includes(P.papel)) { location.replace('../'); throw 0; }

const FUNCAO = 'https://hnuxwonsaijfxeqojlie.supabase.co/functions/v1/whatsapp_docs';
const CHECKLIST = 'https://hnuxwonsaijfxeqojlie.supabase.co/functions/v1/checklist';
const $ = id => document.getElementById(id);
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const dia = d => d ? new Date(String(d).length === 10 ? d + 'T12:00:00' : d).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '';
const quando = d => d ? new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }) : '';
const fone = t => { const d = String(t || '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, ''); return d.length >= 10 ? `(${d.slice(0, 2)}) ${d.slice(2, -4)}-${d.slice(-4)}` : t || ''; };
const cpfBR = c => c ? c.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4') : '';
const brl = v => (+v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const num = t => { const s = String(t ?? '').trim(); if (!s) return null; const n = +s.replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'); return Number.isFinite(n) ? n : NaN; };
const numTxt = v => v == null ? '' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
let avisoT; const avisa = t => { $('aviso').textContent = t; clearTimeout(avisoT); avisoT = setTimeout(() => { $('aviso').textContent = ''; }, 6000); };
const SIT = { coletando: 'Coletando documentos', conferencia: 'Em preenchimento e conferência', transmitida: 'Transmitida', finalizada: 'Finalizada', cancelada: 'Cancelada' };
const ST = { pendente: 'Falta', recebido: 'Recebido', conferido: 'Conferido', recusado: 'Recusado', dispensado: 'Não se aplica' };
const RES = { restituir: 'Restituir', pagar: 'Pagar', sem_imposto: 'Sem imposto' };
const REC = { aguardando: 'Aguardando processamento', em_processamento: 'Em processamento', com_pendencia: 'Com pendência (malha)', em_restituicao: 'Em restituição', processada: 'Processada', restituicao_paga: 'Restituição paga' };
const HON = { a_orcar: 'A orçar', enviado: 'Orçamento enviado', aprovado: 'Aprovado', recusado: 'Recusado', cortesia: 'Cortesia' };
const SAIDA = { declaracao: 'Declaração', recibo: 'Recibo', darf: 'DARF', outro: 'Outro' };
const msgErro = e => { const m = String(e?.message || e || ''); return m.charAt(0).toUpperCase() + m.slice(1); };

$('nome').textContent = P.nome;
$('avatar').textContent = (P.nome || '?').split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase();
$('papel').textContent = P.papel === 'admin' ? 'Acesso total' : 'Equipe';
$('sair').onclick = async () => { await banco.auth.signOut(); location.replace('../../entrar/'); };
document.querySelectorAll('[data-fecha]').forEach(b => { b.onclick = () => b.closest('dialog').close(); });
$('r-quotas').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8].map(n => `<option value="${n}">${n === 1 ? 'Quota única' : 'Até ' + n + ' quotas'}</option>`).join('');
$('h-parc').innerHTML = '<option value="">À vista</option>' + [2, 3, 4, 5, 6, 10, 12].map(n => `<option value="${n}">${n}x</option>`).join('');

const [{ data: emps }, { data: equipe }, { data: tipos }, { data: ctipos }, { data: cfg }, { data: prazos }] = await Promise.all([
  banco.from('empresa').select('id,razao_social,nome_fantasia,codigo_dominio').eq('ativo', true).order('razao_social'),
  banco.from('pessoa').select('id,nome').eq('tipo', 'equipe').eq('ativo', true).order('nome'),
  banco.from('ir_item_tipo').select('*').order('ordem'),
  banco.from('ir_conferencia_tipo').select('*').eq('ativo', true).order('ordem'),
  banco.from('ir_config').select('lembrete_ligado').maybeSingle(),
  banco.from('ir_prazo').select('*')
]);
const TIPO = Object.fromEntries((tipos || []).map(t => [t.codigo, t]));
const CTIPO = Object.fromEntries((ctipos || []).map(t => [t.codigo, t]));
const NOME = Object.fromEntries((equipe || []).map(p => [p.id, p.nome]));
const anoPadrao = new Date().getFullYear() - 1;
$('f-ano').innerHTML = [anoPadrao + 1, anoPadrao, anoPadrao - 1, anoPadrao - 2].map(a => `<option value="${a}"${a === anoPadrao ? ' selected' : ''}>Ano-base ${a} (IR ${a + 1})</option>`).join('');

// ===================================================================== lista + painel
let vista = 'abertas', alerta = null, todasAno = [], historico = [];
const ALERTAS = {
  faltam: { nome: 'Documentos faltando', f: d => ['coletando', 'conferencia'].includes(d.status) && d.faltam > 0 },
  prontas: { nome: 'Prontas para conferir', f: d => d.status === 'coletando' && d.faltam === 0 },
  sem_checklist: { nome: 'Checklist não enviado', f: d => d.status === 'coletando' && !d.checklist_enviado_em },
  saldo_negativo: { nome: 'Saldo negativo', f: d => d.saldo_negativo, ruim: true },
  malha: { nome: 'Malha ou pendência na Receita', f: d => d.receita_situacao === 'com_pendencia', ruim: true },
  quotas: { nome: 'Quotas em atraso', f: d => d.quotas_atrasadas > 0, ruim: true },
  irpfm: { nome: 'IRPFM (acima de R$ 600 mil)', f: d => d.irpfm },
  autorizacao: { nome: 'Autorização a validar (30 dias)', f: d => d.procuracao === 'aguardando_validacao', ruim: true },
  procuracao: { nome: 'Autorização vencendo ou vencida', f: d => d.procuracao_alerta && d.procuracao !== 'aguardando_validacao' },
  honorario: { nome: 'Honorário vencido', f: d => d.honorario_vencido && d.status !== 'cancelada', ruim: true },
  a_orcar: { nome: 'Sem orçamento enviado', f: d => d.status !== 'cancelada' && d.honorario_status === 'a_orcar' }
};

async function carrega() {
  const ano = +$('f-ano').value;
  const [{ data, error }, { data: hist }] = await Promise.all([
    banco.from('v_ir_declaracao').select('*').eq('ano_base', ano).order('nome'),
    banco.from('ir_declaracao').select('ano_base,resultado,resultado_valor,status').gte('ano_base', ano - 4).lte('ano_base', ano).neq('status', 'cancelada')
  ]);
  if (error) { $('lista').innerHTML = '<p class="gu-vazio">Não deu para carregar. Atualize a página.</p>'; return; }
  todasAno = data || []; historico = hist || [];
  painel(); lista();
}

function painel() {
  const ano = +$('f-ano').value, ds = todasAno.filter(d => d.status !== 'cancelada');
  const conta = s => ds.filter(d => d.status === s).length;
  const soma = (rows, r) => rows.filter(d => d.resultado === r).reduce((s, d) => s + (+d.resultado_valor || 0), 0);
  const ant = historico.filter(h => h.ano_base === ano - 1);
  const rest = soma(ds, 'restituir'), pag = soma(ds, 'pagar'), restA = soma(ant, 'restituir'), pagA = soma(ant, 'pagar');
  const varia = (a, b) => b ? `<span class="pn-st ${a >= b ? 'pn-st--ok' : 'pn-st--at'}">${a >= b ? '+' : ''}${Math.round((a - b) / b * 100)}% contra IR ${ano}</span>` : '';
  const pz = (prazos || []).find(p => p.exercicio === ano + 1);
  const dias = pz ? Math.ceil((new Date(pz.prazo + 'T23:59:59') - new Date()) / 864e5) : null;
  const liq = d => (+d.honorario_valor || 0) * (1 - (+d.honorario_desconto || 0) / 100);
  const hon = ds.filter(d => +d.honorario_valor > 0 && !['recusado', 'cortesia'].includes(d.honorario_status));
  const recebido = hon.filter(d => d.honorario_pago_em).reduce((s, d) => s + liq(d), 0);
  const aReceber = hon.filter(d => !d.honorario_pago_em && d.honorario_status === 'aprovado').reduce((s, d) => s + liq(d), 0);
  const orcado = hon.filter(d => !d.honorario_pago_em && d.honorario_status !== 'aprovado').reduce((s, d) => s + liq(d), 0);
  const kpis = `<div class="pn-kpis">
    <div class="pn-kpi"><small>Declarações ${dias != null ? `<span class="pn-st ${dias < 15 ? 'pn-st--ruim' : dias < 45 ? 'pn-st--at' : 'pn-st--ok'}">${dias >= 0 ? `prazo em ${dias} dia${dias === 1 ? '' : 's'}` : 'prazo encerrado'}</span>` : ''}</small>
      <strong>${ds.length}</strong><span>${conta('coletando')} coletando · ${conta('conferencia')} em conferência · ${conta('transmitida')} transmitidas · ${conta('finalizada')} finalizadas${pz ? ` · prazo ${dia(pz.prazo)}${pz.previsto ? ' (previsto)' : ''}` : ''}</span></div>
    <div class="pn-kpi"><small>Total a restituir ${varia(rest, restA)}</small><strong>${brl(rest)}</strong><span>${ds.filter(d => d.resultado === 'restituir').length} declarações</span></div>
    <div class="pn-kpi"><small>Total a pagar ${varia(pag, pagA)}</small><strong>${brl(pag)}</strong><span>${ds.filter(d => d.resultado === 'pagar').length} declarações · ${ds.filter(d => d.modelo === 'completa').length} completas, ${ds.filter(d => d.modelo === 'simplificada').length} simplificadas</span></div>
    <div class="pn-kpi"><small>Honorários do IR</small><strong>${brl(recebido)}</strong><span>recebidos · ${brl(aReceber)} aprovados a receber · ${brl(orcado)} em orçamento</span></div></div>`;
  const chips = Object.entries(ALERTAS).map(([k, a]) => { const n = todasAno.filter(a.f).length; return n || alerta === k
    ? `<button type="button" class="ir-chip${a.ruim ? ' ir-chip--ruim' : ''}${alerta === k ? ' is-on' : ''}" data-alerta="${k}" aria-pressed="${alerta === k}">${esc(a.nome)} <b>${n}</b></button>` : ''; }).join('');
  $('painel').innerHTML = kpis + `<div class="ir-alertas"><b>Alertas</b>${chips || '<span class="gu-obs">Nenhum alerta neste ano-base.</span>'}</div>
    <div class="ir-graficos"><div class="gu-card ir-gf"><h3>Últimos 5 anos</h3><div id="gf-anos"></div></div><div class="gu-card ir-gf"><h3>Por responsável</h3><div id="gf-resp"></div></div></div>`;
  const anos = [ano - 4, ano - 3, ano - 2, ano - 1, ano].map(a => { const h = historico.filter(x => x.ano_base === a);
    return { rotulo: 'IR ' + (a + 1), valores: [soma(h, 'restituir'), soma(h, 'pagar')], dica: `<b>IR ${a + 1}</b><span>Restituir ${brl(soma(h, 'restituir'))} · Pagar ${brl(soma(h, 'pagar'))}</span>` }; });
  colunas($('gf-anos'), { titulo: 'Restituir e pagar por ano', dados: anos, series: [{ nome: 'Restituir', cor: '#1A71FF' }, { nome: 'Pagar', cor: '#E5484D' }], altura: 170 });
  const resp = {}; ds.forEach(d => { const n = (d.responsavel_nome || 'Sem responsável').split(' ').slice(0, 2).join(' '); resp[n] ??= [0, 0]; resp[n][['transmitida', 'finalizada'].includes(d.status) ? 1 : 0]++; });
  colunas($('gf-resp'), { titulo: 'Declarações por responsável', formato: v => String(Math.round(v)), dados: Object.entries(resp).map(([n, v]) => ({ rotulo: n, valores: v, dica: `<b>${esc(n)}</b><span>${v[0]} em andamento · ${v[1]} transmitidas</span>` })),
    series: [{ nome: 'Em andamento', cor: '#8AA9E8' }, { nome: 'Transmitidas', cor: '#1E7A4C' }], altura: 170 });
}
$('painel').addEventListener('click', e => { const b = e.target.closest('[data-alerta]'); if (!b) return; alerta = alerta === b.dataset.alerta ? null : b.dataset.alerta; painel(); lista(); });

const validarTxt = d => d.procuracao_validar_dias == null ? 'Validar autorização' : d.procuracao_validar_dias < 0 ? 'Autorização: prazo de validar passou' : d.procuracao_validar_dias === 0 ? 'Autorização: validar hoje' : `Autorização vence a validação em ${d.procuracao_validar_dias} dia${d.procuracao_validar_dias === 1 ? '' : 's'}`;
function lista() {
  const q = $('f-busca').value.trim().toLowerCase(), qd = q.replace(/\D/g, '');
  let ds = todasAno;
  if (!alerta) ds = ds.filter(d => vista === 'todas' ? true : vista === 'abertas' ? ['coletando', 'conferencia'].includes(d.status) : d.status === vista);
  else ds = ds.filter(ALERTAS[alerta].f);
  if ($('f-minhas').checked) ds = ds.filter(d => d.responsavel_id === P.id);
  if (q) ds = ds.filter(d => d.nome.toLowerCase().includes(q) || (d.email || '').toLowerCase().includes(q) || (qd.length >= 3 && (d.cpf || '').includes(qd)));
  $('filtro-alerta').hidden = !alerta;
  $('filtro-alerta').innerHTML = alerta ? `Filtrando: <b>${esc(ALERTAS[alerta].nome)}</b> <button type="button" class="ui-btn" id="tira-alerta">Limpar</button>` : '';
  if (alerta) $('tira-alerta').onclick = () => { alerta = null; painel(); lista(); };
  $('total').textContent = ds.length ? `${ds.length} ${ds.length === 1 ? 'declaração' : 'declarações'}` : '';
  const sinais = d => [d.saldo_negativo && ['ruim', 'Saldo negativo'], d.receita_situacao === 'com_pendencia' && ['ruim', 'Malha'], d.quotas_atrasadas > 0 && ['ruim', 'Quota atrasada'],
    d.honorario_vencido && ['ruim', 'Honorário vencido'], d.irpfm && ['at', 'IRPFM'], d.procuracao === 'aguardando_validacao' && ['ruim', validarTxt(d)], d.procuracao_alerta && d.procuracao !== 'aguardando_validacao' && ['at', 'Autorização'], d.conf_problemas > 0 && !d.saldo_negativo && ['ruim', 'Problema na conferência']]
    .filter(Boolean).map(([c, t]) => `<span class="pn-st pn-st--${c}">${t}</span>`).join('');
  if ($('f-quadro').checked && ds.length) {
    const COL = [['coletando', 'Coletando documentos'], ['conferencia', 'Preenchimento e conferência'], ['transmitida', 'Transmitida'], ['finalizada', 'Finalizada'], ['cancelada', 'Cancelada']];
    $('lista').innerHTML = `<div class="ir-quadro">${COL.filter(([s]) => s !== 'cancelada' || ds.some(d => d.status === s)).map(([s, n]) => { const cs = ds.filter(d => d.status === s);
      return `<section class="ir-col"><h3>${n} <b>${cs.length}</b></h3>${cs.map(d => `<div class="ir-card" data-id="${d.id}" role="button" tabindex="0"><b>${esc(d.nome)}</b>
        <small>${s === 'coletando' ? `faltam ${d.faltam} de ${d.itens}` : s === 'conferencia' ? (d.conf_problemas ? `${d.conf_problemas} problema(s)` : `${d.conf_pendentes} a conferir`) : esc(d.receita_situacao ? REC[d.receita_situacao] : d.resultado ? RES[d.resultado] + (d.resultado !== 'sem_imposto' ? ' ' + brl(d.resultado_valor) : '') : '')}</small>
        <small>${esc(HON[d.honorario_status] || '')}${d.responsavel_nome ? ' · ' + esc(d.responsavel_nome.split(' ')[0]) : ''}</small><div class="ir-sinais">${sinais(d)}</div></div>`).join('')}</section>`; }).join('')}</div>`;
    return;
  }
  $('lista').innerHTML = ds.length ? `<section class="gu-card">${ds.map(d => `<div class="ir-linha" data-id="${d.id}" role="button" tabindex="0">
      <div><b>${esc(d.nome)}</b><small>${[cpfBR(d.cpf), fone(d.telefone), d.empresa_nome && 'sócio de ' + d.empresa_nome, d.responsavel_nome].filter(Boolean).map(esc).join(' · ')}</small><div class="ir-sinais">${sinais(d)}</div></div>
      <div><div class="ir-barra"><i style="width:${d.itens ? Math.round(100 * d.recebidos / d.itens) : 0}%"></i></div><small>${d.recebidos} de ${d.itens} itens${d.faltam ? ' · faltam ' + d.faltam : ''}</small></div>
      <div><small>${esc(d.resultado ? RES[d.resultado] + (d.resultado !== 'sem_imposto' ? ' ' + brl(d.resultado_valor) : '') : 'Resultado a calcular')}</small><small>${esc(HON[d.honorario_status] || '')}${+d.honorario_valor ? ' · ' + brl(d.honorario_valor) : ''}${d.honorario_pago_em ? ' · pago' : ''}</small></div>
      <small>${esc(SIT[d.status])}</small></div>`).join('')}</section>`
    : `<p class="gu-vazio">${alerta ? 'Nenhuma declaração com este alerta.' : vista === 'abertas' ? 'Nenhuma declaração em andamento neste ano-base.' : 'Nada aqui.'}</p>`;
}
$('lista').addEventListener('click', e => { const id = e.target.closest('[data-id]')?.dataset.id; if (id) abre(id); });
$('lista').addEventListener('keydown', e => { if (e.key === 'Enter') { const id = e.target.closest('[data-id]')?.dataset.id; if (id) abre(id); } });
$('f-ano').onchange = () => { alerta = null; carrega(); };
$('f-busca').oninput = lista;
$('f-minhas').onchange = lista;
$('f-quadro').onchange = lista;
document.querySelectorAll('[data-v]').forEach(b => { b.onclick = () => {
  vista = b.dataset.v; alerta = null;
  document.querySelectorAll('[data-v]').forEach(x => { x.classList.toggle('is-on', x === b); x.setAttribute('aria-pressed', x === b); });
  painel(); lista();
}; });

// ===================================================================== uma declaração
let atual, itens = [], confs = [], quotas = [], saidas = [], eventos = [], anterior = null;
async function abre(id) {
  const [{ data: d }, { data: its }, { data: arqs }, { data: cs }, { data: qs }, { data: ss }, { data: ev }] = await Promise.all([
    banco.from('v_ir_declaracao').select('*').eq('id', id).single(),
    banco.from('ir_item').select('*').eq('declaracao_id', id),
    banco.from('ir_arquivo').select('id,item_id,nome,origem,criado_em,ir_item!inner(declaracao_id)').eq('ir_item.declaracao_id', id).order('criado_em'),
    banco.from('ir_conferencia').select('*').eq('declaracao_id', id),
    banco.from('ir_quota').select('*').eq('declaracao_id', id).order('numero'),
    banco.from('ir_saida').select('*').eq('declaracao_id', id).order('criado_em'),
    banco.from('ir_evento').select('*').eq('declaracao_id', id).order('em', { ascending: false }).limit(100)
  ]);
  if (!d) return avisa('Declaração não encontrada.');
  atual = d;
  const [{ data: ant }, { data: anos }] = await Promise.all([
    d.origem_id ? banco.from('ir_declaracao').select('ano_base,honorario_valor,honorario_desconto').eq('id', d.origem_id).maybeSingle() : Promise.resolve({ data: null }),
    d.cpf ? banco.from('ir_declaracao').select('id,ano_base,status,resultado,resultado_valor').eq('cpf', d.cpf).order('ano_base', { ascending: false }) : Promise.resolve({ data: [] })
  ]);
  anterior = ant;
  itens = (its || []).sort((a, b) => (TIPO[a.tipo]?.ordem ?? 0) - (TIPO[b.tipo]?.ordem ?? 0)).map(i => ({ ...i, arquivos: (arqs || []).filter(a => a.item_id === i.id) }));
  confs = (cs || []).sort((a, b) => (CTIPO[a.tipo]?.ordem ?? 0) - (CTIPO[b.tipo]?.ordem ?? 0));
  quotas = qs || []; saidas = ss || []; eventos = ev || [];
  $('dl-t').textContent = d.nome;
  $('dl-sub').textContent = [`IR ${d.ano_base + 1} (ano-base ${d.ano_base})`, cpfBR(d.cpf), d.email, d.empresa_nome && 'sócio de ' + d.empresa_nome, d.primeira_declaracao && 'primeira declaração', d.retificadora && 'retificadora'].filter(Boolean).join(' · ');
  $('dl-anos').innerHTML = (anos || []).length > 1 ? 'Outros anos: ' + anos.map(a => a.id === d.id ? `<b>IR ${a.ano_base + 1}</b>`
    : `<button type="button" class="ir-ano" data-ano="${a.id}" title="${esc(SIT[a.status])}${a.resultado ? ' · ' + esc(RES[a.resultado]) + (a.resultado !== 'sem_imposto' ? ' ' + brl(a.resultado_valor) : '') : ''}">IR ${a.ano_base + 1}</button>`).join(' ') : '';
  $('dl-status').value = d.status;
  $('dl-resp').innerHTML = '<option value="">Sem responsável</option>' + (equipe || []).map(p => `<option value="${p.id}"${p.id === d.responsavel_id ? ' selected' : ''}>${esc(p.nome)}</option>`).join('');
  $('dl-tel').value = fone(d.telefone);
  $('dl-drive').hidden = !d.drive_pasta_id; if (d.drive_pasta_id) $('dl-drive').href = 'https://drive.google.com/drive/folders/' + d.drive_pasta_id;
  $('dl-checklist').hidden = !['coletando', 'conferencia'].includes(d.status);
  desenhaResumo(); desenhaItens(); desenhaConf(); preencheRes(); desenhaQuotas(); preencheHon(); desenhaSaidas(); desenhaHist();
  $('dl-lembrete').textContent = cfg?.lembrete_ligado
    ? (d.lembrete_pausado ? 'Lembretes automáticos pausados nesta declaração.' : 'Lembretes automáticos ligados (pendências a cada 3 dias, quota na véspera e no dia, honorário vencido).')
    : 'Lembretes automáticos ao cliente: desligados (só com o ok do Alex). Por enquanto, só as mensagens acima, por clique.';
  if (cfg?.lembrete_ligado) $('dl-lembrete').insertAdjacentHTML('beforeend', ` <button class="ui-btn" type="button" id="pausa">${d.lembrete_pausado ? 'Retomar' : 'Pausar nesta declaração'}</button>`);
  if (!$('d-decl').open) $('d-decl').showModal();
  history.replaceState(null, '', '#' + id);
}
$('dl-anos').addEventListener('click', e => { const b = e.target.closest('[data-ano]'); if (b) abre(b.dataset.ano); });

function desenhaResumo() {
  const d = atual, prox = quotas.find(q => !q.pago_em);
  const cel = (rot, val, cls = '') => `<div class="ir-res-c ${cls}"><small>${rot}</small><b>${esc(val)}</b></div>`;
  $('dl-resumo').innerHTML = [
    cel('Documentos', d.faltam ? `faltam ${d.faltam} de ${d.itens}` : 'completos', d.faltam ? 'is-at' : 'is-ok'),
    cel('Conferência', d.conf_problemas ? `${d.conf_problemas} problema${d.conf_problemas > 1 ? 's' : ''}` : d.conf_pendentes ? `${d.conf_pendentes} a conferir` : 'feita', d.conf_problemas ? 'is-ruim' : d.conf_pendentes ? '' : 'is-ok'),
    cel('Resultado', d.resultado ? RES[d.resultado] + (d.resultado !== 'sem_imposto' ? ' ' + brl(d.resultado_valor) : '') : 'a calcular'),
    cel('Receita', d.receita_situacao ? REC[d.receita_situacao] : 'sem consulta', d.receita_situacao === 'com_pendencia' ? 'is-ruim' : ''),
    cel('Autorização de acesso', d.procuracao === 'aguardando_validacao' ? validarTxt(d) + ' (até ' + dia(d.procuracao_validar_ate) + ')' : d.procuracao === 'valida' ? 'válida' + (d.procuracao_validade ? ' até ' + dia(d.procuracao_validade) : '') : { nao_tem: 'não tem', pedida: 'pedida', vencida: 'vencida', cancelada: 'cancelada' }[d.procuracao] || 'não informada', d.procuracao === 'aguardando_validacao' ? 'is-ruim' : d.procuracao_alerta ? 'is-at' : ''),
    cel('Próxima quota', prox ? `${prox.numero}ª · ${dia(prox.vencimento)}` : quotas.length ? 'todas pagas' : 'nenhuma', prox && prox.vencimento < hoje ? 'is-ruim' : ''),
    cel('Honorário', (HON[d.honorario_status] || '') + (+d.honorario_valor ? ' · ' + brl(d.honorario_valor * (1 - (+d.honorario_desconto || 0) / 100)) : '') + (d.honorario_pago_em ? ' · pago' : ''), d.honorario_vencido ? 'is-ruim' : d.honorario_pago_em ? 'is-ok' : '')
  ].join('');
  const passos = [['Orçamento', ['aprovado', 'cortesia'].includes(d.honorario_status) || !!d.honorario_pago_em], ['Documentos', d.faltam === 0], ['Conferência', d.conf_pendentes === 0 && d.conf_problemas === 0],
    ['Transmissão', ['transmitida', 'finalizada'].includes(d.status)], ['Entrega', d.status === 'finalizada']];
  $('dl-passos').innerHTML = passos.map(([n, ok], i) => `<li class="${ok ? 'is-ok' : ''}"><span>${ok ? '✓' : i + 1}</span>${n}</li>`).join('');
}

// ---------- documentos do checklist
function desenhaItens() {
  $('dl-itens').innerHTML = itens.map(i => {
    const t = TIPO[i.tipo] || { nome: i.tipo };
    const b = (acao, rot) => `<button class="ui-btn" type="button" data-acao="${acao}">${rot}</button>`;
    const acoes = t.marcador
      ? (i.status === 'pendente' ? b('recebido', i.tipo === 'acesso_govbr' ? 'Já passou' : 'Tem') : b('pendente', 'Desfazer')) + (i.status !== 'dispensado' ? b('dispensado', 'Não se aplica') : '')
      : [`<label class="ui-btn" title="Anexar arquivo neste item">Anexar<input type="file" hidden multiple data-anexa></label>`,
         i.status !== 'conferido' && i.status !== 'dispensado' && b('conferido', 'Conferido'), i.status === 'pendente' && b('recebido', 'Recebido'),
         i.status !== 'recusado' && i.status !== 'pendente' && i.status !== 'dispensado' && b('recusado', 'Recusar'),
         i.status === 'pendente' && b('dispensado', 'Não se aplica'), i.status !== 'pendente' && b('pendente', 'Voltar a faltar')].filter(Boolean).join('');
    const an = i.anterior;
    const ant = an && (an.resposta || (an.arquivos || []).length || an.nao_tinha)
      ? `<p class="ir-resp ir-resp--ant">Ano anterior: ${an.nao_tinha ? 'não tinha' : esc([an.resposta, (an.arquivos || []).join(', ')].filter(Boolean).join(' · '))}</p>` : '';
    return `<div class="ir-item" data-item="${i.id}"><div><b>${esc(t.nome)}</b><span class="ir-st ir-st--${i.status}">${ST[i.status]}</span>
        <small>${esc(i.observacao || String(t.explica || '').replaceAll('{ano}', atual.ano_base))}${i.atualizado_em && i.status !== 'pendente' ? ' · ' + dia(i.atualizado_em) : ''}</small>${i.resposta ? `<p class="ir-resp">O cliente escreveu: ${esc(i.resposta)}</p>` : ''}${ant}</div>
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
    pendente = { tabela: 'ir_item', i, acao };
    $('m-t').textContent = acao === 'dispensado' ? 'Não se aplica' : 'Recusar';
    $('m-item').textContent = TIPO[i.tipo]?.nome || i.tipo;
    $('m-obs').value = ''; $('m-obs').placeholder = acao === 'dispensado' ? 'Ex.: não tem dependentes' : 'Ex.: informe ilegível, pedir de novo';
    return $('d-motivo').showModal();
  }
  await marca('ir_item', i, acao, acao === 'pendente' ? null : i.observacao && !['dispensado', 'recusado'].includes(i.status) ? i.observacao : null);
});
$('dl-itens').addEventListener('change', async e => {
  const inp = e.target.closest('[data-anexa]'); if (!inp || !inp.files.length) return;
  await anexaVarios([...inp.files], { item: inp.closest('[data-item]').dataset.item }); inp.value = '';
});

// ---------- conferência
const CST = { ok: ['conferido', 'Conferido'], problema: ['recusado', 'Problema'], nao_aplica: ['dispensado', 'Não se aplica'], pendente: ['pendente', 'A conferir'] };
function desenhaConf() {
  $('dl-conf').innerHTML = confs.map(c => {
    const t = CTIPO[c.tipo] || { nome: c.tipo };
    const b = (st, rot) => `<button class="ui-btn${c.status === st ? ' ir-on' : ''}" type="button" data-cst="${st}" aria-pressed="${c.status === st}">${rot}</button>`;
    return `<div class="ir-item" data-conf="${c.id}"><div><b>${esc(t.nome)}</b><span class="ir-st ir-st--${CST[c.status][0]}">${CST[c.status][1]}</span>
      <small>${esc(c.observacao || t.explica || '')}${c.status !== 'pendente' ? ' · ' + dia(c.atualizado_em) + (NOME[c.atualizado_por] ? ' · ' + esc(NOME[c.atualizado_por]) : '') : ''}</small></div>
      <div class="ir-acoes">${b('ok', 'Conferido')}${b('problema', 'Problema')}${b('nao_aplica', 'Não se aplica')}${c.status !== 'pendente' ? b('pendente', 'Desfazer') : ''}</div></div>`;
  }).join('');
}
$('dl-conf').addEventListener('click', async e => {
  const bt = e.target.closest('[data-cst]'); if (!bt) return;
  const c = confs.find(x => x.id === bt.closest('[data-conf]').dataset.conf), st = bt.dataset.cst;
  if (st === 'problema' || st === 'nao_aplica') {
    pendente = { tabela: 'ir_conferencia', i: c, acao: st };
    $('m-t').textContent = st === 'problema' ? 'Problema na conferência' : 'Não se aplica';
    $('m-item').textContent = CTIPO[c.tipo]?.nome || c.tipo;
    $('m-obs').value = ''; $('m-obs').placeholder = st === 'problema' ? 'Ex.: patrimônio cresceu sem renda que explique' : 'Ex.: não tem pensão';
    return $('d-motivo').showModal();
  }
  await marca('ir_conferencia', c, st, null);
});

$('f-motivo').onsubmit = async e => {
  e.preventDefault();
  if ($('m-obs').value.trim().length < 3) return avisa('Escreva o motivo.');
  $('m-ok').disabled = true;
  const ok = await marca(pendente.tabela, pendente.i, pendente.acao, $('m-obs').value.trim());
  $('m-ok').disabled = false;
  if (ok) $('d-motivo').close();
};
async function marca(tabela, i, status, observacao) {
  const { error } = await banco.from(tabela).update({ status, observacao }).eq('id', i.id);
  if (error) { avisa('Não salvou: ' + msgErro(error)); return false; }
  await abre(atual.id); carrega();
  return true;
}

// ---------- situação, responsável, telefone, link do cliente
$('dl-status').onchange = async () => {
  const novo = $('dl-status').value;
  const { error } = await banco.from('ir_declaracao').update({ status: novo }).eq('id', atual.id);
  if (error) { $('dl-status').value = atual.status; return avisa('Não mudou: ' + msgErro(error)); }
  avisa('Situação: ' + SIT[novo]); await abre(atual.id); carrega();
};
$('dl-resp').onchange = async () => {
  const { error } = await banco.from('ir_declaracao').update({ responsavel_id: $('dl-resp').value || null }).eq('id', atual.id);
  if (error) return avisa('Não salvou: ' + msgErro(error));
  avisa('Responsável salvo.'); carrega();
};
$('dl-tel').onchange = async () => {
  const t = $('dl-tel').value.replace(/\D/g, '');
  if (t && t.length < 10) return avisa('WhatsApp com DDD, por favor.');
  const { error } = await banco.from('ir_declaracao').update({ telefone: t || null }).eq('id', atual.id);
  if (error) return avisa('Não salvou: ' + msgErro(error));
  atual.telefone = t || null; avisa('WhatsApp salvo.'); carrega();
};
$('dl-checklist').onclick = () => enviarChecklist('ir', atual.id, atual.telefone || '');
$('dl-bloquear').onclick = async () => {
  if (!confirm('Bloquear o link do checklist? O cliente não consegue mais abrir. Para liberar, envie o checklist de novo (sai um link novo).')) return;
  const { data, error } = await banco.rpc('ir_checklist_bloquear', { p_decl: atual.id });
  if (error) return avisa('Não bloqueou: ' + msgErro(error));
  avisa(data ? 'Link bloqueado.' : 'Não havia link ativo.'); abre(atual.id);
};
$('d-decl').addEventListener('close', () => history.replaceState(null, '', location.pathname));
$('dl-abas').addEventListener('click', e => {
  const b = e.target.closest('[data-aba]'); if (!b) return;
  document.querySelectorAll('#dl-abas [data-aba]').forEach(x => x.setAttribute('aria-selected', x === b));
  document.querySelectorAll('.ir-aba').forEach(x => { x.hidden = x.id !== 'aba-' + b.dataset.aba; });
});
$('dl-lembrete').addEventListener('click', async e => {
  if (e.target.id !== 'pausa') return;
  const { error } = await banco.rpc('ir_lembrete_pausar', { p_decl: atual.id, p_pausar: !atual.lembrete_pausado });
  if (error) return avisa('Não salvou: ' + msgErro(error));
  abre(atual.id);
});

// ---------- resultado e Receita
function preencheRes() {
  const d = atual;
  $('r-resultado').value = d.resultado || ''; $('r-valor').value = numTxt(d.resultado_valor); $('r-quotas').value = d.quotas || 1;
  $('r-modelo').value = d.modelo || ''; $('r-debito').checked = !!d.debito_automatico; $('r-renda').value = numTxt(d.renda_total);
  $('r-transm').value = d.transmitida_em || ''; $('r-recibo').value = d.recibo_numero || ''; $('r-retif').checked = !!d.retificadora;
  $('r-receita').value = d.receita_situacao || ''; $('r-consulta').value = d.receita_consulta_em || '';
  $('r-proc').value = d.procuracao || ''; $('r-procval').value = d.procuracao_validade || ''; $('r-proccriada').value = d.procuracao_criada_em || '';
}
$('f-res').onsubmit = async e => {
  e.preventDefault();
  const valor = num($('r-valor').value), renda = num($('r-renda').value), res = $('r-resultado').value;
  if (Number.isNaN(valor) || Number.isNaN(renda)) return avisa('Confira os valores.');
  if (res && res !== 'sem_imposto' && !(valor > 0)) return avisa('Preencha o valor do resultado.');
  if ($('r-proc').value === 'aguardando_validacao' && !$('r-proccriada').value) return avisa('Informe quando o cliente criou a autorização: a Coleve tem 30 dias para validar.');
  $('r-ok').disabled = true;
  const { error } = await banco.from('ir_declaracao').update({
    resultado: res || null, resultado_valor: res === 'sem_imposto' ? 0 : valor, quotas: +$('r-quotas').value,
    modelo: $('r-modelo').value || null, debito_automatico: $('r-debito').checked, renda_total: renda,
    transmitida_em: $('r-transm').value || null, recibo_numero: $('r-recibo').value.trim() || null, retificadora: $('r-retif').checked,
    receita_situacao: $('r-receita').value || null,
    receita_consulta_em: $('r-consulta').value || ($('r-receita').value && $('r-receita').value !== atual.receita_situacao ? hoje : atual.receita_consulta_em),
    procuracao: $('r-proc').value || null, procuracao_validade: $('r-procval').value || null, procuracao_criada_em: $('r-proccriada').value || null
  }).eq('id', atual.id);
  $('r-ok').disabled = false;
  if (error) return avisa('Não salvou: ' + msgErro(error));
  avisa('Salvo.'); await abre(atual.id); carrega();
};
function desenhaQuotas() {
  const aviso = eventos.filter(v => v.tipo === 'mensagem' && /quota/i.test(v.texto))[0];
  $('dl-quotas').innerHTML = quotas.length ? `<table class="ir-tab"><thead><tr><th>Quota</th><th>Vencimento</th><th>Valor</th><th>Situação</th><th></th></tr></thead><tbody>${quotas.map(q => `<tr>
      <td>${q.numero}ª</td><td>${dia(q.vencimento)}</td><td>${brl(q.valor)}${q.numero > 1 ? ' <small>+ juros</small>' : ''}</td>
      <td>${q.pago_em ? 'Paga em ' + dia(q.pago_em) : q.vencimento < hoje ? '<span class="pn-st pn-st--ruim">Atrasada</span>' : 'Em aberto'}</td>
      <td><button class="ui-btn" type="button" data-quota="${q.id}" data-pago="${q.pago_em ? 0 : 1}">${q.pago_em ? 'Desfazer' : 'Pagou'}</button></td></tr>`).join('')}</tbody></table>
      <p class="gu-obs">O valor é o principal. Da 2ª quota em diante a Receita soma Selic + 1%. Vencimento no último dia útil de cada mês a partir do prazo de entrega.${atual.debito_automatico ? ' Débito automático em conta.' : ''} ${aviso ? 'Último lembrete de quota: ' + quando(aviso.em) + '.' : 'Nenhum lembrete de quota mandado ainda.'}</p>`
    : `<p class="gu-obs">${atual.resultado === 'pagar' ? 'Salve o valor para gerar as quotas.' : 'As quotas aparecem quando o resultado é Pagar.'}</p>`;
}
$('dl-quotas').addEventListener('click', async e => {
  const b = e.target.closest('[data-quota]'); if (!b) return;
  const { error } = await banco.rpc('ir_quota_pagar', { p_quota: b.dataset.quota, p_pago: b.dataset.pago === '1' });
  if (error) return avisa('Não salvou: ' + msgErro(error));
  await abre(atual.id); carrega();
});

// ---------- honorário
function preencheHon() {
  const d = atual;
  $('h-status').value = d.honorario_status || 'a_orcar'; $('h-valor').value = numTxt(d.honorario_valor); $('h-desc').value = d.honorario_desconto ?? '';
  $('h-parc').value = d.honorario_parcelas > 1 ? d.honorario_parcelas : ''; $('h-forma').value = d.honorario_forma || '';
  $('h-venc').value = d.honorario_vencimento || ''; $('h-pago').value = d.honorario_pago_em || ''; $('h-obs').value = d.honorario_obs || '';
  $('h-ref').textContent = anterior ? `Referência: no IR ${anterior.ano_base + 1} o honorário foi ${anterior.honorario_valor ? brl(anterior.honorario_valor * (1 - (+anterior.honorario_desconto || 0) / 100)) : 'não registrado'}.` : 'Sem declaração do ano anterior no sistema.';
}
$('f-hon').onsubmit = async e => {
  e.preventDefault();
  const valor = num($('h-valor').value), desc = num($('h-desc').value);
  if (Number.isNaN(valor) || Number.isNaN(desc) || (desc != null && (desc < 0 || desc > 100))) return avisa('Confira valor e desconto.');
  $('h-ok').disabled = true;
  const { error } = await banco.from('ir_declaracao').update({
    honorario_status: $('h-status').value, honorario_valor: valor, honorario_desconto: desc, honorario_parcelas: +$('h-parc').value || null,
    honorario_forma: $('h-forma').value || null, honorario_vencimento: $('h-venc').value || null, honorario_pago_em: $('h-pago').value || null,
    honorario_obs: $('h-obs').value.trim() || null
  }).eq('id', atual.id);
  $('h-ok').disabled = false;
  if (error) return avisa('Não salvou: ' + msgErro(error));
  avisa('Honorário salvo.'); await abre(atual.id); carrega();
};

// ---------- entrega: documentos da Coleve
function desenhaSaidas() {
  $('dl-saidas').innerHTML = saidas.length ? `<div class="ir-arqs ir-arqs--saida">${saidas.map(s => `<button type="button" data-saida="${s.id}" title="${s.entregue_em ? 'Entregue em ' + quando(s.entregue_em) : 'Ainda não entregue'}">${esc(SAIDA[s.tipo])}: ${esc(s.nome)}${s.entregue_em ? ' ✓' : ''}</button>`).join('')}</div>` : '<p class="gu-obs">Nenhum documento anexado.</p>';
}
$('dl-saidas').addEventListener('click', e => { const b = e.target.closest('[data-saida]'); if (b) ver(b.dataset.saida, b.textContent, 'ir_saida'); });
$('s-arq').onchange = async () => { const fs = [...$('s-arq').files]; if (!fs.length) return; await anexaVarios(fs, { saida: $('s-tipo').value }); $('s-arq').value = ''; };

async function chamaEquipe(corpo) {
  const { data: { session } } = await banco.auth.getSession();
  const r = await fetch(CHECKLIST, { method: 'POST', headers: { ...(banco.supabaseKey ? { apikey: banco.supabaseKey } : {}), Authorization: 'Bearer ' + session.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.erro) throw new Error(d.erro || 'Não deu agora. Tente de novo.');
  return d;
}
async function anexaVarios(arqs, alvo) {
  try {
    for (const [k, a] of arqs.entries()) {
      if (a.size > 50 * 1024 * 1024) throw new Error(a.name + ': arquivo de até 50 MB');
      avisa(`Enviando ${arqs.length > 1 ? `${k + 1} de ${arqs.length}` : a.name}...`);
      const { envio } = await chamaEquipe({ acao: 'equipe_enviar', declaracao: atual.id, nome: a.name, tipo: a.type || 'application/octet-stream', tamanho: a.size });
      const f = await new Promise((ok, falha) => {
        const x = new XMLHttpRequest(); x.open('PUT', envio);
        x.onload = () => x.status < 300 ? ok(JSON.parse(x.responseText)) : falha(new Error('O envio parou no meio. Tente de novo.'));
        x.onerror = () => falha(new Error('Sem conexão. Tente de novo.')); x.send(a);
      });
      await chamaEquipe({ acao: 'equipe_recebido', declaracao: atual.id, arquivo_id: f.id, nome: a.name, ...alvo });
    }
    avisa(arqs.length > 1 ? `${arqs.length} arquivos anexados.` : 'Arquivo anexado.');
  } catch (err) { avisa(err.message || 'Não foi. Tente de novo.'); }
  await abre(atual.id); carrega();
}

// ---------- mensagens prontas (só saem no clique)
let msgTipo;
document.querySelector('.ir-msgs').addEventListener('click', async e => {
  const b = e.target.closest('[data-msg]'); if (!b) return;
  msgTipo = b.dataset.msg;
  const { data, error } = await banco.rpc('ir_mensagem', { p_decl: atual.id, p_tipo: msgTipo });
  if (error) return avisa(msgErro(error));
  $('mg-t').textContent = b.textContent;
  $('mg-tel').value = fone(atual.telefone || data.telefone || '');
  $('mg-txt').value = data.texto;
  const ans = msgTipo === 'entrega' ? (data.anexos || []) : [];
  $('mg-anexos').innerHTML = msgTipo !== 'entrega' ? '' : ans.length
    ? '<b>Vão anexados:</b>' + ans.map(a => `<label class="tf-chk"><input type="checkbox" value="${a.id}" checked> ${esc(SAIDA[a.tipo])}: ${esc(a.nome)}${a.entregue_em ? ' (já entregue)' : ''}</label>`).join('')
    : '<p class="gu-obs">Nenhum documento anexado ainda: anexe o recibo e a declaração antes de entregar.</p>';
  $('d-msg').showModal();
});
$('mg-copiar').onclick = async () => { try { await navigator.clipboard.writeText($('mg-txt').value); avisa('Mensagem copiada.'); } catch { avisa('Não copiou.'); } };
$('f-msg').onsubmit = async e => {
  e.preventDefault();
  const anexos = [...$('mg-anexos').querySelectorAll('input:checked')].map(i => i.value);
  if (msgTipo === 'entrega' && !anexos.length && !confirm('Entregar sem nenhum arquivo anexado?')) return;
  $('mg-ok').disabled = true;
  const { error } = await banco.rpc('ir_enviar', { p_decl: atual.id, p_tipo: msgTipo, p_tel: $('mg-tel').value, p_texto: $('mg-txt').value, p_anexos: anexos });
  $('mg-ok').disabled = false;
  if (error) return avisa('Não mandou: ' + msgErro(error));
  $('d-msg').close(); avisa('Mensagem na fila do WhatsApp da Coleve. Acompanhe em Envios.');
  await abre(atual.id); carrega();
};

// ---------- histórico
function desenhaHist() {
  $('dl-hist').innerHTML = eventos.length ? eventos.map(v => `<li><small>${quando(v.em)} · ${esc(v.pessoa_id ? NOME[v.pessoa_id] || 'equipe' : 'sistema')}</small><span>${esc(v.texto)}</span></li>`).join('') : '<li><span class="gu-obs">Nada ainda.</span></li>';
}
$('f-nota').onsubmit = async e => {
  e.preventDefault();
  const t = $('nota').value.trim(); if (t.length < 2) return;
  const { error } = await banco.rpc('ir_nota', { p_decl: atual.id, p_texto: t });
  if (error) return avisa('Não anotou: ' + msgErro(error));
  $('nota').value = ''; abre(atual.id);
};

// ---------- ver arquivo
let verUrl;
async function ver(id, nome, de = 'ir') {
  avisa('Abrindo o documento...');
  try {
    const { data: { session } } = await banco.auth.getSession();
    const r = await fetch(FUNCAO, { method: 'POST', headers: { Authorization: 'Bearer ' + session.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ acao: 'ver', id, de }) });
    if (!r.ok) throw 0;
    const blob = await r.blob(); verUrl = URL.createObjectURL(blob);
    if (!/pdf|image/.test(blob.type)) { const a = document.createElement('a'); a.href = verUrl; a.download = nome; a.click(); $('aviso').textContent = ''; return; }
    $('ver-nome').textContent = nome; $('ver-pdf').src = verUrl; $('aviso').textContent = '';
    $('d-ver').showModal();
  } catch { avisa('Não deu para abrir o documento.'); }
}
$('d-ver').addEventListener('close', () => { $('ver-pdf').src = 'about:blank'; URL.revokeObjectURL(verUrl); });

// ===================================================================== renovar, lote, nova
$('renovar').onclick = async () => {
  const ano = +$('f-ano').value;
  if (!confirm(`Criar as declarações do ano-base ${ano} (IR ${ano + 1}) para quem declarou com a Coleve no ano-base ${ano - 1}? Quem já tem declaração neste ano fica como está. Cada item do checklist traz o que o cliente mandou no ano anterior.`)) return;
  const { data, error } = await banco.rpc('ir_renovar', { p_ano: ano });
  if (error) return avisa('Não renovou: ' + msgErro(error));
  avisa(data ? `${data} declaração(ões) criada(s) a partir do ano anterior.` : 'Nada a renovar: todos do ano anterior já estão aqui.');
  carrega();
};
let loteIds = [];
$('lote').onclick = () => {
  const vis = [...$('lista').querySelectorAll('[data-id]')].map(x => x.dataset.id);
  loteIds = todasAno.filter(d => vis.includes(d.id) && d.honorario_status === 'a_orcar' && !d.honorario_pago_em).map(d => d.id);
  if (!loteIds.length) return avisa('Nenhuma declaração da lista está "a orçar".');
  $('lt-sub').textContent = `Vale para as ${loteIds.length} declarações da lista que estão "a orçar". Depois, o orçamento sai para cada cliente pelo botão Mandar orçamento.`;
  $('f-lote').reset(); $('d-lote').showModal();
};
$('f-lote').onsubmit = async e => {
  e.preventDefault();
  const v = num($('lt-valor').value); if (!(v > 0)) return avisa('Valor inválido.');
  $('lt-ok').disabled = true;
  const { data, error } = await banco.rpc('ir_orcar_lote', { p_ids: loteIds, p_valor: v, p_vencimento: $('lt-venc').value || null });
  $('lt-ok').disabled = false;
  if (error) return avisa('Não aplicou: ' + msgErro(error));
  $('d-lote').close(); avisa(`Orçamento aplicado em ${data} declaração(ões).`); carrega();
};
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
  const cpf = $('n-cpf').value.replace(/\D/g, '') || null, tel = $('n-tel').value.replace(/\D/g, '');
  if (cpf && !cpfValido(cpf)) return avisa('CPF inválido.');
  if (tel && tel.length < 10) return avisa('WhatsApp com DDD, por favor.');
  $('n-ok').disabled = true;
  const { data, error } = await banco.from('ir_declaracao').insert({
    nome: $('n-nome').value.trim(), cpf, telefone: tel || null, email: $('n-email').value.trim() || null, ano_base: +$('n-ano').value,
    primeira_declaracao: $('n-primeira').checked, empresa_id: $('n-emp').value || null, responsavel_id: P.id
  }).select('id').single();
  $('n-ok').disabled = false;
  if (error) return avisa(error.code === '23505' ? 'Já existe declaração deste CPF neste ano-base.' : 'Não criou: ' + msgErro(error));
  $('d-nova').close();
  if (+$('f-ano').value !== +$('n-ano').value) $('f-ano').value = $('n-ano').value;
  await carrega(); abre(data.id);
};

await carrega();
document.body.classList.remove('carregando');
if (location.hash.length > 30) abre(location.hash.slice(1));
