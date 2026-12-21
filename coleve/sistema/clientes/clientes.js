// Sistema Coleve · clientes (área interna): lista de empresas e a ficha de cada uma
import { banco, quemSou } from '../conexao.js?v=2';
import { TIPOS, reais, mesNome, checklistWhats, checklistEmail } from '../documentos.js?v=4';
import { consultaCnpj } from '../cnpj.js?v=1';
import { desenhaCadastro } from '../cadastro-pendente.js?v=1';
import { iniciaEntrada, abrirEntrada } from './entrada.js?v=2';

const eu = await quemSou().catch(() => null);
if (!eu?.pessoa?.ativo || eu.pessoa.tipo !== 'equipe') { location.replace('../../entrar/'); throw 0; }
const P = eu.pessoa;
if (P.area === 'marketing' && !['admin', 'gestor'].includes(P.papel)) { location.replace('../'); throw 0; }

const REGIMES = { mei: 'MEI', simples: 'Simples Nacional', presumido: 'Lucro Presumido', real: 'Lucro Real' };
const AREAS = { fiscal: 'Fiscal', contabil: 'Contábil', dp: 'Dep. pessoal', bpo: 'BPO financeiro', paralegal: 'Paralegal' };
const $ = id => document.getElementById(id);
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const iniciais = n => (n || '?').split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase();
const dataBR = d => d ? d.split('-').reverse().join('/') : '';
const horaBR = d => new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const avisa = t => { $('aviso').textContent = t; if (t) setTimeout(() => { if ($('aviso').textContent === t) $('aviso').textContent = ''; }, 4000); };

