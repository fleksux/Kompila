// Sistema Coleve · Checklist de ALTERAÇÃO de empresa (Manu 18/12/2026, migração 0085).
// Aberto pelo mesmo link do card do Paralegal (checklist.js desvia para cá quando o card é de alteração).
// O cliente marca o que quer alterar e só aparecem os campos e os anexos dos itens marcados.
// Itens, campos, anexos e regras vêm do catálogo do banco (alteracao_item, alteracao_campo).
// Quem decide o que é obrigatório e se pode enviar é o banco (alteracao_pendencias, alteracao_enviar).
// Senha do gov.br, do certificado ou de banco NUNCA é pedida.
import { banco } from '../conexao.js?v=2';

const FUNCAO = 'https://hnuxwonsaijfxeqojlie.supabase.co/functions/v1/checklist';
const ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhudXh3b25zYWlqZnhlcW9qbGllIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTMxNDk2NzQsImV4cCI6MjEwODcyNTY3NH0.lZP7V-RwS-x0Pwn6Jmv8AHBqGrI4XNi7_l9B96ZcDeQ';
const LIMITE = 20 * 1024 * 1024;
const $ = id => document.getElementById(id);
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const dm = d => d ? new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' }) : '';
const msg = e => (e?.message || 'Não deu agora. Tente de novo.').replace(/^.*?: (?=[a-zà-ú])/i, '').replace(/^./, c => c.toUpperCase());

const TIPOS = [['mei', 'MEI'], ['ei', 'Empresário Individual'], ['ltda1', 'LTDA com 1 sócio'], ['ltda2', 'LTDA com 2 ou mais sócios'], ['outro', 'Outro']];
const PASSOS = ['Identificação', 'O que alterar', 'Perguntas e documentos', 'Hoje x vai ficar', 'Declaração e envio'];
const STATUS = [['enviado', 'Enviado'], ['em_analise', 'Em análise'], ['falta_documento', 'Falta documento'], ['aguardando_assinatura', 'Aguardando assinatura'], ['no_orgao', 'No órgão'], ['concluido', 'Concluído']];

let C, P, token, passo = 1, salvarT = null, sujo = false;
let avisoT;
function avisa(t) { const a = $('aviso'); a.textContent = t; a.classList.add('is-on'); clearTimeout(avisoT); avisoT = setTimeout(() => a.classList.remove('is-on'), 4200); }

// ---------- catálogo e regras (as mesmas do banco) ----------
const tipo = () => P.tipo_empresa || 'outro';
const item = k => C.catalogo.itens.find(i => i.codigo === k);
const campos = k => C.catalogo.campos.filter(f => f.item === k && (!f.so_tipos || f.so_tipos.includes(tipo())));
const valor = (ch, s) => s ? (P.socios_novos[s - 1] || {})[ch] : P.respostas[ch];
const cond = (f, s) => !f.condicao || f.condicao.every(([k, vs]) => vs.includes(String((s ? (P.socios_novos[s - 1] || {})[k] : undefined) ?? P.respostas[k] ?? '')));
const estado = it => it.oculto_em.includes(tipo()) ? 'oculto' : it.migrar_em.includes(tipo()) ? 'migrar' : 'ok';
const validos = () => C.catalogo.itens.filter(i => i.tela === 'cartao' && estado(i) !== 'oculto' &&
  ((P.itens.includes(i.codigo) && estado(i) === 'ok') || (i.codigo === 'F' && P.itens.includes('M') && P.respostas.tipo_socios === 'Sim'))).map(i => i.codigo);
const arquivos = (ch, s = 0) => (C.pedido.arquivos || []).filter(a => a.chave === ch && a.socio === s);
const chaveAj = (ch, s) => ch + (s ? '#' + s : '');
const ajuda = (ch, s) => P.ajuda.includes(chaveAj(ch, s));
const enviado = () => C.pedido.status !== 'rascunho';

// ---------- validações de formato ----------
const dig = v => String(v || '').replace(/\D/g, '');
function cpfOk(v) { const d = dig(v); if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
  for (const n of [9, 10]) { let s = 0; for (let i = 0; i < n; i++) s += +d[i] * (n + 1 - i); if (((s * 10) % 11) % 10 !== +d[n]) return false; } return true; }
function cnpjOk(v) { const d = dig(v); if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
  const calc = n => { let s = 0, p = n - 7; for (let i = 0; i < n; i++) { s += +d[i] * p--; if (p < 2) p = 9; } const r = s % 11; return r < 2 ? 0 : 11 - r; };
  return calc(12) === +d[12] && calc(13) === +d[13]; }
function formatoErro(f, v) {
  if (v == null || v === '' || typeof v === 'object') return '';
  if (f.tipo === 'cpf' && !cpfOk(v)) return 'Confira o CPF.';
  if (f.tipo === 'cnpj' && !cnpjOk(v)) return 'Confira o CNPJ.';
  if (f.tipo === 'cpfcnpj' && !(cpfOk(v) || cnpjOk(v))) return 'Confira o CPF ou o CNPJ.';
  if (f.tipo === 'cep' && dig(v).length !== 8) return 'O CEP tem 8 números.';
  if (f.tipo === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) return 'Confira o e-mail.';
  if (f.tipo === 'telefone' && !(dig(v).length >= 10 && dig(v).length <= 13)) return 'Coloque o número com DDD.';
  if (f.tipo === 'uf' && !/^[A-Za-z]{2}$/.test(v)) return 'UF com 2 letras, ex.: SP.';
  if (f.tipo === 'data' && isNaN(Date.parse(v))) return 'Confira a data.';
  return '';
}

