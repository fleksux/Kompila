// Sistema Coleve · Propostas (item #1 do Backlog Order do Manu, 24/11/2026)
// Funil: reunião comercial -> proposta -> aceite -> contrato (Autentique) -> cliente + onboarding.
// A tela só pergunta e mostra: plano, motivo, desconto e preço saem do banco (gatilho proposta_calcula).
import { banco, quemSou, raiz } from '../conexao.js?v=2';
import { consultaCnpj } from '../cnpj.js?v=1';
import { barrasDeitadas } from '../graficos.js?v=4';
import { deLinha, docHTML, pdfHTML, textoWhats, reais } from '../proposta-doc.js?v=7';

const eu = await quemSou().catch(() => null);
if (!eu?.pessoa?.ativo || eu.pessoa.tipo !== 'equipe') { location.replace('../../entrar/'); throw 0; }
const P = eu.pessoa;
const chefe = ['admin', 'gestor'].includes(P.papel);
if (P.area === 'marketing' && !chefe) { location.replace('../'); throw 0; }

const $ = id => document.getElementById(id);
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const iniciais = n => (n || '?').split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase();
const dataBR = d => d ? String(d).slice(0, 10).split('-').reverse().join('/') : '';
const soDig = s => String(s || '').replace(/\D/g, '');
const avisa = t => { $('aviso').textContent = t; if (t) setTimeout(() => { if ($('aviso').textContent === t) $('aviso').textContent = ''; }, 6000); };
const link = p => raiz + 'proposta/?t=' + p.token;

$('nome').textContent = P.nome;
$('avatar').textContent = iniciais(P.nome);
$('papel').textContent = P.papel === 'admin' ? 'Equipe · acesso total' : 'Equipe';
$('sair').onclick = async () => { await banco.auth.signOut(); location.replace('../../entrar/'); };

const [{ data: planos }, { data: reunioes }] = await Promise.all([
  banco.from('plano_comercial').select('*').order('ordem'),
  banco.from('v_reuniao').select('id,titulo,quando,empresa_nome').order('quando', { ascending: false }).limit(40)
]);
const PLANOS = planos || [];
$('plano_codigo').innerHTML = PLANOS.filter(p => p.ativo).map(p => `<option value="${p.codigo}">${esc(p.nome)} · ${reais(p.preco)}</option>`).join('');
(reunioes || []).forEach(r => $('reuniao_id').insertAdjacentHTML('beforeend', `<option value="${r.id}">${dataBR(r.quando)} · ${esc(r.titulo)}${r.empresa_nome ? ' · ' + esc(r.empresa_nome) : ''}</option>`));

// ===== prévia / PDF: ?ver=<id> =====
const ver = new URLSearchParams(location.search).get('ver');
if (ver) {
  const { data: p } = await banco.from('v_proposta').select('*').eq('id', ver).maybeSingle();
  document.querySelector('.barra').hidden = true; document.querySelector('main').hidden = true;
  document.body.classList.add('modo-doc');
  // folha widescreen sem margem: sem margem o navegador também não imprime data e endereço no PDF
  document.head.insertAdjacentHTML('beforeend', '<style>@media print{@page{size:1280px 720px;margin:0}}</style>');
  $('doc').hidden = false;
  $('doc').innerHTML = p
    ? `<div class="pc-acoes"><button type="button" class="btn-a" onclick="print()">Salvar PDF</button></div>` + pdfHTML(deLinha(p, PLANOS), { raizImg: '../../img/' })
    : '<p>Proposta não encontrada.</p>';
  document.title = 'Proposta ' + (p?.numero || '');
  document.body.classList.remove('carregando');
  throw 0;
}

// ===== funil =====
const ETAPAS = [
  ['rascunho', 'Rascunho', 'Montando'],
  ['enviada', 'Enviada', 'Esperando o cliente abrir'],
  ['vista', 'Vista', 'O cliente abriu'],
  ['aceita', 'Aceita', 'Mandar o contrato'],
  ['assinada', 'Contrato assinado', 'Virou cliente'],
  ['perdida', 'Perdida', '']
];
let lista = [];
async function carrega() {
  const { data, error } = await banco.from('v_proposta').select('*').order('atualizado_em', { ascending: false });
  if (error) return avisa('Não deu para carregar as propostas.');
  lista = data || [];
  $('total').textContent = `· ${lista.length}`;
  const abertas = lista.filter(p => ['enviada', 'vista'].includes(p.status));
  const mes = new Date().toISOString().slice(0, 7);
  const fechadas = lista.filter(p => p.status === 'assinada' && (p.contrato_assinado_em || '').startsWith(mes));
  const decididas = lista.filter(p => ['assinada', 'perdida', 'aceita'].includes(p.status));
  $('numeros').innerHTML = [
    [abertas.length, 'com o cliente agora'],
    [reais(abertas.reduce((s, p) => s + Number(p.preco_final || 0) * p.qtd_cnpj, 0)), 'por mês em aberto'],
    [fechadas.length, 'contratos assinados no mês'],
    [decididas.length ? Math.round(lista.filter(p => ['aceita', 'assinada'].includes(p.status)).length / decididas.length * 100) + '%' : '-', 'das decididas foram aceitas']
  ].map(([n, t]) => `<div class="num"><strong>${n}</strong><span>${t}</span></div>`).join('');
  // funil (02/12/2026): quantas chegaram em cada etapa (quem assinou também passou por enviada, vista e aceita) e o valor mensal parado em cada uma
  const ORD = ['rascunho', 'enviada', 'vista', 'aceita', 'assinada'];
  const chegou = i => lista.filter(p => p.status !== 'perdida' ? ORD.indexOf(p.status) >= i : (i <= 1 && p.enviada_em) || i === 0).length;
  const base = chegou(1) || 1;
  const valor = st => lista.filter(p => p.status === st).reduce((s, p) => s + Number(p.preco_final || 0) * (p.qtd_cnpj || 1), 0);
  $('graf').innerHTML = lista.length ? `<section class="pn-c"><header><h2>Funil</h2><p>quantas chegaram em cada etapa</p></header>
      ${barrasDeitadas(ORD.map((st, i) => ({ rotulo: ETAPAS.find(e => e[0] === st)[1] + (i > 1 ? ` · ${Math.round(chegou(i) / base * 100)}%` : ''), valores: [chegou(i)] })), [{ nome: 'Propostas', cor: '#1A71FF' }], { rotulo2: '' })}</section>
    <section class="pn-c"><header><h2>Valor por mês em cada etapa</h2><p>preço final x CNPJs</p></header>
      <ul class="gf-bd">${ORD.map(st => { const v = valor(st), M = Math.max(1, ...ORD.map(valor)); return `<li><span class="gf-bd__r">${ETAPAS.find(e => e[0] === st)[1]}</span><span class="gf-bd__b">${v ? `<i style="width:${v / M * 100}%;background:${st === 'assinada' ? '#2F9E66' : '#1A71FF'}"></i>` : ''}</span><span class="gf-bd__v">${reais(v)}</span></li>`; }).join('')}</ul></section>` : '';
  $('funil').innerHTML = ETAPAS.map(([st, nome, dica]) => {
    const itens = lista.filter(p => p.status === st);
    return `<div class="pp-col pp-col--${st}">
      <header><b>${nome}</b><span>${itens.length}</span>${dica ? `<small>${dica}</small>` : ''}</header>
      ${itens.map(card).join('') || '<p class="pp-col__vazio">Nada aqui.</p>'}
    </div>`;
  }).join('');
}
function card(p) {
  const dias = Math.floor((Date.now() - new Date(p.atualizado_em)) / 864e5);
  return `<button type="button" class="pp-card" data-id="${p.id}">
    <span class="pp-card__topo"><small>${esc(p.numero)}</small>${p.vencida ? '<em class="st st--novo">vencida</em>' : ''}</span>
    <b>${esc(p.nome_fantasia || p.razao_social)}</b>
    <small>${esc(p.plano_nome || '')}</small>
    <span class="pp-card__pe"><strong>${reais(p.preco_final)}</strong>${p.qtd_cnpj > 1 ? `<small>× ${p.qtd_cnpj}</small>` : ''}<span class="mini" title="${esc(p.vendedor_nome || '')}">${iniciais(p.vendedor_nome)}</span></span>
    <small class="pp-card__t">${dias === 0 ? 'hoje' : dias === 1 ? 'ontem' : `há ${dias} dias`}${p.motivo_perda ? ' · ' + esc(p.motivo_perda) : ''}</small>
  </button>`;
}

