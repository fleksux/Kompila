// Sistema Coleve · Guias para aprovar (fluxo do Emmanuel, 16/12/2026)
// Equipe solta os PDFs do Domínio → função guias lê e acha o cliente → quem aprova confere, aprova ou devolve.
// Quem manda é o banco (guia_aprovar): guia vencida, incompleta ou já decidida não passa.
import { banco, quemSou } from '../conexao.js?v=2';

const eu = await quemSou().catch(() => null);
if (!eu?.pessoa?.ativo || eu.pessoa.tipo !== 'equipe') { location.replace('../../entrar/'); throw 0; }
const P = eu.pessoa;
if (P.area === 'marketing' && !['admin', 'gestor'].includes(P.papel)) { location.replace('../'); throw 0; }

const FUNCAO = 'https://hnuxwonsaijfxeqojlie.supabase.co/functions/v1/guias';
const $ = id => document.getElementById(id);
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const mesBR = d => d ? `${MES[+d.slice(5, 7) - 1]} de ${d.slice(0, 4)}` : 'sem mês';
const dia = d => d ? d.slice(0, 10).split('-').reverse().join('/') : '';
const reais = v => v == null ? '' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const hoje = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
let avisoT; const avisa = t => { $('aviso').textContent = t; clearTimeout(avisoT); avisoT = setTimeout(() => { $('aviso').textContent = ''; }, 5000); };
const ESPECIE = { das: 'DAS (Simples)', pgdas_recibo: 'Recibo do PGDAS', pgdas_declaracao: 'Declaração do PGDAS', darf: 'DARF (outro)', dctfweb: 'DARF da DCTFWeb (INSS)',
  fgts: 'FGTS', iss: 'ISS', pis_cofins: 'PIS e COFINS', irpj_csll: 'IRPJ e CSLL', icms: 'ICMS', folha: 'Folha de pagamento', outro: 'Outro documento' };

$('nome').textContent = P.nome;
$('avatar').textContent = (P.nome || '?').split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase();
$('papel').textContent = P.papel === 'admin' ? 'Acesso total' : 'Equipe';
$('sair').onclick = async () => { await banco.auth.signOut(); location.replace('../../entrar/'); };
document.querySelectorAll('[data-fecha]').forEach(b => { b.onclick = () => b.closest('dialog').close(); });

const [{ data: emps }, { data: aprova }] = await Promise.all([
  banco.from('empresa').select('id,razao_social,nome_fantasia,codigo_dominio').eq('ativo', true).order('razao_social'),
  banco.rpc('aprova_guias')
]);

let vista = 'aguardando', guias = [], gravando = Promise.resolve(true);
const guardar = new Set();   // desmarcadas: ficam na pasta e o cliente não vê

async function carrega() {
  let q = banco.from('v_guia').select('*').eq('status', vista);
  q = vista === 'aguardando' ? q.order('recebida_em') : q.order('decidida_em', { ascending: false }).limit(200);
  const { data, error } = await q;
  if (error) { $('lista').innerHTML = '<p class="gu-vazio">Não deu para carregar. Atualize a página.</p>'; return false; }
  guias = data || [];
  desenha();
  return true;
}

const falta = g => [!g.empresa_id && 'cliente', !g.competencia && 'mês',
  g.imposto && !guardar.has(g.id) && !g.vencimento && 'vencimento', g.imposto && !guardar.has(g.id) && g.valor == null && 'valor'].filter(Boolean);
const vencida = g => g.imposto && g.vencimento && g.vencimento < hoje();