// ---------- entrada ----------
export function inicia(data, tk) {
  C = data; token = tk;
  P = JSON.parse(JSON.stringify({ tipo_empresa: data.pedido.tipo_empresa, itens: data.pedido.itens || [], respostas: data.pedido.respostas || {},
    socios_novos: data.pedido.socios_novos || [], ajuda: data.pedido.ajuda || [] }));
  document.title = 'Alteração de empresa · Coleve';
  $('olho').textContent = 'Checklist digital · ' + (C.sub || '');
  $('titulo').textContent = 'Alteração de empresa';
  $('quem').textContent = C.nome || '';
  $('rodape').hidden = false;
  $('rodape-t').textContent = 'Obrigado pela confiança! A Coleve confere tudo e avisa você.';
  $('prog').hidden = true;
  passo = Math.min(Math.max(+(sessionStorage.getItem('alt-passo-' + C.sub) || 1), 1), 5);
  if (!P.tipo_empresa) passo = 1;
  desenha();
  document.body.classList.remove('carregando');
}

function desenha(rolar = true) {
  if (enviado()) return desenhaEnviado();
  sessionStorage.setItem('alt-passo-' + C.sub, passo);
  const barra = `<nav class="alt-etapas" aria-label="Etapas">${PASSOS.map((n, i) => `<button type="button" class="${i + 1 === passo ? 'is-on' : i + 1 < passo ? 'is-feito' : ''}" data-alt-ir="${i + 1}"${i + 1 > passo + 1 ? ' disabled' : ''}><b>${i + 1}</b>${n}</button>`).join('')}</nav>
    <p class="alt-salva" id="alt-salva">Você pode parar e voltar a este link quando quiser, até ${dm(C.expira_em)}. O que já respondeu fica salvo.</p>`;
  const corpo = [null, passo1, passo2, passo3, passo4, passo5][passo]();
  $('corpo').innerHTML = barra + corpo;
  if (rolar) scrollTo({ top: Math.max(0, $('corpo').offsetTop - 40), behavior: 'smooth' });
}

// ---------- campos ----------
function rotulo(f, s) {
  const ob = f.obrigatorio && !ajuda(f.chave, s);
  return `<span class="alt-rot">${esc(f.rotulo)}${ob ? ' <i class="alt-ob">*</i>' : f.obrigatorio ? '' : ' <small>(opcional)</small>'}
    ${f.tipo !== 'quadro' ? `<button type="button" class="alt-nao-sei${ajuda(f.chave, s) ? ' is-on' : ''}" data-alt-ajuda="${esc(chaveAj(f.chave, s))}">${ajuda(f.chave, s) ? 'Não sei: a Coleve ajuda ✓' : 'Não sei'}</button>` : ''}</span>`;
}
const attrs = (f, s) => `data-alt-ch="${f.chave}" data-alt-s="${s || 0}" data-alt-tipo="${f.tipo}"`;

function campoHTML(f, s = 0) {
  if (!cond(f, s)) return '';
  const v = valor(f.chave, s);
  const dica = f.dica ? `<small class="alt-dica">${esc(f.dica)}</small>` : '';
  const largo = ['area', 'escolha', 'simnao', 'quadro', 'endereco', 'arquivo'].includes(f.tipo) || f.rotulo.length > 34;
  let ctl;
  if (f.tipo === 'arquivo') return anexoHTML(f, s);
  if (f.tipo === 'escolha' || f.tipo === 'simnao') {
    const ops = f.tipo === 'simnao' ? ['Sim', 'Não'] : (f.opcoes || []);
    ctl = `<div class="ck-esc">${ops.map(o => `<label><input type="radio" name="r_${f.chave}_${s}" value="${esc(o)}" ${attrs(f, s)}${v === o ? ' checked' : ''}><span>${esc(o)}</span></label>`).join('')}</div>`;
  } else if (f.tipo === 'area') {
    ctl = `<textarea class="ck-in" rows="3" ${attrs(f, s)} placeholder="${esc(f.exemplo ? 'Ex.: ' + f.exemplo : '')}">${esc(v)}</textarea>`;
  } else if (f.tipo === 'socio') {
    const nomes = [...new Set((P.respostas.socios_atuais || []).map(x => (x.nome || '').trim()).filter(Boolean))];
    ctl = `<select class="ck-in" ${attrs(f, s)}><option value="">Escolha</option>${nomes.map(n => `<option${v === n ? ' selected' : ''}>${esc(n)}</option>`).join('')}
      ${v && !nomes.includes(v) ? `<option selected>${esc(v)}</option>` : ''}</select>${nomes.length ? '' : '<small class="alt-dica">Escreva os sócios de hoje na Identificação (passo 1) para escolher aqui.</small>'}`;
  } else if (f.tipo === 'quadro') {
    return quadroHTML(f);
  } else if (f.tipo === 'endereco') {
    const e = v || {};
    const i = (k, ph, extra = '') => `<input class="ck-in" data-alt-end="${k}" ${attrs(f, s)} value="${esc(e[k])}" placeholder="${ph}" ${extra}>`;
    ctl = `<div class="alt-end"><div class="ck-dupla">${i('cep', 'CEP', 'inputmode="numeric" autocomplete="postal-code"')}${i('numero', 'Número')}</div>
      ${i('rua', 'Rua')}${i('complemento', 'Complemento (opcional)')}<div class="ck-dupla">${i('bairro', 'Bairro')}${i('cidade', 'Cidade')}</div>${i('uf', 'UF', 'maxlength="2"')}</div>`;
  } else {
    const tp = { data: 'date', email: 'email', telefone: 'tel' }[f.tipo] || 'text';
    const im = { numero: 'decimal', moeda: 'decimal', cpf: 'numeric', cnpj: 'numeric', cpfcnpj: 'numeric', cep: 'numeric', telefone: 'tel', email: 'email' }[f.tipo];
    ctl = `<input class="ck-in" type="${tp}" ${im ? `inputmode="${im}"` : ''} ${attrs(f, s)} value="${esc(v)}" placeholder="${esc(f.exemplo ? 'Ex.: ' + f.exemplo : '')}"${f.tipo === 'uf' ? ' maxlength="2" style="text-transform:uppercase"' : ''}>`;
  }
  const veio = f.cadastro && v != null && v !== '' ? '<small class="alt-dica">Veio do nosso cadastro. Só confira.</small>' : '';
  return `<div class="ck-campo alt-campo${largo ? ' ck-campo--largo' : ''}">${rotulo(f, s)}${ctl}${dica}${veio}<small class="alt-erro" data-alt-erro="${chaveAj(f.chave, s)}">${esc(formatoErro(f, v))}</small></div>`;
}