// ===== gaveta: montar a proposta =====
let usaSug = false;   // valor da proposta: preço do plano ou sugestão da tabela ASSCON
let atual = null, salvando = null, pendente = false;
const CAMPOS_TXT = ['cnpj', 'razao_social', 'nome_fantasia', 'municipio', 'uf', 'contato_nome', 'contato_telefone', 'contato_email', 'observacao', 'motivo', 'validade'];
const radio = n => document.querySelector(`input[name="${n}"]:checked`)?.value;
const marca = (n, v) => { const i = document.querySelector(`input[name="${n}"][value="${v}"]`); if (i) i.checked = true; };

function mascaraCnpj(v) {
  const d = soDig(v).slice(0, 14);
  return d.replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1/$2').replace(/(\d{4})(\d)/, '$1-$2');
}
function cnpjOk(s) {
  const c = soDig(s); if (c.length !== 14 || /^(\d)\1+$/.test(c)) return false;
  const dv = n => { let t = 0, p = n - 7; for (let i = 0; i < n; i++) { t += +c[i] * p--; if (p < 2) p = 9; } const r = t % 11; return r < 2 ? 0 : 11 - r; };
  return dv(12) === +c[12] && dv(13) === +c[13];
}

function preenche(p) {
  CAMPOS_TXT.forEach(k => { $(k).value = p?.[k] ?? ''; });
  $('validade').value = p?.validade || new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
  marca('tem', p?.abrir_empresa ? 'abrir' : 'tem');
  marca('funcionario', String(!!p?.funcionario)); marca('prolabore', String(!!p?.prolabore));
  marca('acompanhamento', p?.acompanhamento || 'nao'); marca('regime', p?.regime || 'simples');
  $('qtd_cnpj').value = p?.qtd_cnpj || 1;
  marca('ramo', p?.ramo || 'servico'); $('faixa').value = p?.faixa || 1; $('vinculos').value = p?.vinculos ?? '';
  usaSug = !!p?.usa_sugestao; $('desconto').value = '';
  $('ev').checked = p?.segmento === 'ev';
  $('abertura_gratis').checked = p ? p.abertura_gratis : true;
  $('reuniao_id').value = p?.reuniao_id || '';
  $('preco_combinado').value = p?.preco_combinado != null ? String(p.preco_combinado).replace('.', ',') : '';
  if (p?.plano_codigo) $('plano_codigo').value = p.plano_codigo;
  ajustaTem();
}
function ajustaTem() {
  const abrir = radio('tem') === 'abrir';
  $('l-cnpj').hidden = abrir;
  $('l-razao').textContent = abrir ? 'Nome do cliente ou da futura empresa' : 'Razão social';
}

function campos() {
  const comb = $('preco_combinado').value.trim().replace(/\./g, '').replace(',', '.');
  const o = Object.fromEntries(CAMPOS_TXT.map(k => [k, $(k).value.trim() || null]));
  return {
    ...o,
    uf: o.uf ? o.uf.toUpperCase() : null,
    cnpj: radio('tem') === 'abrir' ? null : o.cnpj,
    validade: o.validade || undefined,
    abrir_empresa: radio('tem') === 'abrir',
    funcionario: radio('funcionario') === 'true',
    prolabore: radio('prolabore') === 'true',
    acompanhamento: radio('acompanhamento'),
    regime: radio('regime'),
    qtd_cnpj: Math.min(50, Math.max(1, parseInt($('qtd_cnpj').value) || 1)),
    ramo: radio('ramo'), faixa: +$('faixa').value,
    vinculos: $('vinculos').value.trim() === '' ? null : Math.min(5000, Math.max(0, parseInt($('vinculos').value) || 0)),
    usa_sugestao: usaSug,
    segmento: $('ev').checked ? 'ev' : 'geral',
    abertura_gratis: $('abertura_gratis').checked,
    reuniao_id: $('reuniao_id').value || null,
    plano_codigo: atual ? $('plano_codigo').value : null,
    preco_combinado: comb && !isNaN(+comb) ? +comb : null
  };
}