// CNPJ: máscara e dígito verificador (vazio pode, enquanto o cadastro não está completo)
const soDig = s => String(s || '').replace(/\D/g, '');
const mascara = s => { const d = soDig(s).slice(0, 14); return d.replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1/$2').replace(/(\d{4})(\d)/, '$1-$2'); };
function cnpjOk(s) {
  const d = soDig(s); if (!d) return true;
  if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
  const dv = n => { let soma = 0, p = n - 7; for (let i = 0; i < n; i++) { soma += d[i] * p--; if (p < 2) p = 9; } const r = soma % 11; return r < 2 ? 0 : 11 - r; };
  return dv(12) === +d[12] && dv(13) === +d[13];
}
['e-cnpj', 'n-cnpj'].forEach(id => $(id).addEventListener('input', e => { e.target.value = mascara(e.target.value); }));
['e-cep', 'n-cep'].forEach(id => $(id).addEventListener('input', e => { e.target.value = soDig(e.target.value).slice(0, 8).replace(/^(\d{5})(\d)/, '$1-$2'); }));

// ===== cadastro completo (0035): campos que vão e voltam do banco, com o prefixo e- (ficha) ou n- (nova) =====
const CAMPOS = { ie: 'inscricao_estadual', im: 'inscricao_municipal', cnae: 'cnae_principal', natureza: 'natureza_juridica',
  abertura: 'data_abertura', situacao: 'situacao_cadastral', endereco: 'endereco', cep: 'cep', codigo: 'codigo_dominio', drive: 'drive_coleve_pasta_id',
  cnome: 'contato_nome', cwhats: 'contato_whatsapp', cemail: 'contato_email' };   // 0052: contato que recebe documentos (vem da proposta)
const SUBPASTAS = ['01_SOCIETARIO', '02_FISCAL', '03_CONTABILIDADE', '04_DEPARTAMENTO PESSOAL', '05_BPO FINANCEIRO', '06_PARALEGAL', '07_CNDS', '08_PARCELAMENTOS', '09_CONTRATOS COLEVE', '99_OUTROS'];
const semAcento = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
// mesmo nome que o banco calcula em v_empresa.pasta_drive_nome
const pastaNome = (cod, nome) => cod ? `${cod}_${semAcento(nome).replace(/[^A-Za-z0-9]+/g, ' ').trim().toUpperCase()}` : '';
function lerCampos(px) {
  const o = {};
  for (const [k, col] of Object.entries(CAMPOS)) {
    const v = $(`${px}-${k}`).value.trim();
    o[col] = k === 'codigo' ? (v ? parseInt(v, 10) : null) : k === 'situacao' ? (v.toUpperCase() || null) : k === 'cemail' ? (v.toLowerCase() || null) : (v || null);
  }
  return o;
}
function poeCampos(px, e) { for (const [k, col] of Object.entries(CAMPOS)) $(`${px}-${k}`).value = e?.[col] ?? ''; mostraPasta(px); }
function mostraPasta(px) {
  const cod = parseInt($(`${px}-codigo`).value, 10);
  const nome = $(`${px}-fantasia`).value.trim() || $(`${px}-razao`).value.trim();
  const sit = $(`${px}-situacao`).value.trim().toUpperCase();
  $(`${px}-situacao`).classList.toggle('situacao-alerta', !!sit && sit !== 'ATIVA');
  $(`${px}-pasta`).innerHTML = cod > 0 && nome
    ? `Pasta padrão no Drive: <code>${esc(pastaNome(cod, nome))}</code><details><summary>Subpastas</summary><ul>${SUBPASTAS.map(x => `<li><code>${x}</code></li>`).join('')}</ul></details>`
    : 'Com o código do Domínio preenchido, aparece aqui o nome da pasta no Drive (CCC_CLIENTE).';
}
['e', 'n'].forEach(px => ['codigo', 'fantasia', 'razao', 'situacao'].forEach(k => $(`${px}-${k}`).addEventListener('input', () => mostraPasta(px))));

// BrasilAPI: preenche, o usuário confere e salva
const MINUSC = new Set(['de', 'da', 'do', 'das', 'dos', 'e']);
const titulo = t => String(t || '').toLowerCase().split(/\s+/).filter(Boolean).map((w, i) => i && MINUSC.has(w) ? w : w[0].toUpperCase() + w.slice(1)).join(' ');
const municipioBonito = m => ({ 'SAO PAULO': 'São Paulo' }[String(m || '').toUpperCase()] || titulo(m));
const cnaeFmt = c => { const d = soDig(c).padStart(7, '0'); return d.length === 7 ? `${d.slice(0, 4)}-${d[4]}/${d.slice(5)}` : String(c || ''); };
const natFmt = c => { const d = soDig(c); return d.length === 4 ? `${d.slice(0, 3)}-${d[3]}` : d; };
async function buscaCnpj(px) {
  const msg = $(`${px}-cnpj-msg`), btn = document.querySelector(`[data-busca="${px}"]`);
  const d = soDig($(`${px}-cnpj`).value);
  msg.className = 'cnpj-msg';
  if (d.length !== 14 || !cnpjOk(d)) { msg.classList.add('is-erro'); msg.textContent = 'Digite um CNPJ válido para buscar.'; return $(`${px}-cnpj`).focus(); }
  btn.disabled = true; msg.textContent = 'Buscando na Receita…';
  try {
    const j = await consultaCnpj(d);
    const poe = (k, v) => { if (v != null && String(v).trim() !== '') $(`${px}-${k}`).value = String(v).trim(); };
    poe('razao', j.razao_social);
    poe('fantasia', j.nome_fantasia ? titulo(j.nome_fantasia) : '');
    poe('municipio', municipioBonito(j.municipio));
    poe('uf', j.uf);
    const tipo = String(j.descricao_tipo_de_logradouro || '').trim(), logr = String(j.logradouro || '').trim();
    const rua = tipo && !logr.toUpperCase().startsWith(tipo.toUpperCase()) ? `${tipo} ${logr}` : logr;
    const num = /^S\/?N$/i.test(String(j.numero || '').trim()) ? 's/n' : j.numero;
    poe('endereco', [titulo(rua), num, titulo(j.complemento), titulo(j.bairro)].map(x => String(x || '').trim()).filter(Boolean).join(', '));
    poe('cep', soDig(j.cep).replace(/^(\d{5})(\d{3})$/, '$1-$2'));
    if (j.cnae_fiscal) poe('cnae', `${cnaeFmt(j.cnae_fiscal)} · ${j.cnae_fiscal_descricao || ''}`.replace(/ · $/, ''));
    if (j.codigo_natureza_juridica || j.natureza_juridica) poe('natureza', [natFmt(j.codigo_natureza_juridica), j.natureza_juridica].filter(Boolean).join(' · '));
    poe('abertura', j.data_inicio_atividade);
    poe('situacao', String(j.descricao_situacao_cadastral || '').toUpperCase());
    mostraPasta(px);
    msg.classList.add('is-ok');
    msg.textContent = `Preenchido pela Receita${j.descricao_situacao_cadastral && j.descricao_situacao_cadastral.toUpperCase() !== 'ATIVA' ? ` (situação ${j.descricao_situacao_cadastral})` : ''}. Confira antes de salvar; inscrições e código do Domínio são à mão.`;
  } catch (er) {
    msg.classList.add('is-erro'); msg.textContent = er.message || 'Não deu para buscar agora.';
  } finally { btn.disabled = false; }
}
document.querySelectorAll('[data-busca]').forEach(b => b.addEventListener('click', () => buscaCnpj(b.dataset.busca)));
const erroSalvar = er => er?.code === '23505' ? (/codigo_dominio/.test(er.message + er.details) ? 'Já existe uma empresa com esse código do Domínio.' : 'Já existe uma empresa com esse CNPJ.') : null;

// barra de cima
$('nome').textContent = P.nome;
$('avatar').textContent = iniciais(P.nome);
$('papel').textContent = P.papel === 'admin' ? 'Equipe · acesso total' : 'Equipe';
$('sair').onclick = async () => { await banco.auth.signOut(); location.replace('../../entrar/'); };

Object.entries(REGIMES).forEach(([k, v]) => ['f-regime', 'e-regime-sel', 'n-regime'].forEach(id => $(id).insertAdjacentHTML('beforeend', `<option value="${k}">${v}</option>`)));
$('n-regime').value = 'simples';
const { data: equipe } = await banco.from('pessoa').select('id,nome').eq('tipo', 'equipe').eq('ativo', true).order('nome');
(equipe || []).forEach(p => $('f-resp').insertAdjacentHTML('beforeend', `<option value="${p.id}">${esc(p.nome)}</option>`));

let empresas = [];
let cadPend = new Map();
async function carrega() {
  const { data, error } = await banco.from('v_empresa').select('*').order('ativo', { ascending: false }).order('razao_social');
  if (error) return avisa('Não deu para carregar as empresas.');
  empresas = data;
  // 0087: aviso de alteração cadastral pendente no cartão da empresa
  const { data: cp } = await banco.rpc('cadastro_pendentes_por_empresa');
  cadPend = new Map((cp || []).map(x => [x.empresa_id, x.n]));
  const ativas = data.filter(e => e.ativo);
  $('numeros').innerHTML =
    `<div class="num"><strong>${ativas.length}</strong><span>empresas ativas</span></div>` +
    `<div class="num"><strong>${ativas.reduce((s, e) => s + e.tarefas_abertas, 0)}</strong><span>tarefas abertas</span></div>` +
    `<div class="num"><strong>${ativas.reduce((s, e) => s + e.tarefas_atrasadas, 0)}</strong><span>tarefas atrasadas</span></div>`;
  desenha();
}

function desenha() {
  const b = $('f-busca').value.trim().toLowerCase(), bd = soDig(b), rg = $('f-regime').value, rp = $('f-resp').value;
  const lista = empresas.filter(e =>
    (!b || (e.razao_social + ' ' + (e.nome_fantasia || '')).toLowerCase().includes(b) || (bd && (soDig(e.cnpj).includes(bd) || String(e.codigo_dominio || '') === bd))) &&
    (!rg || e.regime === rg) &&
    (!rp || Object.values(e.responsaveis).some(r => r.id === rp)));
  $('total').textContent = `· ${lista.length}`;
  $('lista').innerHTML = lista.map(e => {
    const resp = Object.entries(e.responsaveis);
    return `<button type="button" class="emp${e.ativo ? '' : ' emp--off'}" data-id="${e.id}">
      <span class="emp__topo"><span class="ico"><svg viewBox="0 0 24 24"><path d="M4 21V5l8-3v19M12 9h8v12M7 8h2M7 12h2M7 16h2M15 13h2M15 17h2"/></svg></span><em>${REGIMES[e.regime]}</em></span>
      <b>${esc(e.nome_fantasia || e.razao_social)}${e.teste ? ' <i class="tag-teste">teste</i>' : ''}${cadPend.get(e.id) ? ` <i class="tag-teste" title="alteração cadastral pendente">${cadPend.get(e.id)} p/ aprovar</i>` : ''}</b>
      <small>${e.codigo_dominio ? e.codigo_dominio + ' · ' : ''}${e.nome_fantasia ? esc(e.razao_social) + '&nbsp;· ' : ''}${e.cnpj ? esc(e.cnpj) : 'CNPJ a cadastrar'}</small>
      <span class="emp__pe">
        <span class="emp__n${e.tarefas_atrasadas ? ' emp__n--atraso' : ''}">${e.tarefas_atrasadas ? `${e.tarefas_atrasadas} atrasada${e.tarefas_atrasadas > 1 ? 's' : ''}` : `${e.tarefas_abertas} aberta${e.tarefas_abertas === 1 ? '' : 's'}`}${e.ativo ? '' : ' · inativa'}</span>
        <span class="rostos-c">${resp.slice(0, 4).map(([a, r]) => `<span class="mini" title="${esc(r.nome)} · ${AREAS[a] || a}">${iniciais(r.nome)}</span>`).join('') || '<span class="mini mini--vazio" title="Sem responsável">+</span>'}</span>
      </span></button>`;
  }).join('') || '<p class="fv">Nenhuma empresa com esse filtro.</p>';
}
['f-busca', 'f-regime', 'f-resp'].forEach(id => $(id).addEventListener('input', desenha));

// Lista ou Quadros (Manu 19/12): o mesmo conteúdo nas duas vistas, só muda o desenho; lembra a escolha
const VISTA = 'coleve_clientes_vista';
function mudaVista(v) {
  $('lista').classList.toggle('is-quadros', v === 'quadros');
  $('vista').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v));
}
$('vista').addEventListener('click', e => {
  const b = e.target.closest('[data-v]'); if (!b) return;
  mudaVista(b.dataset.v);
  try { localStorage.setItem(VISTA, b.dataset.v); } catch {}
});
let vistaSalva = null; try { vistaSalva = localStorage.getItem(VISTA); } catch {}
mudaVista(vistaSalva === 'quadros' ? 'quadros' : 'lista');