function anexoHTML(f, s) {
  if (f.cadastro === 'contrato_social' && C.atual.contrato_social && !arquivos(f.chave, s).length) return '';
  const lista = arquivos(f.chave, s);
  const rec = (C.pedido.recusados || {})[chaveAj(f.chave, s)];
  const pode = !enviado() || rec != null || (C.pedido.reenviados || []).includes(chaveAj(f.chave, s));
  return `<div class="alt-anexo${lista.length ? ' is-ok' : ''} ck-campo--largo">
    <div class="alt-anexo__t">${rotulo(f, s)}${f.dica ? `<small class="alt-dica">${esc(f.dica)}</small>` : ''}
      ${rec ? `<p class="ck-recusa">A Coleve pediu de novo: ${esc(rec)}</p>` : ''}
      ${lista.length ? `<ul class="ck-arqs">${lista.map(a => `<li><span>${esc(a.nome)}</span>${!enviado() ? `<button type="button" class="alt-tira" data-alt-tira="${a.id}" aria-label="Tirar ${esc(a.nome)}">Tirar</button>` : ''}</li>`).join('')}</ul>` : ''}</div>
    ${pode ? `<label class="ck-btn ck-btn--pri alt-anexar"><span>${lista.length ? 'Anexar mais' : 'Anexar'}</span><input type="file" hidden multiple accept="image/*,application/pdf,.pdf,.jpg,.jpeg,.png" data-alt-arq="${f.chave}" data-alt-s="${s || 0}" data-alt-rot="${esc(f.rotulo)}"></label>` : ''}
  </div>`;
}

function quadroHTML(f) {
  const ch = f.chave;
  let q = P.respostas[ch];
  if (!Array.isArray(q) || !q.length) {
    // sugestão: sócios de hoje, sem quem sai, com quem entra
    const sai = P.respostas.saida_quem;
    q = ch === 'socios_atuais' ? [{ nome: '', percentual: '' }] :
      [...(P.respostas.socios_atuais || []).filter(x => x.nome && x.nome !== sai).map(x => ({ nome: x.nome, percentual: x.percentual ?? '' })),
       ...P.socios_novos.filter(x => x.f_nome).map(x => ({ nome: x.f_nome, percentual: x.f_percentual ?? '' }))];
    if (!q.length) q = [{ nome: '', percentual: '' }];
    P.respostas[ch] = q;
  }
  const soma = q.reduce((a, x) => a + (parseFloat(String(x.percentual ?? '').replace(',', '.')) || 0), 0);
  const ok = Math.abs(soma - 100) < 0.001;
  const unico = ch === 'quadro_final' && tipo() === 'ltda2' && q.filter(x => (x.nome || '').trim()).length === 1;
  return `<div class="ck-campo ck-campo--largo alt-campo">${rotulo(f, 0)}
    <div class="alt-quadro" data-alt-quadro="${ch}">${q.map((x, i) => `<div class="alt-quadro__l"><input class="ck-in" placeholder="Nome do sócio" data-alt-q="${i}" data-alt-qk="nome" value="${esc(x.nome)}">
      <input class="ck-in" inputmode="decimal" placeholder="%" data-alt-q="${i}" data-alt-qk="percentual" value="${esc(x.percentual)}"><span>%</span>
      ${q.length > 1 ? `<button type="button" class="alt-tira" data-alt-qtira="${i}" aria-label="Tirar">Tirar</button>` : ''}</div>`).join('')}</div>
    <div class="alt-quadro__pe"><button type="button" class="ck-btn ck-btn--leve" data-alt-qmais="${ch}">+ Sócio</button>
      <b class="${ok ? 'alt-soma-ok' : 'alt-soma-falta'}" data-alt-soma="${ch}">Soma: ${soma.toLocaleString('pt-BR')}%${ok ? ' ✓' : ' (precisa dar 100%)'}</b></div>
    ${f.dica ? `<small class="alt-dica">${esc(f.dica)}</small>` : ''}
    ${unico ? '<p class="alt-msg">Com um sócio só, a empresa passa a ter sócio único. A Coleve explica o que muda.</p>' : ''}
  </div>`;
}