// salva sozinho: o banco recalcula plano e preço e a tela mostra o que voltou
let timer;
let opLiga = null, nomeLead = '';  // ao enviar, o banco passa o lead para Proposta (0064)
function agenda() { clearTimeout(timer); $('g-salvo').textContent = ''; timer = setTimeout(salva, 450); }
async function salva() {
  if (salvando) { pendente = true; return; }
  const c = campos();
  if (!c.razao_social) { mostra(null); return; }
  if (c.cnpj && !cnpjOk(c.cnpj)) { $('g-salvo').textContent = 'CNPJ incompleto ou inválido: confira os números.'; return; }
  salvando = (async () => {
    $('g-salvo').textContent = 'Salvando…';
    const q = atual ? banco.from('proposta').update(c).eq('id', atual.id) : banco.from('proposta').insert(c);
    const { data, error } = await q.select('id').single();
    if (error) { $('g-salvo').textContent = 'Não salvou: ' + error.message; return; }
    const { data: v } = await banco.from('v_proposta').select('*').eq('id', data.id).single();
    atual = v; history.replaceState(null, '', '#' + v.id);
    if (opLiga) { const { error: er } = await banco.from('crm_oportunidade').update({ proposta_id: v.id }).eq('id', opLiga); if (er) avisa('A proposta salvou, mas não ligou ao lead: ' + er.message); else opLiga = null; }  // lead do CRM ou reunião comercial
    mostra(v); $('g-salvo').textContent = 'Salvo';
  })();
  await salvando; salvando = null;
  if (pendente) { pendente = false; salva(); }
}

function mostraSug(p) {
  const g = p.sugestao; usaSug = !!p.usa_sugestao;
  $('sug').hidden = !g; if (!g) return;
  $('vinculos').placeholder = g.vinculos ?? '';
  $('sug-valor').textContent = g.valor != null ? reais(g.valor) + ' por mês' : 'Valor à mão';
  $('sug-conta').textContent = g.valor == null
    ? `Acima de R$ 4,8 milhões a tabela não dá valor.${g.piso ? ` Referência mínima: ${reais(g.piso)}.` : ''}`
    : [`${p.plano_codigo.startsWith('completa') ? 'Contábil e fiscal' : 'Só fiscal (60% da tabela)'} ${reais(g.base)}`, g.vinculos ? `folha de ${g.vinculos} ${reais(g.folha)}` : ''].filter(Boolean).join(' + ');
  const trava = ['aceita', 'assinada', 'perdida'].includes(p.status), b = $('sug-usa');
  b.hidden = g.valor == null || trava; b.classList.toggle('is-volta', usaSug);
  b.textContent = usaSug ? 'Voltar ao preço do plano' : 'Usar este valor';
  if (document.activeElement !== $('desconto')) $('desconto').value = p.preco_combinado != null && Number(p.desconto_pct) > 0 ? String(Number(p.desconto_pct)).replace('.', ',') : '';
}
// usar (ou largar) a sugestão recomeça do preço cheio; o desconto é dado depois, em cima dele
$('sug-usa').onclick = async () => { await salvando; usaSug = !usaSug; $('preco_combinado').value = ''; $('desconto').value = ''; if (usaSug) $('ajuste').open = true; clearTimeout(timer); salva(); };
$('desconto').addEventListener('input', () => {
  const t = $('desconto').value.trim(), d = parseFloat(t.replace(',', '.'));
  $('preco_combinado').value = t && atual && d > 0 && d <= 100 ? (Number(atual.preco_tabela) * (1 - d / 100)).toFixed(2).replace('.', ',') : '';
});

function mostra(p) {
  $('res-vazio').hidden = !!p; $('res-cheio').hidden = !p;
  $('g-num').textContent = p ? `${p.numero} · ${({ rascunho: 'rascunho', enviada: 'enviada', vista: 'o cliente abriu', aceita: 'aceita', assinada: 'contrato assinado', perdida: 'perdida' })[p.status]}` : 'Nova proposta';
  $('g-titulo').textContent = p ? (p.nome_fantasia || p.razao_social) : 'Nova proposta';
  if (p) {
    $('res-plano').textContent = p.plano_nome;
    $('res-motivo').textContent = p.motivo || 'Plano escolhido à mão: escreva o motivo em "Ajustar".';
    $('res-motivo').classList.toggle('pp-motivo--vazio', !p.motivo);
    const desc = Number(p.desconto_pct) > 0;
    $('res-tab').textContent = desc ? reais(p.preco_tabela) : '';
    $('res-final').textContent = reais(p.preco_final);
    $('res-mes').textContent = p.qtd_cnpj > 1 ? `por mês, por empresa (${p.qtd_cnpj})` : 'por mês';
    $('res-desc').textContent = desc ? `${Number(p.desconto_pct).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% de desconto` : '';
    mostraSug(p);
    $('plano_codigo').value = p.plano_codigo;
    const manual = p.plano_codigo !== p.plano_recomendado;
    if (document.activeElement !== $('motivo')) $('motivo').value = manual ? (p.motivo || '') : '';
    if (manual) $('ajuste').open = true;
  }
  botoes(p);
}