// ===== ficha =====
let aberta = null;
$('lista').addEventListener('click', e => { const c = e.target.closest('.emp'); if (c) abre(c.dataset.id); });
document.querySelectorAll('[data-fecha]').forEach(x => x.addEventListener('click', fecha));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('gaveta').hidden) fecha(); });
function fecha() { $('gaveta').hidden = true; aberta = null; history.replaceState(null, '', location.pathname); carrega(); }

iniciaEntrada();
$('e-entrada').onclick = () => aberta && abrirEntrada(aberta.id);
async function abre(id) {
  const e = empresas.find(x => x.id === id); if (!e) return;
  aberta = e;
  history.replaceState(null, '', '#' + id);
  $('e-regime').textContent = REGIMES[e.regime] + (e.teste ? ' · empresa de teste' : '');
  $('e-titulo').textContent = e.nome_fantasia || e.razao_social;
  $('e-tarefas').href = '../tarefas/?emp=' + id;
  $('e-tarefas').textContent = `Ver tarefas desta empresa (${e.tarefas_abertas} abertas)`;
  $('e-razao').value = e.razao_social; $('e-fantasia').value = e.nome_fantasia || ''; $('e-cnpj').value = e.cnpj || '';
  $('e-regime-sel').value = e.regime; $('e-municipio').value = e.municipio || ''; $('e-uf').value = e.uf || '';
  $('e-plano').value = e.plano || ''; $('e-inicio').value = e.inicio_atendimento || ''; $('e-ativo').checked = e.ativo;
  poeCampos('e', e); $('e-cnpj-msg').textContent = '';
  $('e-resp').innerHTML = Object.entries(AREAS).map(([a, nome]) => `<label class="cp-t">${nome}<select data-area="${a}"><option value="">Sem responsável</option>${(equipe || []).map(p => `<option value="${p.id}"${e.responsaveis[a]?.id === p.id ? ' selected' : ''}>${esc(p.nome)}</option>`).join('')}</select></label>`).join('');
  $('e-obrig').innerHTML = $('e-contatos').innerHTML = $('e-docs').innerHTML = ''; $('e-acesso-res').hidden = true;
  $('gaveta').hidden = false;
  carregaFicha(id);
}

