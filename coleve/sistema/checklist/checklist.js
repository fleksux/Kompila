// Sistema Coleve · Checklist digital do cliente (Manu 18/12/2026): imposto de renda e abertura de empresa.
// Abre pelo link com token (#token), sem login. O token só abre este checklist; quem decide tudo é o banco
// (checklist_ver, checklist_campos, checklist_item) e a função checklist (anexo direto pro Drive da Coleve).
// A senha do Gov.br NUNCA é pedida: o cliente só marca "já passei / ainda não".
import { banco } from '../conexao.js?v=2';

const FUNCAO = 'https://hnuxwonsaijfxeqojlie.supabase.co/functions/v1/checklist';
const ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhudXh3b25zYWlqZnhlcW9qbGllIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTMxNDk2NzQsImV4cCI6MjEwODcyNTY3NH0.lZP7V-RwS-x0Pwn6Jmv8AHBqGrI4XNi7_l9B96ZcDeQ';
const $ = id => document.getElementById(id);
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const dm = d => d ? new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' }) : '';
const token = location.hash.replace(/^#/, '').trim();
history.replaceState(null, '', location.pathname + '#' + token);   // tira lixo que venha depois

let avisoT;
function avisa(t) { const a = $('aviso'); a.textContent = t; a.classList.add('is-on'); clearTimeout(avisoT); avisoT = setTimeout(() => a.classList.remove('is-on'), 3800); }

// ---------- ícones (traço, 24px) ----------
const I = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const ICO = {
  casa: I('<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/>'),
  predio: I('<rect x="4" y="3" width="10" height="18" rx="1"/><path d="M14 9h6v12h-6M7 7h1M10 7h1M7 11h1M10 11h1M7 15h1M10 15h1"/>'),
  doc: I('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="11" r="2"/><path d="M5.5 16c.6-1.6 1.7-2.4 3-2.4s2.4.8 3 2.4M14 10h4M14 13h4"/>'),
  aneis: I('<circle cx="9" cy="14" r="5"/><circle cx="15" cy="14" r="5"/><path d="M9 4l1.5 2.5h-3zM15 4l1.5 2.5h-3z"/>'),
  lista: I('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 3v2h6V3M8 10h8M8 14h8M8 18h5"/>'),
  moeda: I('<path d="M12 3v18M16 7.5c0-1.7-1.8-3-4-3s-4 1.3-4 3 1.8 2.6 4 3 4 1.3 4 3-1.8 3-4 3-4-1.3-4-3"/>'),
  cadeado: I('<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 018 0v3M12 14v3"/>'),
  maos: I('<path d="M2 12l4-4 4 2 3-2 4 1 5 3"/><path d="M6 8l-1 6 5 4 2-1 2 1 3-3 2-3"/><path d="M10 15l2 1"/>'),
  carta: I('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>'),
  notebook: I('<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 19h20"/>'),
  grafico: I('<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>'),
  pessoas: I('<circle cx="9" cy="8" r="3"/><path d="M3 20c.5-3.3 3-5 6-5s5.5 1.7 6 5"/><circle cx="17" cy="9" r="2.4"/><path d="M16 14.2c2.6.1 4.5 1.7 5 4.8"/>'),
  saude: I('<path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z"/><path d="M12 9v5M9.5 11.5h5"/>'),
  livro: I('<path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2z"/><path d="M4 19V5"/>'),
  carro: I('<path d="M3 16v-4l2-5h14l2 5v4z"/><circle cx="7.5" cy="16.5" r="1.5"/><circle cx="16.5" cy="16.5" r="1.5"/>'),
  presente: I('<rect x="3" y="9" width="18" height="12" rx="1"/><path d="M12 9v12M3 13h18M12 9c-2-4-6-4-6-1.5S12 9 12 9zM12 9c2-4 6-4 6-1.5S12 9 12 9z"/>'),
  ok: I('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  clipe: I('<path d="M20 11.5l-8 8a5 5 0 01-7-7l8.5-8.5a3.3 3.3 0 014.7 4.7L9.7 17a1.7 1.7 0 01-2.4-2.4l7.5-7.5"/>'),
  escudo: I('<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>')
};
function icone(it) {
  const n = (it.codigo || '') + ' ' + (it.nome || '').toLowerCase();
  if (/govbr|gov\.br/.test(n)) return ICO.cadeado;
  if (/email|e-mail/.test(n)) return ICO.carta;
  if (/iptu|imóvel|imovel|endere|resid/.test(n)) return ICO.casa;
  if (/identidade|rg|cpf|pessoais|título/.test(n)) return ICO.doc;
  if (/casamento/.test(n)) return ICO.aneis;
  if (/dependente|pensao|pensão/.test(n)) return ICO.pessoas;
  if (/plano|médica|medica|saude/.test(n)) return ICO.saude;
  if (/estudo/.test(n)) return ICO.livro;
  if (/bens/.test(n)) return ICO.carro;
  if (/doa/.test(n)) return ICO.presente;
  if (/rendimento|faturamento|dívida|divida|ultima_declaracao|declaração/.test(n)) return ICO.grafico;
  if (/conselho|autoriza/.test(n)) return ICO.escudo;
  return ICO.lista;
}

const OK = ['recebido', 'conferido', 'dispensado'];
const ST = { pendente: ['Falta', 'falta'], recusado: ['Enviar de novo', 'falta'], recebido: ['Recebido', 'ok'], conferido: ['Conferido', 'ok'], dispensado: ['Não se aplica', ''] };
const stHTML = s => `<span class="ck-st ck-st--${ST[s]?.[1] || ''}">${ST[s]?.[0] || ''}</span>`;
const SEM_SENHA = `<p class="ck-gov">${ICO.cadeado}<span>A Coleve combina com você como passar o acesso. <b>Nunca mande a sua senha do Gov.br</b>, nem aqui nem por mensagem.</span></p>`;

let C = null;            // o checklist
let socios = [];         // rascunho dos sócios (Paralegal)

async function carrega() {
  if (token.length < 24) return fim('Link incompleto', 'Abra o link exatamente como chegou no WhatsApp ou fale com a Coleve.');
  const { data, error } = await banco.rpc('checklist_ver', { p_token: token });
  if (error || !data) {
    const m = error?.message || '';
    return fim(/encerrado/.test(m) ? 'Este checklist já foi encerrado' : 'Link vencido ou inválido',
      /encerrado/.test(m) ? 'A Coleve já recebeu tudo o que precisava. Obrigado!' : 'Peça um link novo para a Coleve pelo WhatsApp.');
  }
  // 0085 (Manu 18/12): card de alteração abre o checklist de alteração (marca o que quer alterar)
  if (data.tipo === 'alteracao') { const m = await import('./alteracao.js?v=1'); return m.inicia(data, token); }
  C = data; socios = (C.socios || []).map(s => ({ ...s }));
  desenha();
}

function fim(t, s) {
  $('titulo').textContent = 'Checklist';
  $('corpo').innerHTML = `<div class="ck-fim"><b>${esc(t)}</b>${esc(s)}</div>`;
  document.body.classList.remove('carregando');
}

function progresso() {
  const its = C.itens || [];
  const ok = its.filter(i => OK.includes(i.status)).length;
  const pct = its.length ? Math.round(ok / its.length * 100) : 0;
  $('prog').hidden = false;
  $('pct').textContent = pct + '%';
  $('anel').style.strokeDashoffset = String(119.4 * (1 - pct / 100));
  $('prog-t').textContent = ok === its.length ? 'Tudo enviado. Obrigado!' : `${ok} de ${its.length} itens prontos`;
  $('prog-s').textContent = `Você pode voltar a este link quando quiser, até ${dm(C.expira_em)}. O que já enviou fica salvo.`;
}

function desenha() {
  const abertura = C.tipo === 'paralegal' && C.processo === 'abertura';
  document.title = C.titulo + ' · Coleve';
  $('olho').textContent = C.tipo === 'ir' ? 'Checklist digital · ' + (C.sub || '') : 'Checklist digital · ' + (C.sub || '');
  $('titulo').textContent = abertura ? 'Documentos para abertura de empresa' : C.tipo === 'ir' ? 'Documentos para o ' + C.titulo.replace('Imposto', 'imposto') : C.titulo;
  $('quem').textContent = C.nome || '';
  $('rodape').hidden = false;
  $('rodape-t').textContent = abertura ? 'Parabéns pela sua nova empreitada, nós da Coleve vamos trabalhar para o seu sucesso!'
    : 'Obrigado pela confiança! A Coleve confere tudo e avisa você.';
  progresso();
  const its = C.itens || [];
  let h = '';
  if (C.tipo === 'ir') {
    h += `<div class="ck-sec"><h2>O que precisamos</h2><small>anexe ou escreva em cada item</small></div>` + its.map(itemHTML).join('');
  } else {
    const arq = its.filter(i => i.codigo === 'arquivo'), gov = its.filter(i => i.codigo === 'govbr');
    if (abertura) h += empresaHTML(its) + sociosHTML();
    if (arq.length) h += `<div class="ck-sec"><h2>Documentos</h2><small>foto ou PDF, pode ser pelo celular</small></div>` + arq.map(itemHTML).join('');
    if (gov.length) h += `<div class="ck-sec"><h2>Acesso Gov.br</h2></div>` + gov.map(itemHTML).join('');
  }
  $('corpo').innerHTML = h;
  document.body.classList.remove('carregando');
}

// ---------- um item (arquivo, texto, marcador) ----------
function itemHTML(i) {
  const ok = OK.includes(i.status);
  let c = '';
  if (i.explica && i.codigo !== 'govbr') c += `<p>${esc(i.explica)}</p>`;
  if (i.recusa) c += `<p class="ck-recusa">${esc(i.recusa)}</p>`;
  if ((i.arquivos || []).length) c += `<ul class="ck-arqs">${i.arquivos.map(a => `<li><span>${esc(a.nome)}</span></li>`).join('')}</ul>`;
  const acoes = [];
  if (i.codigo === 'govbr') {
    c += SEM_SENHA;
    acoes.push(`<button class="ck-btn${i.status === 'recebido' ? ' is-on' : ''}" type="button" data-acao="ja_passei">${i.status === 'recebido' ? ICO.ok + ' ' : ''}Já passei para a Coleve</button>`,
      `<button class="ck-btn${i.status === 'pendente' ? ' is-on' : ''}" type="button" data-acao="ainda_nao">Ainda não</button>`);
  } else if (i.codigo === 'email') {
    c += `<div class="ck-campo" style="margin-top:10px"><input class="ck-in" type="email" inputmode="email" autocomplete="email" data-email value="${esc(C.email || '')}" placeholder="seu@email.com" aria-label="E-mail para a cópia"></div>`;
    acoes.push(`<button class="ck-btn ck-btn--pri" type="button" data-acao="email">Salvar e-mail</button>`);
  } else {
    if (i.pede_texto) {
      c += `<div class="ck-campo" style="margin-top:10px"><span>${esc(i.pede_texto)}</span><textarea class="ck-in" data-texto rows="3">${esc(i.resposta || '')}</textarea></div>`;
      acoes.push(`<button class="ck-btn" type="button" data-acao="texto">Salvar texto</button>`);
    }
    if (i.arquivo && i.status !== 'conferido') {
      acoes.unshift(`<label class="ck-btn ck-btn--pri">${ICO.clipe}<span>${(i.arquivos || []).length ? 'Anexar mais' : 'Anexar'}</span><input type="file" hidden multiple accept="image/*,application/pdf,.pdf,.doc,.docx,.xls,.xlsx,.xml,.zip,.ofx,.txt" data-arquivo></label>`);
    }
    // 0098: o que o cliente mandou no ano anterior (declaração renovada)
    const ant = i.anterior;
    if (ant && (ant.resposta || (ant.arquivos || []).length || ant.nao_tinha)) {
      c += `<p class="ck-anterior"><b>No ano passado:</b> ${ant.nao_tinha ? 'você informou que não tinha.' : esc([ant.resposta, (ant.arquivos || []).length ? 'arquivos: ' + ant.arquivos.join(', ') : ''].filter(Boolean).join(' · '))}</p>`;
      if (i.status === 'pendente' && !ant.nao_tinha) acoes.push(`<button class="ck-btn" type="button" data-acao="igual">Continua igual</button>`);
    }
    if (i.status === 'dispensado') acoes.push(`<button class="ck-btn ck-btn--leve" type="button" data-acao="desfazer">Desfazer</button>`);
    else if (i.status === 'pendente' && !i.obrigatorio && !(i.arquivos || []).length) acoes.push(`<button class="ck-btn ck-btn--leve" type="button" data-acao="nao_tenho">Não tenho</button>`);
  }
  return `<article class="ck-item${ok ? ' is-ok' : ''}" data-item="${i.id}">
    <span class="ck-ico">${ok ? ICO.ok : icone(i)}</span>
    <div class="ck-item__t"><h3>${esc(i.nome)}</h3>${stHTML(i.status)}</div>
    <div class="ck-item__c">${c}${acoes.length ? `<div class="ck-acoes">${acoes.join('')}</div>` : ''}</div>
  </article>`;
}

// ---------- abertura: dados da empresa ----------
function empresaHTML(its) {
  const e = C.empresa || {}, r = cod => its.find(i => i.codigo === cod);
  const nomeIt = r('nome_empresarial'), fatIt = r('faturamento');
  const esc1 = (nome, val, ops) => `<div class="ck-esc">${ops.map(([v, t]) => `<label><input type="radio" name="${nome}" value="${v}"${(val || '') === v ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>`;
  return `<div class="ck-sec"><h2>Sua empresa</h2><small>escreva do seu jeito, a Coleve ajusta</small></div>
  <form class="ck-card" id="f-empresa">
    <div class="ck-campos ck-campos--2">
      <label class="ck-campo ck-campo--largo"><span>Nome empresarial pretendido <small>(2 ou 3 opções, uma por linha)</small></span>
        <textarea class="ck-in" name="nome_empresarial" rows="3">${esc(nomeIt?.resposta || e.razao_social || '')}</textarea></label>
      <label class="ck-campo ck-campo--largo"><span>Nome fantasia</span><input class="ck-in" name="nome_fantasia" value="${esc(e.nome_fantasia)}"></label>
      <label class="ck-campo ck-campo--largo"><span>Descrição completa das atividades que serão desenvolvidas</span>
        <textarea class="ck-in" name="descricao_atividades" rows="4" placeholder="Ex.: instalação e operação de carregadores para veículos elétricos">${esc(e.descricao_atividades)}</textarea></label>
      <label class="ck-campo"><span>Capital social pretendido (R$)</span><input class="ck-in" name="capital_social" inputmode="decimal" placeholder="10.000,00" value="${e.capital_social != null ? Number(e.capital_social).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : ''}"></label>
      <div class="ck-campo"><span>Porte da empresa</span>${esc1('porte', e.porte, [['ME', 'ME'], ['EPP', 'EPP'], ['', 'Não sei']])}</div>
      <div class="ck-campo ck-campo--largo"><span>A atividade será exercida</span>${esc1('atuacao', e.atuacao, [['fisica', 'Fisicamente'], ['digital', 'Somente digital']])}</div>
      <label class="ck-campo ck-campo--largo"><span>Endereço da empresa</span><input class="ck-in" name="endereco" autocomplete="street-address" value="${esc(e.endereco)}"></label>
      <div class="ck-dupla ck-dupla--uf ck-campo--largo">
        <label class="ck-campo"><span>Cidade</span><input class="ck-in" name="municipio" value="${esc(e.municipio)}"></label>
        <label class="ck-campo"><span>UF</span><input class="ck-in" name="uf" maxlength="2" value="${esc(e.uf)}" style="text-transform:uppercase"></label>
      </div>
      ${fatIt ? `<label class="ck-campo ck-campo--largo"><span>Faturamento previsto nos primeiros 12 meses e se terá funcionários</span>
        <textarea class="ck-in" name="faturamento" rows="2">${esc(fatIt.resposta || '')}</textarea></label>` : ''}
    </div>
    <div class="ck-salvar"><button class="ck-btn ck-btn--pri" type="submit">Salvar dados da empresa</button><small id="ok-empresa"></small></div>
  </form>`;
}

// ---------- abertura: sócios ----------
const EC = [['solteiro', 'Solteiro(a)'], ['casado', 'Casado(a)'], ['uniao_estavel', 'União estável'], ['divorciado', 'Divorciado(a)'], ['separado', 'Separado(a)'], ['viuvo', 'Viúvo(a)']];
const RB = [['comunhao_parcial', 'Comunhão parcial'], ['comunhao_universal', 'Comunhão universal'], ['separacao_total', 'Separação total'], ['participacao_aquestos', 'Participação final nos aquestos']];
function socioHTML(s, k) {
  const sel = (n, lista, v) => `<select class="ck-in" data-s="${n}"><option value="">Escolha</option>${lista.map(([a, b]) => `<option value="${a}"${v === a ? ' selected' : ''}>${b}</option>`).join('')}</select>`;
  const inp = (n, v, extra = '') => `<input class="ck-in" data-s="${n}" value="${esc(v ?? '')}" ${extra}>`;
  const casado = ['casado', 'uniao_estavel'].includes(s.estado_civil);
  const varios = socios.length > 1;
  return `<div class="ck-socio" data-k="${k}">
    <div class="ck-socio__t"><b>Sócio ${k + 1}</b>${!s.id && varios ? '<button class="ck-btn ck-btn--leve" type="button" data-tira>Tirar</button>' : ''}</div>
    <div class="ck-campos ck-campos--2">
      <label class="ck-campo ck-campo--largo"><span>Nome completo</span>${inp('nome', s.nome, 'autocomplete="name"')}</label>
      <label class="ck-campo"><span>CPF</span>${inp('cpf', s.cpf, 'inputmode="numeric" placeholder="000.000.000-00"')}</label>
      <div class="ck-dupla"><label class="ck-campo"><span>RG</span>${inp('rg', s.rg)}</label><label class="ck-campo"><span>Dígito do RG</span>${inp('rg_digito', s.rg_digito, 'maxlength="3"')}</label></div>
      <label class="ck-campo"><span>Estado civil</span>${sel('estado_civil', EC, s.estado_civil)}</label>
      ${casado ? `<label class="ck-campo"><span>Regime (comunhão) de bens</span>${sel('regime_bens', RB, s.regime_bens)}</label>` : ''}
      <label class="ck-campo"><span>Município de nascimento</span>${inp('municipio_nascimento', s.municipio_nascimento)}</label>
      <label class="ck-campo"><span>E-mail</span>${inp('email', s.email, 'type="email" inputmode="email"')}</label>
      <label class="ck-campo"><span>Telefone</span>${inp('telefone', s.telefone, 'type="tel" inputmode="tel" placeholder="(11) 99999-9999"')}</label>
      <label class="ck-campo"><span>% das quotas</span>${inp('percentual', s.percentual, 'inputmode="decimal" placeholder="' + (varios ? '50' : '100') + '"')}</label>
      ${varios ? `<div class="ck-campo ck-campo--largo"><label class="ck-chk"><input type="checkbox" data-s="responsavel_legal"${s.responsavel_legal ? ' checked' : ''}> Responsável legal</label>
        <label class="ck-chk"><input type="checkbox" data-s="administrador"${s.administrador ? ' checked' : ''}> Administra a sociedade</label></div>` : ''}
    </div>
  </div>`;
}
function sociosHTML() {
  if (!socios.length) socios.push({ nome: '' });
  return `<div class="ck-sec"><h2>Sócios</h2><small>${socios.length} ${socios.length === 1 ? 'sócio' : 'sócios'}</small></div>
  <form class="ck-card" id="f-socios">
    <div id="socios">${socios.map(socioHTML).join('')}</div>
    <button class="ck-btn" type="button" id="mais-socio">+ Adicionar sócio</button>
    <div class="ck-salvar"><button class="ck-btn ck-btn--pri" type="submit">Salvar sócios</button><small id="ok-socios"></small></div>
  </form>`;
}
function lerSocios() {
  document.querySelectorAll('#socios .ck-socio').forEach(el => {
    const s = socios[+el.dataset.k];
    el.querySelectorAll('[data-s]').forEach(f => { s[f.dataset.s] = f.type === 'checkbox' ? f.checked : f.value.trim(); });
  });
}
function redesenhaSocios() {
  lerSocios();
  $('socios').innerHTML = socios.map(socioHTML).join('');
  document.querySelector('#f-socios').previousElementSibling.querySelector('small').textContent = `${socios.length} ${socios.length === 1 ? 'sócio' : 'sócios'}`;
}

// ---------- salvar ----------
const numero = v => { const t = String(v || '').replace(/[^\d,.]/g, ''); if (!t) return ''; const n = t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t; return String(Math.round(parseFloat(n) * 100) / 100); };
async function salvarCampos(dados, okId, botao) {
  botao.classList.add('is-indo');
  const { data, error } = await banco.rpc('checklist_campos', { p_token: token, p_dados: dados });
  botao.classList.remove('is-indo');
  if (error) return avisa(msg(error));
  C = data; socios = (C.socios || []).map(s => ({ ...s }));
  const y = scrollY; desenha(); scrollTo(0, y);
  if (okId && $(okId)) $(okId).textContent = 'Salvo ✓';
  avisa('Salvo. Obrigado!');
}
const msg = e => (e?.message || 'Não deu agora. Tente de novo.').replace(/^.*?: /, '').replace(/^./, c => c.toUpperCase());

document.addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target, bt = f.querySelector('[type=submit]');
  if (f.id === 'f-empresa') {
    const v = Object.fromEntries(new FormData(f));
    const emp = { nome_empresarial: v.nome_empresarial || '', nome_fantasia: v.nome_fantasia || '', descricao_atividades: v.descricao_atividades || '',
      capital_social: numero(v.capital_social), porte: v.porte || '', atuacao: v.atuacao || '', endereco: v.endereco || '', municipio: v.municipio || '', uf: (v.uf || '').toUpperCase() };
    if ('faturamento' in v) emp.faturamento = v.faturamento;
    await salvarCampos({ empresa: emp }, 'ok-empresa', bt);
  } else if (f.id === 'f-socios') {
    lerSocios();
    const lista = socios.filter(s => s.id || (s.nome || '').trim());
    if (!lista.length) return avisa('Escreva o nome de pelo menos um sócio.');
    if (lista.length === 1) { lista[0].responsavel_legal = true; lista[0].administrador = true; if (!lista[0].percentual) lista[0].percentual = '100'; }
    for (const s of lista) {
      if ((s.nome || '').trim().length < 2) return avisa('Escreva o nome de cada sócio.');
      s.percentual = numero(s.percentual);
      if (s.cpf && s.cpf.replace(/\D/g, '').length !== 11) return avisa('Confira o CPF de ' + s.nome.split(' ')[0] + '.');
    }
    const soma = lista.reduce((a, s) => a + (+s.percentual || 0), 0);
    if (lista.every(s => s.percentual) && Math.abs(soma - 100) > 0.01) return avisa(`As quotas somam ${soma.toLocaleString('pt-BR')}%. Precisam fechar 100%.`);
    await salvarCampos({ socios: lista }, 'ok-socios', bt);
  }
});

document.addEventListener('click', async e => {
  if (e.target.closest('#mais-socio')) { redesenhaSocios(); socios.push({ nome: '' }); $('socios').innerHTML = socios.map(socioHTML).join(''); return; }
  if (e.target.closest('[data-tira]')) { lerSocios(); socios.splice(+e.target.closest('.ck-socio').dataset.k, 1); $('socios').innerHTML = socios.map(socioHTML).join(''); return; }
  const bt = e.target.closest('[data-acao]'); if (!bt) return;
  const art = bt.closest('[data-item]'), id = art.dataset.item, acao = bt.dataset.acao;
  bt.classList.add('is-indo');
  let r;
  if (acao === 'email') {
    const v = art.querySelector('[data-email]').value.trim();
    if (v && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) { bt.classList.remove('is-indo'); return avisa('Confira o e-mail.'); }
    r = await banco.rpc('checklist_campos', { p_token: token, p_dados: { email: v } });
  } else {
    const tx = art.querySelector('[data-texto]')?.value || null;
    if (acao === 'texto' && !(tx || '').trim()) { bt.classList.remove('is-indo'); return avisa('Escreva antes de salvar.'); }
    r = await banco.rpc('checklist_item', { p_token: token, p_item: id, p_acao: acao, p_texto: acao === 'texto' ? tx : null });
  }
  if (r.error) { bt.classList.remove('is-indo'); return avisa(msg(r.error)); }
  C = r.data; const y = scrollY; desenha(); scrollTo(0, y);
  avisa(acao === 'ja_passei' ? 'Anotado. A Coleve entra em contato se precisar.' : 'Salvo. Obrigado!');
});

// sócio casado: mostra o regime de bens na hora
document.addEventListener('change', async e => {
  if (e.target.matches('[data-s="estado_civil"]')) { redesenhaSocios(); return; }
  const inp = e.target.closest('input[type=file][data-arquivo]'); if (!inp?.files?.length) return;
  const art = inp.closest('[data-item]'), item = C.itens.find(i => i.id === art.dataset.item);
  const rot = inp.closest('label').querySelector('span');
  const arqs = [...inp.files];
  if (arqs.some(a => a.size > 50 * 1024 * 1024)) { inp.value = ''; return avisa('Cada arquivo pode ter até 50 MB.'); }
  inp.closest('label').classList.add('is-indo');
  try {
    for (const [k, a] of arqs.entries()) {
      const pre = arqs.length > 1 ? `${k + 1}/${arqs.length} ` : '';
      rot.textContent = pre + 'Enviando…';
      C = await enviar(item, a, p => { rot.textContent = `${pre}Enviando ${Math.round(p * 100)}%`; });
    }
    const y = scrollY; desenha(); scrollTo(0, y);
    avisa(arqs.length > 1 ? `${arqs.length} arquivos recebidos. Obrigado!` : 'Arquivo recebido. Obrigado!');
  } catch (err) {
    console.error(err);
    inp.closest('label').classList.remove('is-indo'); rot.textContent = 'Tentar de novo'; inp.value = '';
    avisa(err.message || 'Não foi. Tente de novo.');
  }
});

async function chama(corpo) {
  const r = await fetch(FUNCAO, { method: 'POST', headers: { apikey: ANON, Authorization: 'Bearer ' + ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ token, ...corpo }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.erro) throw new Error(d.erro ? d.erro.replace(/^./, c => c.toUpperCase()) : 'Não deu agora. Tente de novo.');
  return d;
}
// o arquivo vai direto do celular pro Drive da Coleve; o servidor confere a pasta e dá baixa no item
async function enviar(item, arq, progresso) {
  const nome = `${item.nome.replace(/\s*\(.*?\)\s*/g, ' ').trim().slice(0, 60)} - ${arq.name}`;
  const tipo = arq.type || 'application/octet-stream';
  const { envio } = await chama({ acao: 'enviar', item: item.id, nome, tipo, tamanho: arq.size });
  const f = await new Promise((ok, falha) => {
    const x = new XMLHttpRequest();
    x.open('PUT', envio);
    x.upload.onprogress = e => e.total && progresso(e.loaded / e.total);
    x.onload = () => x.status < 300 ? ok(JSON.parse(x.responseText)) : falha(new Error('O envio parou no meio. Tente de novo.'));
    x.onerror = () => falha(new Error('Sem conexão. Tente de novo.'));
    x.send(arq);
  });
  return chama({ acao: 'recebido', item: item.id, arquivo_id: f.id, nome: arq.name });
}

window.addEventListener('hashchange', () => location.reload());
await carrega();