// contrato no Autentique (função autentique): sem a chave, ligado = false e o passo segue à mão.
// 18/12 (Manu): o sistema monta o contrato com os dados da proposta e do checklist; a equipe envia com um clique
// e o link de assinatura vai pelo WhatsApp da Coleve (fila de Envios). Automático só com a chave geral ligada.
let AUT = { ligado: false, auto: false };
async function autentique(corpo) {
  const { data, error } = await banco.functions.invoke('autentique', { body: corpo });
  if (!error) return data;
  const j = await error.context?.json?.().catch(() => null);
  return { erro: j?.erro || error.message };
}
autentique({ acao: 'status' }).then(r => { AUT = r?.erro ? AUT : r; if (atual?.status === 'aceita') botoes(atual); });
const primeiroNome = n => (n || '').trim().split(/\s+/)[0];
const textoContrato = (nome, l) => `Olá, ${primeiroNome(nome)}! Aqui está o contrato da Coleve para você assinar, direto pelo celular:\n\n${l}\n\nQualquer dúvida, é só responder aqui.`;
const quando = d => d ? new Date(d.replace(' ', 'T')).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
const PAPEL = { cliente: 'cliente', coleve: 'Coleve' };
function situacaoAss(a) {
  if (a.assinado_em) return `<em class="st st--lido">assinou ${quando(a.assinado_em)}</em>`;
  if (a.recusado_em) return `<em class="st st--atraso">recusou ${quando(a.recusado_em)}${a.motivo ? ': ' + esc(a.motivo) : ''}</em>`;
  if (a.visto_em) return `<em class="st st--env">abriu ${quando(a.visto_em)}</em>`;
  return '<em class="st st--novo">aguardando</em>';
}
// lista de quem assina, com o link de cada um (copiar; o do cliente também vai pelo WhatsApp da Coleve)
function listaAss(p, comBotoes) {
  const ass = p.contrato_assinaturas || [];
  if (!ass.length) return '';
  return `<ul class="pp-ass">${ass.map((a, i) => `<li><span><b>${esc(a.nome || a.email || 'Signatário')}</b>${a.papel ? ` <small>${PAPEL[a.papel]}</small>` : ''}</span>${situacaoAss(a)}
    ${comBotoes && !a.assinado_em && a.link ? `<span class="pp-ass__b"><button type="button" class="sair" data-acao="ass-copiar" data-i="${i}">Copiar link</button>${a.papel !== 'coleve' ? `<button type="button" class="btn-a" data-acao="ass-whats" data-i="${i}">Mandar link pelo WhatsApp da Coleve</button>` : ''}</span>` : ''}${comBotoes && !a.assinado_em && !a.link && a.public_id && p.status === 'aceita' ? `<span class="pp-ass__b"><button type="button" class="sair" data-acao="ass-link" data-i="${i}">Gerar link para assinar</button></span>` : ''}</li>`).join('')}</ul>`;
}
// dados que o contrato (modelo do Manu) precisa e o que falta para ele sair (proposta_contrato_dados, 0104)
const numBR = t => { let s = String(t).replace(/[^\d.,]/g, ''); s = s.includes(',') || !/\.\d{1,2}$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s; const n = parseFloat(s); return Number.isFinite(n) ? n : null; };   // 17,50 · 17.50 · 1.200 · 1.200,00
function blocoFalta(p) {
  const f = p.contrato_faltando || [];
  const campo = (rot, id, ph) => `<label class="cp-t">${rot}<input id="${id}" placeholder="${ph}"></label>`;
  const opcao = (rot, id, v) => `<label class="cp-t">${rot}<select id="${id}"><option value="">Escolha</option><option value="nao"${v != null && +v === 0 ? ' selected' : ''}>Não contratado</option><option value="sim"${+v > 0 ? ' selected' : ''}>Contratado</option></select></label>
    <label class="cp-t" id="${id}-l"${+v > 0 ? '' : ' hidden'}>Valor (R$)<input id="${id}-v" inputmode="decimal" placeholder="0,00" value="${+v > 0 ? (+v).toFixed(2).replace('.', ',') : ''}"></label>`;
  return `<div class="${f.length ? 'pp-falta' : 'pp-falta pp-falta--ok'}"><p>${f.length ? `<b>Para o contrato sair falta:</b> ${f.map(esc).join(', ')}.` : `<b>Dados completos.</b> O contrato já está montado${AUT.auto ? ' e sai sozinho em até 10 minutos' : ''}.`}</p>
    <div class="pp-falta__c">${opcao('BPO financeiro, por mês', 'c-bpo', p.contrato_bpo)}${opcao('Acréscimo por funcionário', 'c-func', p.contrato_funcionario)}</div>
    <div class="pp-falta__c"><label class="cp-t">Vence todo dia<input id="c-venc" type="number" min="1" max="31" value="${p.contrato_vencimento ?? 10}"></label>
    <label class="cp-t">Início do contrato<input id="c-ini" type="date" value="${p.contrato_inicio || ''}"></label>
    <label class="cp-t">Data do contrato<input id="c-data" type="date" value="${p.contrato_data || ''}"></label></div>
    <div class="pp-falta__c">${f.includes('Endereço da empresa') ? campo('Endereço da empresa', 'c-end', 'Rua, número, bairro, CEP') : ''}
    ${f.includes('WhatsApp de quem assina') ? campo('WhatsApp de quem assina', 'c-tel', '(11) 90000-0000') : ''}
    <button type="button" class="sair" data-acao="contrato-dados">Salvar dados do contrato</button></div>
    <small>O que vier no checklist de abertura do cliente entra sozinho. Sem BPO contratado, a parte de BPO sai do contrato.</small></div>`;
}
document.addEventListener('change', e => { if (['c-bpo', 'c-func'].includes(e.target.id)) $(e.target.id + '-l').hidden = e.target.value !== 'sim'; });

