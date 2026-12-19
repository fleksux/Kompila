// Sistema Coleve · Documentos recebidos, o que o cliente manda no WhatsApp (Manu 18/12/2026)
// 19/12/2026: tela mais clara a pedido do Manu (nome, frase do que fazer, um cartão por cliente, um botão principal). Regras iguais.
// O cliente manda o arquivo no WhatsApp da Coleve → função whatsapp_docs acha o cliente pelo número e lê o arquivo →
// com certeza e um lugar só, já arquiva; senão cai aqui para a equipe confirmar ou mudar o destino.
// Quem manda é o banco (doc_whatsapp_arquivar, doc_whatsapp_descartar). O cliente não vê esta fila.
import { banco, quemSou } from '../conexao.js?v=2';
import { marcarMenu } from '../moldura.js?v=20';

const eu = await quemSou().catch(() => null);
if (!eu?.pessoa?.ativo || eu.pessoa.tipo !== 'equipe') { location.replace('../../entrar/'); throw 0; }
const P = eu.pessoa;
if (P.area === 'marketing' && !['admin', 'gestor'].includes(P.papel)) { location.replace('../'); throw 0; }

const FUNCAO = 'https://hnuxwonsaijfxeqojlie.supabase.co/functions/v1/whatsapp_docs';
const $ = id => document.getElementById(id);
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const mesBR = d => d ? `${MES[+d.slice(5, 7) - 1]}/${d.slice(0, 4)}` : '';
const quando = d => d ? new Date(d).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
const fone = t => { const d = String(t || '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, ''); return d.length >= 10 ? `(${d.slice(0, 2)}) ${d.slice(2, -4)}-${d.slice(-4)}` : t || ''; };
let avisoT; const avisa = t => { $('aviso').textContent = t; clearTimeout(avisoT); avisoT = setTimeout(() => { $('aviso').textContent = ''; }, 6000); };
const ESPECIE = { extrato: 'Extrato bancário', informe_rendimentos: 'Informe de rendimentos', declaracao_ir: 'Declaração de IR', documento_pessoal: 'Documento pessoal',
  comprovante_endereco: 'Comprovante de endereço', plano_saude: 'Plano de saúde', despesa_medica: 'Despesa médica', estudo: 'Gasto com estudo',
  nota_fiscal: 'Nota fiscal', contrato_social: 'Contrato social', iptu_locacao: 'IPTU ou locação', certidao_casamento: 'Certidão de casamento', foto: 'Foto', outro: 'Documento' };
const LUGAR = { paralegal: 'Abertura e alterações', checklist: 'Checklist do mês', ir: 'Imposto de renda', documento: 'Documentos do cliente' };

$('nome').textContent = P.nome;
$('avatar').textContent = (P.nome || '?').split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase();
$('papel').textContent = P.papel === 'admin' ? 'Acesso total' : 'Equipe';
$('sair').onclick = async () => { await banco.auth.signOut(); location.replace('../../entrar/'); };
document.querySelectorAll('[data-fecha]').forEach(b => { b.onclick = () => b.closest('dialog').close(); });

const { data: emps } = await banco.from('empresa').select('id,razao_social,nome_fantasia,codigo_dominio').eq('ativo', true).order('razao_social');
const nomeEmp = e => (e.codigo_dominio ? e.codigo_dominio + ' · ' : '') + (e.nome_fantasia || e.razao_social);

let vista = 'aguardando', docs = [], cfg = null;

async function estado() {
  const { data } = await banco.from('doc_whatsapp_config').select('*').eq('id', 1).maybeSingle();
  cfg = data;
  if (!cfg) { $('estado').textContent = ''; return; }
  $('estado').innerHTML = cfg.puxar
    ? `<span class="dw-luz is-on"></span>Recebendo do WhatsApp sozinho${cfg.ultima_busca ? ', última busca ' + quando(cfg.ultima_busca) : ''}. ${cfg.confirmar ? 'O cliente recebe a confirmação.' : 'O cliente não recebe confirmação.'}`
      + `${cfg.ultimo_erro ? ' <span class="gu-falta">' + esc(cfg.ultimo_erro) + '</span>' : ''}<button class="ui-btn" type="button" id="buscar">Buscar agora</button>`
    : '<span class="dw-luz"></span><span>O recebimento automático do WhatsApp <b>ainda está desligado</b>. Por enquanto, só aparece aqui o arquivo que a equipe subir no fim desta página.</span>';
  const b = $('buscar'); if (b) b.onclick = buscar;
}

async function carrega() {
  let q = banco.from('v_doc_whatsapp').select('*').eq('status', vista);
  q = vista === 'aguardando' ? q.order('chegou_em') : q.order('decidido_em', { ascending: false }).limit(200);
  const { data, error } = await q;
  if (error) { $('lista').innerHTML = '<p class="gu-vazio">Não deu para carregar. Atualize a página.</p>'; return; }
  docs = data || [];
  desenha();
}

function quem(d) {
  return d.empresa_nome || (d.processo_numero ? `${d.processo_numero} ${d.processo_nome || ''}` : '') || (d.declaracao_nome ? `IR de ${d.declaracao_nome}` : '') || 'Número sem cadastro';
}

// o motivo gravado pelo sistema vira uma frase do que fazer
function oQueFazer(d) {
  const m = d.motivo || '';
  if (/^Número não encontrado/.test(m)) return 'Este número não está no cadastro. Veja de quem é e escolha onde guardar.';
  if (/^Foto:/.test(m)) return 'É uma foto e o sistema não lê imagem. Abra, veja o que é e escolha onde guardar.';
  if (/^Extrato sem mês/.test(m)) return 'Nenhum extrato estava pendente para este cliente. Escolha o mês.';
  if (/não achou um lugar aberto/.test(m)) return 'Nenhum item estava esperando este documento. Escolha onde guardar.';
  if (/^Serve em/.test(m)) return m.replace(/: escolha um\.$/, '. Escolha um.');
  if (/não teve certeza/.test(m)) return 'Abra e confirme se é isso mesmo.';
  return m || 'Abra, veja o que é e escolha onde guardar.';
}
const GUIA = { aguardando: 'O que o cliente manda no WhatsApp chega aqui. O que o sistema reconhece, ele guarda sozinho. O que ficou em dúvida, você confere e guarda.',
  arquivado: 'Já estão no lugar certo. Aqui é só para consultar.', descartado: 'Saíram da lista por não servirem. O arquivo continua no Drive.' };

function desenha() {
  $('guia').textContent = GUIA[vista];
  $('total').textContent = docs.length ? `${docs.length} ${vista === 'aguardando' ? 'para conferir' : docs.length === 1 ? 'documento' : 'documentos'}` : '';
  if (vista === 'aguardando') marcarMenu('docs_whatsapp', docs.length);
  $('mao').hidden = $('estado').hidden = vista !== 'aguardando';
  if (!docs.length) {
    $('lista').innerHTML = `<p class="gu-vazio">${{ aguardando: '<b>Tudo conferido.</b>Quando um documento precisar de você, ele aparece aqui.', arquivado: 'Nenhum documento guardado ainda.', descartado: 'Nenhum documento descartado.' }[vista]}</p>`;
    return;
  }
  // um cartão por cliente (sem cliente reconhecido, um por número)
  const grupos = new Map();
  for (const d of docs) { const k = d.empresa_id || d.processo_id || d.declaracao_id || d.telefone || d.id; (grupos.get(k) || grupos.set(k, []).get(k)).push(d); }
  $('lista').innerHTML = [...grupos].map(([, ds]) => {
    const d = ds[0], fones = [...new Set(ds.map(x => [fone(x.telefone), x.contato_nome].filter(Boolean).join(' · ')).filter(Boolean))];
    return `<section class="gu-card dw-card"><header><h2>${esc(quem(d))}</h2><span>${esc(fones.join(', '))}${d.teste ? ' · teste' : ''}</span>${ds.length > 1 ? `<b class="dw-n">${ds.length} documentos</b>` : ''}</header>
      ${ds.map(item).join('')}</section>`;
  }).join('');
}

const ICO_DOC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg>';
const ICO_FOTO = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.5"/><path d="m4 18 5-5 4 4 3-3 4 4"/></svg>';

function item(d) {
  const pagamento = d.sugestao_alvo && !d.sugestao_destino && /^Pagamento da guia/.test(d.sugestao_texto || '');
  const titulo = /comprovante de pagamento/.test(d.motivo || '') ? 'Comprovante de pagamento' : (ESPECIE[d.especie] || d.especie);
  const tags = (d.origem === 'equipe' ? '<span class="dw-tag">subido pela equipe</span>' : '') + (d.automatico ? '<span class="dw-tag dw-tag--auto">guardado sozinho</span>' : '');
  let corpo = '', acoes = '';
  if (vista === 'aguardando') {
    corpo = (d.sugestao_texto ? `<p class="dw-sug">${pagamento ? 'Parece ser' : 'Vai para ' + esc(LUGAR[d.sugestao_destino] || '') + ':'} <b>${esc(d.sugestao_texto)}</b></p>` : '')
      + `<p class="dw-faz">${esc(oQueFazer(d))}</p>`;
    acoes = (pagamento ? '<button class="ui-btn ui-btn--pri" type="button" data-pago>Marcar guia paga</button>'
      : d.sugestao_destino ? '<button class="ui-btn ui-btn--pri" type="button" data-sug>Guardar</button>' : '')
      + (d.sugestao_destino || pagamento ? '<button class="ui-btn" type="button" data-destino>Outro lugar</button>' : '<button class="ui-btn ui-btn--pri" type="button" data-destino>Escolher onde guardar</button>')
      + '<button class="ui-btn ui-btn--fan" type="button" data-descarta>Descartar</button>';
  } else {
    corpo = `<p class="dw-faz">${vista === 'arquivado' ? `Em ${esc(LUGAR[d.destino] || '')}: <b>${esc(d.destino_texto || '')}</b>` : esc('Motivo: ' + (d.observacao || ''))}</p>
      <small>${d.automatico ? 'pelo sistema' : 'por ' + esc(d.decidido_por_nome || 'alguém da equipe')} em ${quando(d.decidido_em)}${d.confirmacao_envio_id ? ' · cliente avisado' : ''}</small>`;
  }
  return `<div class="dw-item" data-id="${d.id}"><span class="dw-ico">${d.especie === 'foto' ? ICO_FOTO : ICO_DOC}</span>
    <div class="gu-nome"><p class="dw-t"><b>${esc(titulo)}${d.competencia ? ' de ' + mesBR(d.competencia) : ''}</b>${tags}</p>
      ${corpo}
      <small><button type="button" data-ver aria-label="Abrir o arquivo ${esc(d.nome)}">${esc(d.nome)}</button> · chegou ${quando(d.chegou_em)}${d.legenda ? ' · o cliente escreveu: "' + esc(d.legenda.slice(0, 120)) + '"' : ''}</small></div>
    <div class="dw-acoes">${acoes}</div></div>`;
}

// ===== ver o arquivo =====
let verUrl;
async function ver(d) {
  avisa('Abrindo o documento...');
  try {
    const { data: { session } } = await banco.auth.getSession();
    const r = await fetch(FUNCAO, { method: 'POST', headers: { Authorization: 'Bearer ' + session.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ acao: 'ver', id: d.id }) });
    if (!r.ok) throw 0;
    const blob = await r.blob();
    verUrl = URL.createObjectURL(blob);
    if (!/pdf|image/.test(blob.type)) { const a = document.createElement('a'); a.href = verUrl; a.download = d.nome; a.click(); $('aviso').textContent = ''; return; }
    $('ver-nome').textContent = d.nome; $('ver-pdf').src = verUrl; $('aviso').textContent = '';
    $('d-ver').showModal();
  } catch { avisa('Não deu para abrir o documento.'); }
}
$('d-ver').addEventListener('close', () => { $('ver-pdf').src = 'about:blank'; URL.revokeObjectURL(verUrl); });

// ===== ações =====
let alvo;
$('lista').addEventListener('click', async e => {
  const d = docs.find(x => x.id === e.target.closest('[data-id]')?.dataset.id);
  if (!d) return;
  if (e.target.closest('[data-ver]')) return ver(d);
  if (e.target.closest('[data-descarta]')) { alvo = d; $('dc-nome').textContent = d.nome; $('dc-obs').value = ''; $('d-descarta').showModal(); return; }
  if (e.target.closest('[data-destino]')) return abreDestino(d);
  if (e.target.closest('[data-sug]')) return arquivar(d, { p_destino: d.sugestao_destino, p_alvo: d.sugestao_alvo }, e.target);
  if (e.target.closest('[data-pago]')) {
    if (!d.empresa_id) return avisa('Escolha o cliente antes.');
    e.target.disabled = true;
    const { error } = await banco.rpc('guia_marcar_paga', { p_documento: d.sugestao_alvo, p_origem: 'whatsapp' });
    if (error) { e.target.disabled = false; return avisa('Não marcou: ' + error.message); }
    // o comprovante fica guardado nos documentos do cliente
    return arquivar(d, { p_destino: 'documento', p_empresa: d.empresa_id }, e.target, 'Guia marcada como paga e comprovante guardado.');
  }
});

async function arquivar(d, args, botao, ok = '') {
  if (botao) botao.disabled = true;
  const { data, error } = await banco.rpc('doc_whatsapp_arquivar', { p_id: d.id, ...args });
  if (botao) botao.disabled = false;
  if (error) { avisa(error.message); return false; }
  avisa(ok || `Guardado em ${LUGAR[data.destino]}: ${data.texto}`);
  carrega();
  return true;
}

$('f-descarta').onsubmit = async e => {
  e.preventDefault(); $('dc-ok').disabled = true;
  const { error } = await banco.rpc('doc_whatsapp_descartar', { p_id: alvo.id, p_motivo: $('dc-obs').value });
  $('dc-ok').disabled = false;
  if (error) return avisa(error.message);
  $('d-descarta').close(); avisa('Descartado.'); carrega();
};

// ===== escolher o lugar =====
let opcoes = null;
async function carregaOpcoes() {
  const [pr, ir, pt] = await Promise.all([
    banco.from('paralegal_processo').select('id,numero,razao_social,cliente_nome,empresa_id,paralegal_doc_item(id,nome,status,grupo,ordem)').eq('situacao', 'andamento').order('numero'),
    banco.from('ir_declaracao').select('id,nome,ano_base,status,ir_item(id,tipo,status)').in('status', ['coletando', 'conferencia']).order('nome'),
    banco.from('pendencia_tipo').select('codigo,nome').eq('ativo', true).order('ordem')
  ]);
  const { data: tipos } = await banco.from('ir_item_tipo').select('codigo,nome,marcador').order('ordem');
  const nomeIr = Object.fromEntries((tipos || []).map(t => [t.codigo, t]));
  opcoes = {
    paralegal: (pr.data || []).flatMap(p => (p.paralegal_doc_item || []).filter(i => i.grupo === 'cliente' && !['conferido', 'dispensado'].includes(i.status))
      .sort((a, b) => a.ordem - b.ordem).map(i => ({ id: i.id, nome: `${p.numero || ''} ${p.razao_social || p.cliente_nome}: ${i.nome}${i.status === 'recebido' ? ' (já recebido)' : ''}`, empresa: p.empresa_id }))),
    ir: (ir.data || []).flatMap(d => (d.ir_item || []).filter(i => !nomeIr[i.tipo]?.marcador && i.status !== 'dispensado')
      .sort((a, b) => (nomeIr[a.tipo]?.nome || '').localeCompare(nomeIr[b.tipo]?.nome || ''))
      .map(i => ({ id: i.id, nome: `${d.nome} (IR ${d.ano_base + 1}): ${nomeIr[i.tipo]?.nome || i.tipo}${i.status === 'recebido' ? ' (já tem arquivo)' : ''}` }))),
    ptipos: pt.data || []
  };
}

async function abreDestino(d) {
  alvo = d;
  if (!opcoes) await carregaOpcoes();
  $('dd-nome').textContent = `${d.nome} · ${quem(d)}`;
  $('dd-emp').innerHTML = '<option value="">Escolha o cliente</option>' + (emps || []).map(e => `<option value="${e.id}"${e.id === d.empresa_id ? ' selected' : ''}>${esc(nomeEmp(e))}</option>`).join('');
  $('dd-ptipo').innerHTML = opcoes.ptipos.map(t => `<option value="${t.codigo}"${t.codigo === 'extrato' ? ' selected' : ''}>${esc(t.nome)}</option>`).join('');
  $('dd-mes').value = (d.competencia || new Date(new Date().setMonth(new Date().getMonth() - 1)).toISOString()).slice(0, 7);
  $('dd-tipo').value = d.sugestao_destino || (d.especie === 'extrato' ? 'checklist' : d.processo_id ? 'paralegal' : d.declaracao_id ? 'ir' : 'documento');
  mudaTipo();
  if (d.sugestao_alvo && d.sugestao_destino === $('dd-tipo').value) $('dd-alvo').value = d.sugestao_alvo;
  $('d-destino').showModal();
}
function mudaTipo() {
  const t = $('dd-tipo').value;
  $('dd-alvo-l').hidden = !['paralegal', 'ir'].includes(t);
  $('dd-emp-l').hidden = !['checklist', 'documento'].includes(t);
  $('dd-ptipo-l').hidden = $('dd-mes-l').hidden = t !== 'checklist';
  if (t === 'paralegal' || t === 'ir') {
    const l = opcoes[t];
    $('dd-alvo').innerHTML = l.length ? l.map(o => `<option value="${o.id}">${esc(o.nome)}</option>`).join('') : '<option value="">Nenhum item aberto</option>';
  }
}
$('dd-tipo').onchange = mudaTipo;
$('f-destino').onsubmit = async e => {
  e.preventDefault();
  const t = $('dd-tipo').value, args = { p_destino: t };
  if (t === 'paralegal' || t === 'ir') { if (!$('dd-alvo').value) return avisa('Escolha o item.'); args.p_alvo = $('dd-alvo').value; }
  if (t === 'checklist' || t === 'documento') { if (!$('dd-emp').value) return avisa('Escolha o cliente.'); args.p_empresa = $('dd-emp').value; }
  if (t === 'checklist') { if (!$('dd-mes').value) return avisa('Escolha o mês.'); args.p_competencia = $('dd-mes').value + '-01'; args.p_tipo = $('dd-ptipo').value; }
  $('dd-ok').disabled = true;
  const ok = await arquivar(alvo, args);
  $('dd-ok').disabled = false;
  if (ok) { $('d-destino').close(); opcoes = null; }
};

// ===== buscar agora e entrar à mão =====
async function chama(corpo) {
  const { data: { session } } = await banco.auth.getSession();
  const json = !(corpo instanceof FormData);
  const r = await fetch(FUNCAO, { method: 'POST', headers: { Authorization: 'Bearer ' + session.access_token, ...(json ? { 'Content-Type': 'application/json' } : {}) }, body: json ? JSON.stringify(corpo) : corpo });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.erro || 'não deu certo');
  return d;
}
async function buscar() {
  $('buscar').disabled = true; avisa('Buscando no WhatsApp...');
  try {
    const d = await chama({ acao: 'puxar' });
    avisa(d.desligado ? 'A busca está desligada.' : `${d.novos} ${d.novos === 1 ? 'arquivo novo' : 'arquivos novos'}${d.automaticos ? `, ${d.automaticos} guardado${d.automaticos === 1 ? '' : 's'} sozinho` : ''}.`);
  } catch (e) { avisa('Não buscou: ' + e.message); }
  await estado(); carrega();
}