async function carregaFicha(id) {
  const [{ data: tipos }, { data: liga }, { data: cont }, { data: docs }, { data: pts }, { data: pend }, { data: contr }] = await Promise.all([
    banco.from('obrigacao_tipo').select('codigo,nome,area,regimes').eq('ativo', true).order('area').order('nome'),
    banco.from('empresa_obrigacao').select('obrigacao,ativa').eq('empresa_id', id),
    banco.from('empresa_pessoa').select('funcao,pessoa:pessoa!empresa_pessoa_pessoa_id_fkey(nome,email,telefone,usuario)').eq('empresa_id', id),
    banco.from('documento').select('nome,tipo,valor,competencia,protocolo(enviado_em,lido_em)').eq('empresa_id', id).eq('vindo_do_cliente', false).order('criado_em', { ascending: false }).limit(8),
    banco.from('pendencia_tipo').select('*').eq('ativo', true).order('ordem'),
    banco.from('pendencia_cliente').select('tipo,competencia,prazo,recebido_em').eq('empresa_id', id).order('competencia', { ascending: false }),
    // 0103: o contrato da proposta (quem assinou e quando)
    banco.from('proposta').select('id,numero,status,contrato_assinado_em,contrato_origem,contrato_assinaturas').eq('empresa_id', id).in('status', ['aceita', 'assinada']).order('criado_em', { ascending: false }).limit(1)
  ]);
  if (aberta?.id !== id) return;
  desenhaOnboarding(id);
  // 0087: aprovou alteração cadastral = recarrega a ficha com o valor novo
  desenhaCadastro($('e-cad'), { empresa: id, aoMudar: async gravou => { if (gravou) { await carrega(); if (aberta?.id === id) abre(id); } } });
  // checklist do mês: o mesmo conteúdo que vai no WhatsApp, no e-mail e na Área do cliente
  const mensais = (pend || []).filter(p => pts.find(t => t.codigo === p.tipo)?.dia);
  const comp = mensais[0]?.competencia;
  checklist = comp ? {
    empresa: aberta.nome_fantasia || aberta.razao_social, competencia: comp,
    contato: (cont || [])[0]?.pessoa?.nome?.split(' ')[0] || '',
    itens: mensais.filter(p => p.competencia === comp).sort((a, b) => pts.find(t => t.codigo === a.tipo).ordem - pts.find(t => t.codigo === b.tipo).ordem).map(p => { const t = pts.find(x => x.codigo === p.tipo); return { nome: t.nome, explica: t.explica, formato: t.formato, prazo: p.prazo, recebido: !!p.recebido_em }; })
  } : null;
  $('e-check-mes').textContent = comp ? mesNome(comp) + ' · ' + checklist.itens.filter(i => !i.recebido).length + ' faltando' : 'o que o cliente manda';
  $('e-check').innerHTML = checklist ? checklist.itens.map(i => `<li><span class="d-docs__t"><b>${esc(i.nome)}</b><small>${esc(i.formato || '')}${i.prazo ? ' · até ' + dataBR(i.prazo).slice(0, 5) : ''}</small></span>${i.recebido ? '<em class="st st--lido">recebido</em>' : i.prazo && i.prazo < new Date().toISOString().slice(0, 10) ? '<em class="st st--atraso">atrasado</em>' : '<em class="st st--novo">falta</em>'}</li>`).join('')
    : '<li class="vazio">O checklist aparece quando o mês for gerado em Tarefas.</li>';
  $('e-whats').disabled = $('e-email').disabled = !checklist;
  const on = new Map((liga || []).map(o => [o.obrigacao, o.ativa]));
  // mostra as do regime e as que já estão ligadas
  const visiveis = (tipos || []).filter(o => o.regimes.includes(aberta.regime) || on.get(o.codigo));
  $('e-obrig').innerHTML = visiveis.map(o => `<label class="obrig__i${on.get(o.codigo) ? ' is-on' : ''}"><input type="checkbox" data-cod="${o.codigo}"${on.get(o.codigo) ? ' checked' : ''}><span>${esc(o.nome)}</span><small>${AREAS[o.area] || o.area}</small></label>`).join('') || '<p class="fv">Nenhuma obrigação para este regime.</p>';
  $('e-contatos').innerHTML = (cont || []).map(c => `<li><b>${esc(c.pessoa?.nome)}</b><span>${esc(c.funcao)}</span><p>${esc([c.pessoa?.usuario ? 'usuário ' + c.pessoa.usuario : null, /@acesso\.coleve\.com\.br$/.test(c.pessoa?.email || '') ? null : c.pessoa?.email, c.pessoa?.telefone].filter(Boolean).join(' · '))}</p></li>`).join('')
    || '<li class="vazio">Ninguém com login ainda. Os documentos vão para o contato do cadastro acima.</li>';
  $('e-docs').innerHTML = (docs || []).map(d => {
    const p = d.protocolo?.[0];
    const st = !p ? '<em class="st st--novo">não enviado</em>' : p.lido_em ? `<em class="st st--lido">aberto ${horaBR(p.lido_em)}</em>` : `<em class="st st--env">enviado ${horaBR(p.enviado_em)}</em>`;
    return `<li><span class="d-docs__t"><b>${esc(d.nome)}</b><small>${[TIPOS[d.tipo], d.competencia ? dataBR(d.competencia).slice(3) : null, d.valor != null ? reais(d.valor) : null].filter(Boolean).join(' · ')}</small></span>${st}</li>`;
  }).join('') || '<li class="vazio">Nada enviado ainda.</li>';
  const c = (contr || [])[0];
  if (c) {
    const ass = (c.contrato_assinaturas || []).filter(a => a.assinado_em).map(a => a.nome || a.email).filter(Boolean);
    const txt = c.status === 'assinada'
      ? `Assinado em ${dataBR((c.contrato_assinado_em || "").slice(0, 10))}${c.contrato_origem === 'autentique' ? ' pelo Autentique' : ''}${ass.length ? ' por ' + ass.join(', ') : ''}`
      : `Esperando assinatura${(c.contrato_assinaturas || []).length ? ` (${ass.length} de ${c.contrato_assinaturas.length} assinaram)` : ''}`;
    $('e-docs').insertAdjacentHTML('afterbegin', `<li><span class="d-docs__t"><b>Contrato ${esc(c.numero)}</b><small>${esc(txt)}</small></span><a class="st st--env" href="../propostas/#${c.id}">ver proposta</a></li>`);
  }
}