function botoes(p) {
  const b = $('botoes');
  if (!p) { b.innerHTML = ''; return; }
  const ver = `<a class="sair" href="?ver=${p.id}" target="_blank">Prévia e PDF</a>`;
  const tel = soDig(p.contato_telefone);
  if (['rascunho', 'enviada', 'vista'].includes(p.status)) {
    b.innerHTML = `
      ${p.status === 'rascunho' ? '<button type="button" class="pp-apaga" data-acao="apagar">Apagar</button>' : '<button type="button" class="pp-apaga" data-acao="perdida">Perdida</button>'}
      ${ver}
      <button type="button" class="sair" data-acao="copiar">Copiar mensagem</button>
      <button type="button" class="btn-a" data-acao="whats"${tel.length >= 10 ? '' : ' title="Sem WhatsApp do contato: a mensagem é copiada"'}>${p.status === 'rascunho' ? 'Enviar pelo WhatsApp' : 'Reenviar pelo WhatsApp'}</button>
      <div class="pp-perdida" id="perdida" hidden>
        <select id="motivo_perda"><option>Preço</option><option>Sumiu sem resposta</option><option>Fechou com outro contador</option><option>Não era o momento</option><option>Outro</option></select>
        <button type="button" class="btn-a" data-acao="perdida-ok">Marcar perdida</button>
      </div>`;
  } else if (p.status === 'aceita') {
    const aceite = `Aceita por <b>${esc(p.aceite_nome)}</b> em ${new Date(p.aceita_em).toLocaleDateString('pt-BR')}.`;
    const mao = '<button type="button" class="sair" data-acao="assinado">Já assinou: marcar à mão</button>';
    if (p.autentique_doc_id) {
      const ass = p.contrato_assinaturas || [];
      const faltam = ass.filter(a => !a.assinado_em).length;
      b.innerHTML = `<p class="pp-etapa">${aceite} Contrato no Autentique desde ${new Date(p.contrato_criado_em).toLocaleDateString('pt-BR')}${p.contrato_gerado ? ', montado pelo sistema' : ''}${p.contrato_enviado_em ? `, link enviado em ${new Date(p.contrato_enviado_em).toLocaleDateString('pt-BR')}` : ', link ainda não enviado'}.
        ${ass.length ? (faltam ? ` Falta${faltam > 1 ? 'm' : ''} ${faltam} assinatura${faltam > 1 ? 's' : ''}.` : ' Todos assinaram.') : ''} Quando todos assinarem, o cliente entra sozinho e o PDF assinado vai para o Drive e para a Área do cliente.</p>
        ${listaAss(p, true)}
        <button type="button" class="pp-apaga" data-acao="contrato-refazer">Trocar o contrato</button>${mao}
        <button type="button" class="sair" data-acao="contrato-situacao">Atualizar${p.contrato_situacao_em ? ` <small>&nbsp;(${quando(p.contrato_situacao_em)})</small>` : ''}</button>`;
    } else if (AUT.ligado) {
      const pronto = !(p.contrato_faltando || []).length;
      b.innerHTML = `<p class="pp-etapa">${aceite} O sistema monta o contrato com os dados da proposta e do checklist. Confira e crie: o link de assinatura vem para mandar ao cliente.</p>
        ${blocoFalta(p)}
        <label class="pp-check"><input type="checkbox" id="contrato-coleve" checked> Eu também assino, pela Coleve</label>
        <details class="pp-outro"><summary>Usar outro PDF</summary>
          <label class="cp-t pp-pdf">Contrato em PDF<input type="file" id="contrato-pdf" accept="application/pdf"></label>
          <button type="button" class="sair" data-acao="contrato-criar-pdf">Criar com este PDF</button></details>
        ${ver}${mao}<button type="button" class="sair" data-acao="contrato-ver">${pronto ? 'Ver o contrato' : 'Ver como está'}</button>
        <button type="button" class="btn-a" data-acao="contrato-criar"${pronto ? '' : ' disabled title="Complete os dados acima"'}>Criar contrato para assinatura</button>`;
    } else {
      b.innerHTML = `<p class="pp-etapa">${aceite} Mande o contrato pelo Autentique; quando ele assinar, marque aqui e o cliente entra com o onboarding.</p>
        ${ver}<button type="button" class="btn-a" data-acao="assinado">Contrato assinado</button>`;
    }
  } else if (p.status === 'assinada') {
    const omie = p.omie_erro ? ` <span class="pp-alerta">Omie recusou: ${esc(p.omie_erro)}. Cadastre à mão no passo 6 do onboarding.</span>` : p.omie_contrato_id ? ' Cliente e mensalidade já estão no Omie.' : '';
    b.innerHTML = listaAss(p, false) + `<p class="pp-etapa">Contrato assinado em ${new Date(p.contrato_assinado_em).toLocaleDateString('pt-BR')}${p.contrato_origem === 'autentique' ? ' pelo Autentique' : ''}. <b>${esc(p.empresa_nome || '')}</b> já é cliente e o onboarding está no quadro.${p.contrato_origem === 'autentique' ? ' O PDF assinado está no Drive e na Área do cliente.' : ''}${omie}</p>
      ${p.contrato_pdf_url ? `<a class="sair" href="${esc(p.contrato_pdf_url)}" target="_blank" rel="noopener">Contrato assinado</a>` : ''}${ver}<a class="btn-a pp-link" href="../clientes/#${p.empresa_id}">Abrir o cliente</a>`;
  } else {
    b.innerHTML = `<p class="pp-etapa">Perdida${p.motivo_perda ? ': ' + esc(p.motivo_perda) : ''}.</p>${ver}<button type="button" class="sair" data-acao="reabrir">Reabrir</button>`;
  }
  // proposta fora de rascunho: só preço, plano e recado ainda mudam antes do aceite; depois, nada
  const trava = ['aceita', 'assinada', 'perdida'].includes(p.status);
  $('f').querySelectorAll('input,select,button').forEach(x => { x.disabled = trava; });
  $('res-cheio').querySelectorAll('input,select').forEach(x => { x.disabled = trava; });
}

async function muda(st, extra = {}) {
  const { error } = await banco.from('proposta').update({ status: st, ...extra }).eq('id', atual.id);
  if (error) { avisa('Não deu: ' + error.message); return false; }
  const { data: v } = await banco.from('v_proposta').select('*').eq('id', atual.id).single();
  atual = v; mostra(v); return true;
}
async function copia(txt) {
  try { await navigator.clipboard.writeText(txt); return true; } catch { return false; }
}