function desenha() {
  $('total').textContent = guias.length ? `${guias.length} ${guias.length === 1 ? 'documento' : 'documentos'}` : '';
  $('solta').hidden = vista !== 'aguardando';
  if (!guias.length) {
    $('lista').innerHTML = `<p class="gu-vazio">${{ aguardando: 'Nenhuma guia esperando aprovação.', devolvida: 'Nenhuma guia devolvida.', aprovada: 'Nenhuma guia aprovada ainda.' }[vista]}</p>`;
    return;
  }
  const grupos = new Map();
  for (const g of guias) { const k = g.empresa_id ? g.empresa_id + '|' + g.competencia : g.id; (grupos.get(k) || grupos.set(k, []).get(k)).push(g); }
  $('lista').innerHTML = [...grupos].map(([k, gs]) => {
    const g = gs[0];
    return `<section class="gu-card" data-k="${esc(k)}" data-t="${gs.map(x => x.tarefa_id).filter(Boolean).join(' ')}"><header><h2>${esc(g.empresa_nome || 'Cliente não identificado')}</h2>
      <span>${g.codigo_dominio ? 'Código ' + esc(g.codigo_dominio) + ' · ' : ''}${mesBR(g.competencia)}${g.teste ? ' · teste' : ''}</span>
      ${vista === 'aguardando' && aprova && g.empresa_id && g.competencia ? '<button class="ui-btn ui-btn--pri" type="button" data-aprova>Conferir e aprovar</button>' : ''}</header>
      ${gs.map(vista === 'aguardando' ? linha : linhaFeita).join('')}</section>`;
  }).join('');
}