// ===== onboarding interno: os passos da equipe quando o cliente entra (tarefas origem onboarding) =====
async function desenhaOnboarding(id) {
  const { data: ps } = await banco.from('tarefa').select('id,titulo,area,status,responsavel:pessoa!tarefa_responsavel_id_fkey(nome)').eq('empresa_id', id).eq('origem', 'onboarding').neq('status', 'cancelado').order('criado_em');
  if (aberta?.id !== id) return;
  const feitos = (ps || []).filter(p => p.status === 'enviado').length;
  $('e-onb-n').textContent = ps?.length ? `${feitos} de ${ps.length} feitos` : 'o que a equipe faz quando o cliente entra';
  $('e-onb').innerHTML = ps?.length ? `<span class="onb__barra" aria-hidden="true"><i style="width:${Math.round(feitos / ps.length * 100)}%"></i></span>` +
    ps.map(p => `<label class="onb__i${p.status === 'enviado' ? ' is-on' : ''}"><input type="checkbox" data-t="${p.id}"${p.status === 'enviado' ? ' checked' : ''}><span>${esc(p.titulo)}</span><small>${AREAS[p.area] || { atendimento: 'Atendimento', tecnologia: 'Tecnologia', marketing: 'Marketing' }[p.area] || p.area}${p.responsavel?.nome ? ' · ' + esc(p.responsavel.nome.split(' ')[0]) : ''}</small></label>`).join('')
    : '<p class="fv">Sem passos de onboarding para esta empresa.</p>';
}
$('e-onb').addEventListener('change', async ev => {
  const c = ev.target.closest('input[data-t]'); if (!c || !aberta) return;
  const { error } = await banco.from('tarefa').update({ status: c.checked ? 'enviado' : 'a_fazer' }).eq('id', c.dataset.t);
  if (error) { c.checked = !c.checked; return avisa('Não deu para marcar o passo.'); }
  desenhaOnboarding(aberta.id);
});