// ---------- passo 1: identificação ----------
function passo1() {
  const a = C.atual || {};
  const hoje = [['Razão social', a.razao_social], ['CNPJ', a.cnpj], ['Tipo', a.tipo], ['Regime', a.regime], ['Endereço', a.endereco]].filter(x => x[1]);
  return `<div class="ck-sec"><h2>1. Identificação</h2><small>confira os dados</small></div>
  ${hoje.length ? `<div class="ck-card alt-hoje"><h3>O que temos no cadastro</h3><dl>${hoje.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></div>` : ''}
  <div class="ck-card"><h3>Tipo de empresa <i class="alt-ob">*</i></h3>
    <div class="ck-esc">${TIPOS.map(([v, n]) => `<label><input type="radio" name="alt_tipo" value="${v}" data-alt-tipo-emp${P.tipo_empresa === v ? ' checked' : ''}><span>${n}</span></label>`).join('')}</div>
    <small class="alt-dica" style="display:block;margin-top:8px">Na dúvida, escolha "Outro" e a Coleve confere.</small></div>
  <div class="ck-card"><h3>Sobre a empresa e você</h3><div class="ck-campos ck-campos--2">${campos('ID').map(f => campoHTML(f)).join('')}</div></div>
  ${navHTML()}`;
}

// ---------- passo 2: o que alterar ----------
function passo2() {
  const avisos = [];
  for (const k of P.itens) {
    const it = item(k); if (!it || estado(it) !== 'ok') continue;
    const t = it.avisos?.[tipo()] || it.avisos?.['*'];
    if (t) avisos.push(`<p class="alt-msg"><b>${k})</b> ${esc(t)}</p>`);
  }
  const cards = C.catalogo.itens.filter(i => i.tela === 'cartao' && estado(i) !== 'oculto').map(i => {
    const st = estado(i), on = st === 'ok' && P.itens.includes(i.codigo) || (i.codigo === 'F' && validos().includes('F'));
    const sub = st === 'migrar' ? 'Precisa mudar o tipo de empresa antes' : i.fiscal ? `${esc(i.resumo)} · <em>vai para o Fiscal</em>` : esc(i.resumo);
    return `<button type="button" class="alt-card${on ? ' is-on' : ''}${st === 'migrar' ? ' is-trava' : ''}" data-alt-card="${i.codigo}" aria-pressed="${on}">
      <span class="alt-card__l">${i.codigo}</span><span><b>${esc(i.nome)}</b><small>${sub}</small></span><span class="alt-card__x"></span></button>`;
  }).join('');
  return `<div class="ck-sec"><h2>2. O que você quer alterar?</h2><small>marque quantos quiser</small></div>
  <div class="ck-card"><p class="ck-nota" style="margin:0 0 12px">Só vão aparecer as perguntas e os documentos do que você marcar.</p>
    <div id="alt-migra"></div>${avisos.join('')}<div class="alt-cards">${cards}</div></div>
  ${navHTML(validos().length ? '' : 'Marque pelo menos um item')}`;
}

// ---------- passo 3: perguntas e documentos ----------
function passo3() {
  const vistos = new Set();
  let h = `<div class="ck-sec"><h2>3. Perguntas e documentos</h2><small>só do que você marcou</small></div>`;
  for (const k of validos()) {
    const it = item(k);
    const fs = campos(k).filter(f => !f.por_socio);
    const comuns = fs.filter(f => { if (vistos.has(f.chave)) return false; vistos.add(f.chave); return true; });
    const repetidos = fs.filter(f => !comuns.includes(f) && cond(f, 0));
    let corpo = '';
    if (it.repete) {
      if (!P.socios_novos.length) P.socios_novos.push({});
      corpo += P.socios_novos.map((_, i) => `<div class="ck-socio"><div class="ck-socio__t"><b>Sócio novo ${i + 1}</b>${P.socios_novos.length > 1 ? `<button type="button" class="ck-btn ck-btn--leve" data-alt-tira-socio="${i}">Tirar</button>` : ''}</div>
        <div class="ck-campos ck-campos--2">${campos(k).filter(f => f.por_socio).map(f => campoHTML(f, i + 1)).join('')}</div></div>`).join('') +
        `<button type="button" class="ck-btn" data-alt-mais-socio>+ Adicionar outro sócio</button>`;
    }
    corpo += `<div class="ck-campos ck-campos--2"${it.repete ? ' style="margin-top:14px"' : ''}>${comuns.map(f => campoHTML(f)).join('')}</div>`;
    if (repetidos.length) corpo += `<p class="alt-dica" style="margin-top:10px">${repetidos.map(f => esc(f.rotulo)).join(', ')}: já respondido acima.</p>`;
    let extra = '';
    if (k === 'C' && C.atual.municipio && P.respostas.end_cidade && (norm(P.respostas.end_cidade) !== norm(C.atual.municipio) || (P.respostas.end_uf && norm(P.respostas.end_uf) !== norm(C.atual.uf))))
      extra = '<p class="alt-msg">Mudou de cidade ou de estado: pode haver nova inscrição municipal ou estadual e baixa da antiga. A Coleve cuida disso com você.</p>';
    if (k === 'G' && (['Falecimento', 'Exclusão'].includes(P.respostas.saida_motivo) || P.respostas.saida_concorda === 'Não'))
      extra = '<p class="alt-msg alt-msg--alerta">Este caso passa por uma análise especial: a equipe da Coleve fala com você antes de seguir.</p>';
    const av = it.avisos?.[tipo()] || it.avisos?.['*'];
    h += `<section class="ck-card alt-item"><h3><span class="alt-card__l">${k}</span>${esc(it.nome)}</h3>${av ? `<p class="alt-msg">${esc(av)}</p>` : ''}${corpo}${extra}</section>`;
  }
  const g = campos('GERAL');
  h += `<section class="ck-card alt-item alt-item--geral"><h3>Documentos gerais</h3><p class="ck-nota" style="margin:0 0 12px">Pedidos uma vez só.</p>
    <div class="ck-campos ck-campos--2">${g.map(f => campoHTML(f)).join('')}</div>
    <p class="ck-gov"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 018 0v3"/></svg><span>A Coleve nunca pede senha do gov.br, do certificado digital ou do banco. Nem aqui, nem por mensagem.</span></p></section>`;
  return h + navHTML();
}
const norm = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

// ---------- passo 4: hoje x vai ficar ----------
function textoValor(f, v) {
  if (v == null || v === '') return '';
  if (Array.isArray(v)) return v.filter(x => x.nome).map(x => `${x.nome}${x.percentual !== '' && x.percentual != null ? ' ' + x.percentual + '%' : ''}`).join(', ');
  if (typeof v === 'object') return [v.rua, v.numero, v.complemento, v.bairro, v.cidade, v.uf, v.cep].filter(Boolean).join(', ');
  if (f.tipo === 'data') return String(v).split('-').reverse().join('/');
  return String(v);
}
function linhasItem(k) {
  const out = [];
  for (const f of campos(k)) {
    if (f.tipo === 'arquivo') continue;
    const ns = f.por_socio ? P.socios_novos.map((_, i) => i + 1) : [0];
    for (const s of ns) {
      if (!cond(f, s)) continue;
      const t = textoValor(f, valor(f.chave, s)) || (ajuda(f.chave, s) ? 'Não sei, a Coleve ajuda' : '');
      if (t) out.push([f.rotulo + (s ? ` (sócio novo ${s})` : ''), t]);
    }
  }
  return out;
}
const HOJE = { A: 'razao_social', B: 'nome_fantasia', C: 'endereco', D: 'cnae', E: 'capital_social', L: 'porte', M: 'tipo', N: 'regime', K: 'contato' };
function passo4() {
  const a = C.atual || {};
  const pend = C.pendencias || [];
  const falta = pend.filter(x => x.tipo === 'falta'), aj = pend.filter(x => x.tipo === 'ajuda');
  let h = `<div class="ck-sec"><h2>4. Como está hoje x como vai ficar</h2><small>confira antes de enviar</small></div>`;
  if (falta.length) h += `<div class="ck-card alt-falta"><h3>Falta responder</h3><ul>${falta.map(x => `<li>${esc(x.rotulo)}${x.item && x.item.length === 1 ? ` <small>(item ${x.item})</small>` : ''}</li>`).join('')}</ul>
    <p class="ck-nota">Volte ao passo 3 para completar, ou marque "Não sei" que a Coleve ajuda.</p></div>`;
  for (const k of validos()) {
    const it = item(k);
    const hoje = HOJE[k] ? a[HOJE[k]] : ['F', 'G', 'H', 'J'].includes(k) ? (a.socios || []).map(x => x.nome + (x.percentual != null ? ' ' + x.percentual + '%' : '')).join(', ') : '';
    const vai = linhasItem(k);
    const docs = campos(k).filter(f => f.tipo === 'arquivo').flatMap(f => (f.por_socio ? P.socios_novos.map((_, i) => i + 1) : [0]).flatMap(s => arquivos(f.chave, s).map(x => f.rotulo + ': ' + x.nome)));
    h += `<section class="ck-card alt-res"><h3><span class="alt-card__l">${k}</span>${esc(it.nome)}</h3>
      <div class="alt-res__g"><div><p class="pv-sub">Hoje</p><p>${esc(hoje || (HOJE[k] || ['F', 'G', 'H', 'J'].includes(k) ? 'Não está no nosso cadastro' : 'Não se aplica'))}</p></div>
      <div><p class="pv-sub">Vai ficar</p>${vai.length ? `<dl>${vai.map(([r, t]) => `<div><dt>${esc(r)}</dt><dd>${esc(t)}</dd></div>`).join('')}</dl>` : '<p>Sem respostas ainda</p>'}</div></div>
      ${docs.length ? `<p class="pv-sub" style="margin-top:10px">Documentos</p><ul class="ck-arqs">${docs.map(d => `<li><span>${esc(d)}</span></li>`).join('')}</ul>` : ''}</section>`;
  }
  if (aj.length) h += `<div class="ck-card"><h3>A Coleve vai ajudar com</h3><ul class="alt-ul">${aj.map(x => `<li>${esc(x.rotulo)}</li>`).join('')}</ul></div>`;
  return h + navHTML(falta.length ? 'Complete o que falta' : '');
}

// ---------- passo 5: declaração ----------
function passo5() {
  const falta = (C.pendencias || []).filter(x => x.tipo === 'falta');
  const hoje = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
  return `<div class="ck-sec"><h2>5. Declaração e envio</h2></div>
  <div class="ck-card"><label class="ck-chk alt-decl"><input type="checkbox" id="alt-declaro"> <span>Declaro que as informações e os documentos enviados são verdadeiros. ${esc(P.respostas.id_nome || '')}, ${hoje}.</span></label>
    <p class="ck-nota" style="margin-top:10px">Nada é levado à Junta, à Receita ou à prefeitura sem a conferência da equipe da Coleve e a sua aprovação.</p>
    ${falta.length ? `<p class="ck-recusa">Ainda falta responder ${falta.length} ${falta.length === 1 ? 'item' : 'itens'}. Volte ao passo 4 para ver quais.</p>` : ''}
    <div class="ck-acoes"><button type="button" class="ck-btn" data-alt-ir="4">Voltar</button><button type="button" class="ck-btn ck-btn--pri" data-alt-enviar${falta.length ? ' disabled' : ''}>Enviar para a Coleve</button></div></div>`;
}

function navHTML(trava = '') {
  return `<div class="alt-nav">${passo > 1 ? `<button type="button" class="ck-btn" data-alt-ir="${passo - 1}">Voltar</button>` : '<span></span>'}
    <button type="button" class="ck-btn ck-btn--pri" data-alt-ir="${passo + 1}"${trava ? ` disabled title="${esc(trava)}"` : ''}>${trava ? esc(trava) : 'Continuar'}</button></div>`;
}

// ---------- depois do envio ----------
function desenhaEnviado() {
  const p = C.pedido;
  const st = p.status;
  const rec = Object.entries(p.recusados || {});
  const idx = STATUS.findIndex(s => s[0] === st);
  let h = `<div class="ck-card alt-env"><p class="pv-sub">Protocolo</p><h3 style="font-size:24px">${esc(p.protocolo)}</h3>
    <p class="ck-nota">Enviado em ${esc(new Date(p.enviado_em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }))}. A Coleve confere tudo e fala com você.</p>
    ${p.analise_especial ? '<p class="alt-msg alt-msg--alerta">Este pedido passa por uma análise especial. A equipe da Coleve fala com você antes de seguir.</p>' : ''}
    <ol class="alt-status">${STATUS.filter(s => s[0] !== 'falta_documento' || st === 'falta_documento').map(([k, n]) => {
      const i = STATUS.findIndex(s => s[0] === k);
      return `<li class="${k === st ? 'is-on' : i < idx && k !== 'falta_documento' ? 'is-feito' : ''}">${n}</li>`; }).join('')}</ol>
    <div class="ck-acoes"><button type="button" class="ck-btn" data-alt-imprimir>Baixar resumo em PDF</button></div></div>`;
  if (st === 'falta_documento') {
    h += `<div class="ck-sec"><h2>A Coleve pediu de novo</h2><small>só isto</small></div>`;
    for (const [k, motivo] of rec) {
      const [ch, sn] = k.split('#'); const s = +(sn || 0);
      const f = C.catalogo.campos.find(x => x.chave === ch); if (!f) continue;
      h += `<section class="ck-card alt-item"><p class="ck-recusa">${esc(motivo || 'Confira e mande de novo')}</p>
        <div class="ck-campos">${f.tipo === 'arquivo' ? anexoHTML(f, s) : campoHTML(f, s)}</div></section>`;
    }
    if (!rec.length) h += `<div class="ck-card"><p>Tudo o que a Coleve pediu já foi mandado de novo. Falta só reenviar.</p></div>`;
    h += `<div class="alt-nav"><span></span><button type="button" class="ck-btn ck-btn--pri" data-alt-reenviar>Salvar e reenviar</button></div>`;
  }
  h += `<div class="alt-imprimir">${resumoImprimir()}</div>`;
  $('corpo').innerHTML = h;
}
function resumoImprimir() {
  const a = C.atual || {};
  return `<h2>Alteração de empresa · ${esc(C.pedido.protocolo || '')}</h2><p>${esc(C.nome)} · ${esc(C.sub)}</p>
    <h3>Como está hoje</h3><p>${[['Razão social', a.razao_social], ['CNPJ', a.cnpj], ['Endereço', a.endereco], ['Regime', a.regime]].filter(x => x[1]).map(([k, v]) => `${k}: ${esc(v)}`).join('<br>')}</p>
    <h3>Como vai ficar</h3>${validos().map(k => `<h4>${k}) ${esc(item(k).nome)}</h4><p>${linhasItem(k).map(([r, t]) => `${esc(r)}: ${esc(t)}`).join('<br>')}</p>`).join('')}`;
}