$('botoes').addEventListener('click', async e => {
  const a = e.target.closest('[data-acao]')?.dataset.acao; if (!a) return;
  await salvando;
  const p = atual;
  if (a === 'copiar' || a === 'whats') {
    if (!p.contato_nome) { $('contato_nome').focus(); return $('g-salvo').textContent = 'Falta o nome do contato.'; }
    if (p.status === 'rascunho' && !(await muda('enviada'))) return;
    const txt = textoWhats(deLinha(atual, PLANOS), link(atual));
    const tel = soDig(atual.contato_telefone);
    if (a === 'whats' && tel.length >= 10) window.open(`https://wa.me/${tel.length <= 11 ? '55' + tel : tel}?text=${encodeURIComponent(txt)}`, '_blank');
    else $('g-salvo').textContent = (await copia(txt)) ? 'Mensagem copiada. Cole no WhatsApp do cliente.' : 'Não deu para copiar.';
  }
  if (a === 'perdida') { $('perdida').hidden = false; $('motivo_perda').focus(); }
  if (a === 'perdida-ok') await muda('perdida', { motivo_perda: $('motivo_perda').value });
  if (a === 'reabrir') await muda(p.enviada_em ? 'enviada' : 'rascunho', { motivo_perda: null });
  if (a === 'apagar') {
    const { error } = await banco.from('proposta').delete().eq('id', p.id);
    if (error) return avisa('Não deu para apagar: ' + error.message);
    fecha(); avisa('Rascunho apagado.');
  }
  const recarrega = async () => {
    const { data: v } = await banco.from('v_proposta').select('*').eq('id', p.id).single();
    if (v && atual?.id === p.id) { atual = v; mostra(v); }
  };
  const bt = e.target.closest('[data-acao]');
  if (a === 'contrato-dados') {
    const muda = {};
    for (const [id, col, nome] of [['c-bpo', 'contrato_bpo', 'do BPO'], ['c-func', 'contrato_funcionario', 'do acréscimo']]) {
      const o = $(id).value, v = o === 'nao' ? 0 : o === 'sim' ? numBR($(id + '-v').value) : null;
      if (o === 'sim' && !(v > 0)) return $('g-salvo').textContent = `Escreva o valor ${nome}.`;
      muda[col] = v;
    }
    const venc = parseInt($('c-venc').value, 10);
    if (!(venc >= 1 && venc <= 31)) return $('g-salvo').textContent = 'Vencimento de 1 a 31.';
    Object.assign(muda, { contrato_vencimento: venc, contrato_inicio: $('c-ini').value || null, contrato_data: $('c-data').value || null });
    if ($('c-end')?.value.trim()) muda.endereco = $('c-end').value.trim();
    if ($('c-tel')) { const t = soDig($('c-tel').value); if (t && t.length < 10) return $('g-salvo').textContent = 'WhatsApp com DDD.'; if (t) muda.contato_telefone = t; }
    const { error } = await banco.from('proposta').update(muda).eq('id', p.id);
    if (error) return $('g-salvo').textContent = 'Não deu: ' + error.message;
    await recarrega(); $('g-salvo').textContent = 'Guardado.';
  }
  if (a === 'contrato-ver') {
    bt.disabled = true; $('g-salvo').textContent = 'Montando o contrato…';
    const { data, error } = await banco.functions.invoke('autentique', { body: { acao: 'termo', proposta_id: p.id } });
    bt.disabled = false;
    if (error || !(data instanceof Blob)) { const j = await error?.context?.json?.().catch(() => null); return $('g-salvo').textContent = 'Não deu: ' + (j?.erro || error?.message || 'sem PDF'); }
    window.open(URL.createObjectURL(new Blob([data], { type: 'application/pdf' })), '_blank'); $('g-salvo').textContent = '';
  }
  if (a === 'contrato-criar' || a === 'contrato-criar-pdf') {
    const f = new FormData();
    f.append('acao', 'criar'); f.append('proposta_id', p.id); f.append('coleve_assina', $('contrato-coleve').checked ? 'sim' : 'nao');
    if (a === 'contrato-criar-pdf') {
      const pdf = $('contrato-pdf').files[0];
      if (!pdf) return $('g-salvo').textContent = 'Escolha o PDF do contrato.';
      f.append('pdf', pdf);
    } else f.append('gerar', 'sim');
    bt.disabled = true; $('g-salvo').textContent = 'Criando no Autentique…';
    const r = await autentique(f);
    if (r?.erro) { bt.disabled = false; return $('g-salvo').textContent = 'Não deu: ' + r.erro; }
    await recarrega(); $('g-salvo').textContent = 'Contrato criado. Agora mande o link para o cliente.';
  }
  if (a === 'ass-link') {   // contrato que saiu por e-mail: cria o link para mandar pelo WhatsApp
    const s = (p.contrato_assinaturas || [])[+bt.dataset.i];
    if (!s) return;
    bt.disabled = true; $('g-salvo').textContent = 'Gerando o link…';
    const r = await autentique({ acao: 'link', proposta_id: p.id, public_id: s.public_id });
    bt.disabled = false;
    if (r?.erro) return $('g-salvo').textContent = 'Não deu: ' + r.erro;
    await recarrega(); return $('g-salvo').textContent = 'Link pronto. Ele é só desta pessoa.';
  }
  if (a === 'ass-copiar' || a === 'ass-whats') {
    const s = (p.contrato_assinaturas || [])[+bt.dataset.i];
    if (!s?.link) return;
    if (a === 'ass-copiar') return $('g-salvo').textContent = (await copia(s.link)) ? 'Link copiado.' : 'Não deu para copiar.';
    const tel = soDig(p.contato_telefone);
    if (tel.length < 10) return $('g-salvo').textContent = 'A proposta está sem WhatsApp do contato: copie o link.';
    const txt = textoContrato(s.nome || p.contato_nome, s.link);
    if (!confirm(`Mandar pelo WhatsApp da Coleve para ${p.contato_telefone}?\n\n${txt}`)) return;
    bt.disabled = true;
    const { error } = await banco.rpc('proposta_contrato_enviar', { p_id: p.id, p_tel: tel, p_texto: txt });
    bt.disabled = false;
    if (error) return $('g-salvo').textContent = 'Não deu: ' + error.message;
    await recarrega(); $('g-salvo').textContent = 'Link na fila do WhatsApp da Coleve. Acompanhe em Envios.';
  }
  if (a === 'contrato-situacao') {
    bt.disabled = true; $('g-salvo').textContent = 'Lendo no Autentique…';
    const r = await autentique({ acao: 'situacao', proposta_id: p.id });
    bt.disabled = false;
    if (r?.erro) return $('g-salvo').textContent = 'Não deu: ' + r.erro;
    await recarrega(); $('g-salvo').textContent = r.concluido ? 'Todos assinaram: virou cliente e o PDF foi guardado.' : 'Atualizado.';
  }
  if (a === 'contrato-refazer') {
    if (!confirm('O contrato atual é apagado do Autentique e os links param de funcionar. Trocar o contrato?')) return;
    const r = await autentique({ acao: 'refazer', proposta_id: p.id });
    if (r?.erro) return $('g-salvo').textContent = 'Não deu: ' + r.erro;
    await recarrega(); $('g-salvo').textContent = 'Contrato apagado. Pode criar outro.';
  }
  if (a === 'assinado') {
    const { error } = await banco.rpc('proposta_contrato_assinado', { p_id: p.id });
    if (error) return avisa('Não deu: ' + error.message);
    const { data: v } = await banco.from('v_proposta').select('*').eq('id', p.id).single();
    atual = v; mostra(v); avisa('Virou cliente. O onboarding já está no quadro.');
  }
});

// mudou qualquer coisa: salva
$('gaveta').addEventListener('input', e => {
  if (e.target.id === 'cnpj') e.target.value = mascaraCnpj(e.target.value);
  if (e.target.closest('#f,#res-cheio') && !e.target.closest('#perdida')) agenda();
});
$('gaveta').addEventListener('change', e => {
  if (e.target.name === 'tem') ajustaTem();
  if (e.target.closest('#f,#res-cheio') && !e.target.closest('#perdida')) agenda();
});
document.querySelectorAll('[data-qtd]').forEach(b => b.onclick = () => {
  $('qtd_cnpj').value = Math.min(50, Math.max(1, (parseInt($('qtd_cnpj').value) || 1) + +b.dataset.qtd)); agenda();
});