$('e-ficha').onsubmit = async ev => {
  ev.preventDefault(); if (!aberta) return;
  if (!cnpjOk($('e-cnpj').value)) { $('e-cnpj').focus(); return avisa('CNPJ inválido: confira os números.'); }
  const campos = {
    razao_social: $('e-razao').value.trim(), nome_fantasia: $('e-fantasia').value.trim() || null, cnpj: $('e-cnpj').value || null,
    regime: $('e-regime-sel').value, municipio: $('e-municipio').value.trim() || null, uf: $('e-uf').value.trim().toUpperCase() || null,
    plano: $('e-plano').value.trim() || null, inicio_atendimento: $('e-inicio').value || null, ativo: $('e-ativo').checked,
    ...lerCampos('e')
  };
  const trocouRegime = campos.regime !== aberta.regime;
  const { error } = await banco.from('empresa').update(campos).eq('id', aberta.id);
  if (error) return avisa(erroSalvar(error) || 'Não deu para salvar.');
  Object.assign(aberta, campos);
  aberta.pasta_drive_nome = pastaNome(campos.codigo_dominio, campos.nome_fantasia || campos.razao_social) || null;
  $('e-titulo').textContent = campos.nome_fantasia || campos.razao_social;
  $('e-regime').textContent = REGIMES[campos.regime] + (aberta.teste ? ' · empresa de teste' : '');
  avisa(trocouRegime ? 'Salvo. As obrigações foram ajustadas para o regime novo.' : 'Salvo.');
  if (trocouRegime) carregaFicha(aberta.id);
};