// ---------- salvar ----------
function marcaSujo() { sujo = true; clearTimeout(salvarT); salvarT = setTimeout(() => salvar(), 1500); }
async function salvar(silencioso = true) {
  clearTimeout(salvarT);
  if (!sujo && silencioso) return true;
  const corpo = enviado() ? null : { tipo_empresa: P.tipo_empresa, itens: P.itens, respostas: P.respostas, socios_novos: P.socios_novos, ajuda: P.ajuda };
  if (!corpo) return true;
  const { data, error } = await banco.rpc('alteracao_salvar', { p_token: token, p_dados: corpo });
  if (error) { avisa(msg(error)); return false; }
  sujo = false;
  C = data;
  const el = $('alt-salva'); if (el) el.textContent = 'Salvo agora. Pode continuar depois pelo mesmo link.';
  return true;
}

async function ir(n) {
  if (n === passo) return;
  if (n > passo) {
    if (passo === 1 && !P.tipo_empresa) return avisa('Escolha o tipo de empresa.');
    const erros = [...document.querySelectorAll('[data-alt-erro]')].filter(e => e.textContent.trim());
    if (erros.length) { erros[0].closest('.ck-campo')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); return avisa(erros[0].textContent); }
    if (passo === 2 && !validos().length) return avisa('Marque pelo menos um item.');
  }
  sujo = true;
  if (!(await salvar(false))) return;
  passo = Math.min(Math.max(n, 1), 5);
  desenha();
}