function linha(g) {
  const f = falta(g), alerta = vencida(g) && !guardar.has(g.id) ? 'Vencida: gere a atualizada ou desmarque para só guardar' : f.length ? 'Falta: ' + f.join(', ') : '';
  const campo = (nome, rot, tipo, v) => `<label>${rot}<input class="ui-in${f.includes(rot.toLowerCase()) ? ' gu-in-falta' : ''}" type="${tipo}" data-c="${nome}" value="${esc(v)}"${tipo === 'text' ? ' inputmode="decimal"' : ''}></label>`;
  return `<div class="gu-doc" data-id="${g.id}">
    <input type="checkbox" data-vai${guardar.has(g.id) ? '' : ' checked'} title="Marcado: o cliente recebe. Desmarcado: só fica guardado." aria-label="Enviar ${esc(g.nome)} ao cliente">
    <div class="gu-nome"><button type="button" data-ver>${esc(g.nome)}</button>
      <small${alerta ? ' class="gu-falta"' : ''}>${alerta ? esc(alerta) : guardar.has(g.id) ? 'Só guardar, o cliente não vê' : 'Vai para o cliente' + (g.imposto && g.tarefa_id ? ' e dá baixa em Rotinas fiscais' : '')}</small></div>
    <label>Documento<select class="ui-in" data-c="especie">${Object.entries(ESPECIE).map(([c, n]) => `<option value="${c}"${c === g.especie ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
    ${campo('competencia', 'Mês', 'month', (g.competencia || '').slice(0, 7))}
    ${campo('vencimento', 'Vencimento', 'date', g.vencimento || '')}
    ${campo('valor', 'Valor', 'text', g.valor == null ? '' : Number(g.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2 }))}
    ${aprova ? '<button class="ui-btn" type="button" data-devolve>Devolver</button>' : '<span></span>'}
    ${g.empresa_id ? '' : `<label class="gu-emp">Cliente<select class="ui-in gu-in-falta" data-c="empresa_id"><option value="">Escolha o cliente${g.cnpj ? ' (CNPJ no PDF: ' + esc(g.cnpj) + ')' : ''}</option>${(emps || []).map(e => `<option value="${e.id}">${e.codigo_dominio ? e.codigo_dominio + ' · ' : ''}${esc(e.nome_fantasia || e.razao_social)}</option>`).join('')}</select></label>`}
  </div>`;
}

const linhaFeita = g => `<div class="gu-doc" data-id="${g.id}"><span></span><div class="gu-nome" style="grid-column:2/-1"><button type="button" data-ver>${esc(g.nome)}</button>
  <small>${[ESPECIE[g.especie], g.vencimento && 'vence ' + dia(g.vencimento), reais(g.valor), `${g.status === 'aprovada' ? 'aprovada' : 'devolvida'} por ${g.decidida_por_nome || ''} em ${dia(g.decidida_em)}`].filter(Boolean).map(esc).join(' · ')}</small>
  ${g.observacao ? `<small class="gu-falta">${esc(g.observacao)}</small>` : ''}</div></div>`;

// ===== completar o que o leitor não achou =====
const numero = t => { const s = t.replace(/[R$\s]/g, ''); if (!s) return null; const n = Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s); return Number.isFinite(n) && n >= 0 ? n : NaN; };
$('lista').addEventListener('change', e => {
  const g = guias.find(x => x.id === e.target.closest('[data-id]')?.dataset.id);
  if (!g) return;
  if ('vai' in e.target.dataset) { e.target.checked ? guardar.delete(g.id) : guardar.add(g.id); desenha(); return; }
  const c = e.target.dataset.c; if (!c) return;
  const v = c === 'valor' ? numero(e.target.value) : c === 'competencia' ? (e.target.value ? e.target.value + '-01' : null) : e.target.value || null;
  if (Number.isNaN(v)) { avisa('Valor inválido. Exemplo: 456,18'); return; }
  g[c] = v;
  gravando = gravando.then(async () => {
    const { error } = await banco.rpc('guia_corrigir', { p_id: g.id, p_empresa: g.empresa_id, p_especie: g.especie, p_competencia: g.competencia, p_vencimento: g.vencimento, p_valor: g.valor });
    if (error) avisa('Não salvou: ' + error.message);
    await carrega();
    return !error;
  }).catch(() => { avisa('Não salvou. Confira a internet.'); return false; });
});

// ===== ver, devolver e aprovar =====
let pdfUrl, alvo, conjunto;
$('lista').addEventListener('click', async e => {
  const g = guias.find(x => x.id === e.target.closest('[data-id]')?.dataset.id);
  if (e.target.closest('[data-ver]') && g) return ver(g);
  if (e.target.closest('[data-devolve]') && g) { alvo = g; $('v-nome').textContent = g.nome; $('v-obs').value = ''; $('d-devolve').showModal(); return; }
  if (e.target.closest('[data-aprova]')) abreAprovar(e.target.closest('[data-k]').dataset.k);
});

async function ver(g) {
  avisa('Abrindo o documento...');
  try {
    const { data: { session } } = await banco.auth.getSession();
    const r = await fetch(FUNCAO, { method: 'POST', headers: { Authorization: 'Bearer ' + session.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ acao: 'ver', id: g.id }) });
    if (!r.ok) throw 0;
    pdfUrl = URL.createObjectURL(await r.blob());
    $('pdf-nome').textContent = g.nome; $('pdf-ver').src = pdfUrl; $('aviso').textContent = '';
    $('d-pdf').showModal();
  } catch { avisa('Não deu para abrir o documento.'); }
}
$('d-pdf').addEventListener('close', () => { $('pdf-ver').src = 'about:blank'; URL.revokeObjectURL(pdfUrl); });

$('f-devolve').onsubmit = async e => {
  e.preventDefault(); $('v-ok').disabled = true;
  const { error } = await banco.rpc('guia_devolver', { p_id: alvo.id, p_observacao: $('v-obs').value });
  $('v-ok').disabled = false;
  if (error) return avisa(error.message);
  $('d-devolve').close(); avisa('Devolvida para a equipe.'); carrega();
};

// a janela mostra o que está gravado agora, não o que estava na tela
async function abreAprovar(k) {
  if (!await gravando || !await carrega()) return;
  conjunto = guias.filter(g => g.empresa_id + '|' + g.competencia === k);
  if (!conjunto.length) return avisa('Esse conjunto mudou. Confira de novo.');
  const ruim = conjunto.find(g => falta(g).length || (vencida(g) && !guardar.has(g.id)));
  if (ruim) return avisa(`${ruim.nome}: ${vencida(ruim) ? 'está vencida' : 'falta ' + falta(ruim).join(', ')}.`);
  const vao = conjunto.filter(g => !guardar.has(g.id)), ficam = conjunto.filter(g => guardar.has(g.id));
  const { data: contatos, error } = await banco.rpc('guia_contatos', { p_empresa: conjunto[0].empresa_id });
  if (error) return avisa('Não deu para ver os contatos. Tente de novo.');
  const item = g => `<li><b>${esc(ESPECIE[g.especie])}</b>${g.imposto ? ` · ${reais(g.valor)} · vence ${dia(g.vencimento)}` : ''}</li>`;
  $('a-t').textContent = `${conjunto[0].empresa_nome} · ${mesBR(conjunto[0].competencia)}`;
  $('a-corpo').innerHTML = (vao.length ? `<b>Vai para o cliente</b><ul>${vao.map(item).join('')}</ul>` : '') + (ficam.length ? `<b>Só fica guardado</b><ul>${ficam.map(item).join('')}</ul>` : '');
  const tem = vao.length && contatos?.length;
  $('a-zap-l').hidden = !tem; $('a-zap').checked = !!tem;
  $('a-para').textContent = !vao.length ? 'O cliente não recebe nada.' : tem ? 'WhatsApp para ' + contatos.map(c => `${c.nome} (${c.whatsapp})`).join(', ')
    : 'Este cliente não tem WhatsApp cadastrado: o documento fica só na Área do cliente.';
  const baixa = [...new Set(vao.filter(g => g.imposto && g.tarefa_titulo).map(g => g.tarefa_titulo))];
  if (baixa.length) $('a-corpo').insertAdjacentHTML('beforeend', `<b>Dá baixa em Rotinas fiscais</b><ul>${baixa.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`);
  $('a-ok').textContent = vao.length ? 'Aprovar e enviar' : 'Aprovar e guardar';
  $('d-aprova').showModal();
}
$('f-aprova').onsubmit = async e => {
  e.preventDefault(); $('a-ok').disabled = true;
  const { data, error } = await banco.rpc('guia_aprovar', { p_ids: conjunto.map(g => g.id), p_enviar: conjunto.filter(g => !guardar.has(g.id)).map(g => g.id), p_whatsapp: $('a-zap').checked });
  $('a-ok').disabled = false;
  if (error) return avisa(error.message);
  $('d-aprova').close();
  avisa(data.para_cliente ? `Aprovado. ${data.whatsapp ? 'WhatsApp na fila de envio.' : 'Está na Área do cliente.'}` : 'Aprovado e guardado.');
  carrega();
};

// ===== receber os PDFs, um por vez =====
let subindo = false;
async function recebe(arquivos) {
  if (subindo) return avisa('Espere terminar os que já estão subindo.');
  const pdfs = [...arquivos]; if (!pdfs.length) return;
  subindo = true;
  let novos = 0, repetidos = 0; const erros = [];
  for (const [i, a] of pdfs.entries()) {
    $('sobe').textContent = `Lendo ${i + 1} de ${pdfs.length}: ${a.name}`;
    try {
      const { data: { session } } = await banco.auth.getSession();
      const f = new FormData(); f.append('arquivo', a, a.name);
      const r = await fetch(FUNCAO, { method: 'POST', headers: { Authorization: 'Bearer ' + session.access_token }, body: f });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.erro || 'não subiu');
      d.repetida ? repetidos++ : novos++;
    } catch (e) { erros.push(`${a.name}: ${e.message}`); }
  }
  $('sobe').textContent = [`${novos} ${novos === 1 ? 'documento novo' : 'documentos novos'}`, repetidos && `${repetidos} já estava${repetidos === 1 ? '' : 'm'} no sistema`].filter(Boolean).join(', ') + '.' + (erros.length ? '\nNão entrou: ' + erros.join('; ') : '');
  subindo = false; carrega();
}
$('arquivos').onchange = async e => { await recebe(e.target.files); e.target.value = ''; };
for (const t of ['dragenter', 'dragover']) $('solta').addEventListener(t, e => { e.preventDefault(); $('solta').classList.add('is-sobre'); });
$('solta').addEventListener('dragleave', () => $('solta').classList.remove('is-sobre'));
$('solta').addEventListener('drop', e => { e.preventDefault(); $('solta').classList.remove('is-sobre'); recebe(e.dataTransfer.files); });

document.querySelectorAll('[data-v]').forEach(b => { b.onclick = () => {
  vista = b.dataset.v; $('sobe').textContent = '';
  document.querySelectorAll('[data-v]').forEach(x => { x.classList.toggle('is-on', x === b); x.setAttribute('aria-pressed', x === b); });
  carrega();
}; });

await carrega();
document.body.classList.remove('carregando');
// veio de Rotinas fiscais: leva direto ao cliente daquela tarefa
if (location.hash.startsWith('#t-')) {
  const c = [...document.querySelectorAll('.gu-card')].find(x => x.dataset.t.split(' ').includes(location.hash.slice(3)));
  if (c) { c.style.outline = '2px solid var(--ui-azul)'; c.scrollIntoView({ block: 'center' }); }
}