// CNPJ completo e válido: busca nome e cidade (Brasil API) sem apagar o que já foi digitado
$('cnpj').addEventListener('input', async () => {
  const c = soDig($('cnpj').value);
  if (c.length !== 14) { $('cnpj-dica').textContent = 'Com o CNPJ completo, o nome e a cidade vêm sozinhos.'; return; }
  if (!cnpjOk(c)) { $('cnpj-dica').textContent = 'CNPJ inválido: confira os números.'; return; }
  $('cnpj-dica').textContent = 'Buscando…';
  try {
    const d = await consultaCnpj(c);
    const poe = (id, v) => { if (v && !$(id).value.trim()) $(id).value = v; };
    if (nomeLead && $('razao_social').value.trim() === nomeLead) $('razao_social').value = '';   // nome do card dá lugar à razão social da Receita
    poe('razao_social', d.razao_social); poe('nome_fantasia', d.nome_fantasia ? d.nome_fantasia.replace(/\b\w+/g, w => w[0] + w.slice(1).toLowerCase()) : '');
    poe('municipio', d.municipio ? d.municipio.replace(/\b\w+/g, w => w[0] + w.slice(1).toLowerCase()) : ''); poe('uf', d.uf);
    if (d.opcao_pelo_mei) marca('regime', 'mei'); else if (d.opcao_pelo_simples) marca('regime', 'simples');
    // a Receita diz que não está no Simples: a proposta da Liv saiu como Simples por faltar isto (16/12)
    const fora = !d.opcao_pelo_mei && d.opcao_pelo_simples === false;
    if (fora && radio('regime') !== 'real') marca('regime', 'presumido');
    const div = +String(d.cnae_fiscal || '').padStart(7, '0').slice(0, 2);
    if (div) marca('ramo', div >= 5 && div <= 33 ? 'industria' : div >= 45 && div <= 47 ? 'comercio' : 'servico');
    $('cnpj-dica').textContent = d.situacao_cadastral === 2 || /ATIVA/i.test(d.descricao_situacao_cadastral || '') ? 'Empresa ativa na Receita.' + (fora ? ' Não está no Simples: marquei Presumido, confira.' : '') : 'Atenção: situação na Receita ' + (d.descricao_situacao_cadastral || 'não ativa') + '.';
    agenda();
  } catch { $('cnpj-dica').textContent = 'Não achei na Receita agora. Preencha à mão.'; }
});

// o que já foi anotado no card do CRM, para consultar enquanto monta
function notasLead(o) {
  const l = [['Demanda', o?.demanda], ['Contexto', o?.contexto], ['Resumo da reunião', o?.reuniao_resumo]].filter(x => (x[1] || '').trim());
  $('lead-notas').hidden = !l.length; $('lead-notas').open = false;
  $('lead-txt').innerHTML = l.map(([t, x]) => `<b>${t}</b><p>${esc(x.trim())}</p>`).join('');
}
// vindo do CRM ou da reunião comercial (?lead=): abre a proposta do lead ou monta uma com o que o card já tem
async function doLead(id) {
  history.replaceState(null, '', location.pathname);
  const { data: o } = await banco.from('crm_oportunidade').select('*').eq('id', id).maybeSingle();
  if (!o) return avisa('Não achei este lead no CRM.');
  if (o.proposta_id && lista.some(p => p.id === o.proposta_id)) return abre(o.proposta_id);
  await abre(null);
  opLiga = o.id;
  const nome = o.empresa_nome.replace(/\s*\([^)]*(empresa|cnpj|contador|abrir)[^)]*\)\s*$/i, '').trim() || o.empresa_nome;
  nomeLead = nome;
  const abrir = /\babertura\b|\babrir\b|em cria[çc][ãa]o|em processo/i.test(`${o.empresa_nome} ${o.demanda || ''}`);
  const cnpj = `${o.demanda || ''} ${o.contexto || ''}`.match(/\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}/)?.[0];
  marca('tem', abrir && !cnpj ? 'abrir' : 'tem'); ajustaTem();
  Object.entries({ razao_social: nome, nome_fantasia: nome, contato_nome: o.contato_nome, contato_telefone: o.telefone, contato_email: o.email, municipio: o.cidade, uf: o.uf })
    .forEach(([k, v]) => { if (v) $(k).value = v; });
  $('ev').checked = true;
  if (Number(o.valor_proposta) > 0) $('preco_combinado').value = String(o.valor_proposta).replace('.', ',');
  if (cnpj && cnpjOk(cnpj)) { $('cnpj').value = mascaraCnpj(cnpj); $('cnpj').dispatchEvent(new Event('input')); }
  notasLead(o);
  await salva();
  if (atual) $('g-salvo').textContent = 'Preenchida com os dados do lead. Confira antes de enviar.';
}

async function abre(id) {
  atual = id ? lista.find(p => p.id === id) || null : null;
  history.replaceState(null, '', id ? '#' + id : location.pathname);
  $('ajuste').open = false; $('g-salvo').textContent = '';
  opLiga = null; nomeLead = ''; notasLead(null);
  if (id) banco.from('crm_oportunidade').select('demanda,contexto,reuniao_resumo').eq('proposta_id', id).limit(1).maybeSingle().then(({ data }) => { if (atual?.id === id) notasLead(data); });
  preenche(atual); mostra(atual);
  $('gaveta').hidden = false;
  (atual ? $('contato_nome') : $('cnpj')).focus();
}
function fecha() { clearTimeout(timer); $('gaveta').hidden = true; atual = null; history.replaceState(null, '', location.pathname); carrega(); }
$('nova').onclick = () => abre(null);
$('funil').addEventListener('click', e => { const c = e.target.closest('.pp-card'); if (c) abre(c.dataset.id); });
document.querySelectorAll('[data-fecha]').forEach(x => x.addEventListener('click', async () => { await salvando; fecha(); }));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('gaveta').hidden) fecha(); });