// ---------- eventos ----------
function guarda(el) {
  const ch = el.dataset.altCh, s = +el.dataset.altS || 0, tp = el.dataset.altTipo;
  let v = el.type === 'radio' ? el.value : el.value.trim();
  if (tp === 'uf') v = v.toUpperCase();
  if (el.dataset.altEnd) {
    const alvo = s ? P.socios_novos[s - 1] : P.respostas;
    alvo[ch] = { ...(alvo[ch] || {}), [el.dataset.altEnd]: el.dataset.altEnd === 'uf' ? v.toUpperCase() : v };
  } else if (s) { P.socios_novos[s - 1] = { ...(P.socios_novos[s - 1] || {}), [ch]: v }; }
  else P.respostas[ch] = v;
  const f = C.catalogo.campos.find(x => x.chave === ch && (s ? x.por_socio : !x.por_socio));
  const err = document.querySelector(`[data-alt-erro="${chaveAj(ch, s)}"]`);
  if (err && f && !el.dataset.altEnd) err.textContent = formatoErro(f, v);
  marcaSujo();
}

document.addEventListener('input', e => {
  const q = e.target.closest('[data-alt-q]');
  if (q) {
    const ch = q.closest('[data-alt-quadro]').dataset.altQuadro;
    P.respostas[ch][+q.dataset.altQ][q.dataset.altQk] = q.value.trim();
    const soma = P.respostas[ch].reduce((a, x) => a + (parseFloat(String(x.percentual ?? '').replace(',', '.')) || 0), 0);
    const el = document.querySelector(`[data-alt-soma="${ch}"]`);
    if (el) { const ok = Math.abs(soma - 100) < 0.001; el.className = ok ? 'alt-soma-ok' : 'alt-soma-falta'; el.textContent = `Soma: ${soma.toLocaleString('pt-BR')}%${ok ? ' ✓' : ' (precisa dar 100%)'}`; }
    return marcaSujo();
  }
  const el = e.target.closest('[data-alt-ch]');
  if (el && el.type !== 'radio' && el.tagName !== 'SELECT') guarda(el);
});