$('e-resp').addEventListener('change', async ev => {
  const s = ev.target.closest('select'); if (!s || !aberta) return;
  const area = s.dataset.area;
  const { error } = s.value
    ? await banco.from('empresa_responsavel').upsert({ empresa_id: aberta.id, area, pessoa_id: s.value })
    : await banco.from('empresa_responsavel').delete().eq('empresa_id', aberta.id).eq('area', area);
  if (error) return avisa('Não deu para salvar o responsável.');
  if (s.value) aberta.responsaveis[area] = { id: s.value, nome: s.selectedOptions[0].text }; else delete aberta.responsaveis[area];
  avisa(`Responsável de ${AREAS[area]} salvo.`);
});

$('e-obrig').addEventListener('change', async ev => {
  const c = ev.target.closest('input[data-cod]'); if (!c || !aberta) return;
  const { error } = await banco.from('empresa_obrigacao').upsert({ empresa_id: aberta.id, obrigacao: c.dataset.cod, ativa: c.checked });
  if (error) { c.checked = !c.checked; return avisa('Não deu para mudar a obrigação.'); }
  c.closest('.obrig__i').classList.toggle('is-on', c.checked);
  avisa(c.checked ? 'Ligada: entra no calendário do próximo mês.' : 'Desligada: o calendário não gera mais esta tarefa.');
});

// ===== checklist: copiar pro WhatsApp e ver/copiar o e-mail =====
let checklist = null;
$('e-whats').onclick = async () => {
  if (!checklist) return;
  await navigator.clipboard.writeText(checklistWhats(checklist));
  avisa('Mensagem copiada. É só colar no WhatsApp do cliente.');
};
$('e-email').onclick = () => { if (!checklist) return; $('email-corpo').innerHTML = checklistEmail(checklist); $('dlg-email').showModal(); };
$('email-fecha').onclick = () => $('dlg-email').close();
$('email-copia').onclick = async () => {
  const html = checklistEmail(checklist);
  await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([checklistWhats(checklist)], { type: 'text/plain' }) })]);
  $('email-copia').textContent = 'Copiado: cole no Gmail';
  setTimeout(() => { $('email-copia').textContent = 'Copiar e-mail'; }, 3000);
};