let subindo = false;
async function recebe(arquivos) {
  if (subindo) return avisa('Espere terminar os que já estão subindo.');
  const tel = $('mao-tel').value.trim();
  if (tel.replace(/\D/g, '').length < 10) { $('mao-tel').focus(); return avisa('Informe o WhatsApp de quem mandou, com DDD.'); }
  const lista = [...arquivos]; if (!lista.length) return;
  subindo = true;
  let novos = 0, auto = 0, rep = 0; const erros = [];
  for (const [i, a] of lista.entries()) {
    $('sobe').textContent = `Lendo ${i + 1} de ${lista.length}: ${a.name}`;
    try {
      const f = new FormData(); f.append('arquivo', a, a.name); f.append('telefone', tel);
      const d = await chama(f);
      d.repetido ? rep++ : (novos++, d.automatico && auto++);
    } catch (e) { erros.push(`${a.name}: ${e.message}`); }
  }
  $('sobe').textContent = [`${novos} ${novos === 1 ? 'arquivo novo' : 'arquivos novos'}`, auto && `${auto} guardado${auto === 1 ? '' : 's'} sozinho`, rep && `${rep} já estava${rep === 1 ? '' : 'm'} no sistema`].filter(Boolean).join(', ') + '.' + (erros.length ? '\nNão entrou: ' + erros.join('; ') : '');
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

await estado();
await carrega();
document.body.classList.remove('carregando');