document.addEventListener('change', async e => {
  const t = e.target;
  if (t.matches('[data-alt-tipo-emp]')) { P.tipo_empresa = t.value; P.itens = P.itens.filter(k => estado(item(k)) === 'ok'); marcaSujo(); return desenha(false); }
  if (t.matches('[data-alt-arq]')) return anexa(t);
  const el = t.closest('[data-alt-ch]');
  if (!el) return;
  if (el.type === 'radio' || el.tagName === 'SELECT') { guarda(el); const y = scrollY; desenha(false); scrollTo(0, y); return; }
  // CEP: preenche o endereço
  if ((el.dataset.altTipo === 'cep' || el.dataset.altEnd === 'cep') && dig(el.value).length === 8) {
    try {
      const r = await (await fetch(`https://viacep.com.br/ws/${dig(el.value)}/json/`)).json();
      if (!r.erro) {
        const s = +el.dataset.altS || 0;
        if (el.dataset.altEnd) { const alvo = s ? P.socios_novos[s - 1] : P.respostas; alvo[el.dataset.altCh] = { ...(alvo[el.dataset.altCh] || {}), rua: r.logradouro, bairro: r.bairro, cidade: r.localidade, uf: r.uf }; }
        else Object.assign(P.respostas, { end_rua: r.logradouro || P.respostas.end_rua, end_bairro: r.bairro || P.respostas.end_bairro, end_cidade: r.localidade, end_uf: r.uf });
        marcaSujo(); const y = scrollY; desenha(false); scrollTo(0, y);
      }
    } catch { /* sem internet pro CEP: a pessoa digita */ }
  }
});

document.addEventListener('click', async e => {
  const t = e.target.closest('button'); if (!t) return;
  const d = t.dataset;
  if (d.altIr) return ir(+d.altIr);
  if (d.altAjuda) {
    const k = d.altAjuda; P.ajuda = P.ajuda.includes(k) ? P.ajuda.filter(x => x !== k) : [...P.ajuda, k];
    marcaSujo(); const y = scrollY; desenha(false); scrollTo(0, y); return;
  }
  if (d.altCard) return clicaCard(d.altCard);
  if (d.altMarcaM != null) {
    if (!P.itens.includes('M')) P.itens.push('M');
    if (d.altMarcaM === 'F') P.respostas.tipo_socios = 'Sim';
    marcaSujo(); avisa('Item M marcado. Você responde no passo 3.'); return desenha(false);
  }
  if (d.altMaisSocio != null) { P.socios_novos.push({}); marcaSujo(); const y = scrollY; desenha(false); scrollTo(0, y); return; }
  if (d.altTiraSocio != null) {
    const i = +d.altTiraSocio;
    if (Object.keys(P.socios_novos[i] || {}).length && !confirm(`Tirar o sócio novo ${i + 1} e o que já foi escrito dele?`)) return;
    P.socios_novos.splice(i, 1); marcaSujo(); const y = scrollY; desenha(false); scrollTo(0, y); return;
  }
  if (d.altQmais) { P.respostas[d.altQmais].push({ nome: '', percentual: '' }); marcaSujo(); const y = scrollY; desenha(false); scrollTo(0, y); return; }
  if (d.altQtira != null) { const ch = t.closest('[data-alt-quadro]').dataset.altQuadro; P.respostas[ch].splice(+d.altQtira, 1); marcaSujo(); const y = scrollY; desenha(false); scrollTo(0, y); return; }
  if (d.altTira) {
    if (!confirm('Tirar este arquivo?')) return;
    const { data, error } = await banco.rpc('alteracao_arquivo_tirar', { p_token: token, p_arquivo: d.altTira });
    if (error) return avisa(msg(error));
    C = data; const y = scrollY; desenha(false); scrollTo(0, y); return;
  }
  if (d.altEnviar != null) {
    if (!$('alt-declaro').checked) return avisa('Marque a declaração para enviar.');
    t.classList.add('is-indo');
    if (!(await salvar(false))) { t.classList.remove('is-indo'); return; }
    const { data, error } = await banco.rpc('alteracao_enviar', { p_token: token, p_declaro: true });
    t.classList.remove('is-indo');
    if (error) return avisa(msg(error));
    C = data; sessionStorage.removeItem('alt-passo-' + C.sub);
    chama({ acao: 'resumo' }).catch(() => null);   // PDF "hoje x vai ficar" na pasta do Drive (não trava a tela)
    desenha(); avisa('Recebido! O seu protocolo é ' + C.pedido.protocolo + '.'); return;
  }
  if (d.altReenviar != null) {
    t.classList.add('is-indo');
    const corpo = { respostas: {}, socio_campos: {} };
    for (const k of Object.keys(C.pedido.recusados || {})) {
      const [ch, sn] = k.split('#');
      if (sn) corpo.socio_campos[k] = (P.socios_novos[+sn - 1] || {})[ch] ?? null;
      else if (P.respostas[ch] !== undefined && (C.catalogo.campos.find(x => x.chave === ch) || {}).tipo !== 'arquivo') corpo.respostas[ch] = P.respostas[ch];
    }
    let r = await banco.rpc('alteracao_salvar', { p_token: token, p_dados: corpo });
    if (!r.error) r = await banco.rpc('alteracao_enviar', { p_token: token, p_declaro: true });
    t.classList.remove('is-indo');
    if (r.error) return avisa(msg(r.error));
    C = r.data; desenha(); avisa('Reenviado. Obrigado!'); return;
  }
  if (d.altImprimir != null) return print();
});