// ===== nova empresa =====
$('nova-e').onclick = async () => {
  $('f-nova-e').reset(); $('n-erro').textContent = ''; $('n-cnpj-msg').textContent = ''; mostraPasta('n');
  $('dlg-e').showModal(); $('n-cnpj').focus();
  // sugere o próximo código do Domínio (a partir de 100); o Manu pode trocar
  const { data: cod } = await banco.rpc('proximo_codigo_dominio');
  if (cod && !$('n-codigo').value) { $('n-codigo').value = cod; mostraPasta('n'); }
};
$('n-cancela').onclick = () => $('dlg-e').close();
$('f-nova-e').addEventListener('submit', async ev => {
  ev.preventDefault();
  if (!cnpjOk($('n-cnpj').value)) { $('n-erro').textContent = 'CNPJ inválido: confira os números.'; return $('n-cnpj').focus(); }
  const { data, error } = await banco.from('empresa').insert({
    razao_social: $('n-razao').value.trim(), nome_fantasia: $('n-fantasia').value.trim() || null, cnpj: $('n-cnpj').value || null,
    regime: $('n-regime').value, municipio: $('n-municipio').value.trim() || null, uf: $('n-uf').value.trim().toUpperCase() || null,
    ...lerCampos('n')
  }).select('id').single();
  if (error) { $('n-erro').textContent = erroSalvar(error) || 'Não deu para criar.'; return; }
  $('dlg-e').close(); avisa('Empresa criada com as obrigações do regime.');
  await carrega(); abre(data.id);
  const cn = $('n-cnome').value.trim(), cw = $('n-cwhats').value.trim(), ce = $('n-cemail').value.trim();
  if ($('n-acesso').checked && cn && (cw || ce)) {
    try { const r = await criaAcesso(data.id, { nome: cn, telefone: cw, email: ce }); $('e-acesso-res').hidden = false; $('e-acesso-res').textContent = textoAcesso(r, cn); carregaFicha(data.id); }
    catch (err) { avisa('Empresa criada, mas o acesso não: ' + err.message); }
  }
});

await carrega();
if (location.hash.length > 1) abre(location.hash.slice(1));
document.body.classList.remove('carregando');

// 09/12 (Alex): login do cliente já no cadastro; login e senha vão pelo WhatsApp por enquanto (o ideal é o e-mail da Coleve)
async function criaAcesso(empresaId, { nome, telefone, email }) {
  const { data, error } = await banco.functions.invoke('acesso_cliente', { body: { empresa_id: empresaId, nome, telefone, email, enviar: true } });
  if (error || data?.erro) throw new Error(data?.erro || error?.message || 'não deu');
  return data;
}
const textoAcesso = (r, nome) => {
  const nomeC = c => c === 'whatsapp' ? 'WhatsApp' : 'e-mail';
  const cs = r.canais || [];
  const st = !cs.length ? 'Não saiu mensagem: a ficha não tem WhatsApp nem e-mail. Copie e mande na mão.'
    : cs.map(c => c.ligado ? `${nomeC(c.canal)}: na fila, sai em instantes para ${nome} (confira em Envios).` : `${nomeC(c.canal)}: parado, o envio por ${nomeC(c.canal)} está desligado em Envios. Copie e mande na mão.`).join('\n');
  return `Usuário: ${r.usuario}\nSenha provisória: ${r.senha}\nEndereço: ${r.link}\n${st}`;
};
$('e-acesso').onclick = async () => {
  if (!aberta) return;
  const nome = $('e-cnome').value.trim(), telefone = $('e-cwhats').value.trim(), email = $('e-cemail').value.trim();
  if (!nome) { $('e-cnome').focus(); return avisa('Preencha o Contato do cliente na ficha e salve.'); }
  if (!telefone && !email) { $('e-cwhats').focus(); return avisa('Preencha o WhatsApp (ou o e-mail) do contato.'); }
  const b = $('e-acesso'); b.disabled = true; b.textContent = 'Criando…';
  try {
    const r = await criaAcesso(aberta.id, { nome, telefone, email });
    $('e-acesso-res').hidden = false; $('e-acesso-res').textContent = textoAcesso(r, nome);
    carregaFicha(aberta.id);
  } catch (err) { avisa('Não criou o acesso: ' + err.message); }
  b.disabled = false; b.textContent = 'Criar acesso e mandar pelo WhatsApp';
};
