// Sistema Coleve · Propostas (item #1 do Backlog Order do Manu, 24/11/2026)
// Funil: reunião comercial -> proposta -> aceite -> contrato (Autentique) -> cliente + onboarding.
// A tela só pergunta e mostra: plano, motivo, desconto e preço saem do banco (gatilho proposta_calcula).
import { banco, quemSou, raiz } from '../conexao.js?v=2';
import { consultaCnpj } from '../cnpj.js?v=1';
import { barrasDeitadas } from '../graficos.js?v=4';
import { deLinha, docHTML, pdfHTML, textoWhats, reais } from '../proposta-doc.js?v=6';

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

// contrato no Autentique (função autentique): sem a chave, ligado = false e o passo segue à mão
let AUT = { ligado: false };
async function autentique(corpo) {
  const { data, error } = await banco.functions.invoke('autentique', { body: corpo });
  if (!error) return data;
  const j = await error.context?.json?.().catch(() => null);
  return { erro: j?.erro || error.message };
}
autentique({ acao: 'status' }).then(r => { AUT = r?.erro ? AUT : r; if (atual?.status === 'aceita') botoes(atual); });
const textoContrato = p => `Olá, ${(p.contato_nome || '').trim().split(' ')[0]}! Aqui está o contrato da Coleve para você assinar, direto pelo celular:\n\n${p.contrato_link}\n\nQualquer dúvida, é só responder aqui.`;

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
    if (p.contrato_link) {
      b.innerHTML = `<p class="pp-etapa">${aceite} Contrato no Autentique desde ${new Date(p.contrato_criado_em).toLocaleDateString('pt-BR')}${p.contrato_enviado_em ? `, enviado em ${new Date(p.contrato_enviado_em).toLocaleDateString('pt-BR')}` : ', ainda não enviado'}. Quando todos assinarem, o cliente entra sozinho e o PDF aparece na área dele.</p>
        <button type="button" class="pp-apaga" data-acao="contrato-refazer">Trocar o PDF</button>${mao}
        <button type="button" class="sair" data-acao="contrato-copiar">Copiar link</button>
        <button type="button" class="btn-a" data-acao="contrato-whats">${p.contrato_enviado_em ? 'Reenviar contrato pelo WhatsApp' : 'Enviar contrato pelo WhatsApp'}</button>`;
    } else if (AUT.ligado) {
      b.innerHTML = `<p class="pp-etapa">${aceite} Escolha o PDF do contrato: o sistema cria no Autentique e traz o link para assinar.</p>
        <label class="cp-t pp-pdf">Contrato em PDF<input type="file" id="contrato-pdf" accept="application/pdf"></label>
        <label class="pp-check"><input type="checkbox" id="contrato-coleve"> Eu também assino, pela Coleve</label>
        ${ver}${mao}<button type="button" class="btn-a" data-acao="contrato-criar">Criar contrato</button>`;
    } else {
      b.innerHTML = `<p class="pp-etapa">${aceite} Mande o contrato pelo Autentique; quando ele assinar, marque aqui e o cliente entra com o onboarding.</p>
        ${ver}<button type="button" class="btn-a" data-acao="assinado">Contrato assinado</button>`;
    }
  } else if (p.status === 'assinada') {
    const omie = p.omie_erro ? ` <span class="pp-alerta">Omie recusou: ${esc(p.omie_erro)}. Cadastre à mão no passo 6 do onboarding.</span>` : p.omie_contrato_id ? ' Cliente e mensalidade já estão no Omie.' : '';
    b.innerHTML = `<p class="pp-etapa">Contrato assinado em ${new Date(p.contrato_assinado_em).toLocaleDateString('pt-BR')}${p.contrato_origem === 'autentique' ? ' pelo Autentique' : ''}. <b>${esc(p.empresa_nome || '')}</b> já é cliente e o onboarding está no quadro.${omie}</p>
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
  if (a === 'contrato-criar') {
    const pdf = $('contrato-pdf').files[0];
    if (!pdf) return $('g-salvo').textContent = 'Escolha o PDF do contrato.';
    const bt = e.target.closest('[data-acao]'); bt.disabled = true; $('g-salvo').textContent = 'Criando no Autentique…';
    const f = new FormData();
    f.append('acao', 'criar'); f.append('proposta_id', p.id); f.append('pdf', pdf); f.append('coleve_assina', $('contrato-coleve').checked ? 'sim' : 'nao');
    const r = await autentique(f);
    if (r?.erro) { bt.disabled = false; return $('g-salvo').textContent = 'Não deu: ' + r.erro; }
    await recarrega(); $('g-salvo').textContent = 'Contrato criado. Agora mande o link para o cliente.';
  }
  if (a === 'contrato-whats' || a === 'contrato-copiar') {
    const tel = soDig(p.contato_telefone);
    if (a === 'contrato-whats' && tel.length >= 10) {
      window.open(`https://wa.me/${tel.length <= 11 ? '55' + tel : tel}?text=${encodeURIComponent(textoContrato(p))}`, '_blank');
      await banco.from('proposta').update({ contrato_enviado_em: new Date().toISOString() }).eq('id', p.id);
      await recarrega();
    } else {
      const deu = await copia(a === 'contrato-copiar' ? p.contrato_link : textoContrato(p));
      $('g-salvo').textContent = !deu ? 'Não deu para copiar.' : a === 'contrato-copiar' ? 'Link copiado.' : 'Sem WhatsApp do contato: a mensagem foi copiada.';
    }
  }
  if (a === 'contrato-refazer') {
    if (!confirm('O contrato atual é apagado do Autentique e o link para de funcionar. Trocar o PDF?')) return;
    const r = await autentique({ acao: 'refazer', proposta_id: p.id });
    if (r?.erro) return $('g-salvo').textContent = 'Não deu: ' + r.erro;
    await recarrega(); $('g-salvo').textContent = 'Contrato apagado. Escolha o PDF novo.';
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

await carrega();
const alvo = location.hash.slice(1);
if (alvo && lista.some(p => p.id === alvo)) await abre(alvo);
const lead = new URLSearchParams(location.search).get('lead');
if (lead) await doLead(lead);
document.body.classList.remove('carregando');