function clicaCard(k) {
  const it = item(k);
  if (estado(it) === 'migrar') {
    const txt = k === 'F' ? (tipo() === 'mei' ? 'Para ter sócio, a empresa precisa deixar de ser MEI.' : 'Para ter sócio, o Empresário Individual precisa virar LTDA.')
      : 'Para ' + it.nome.toLowerCase() + ', a empresa precisa deixar de ser MEI.';
    $('alt-migra').innerHTML = `<div class="alt-msg alt-msg--alerta">${txt} Isso é feito pelo item M, Tipo de empresa.
      <div><button type="button" class="ck-btn ck-btn--pri" style="margin-top:8px;min-height:38px" data-alt-marca-m="${k}">Marcar o item M${k === 'F' ? ' com sócio' : ''}</button></div></div>`;
    return;
  }
  if (P.itens.includes(k)) {
    // desmarcar: se já tem resposta ou arquivo, confirma antes de apagar
    const outros = new Set(P.itens.filter(x => x !== k).flatMap(x => campos(x).map(f => f.chave)));
    const meus = C.catalogo.campos.filter(f => f.item === k && !outros.has(f.chave) && !f.cadastro);
    const temResp = meus.some(f => !f.por_socio && f.tipo !== 'arquivo' && P.respostas[f.chave] != null && P.respostas[f.chave] !== '' && !(Array.isArray(P.respostas[f.chave]) && !P.respostas[f.chave].length))
      || (k === 'F' && P.socios_novos.some(s => Object.keys(s).length)) || meus.some(f => f.tipo === 'arquivo' && (C.pedido.arquivos || []).some(a => a.chave === f.chave));
    if (temResp && !confirm(`Desmarcar "${it.nome}"? O que você já escreveu ou anexou neste item será apagado.`)) return;
    for (const f of meus) { delete P.respostas[f.chave]; P.ajuda = P.ajuda.filter(a => a.split('#')[0] !== f.chave); }
    if (k === 'F') P.socios_novos = [];
    if (k === 'M') delete P.respostas.tipo_socios;
    P.itens = P.itens.filter(x => x !== k);
    for (const a of (C.pedido.arquivos || []).filter(a => meus.some(f => f.chave === a.chave))) banco.rpc('alteracao_arquivo_tirar', { p_token: token, p_arquivo: a.id });
  } else {
    P.itens = [...P.itens, k];
  }
  marcaSujo(); const y = scrollY; desenha(false); scrollTo(0, y);
}

// ---------- anexo: direto do celular pro Drive da Coleve ----------
async function chama(corpo) {
  const r = await fetch(FUNCAO, { method: 'POST', headers: { apikey: ANON, Authorization: 'Bearer ' + ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ token, ...corpo }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.erro) throw new Error(d.erro ? d.erro.replace(/^./, c => c.toUpperCase()) : 'Não deu agora. Tente de novo.');
  return d;
}
async function anexa(inp) {
  const arqs = [...inp.files]; if (!arqs.length) return;
  if (arqs.some(a => a.size > LIMITE)) { inp.value = ''; return avisa('Cada arquivo pode ter até 20 MB.'); }
  if (arqs.some(a => !/^image\/|application\/pdf/.test(a.type) && !/\.(pdf|jpe?g|png|heic)$/i.test(a.name))) { inp.value = ''; return avisa('Mande foto, PDF, JPG ou PNG.'); }
  await salvar();   // o sócio novo precisa existir no banco antes do anexo dele
  const lab = inp.closest('label'), rot = lab.querySelector('span');
  const ch = inp.dataset.altArq, s = +inp.dataset.altS || 0, nomeCampo = inp.dataset.altRot || ch;
  lab.classList.add('is-indo');
  try {
    for (const [k, a] of arqs.entries()) {
      const pre = arqs.length > 1 ? `${k + 1}/${arqs.length} ` : '';
      rot.textContent = pre + 'Enviando…';
      const nome = `${nomeCampo.slice(0, 50)}${s ? ' sócio ' + s : ''} - ${a.name}`;
      const tipoA = a.type || 'application/octet-stream';
      const { envio } = await chama({ acao: 'enviar', item: ch, nome, tipo: tipoA, tamanho: a.size });
      const f = await new Promise((ok, falha) => {
        const x = new XMLHttpRequest(); x.open('PUT', envio);
        x.upload.onprogress = ev => ev.total && (rot.textContent = `${pre}Enviando ${Math.round(ev.loaded / ev.total * 100)}%`);
        x.onload = () => x.status < 300 ? ok(JSON.parse(x.responseText)) : falha(new Error('O envio parou no meio. Tente de novo.'));
        x.onerror = () => falha(new Error('Sem conexão. Tente de novo.'));
        x.send(a);
      });
      C = await chama({ acao: 'recebido', alt: true, campo: ch, socio: s, arquivo_id: f.id, nome: a.name });
    }
    const y = scrollY; desenha(false); scrollTo(0, y);
    avisa(arqs.length > 1 ? `${arqs.length} arquivos recebidos. Obrigado!` : 'Arquivo recebido. Obrigado!');
  } catch (err) {
    lab.classList.remove('is-indo'); rot.textContent = 'Tentar de novo'; inp.value = '';
    avisa(err.message || 'Não foi. Tente de novo.');
  }
}

window.addEventListener('beforeunload', () => { if (sujo) salvar(); });