// ===== contratos no Autentique (gestor/admin): lista da conta e ligar a uma proposta aceita =====
let autPag = 1;
// modelo do contrato (só admin): quem assina pela Coleve e os valores dos serviços extras (contrato_representante e contrato_config, 0104)
const REP = [['nome', 'Nome'], ['qualificacao', 'Nacionalidade, estado civil e profissão'], ['crc', 'CRC'], ['rg', 'RG'], ['rg_orgao', 'Órgão do RG'], ['cpf', 'CPF'], ['endereco', 'Endereço']];
const EXTRAS = [['balanco', 'Balanço extra (R$)'], ['balanco_dias', 'Entrega do balanço (dias)'], ['segunda_via', 'Segunda via de guia (R$)'], ['certidao', 'Certidão avulsa (R$)'], ['abertura', 'Abertura, da 2ª em diante (R$)'], ['alteracao', 'Alteração de empresa (R$)'], ['alteracao_vezes', 'Alteração em quantas vezes'], ['irpf_socio', 'IR por sócio (R$)'], ['irpf_outro', 'IR de quem não é sócio (R$)'], ['regularizacao_fracao', 'Regularização (parte da mensalidade)'], ['regularizacao_meses', 'Regularização em até (meses)'], ['funcionario', 'Funcionário ou pró-labore fora da proposta (R$ por mês)']];
async function modeloForm() {
  const [{ data: r }, { data: c }] = await Promise.all([banco.from('contrato_representante').select('*').maybeSingle(), banco.from('contrato_config').select('extras,extras_aprovado').maybeSingle()]);
  if (!r || !c) return;
  const cp = (g, k, rot, v) => `<label class="cp-t">${rot}<input data-${g}="${k}" value="${esc(String(typeof v === 'number' ? String(v).replace('.', ',') : v ?? ''))}"></label>`;
  $('aut-modelo').hidden = false;
  $('aut-modelo').innerHTML = `<summary>Modelo do contrato${r.rg_confirmado && c.extras_aprovado ? '' : ' (esperando confirmação)'}</summary>
    <h3>Quem assina pela Coleve</h3><div class="pp-falta__c">${REP.map(([k, t]) => cp('rep', k, t, r[k])).join('')}</div>
    <label class="pp-check"><input type="checkbox" id="rep-ok"${r.rg_confirmado ? ' checked' : ''}> RG confirmado. Sem isso nenhum contrato é criado.</label>
    <button type="button" class="sair" data-modelo="rep">Salvar quem assina</button>
    <h3>Serviços extras</h3><div class="pp-falta__c">${EXTRAS.map(([k, t]) => cp('ext', k, t, c.extras[k])).join('')}</div>
    <label class="pp-check"><input type="checkbox" id="ext-ok"${c.extras_aprovado ? ' checked' : ''}> Texto dos serviços extras aprovado. Sem isso nenhum contrato é criado.</label>
    <button type="button" class="sair" data-modelo="ext">Salvar serviços extras</button> <span id="modelo-msg" role="status"></span>`;
}
async function modeloSalva(qual) {
  const le = g => Object.fromEntries([...$('aut-modelo').querySelectorAll(`[data-${g}]`)].map(x => [x.dataset[g], x.value.trim()]));
  let r;
  if (qual === 'rep') r = await banco.rpc('contrato_representante_salvar', { p: { ...le('rep'), rg_confirmado: $('rep-ok').checked } });
  else {
    const e = le('ext'); for (const k in e) if (k !== 'regularizacao_fracao') e[k] = numBR(e[k]);
    r = await banco.rpc('contrato_extras_salvar', { p: e, p_aprovado: $('ext-ok').checked });
  }
  $('modelo-msg').textContent = r.error ? 'Não deu: ' + r.error.message : 'Guardado.';
}
async function autLista(pg) {
  autPag = Math.max(1, pg); $('aut-corpo').innerHTML = '<p class="pp-aut__sub">Lendo no Autentique…</p>';
  const r = await autentique({ acao: 'listar', pagina: autPag });
  if (r?.erro) return $('aut-corpo').innerHTML = `<p class="pp-alerta">Não deu: ${esc(r.erro)}</p>`;
  const livres = lista.filter(p => p.status === 'aceita' && !p.autentique_doc_id);
  const opc = livres.map(p => `<option value="${p.id}">${esc(p.numero)} · ${esc(p.nome_fantasia || p.razao_social)}</option>`).join('');
  $('aut-pg').textContent = `página ${autPag} de ${Math.max(1, Math.ceil(r.total / 30))} · ${r.total} documentos`;
  $('aut-ant').disabled = autPag <= 1; $('aut-prox').disabled = autPag * 30 >= r.total;
  $('aut-corpo').innerHTML = `<ul class="pp-aut__l">${r.documentos.map(d => {
    const ass = d.assinaturas.filter(a => a.assinado_em).length;
    return `<li><span><b>${esc(d.nome)}</b><small>${new Date(d.criado_em.replace(' ', 'T')).toLocaleDateString('pt-BR')} · ${ass} de ${d.assinaturas.length} assinaram</small></span>
      ${d.concluido ? '<em class="st st--lido">concluído</em>' : '<em class="st st--novo">aberto</em>'}
      ${d.proposta ? `<a class="sair" href="#${d.proposta.id}" data-aut-abre="${d.proposta.id}">${esc(d.proposta.numero)}</a>`
        : livres.length ? `<span class="pp-aut__liga"><select aria-label="Proposta aceita"><option value="">Ligar à proposta…</option>${opc}</select><button type="button" class="sair" data-aut-liga="${esc(d.id)}">Ligar</button></span>` : ''}</li>`;
  }).join('') || '<li>Nenhum documento.</li>'}</ul>`;
}
if (chefe) {
  autentique({ acao: 'status' }).then(r => { if (r?.ligado) $('aut-lista').hidden = false; });
  $('aut-lista').onclick = () => { $('aut-dlg').showModal(); autLista(1); if (P.papel === 'admin') modeloForm(); };
  $('aut-ant').onclick = () => autLista(autPag - 1);
  $('aut-prox').onclick = () => autLista(autPag + 1);
  $('aut-dlg').addEventListener('click', async e => {
    if (e.target.closest('[data-aut-fecha]')) return $('aut-dlg').close();
    const md = e.target.closest('[data-modelo]'); if (md) return modeloSalva(md.dataset.modelo);
    const abre_ = e.target.closest('[data-aut-abre]');
    if (abre_) { e.preventDefault(); $('aut-dlg').close(); return abre(abre_.dataset.autAbre); }
    const liga = e.target.closest('[data-aut-liga]');
    if (!liga) return;
    const pid = liga.previousElementSibling.value;
    if (!pid) return;
    if (!confirm('Ligar este contrato à proposta? O sistema passa a acompanhar as assinaturas e, quando todos assinarem, o cliente entra e o PDF vai para o Drive e a Área do cliente.')) return;
    liga.disabled = true;
    const r = await autentique({ acao: 'vincular', proposta_id: pid, doc_id: liga.dataset.autLiga });
    if (r?.erro) { liga.disabled = false; return alert('Não deu: ' + r.erro); }
    await carrega(); autLista(autPag);
  });
}

await carrega();
const alvo = location.hash.slice(1);
if (alvo && lista.some(p => p.id === alvo)) await abre(alvo);
const lead = new URLSearchParams(location.search).get('lead');
if (lead) await doLead(lead);
document.body.classList.remove('carregando');
