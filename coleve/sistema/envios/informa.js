// Coleve Informa (Manu 28/12/2026): mensagem na arte oficial, clientes escolhidos e envio pelo WhatsApp da Coleve.
// O desenho segue o editor oficial que ele aprovou em 26/12 (posições, tamanhos e cores iguais).
import { banco, quemSou } from '../conexao.js?v=2';
const eu = await quemSou().catch(() => null);
if (!eu?.pessoa?.ativo || eu.pessoa.tipo !== 'equipe') { location.replace('../../entrar/'); throw 0; }
const P = eu.pessoa;
if (!['admin', 'gestor'].includes(P.papel) && P.area === 'marketing') { location.replace('../'); throw 0; }
const $ = id => document.getElementById(id);
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const sem = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const avisa = t => { $('aviso').textContent = t; setTimeout(() => { if ($('aviso').textContent === t) $('aviso').textContent = ''; }, 5000); };
$('nome').textContent = P.nome; $('avatar').textContent = P.nome.split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase(); $('papel').textContent = 'Equipe';
$('sair').onclick = async () => { await banco.auth.signOut(); location.replace('../../entrar/'); };

const FIM = '\n\nEquipe Coleve';
const MODELOS = {
  // cartão pronto em PDF (Manu 30/12/2026): vai o arquivo dele, sem mexer; a tela mostra a capa
  feliz: { nome: 'Feliz 2027', pdf: 'feliz_2027.pdf', capa: 'feliz_2027.jpg', msg: 'Feliz 2027', txt: 'Olá, {nome}! Tudo bem?\n\nO balanço de 2026 fechou no azul, e boa parte desse resultado tem o seu nome. Obrigado pela parceria e pela confiança.\n\nFeliz 2027! Seguimos juntos.' + FIM },
  recesso: { nome: 'Recesso', msg: 'A Coleve estará em recesso de 30/12 a 04/01.', txt: 'Olá, {nome}! Tudo bem?\n\nPassando para avisar que a Coleve estará em recesso de 30/12 a 04/01.\n\nSe precisar de algo antes disso, é só responder esta mensagem.\n\nBoas festas e um ótimo começo de ano!' + FIM },
  sistema: { nome: 'Sistema fora do ar', msg: 'O sistema Coleve passará por uma manutenção e pode ficar fora do ar por algumas horas.', txt: 'Olá, {nome}! Tudo bem?\n\nO sistema Coleve passará por uma manutenção e pode ficar fora do ar por algumas horas. Avisamos assim que voltar.' + FIM },
  livre: { nome: 'Comunicado livre', msg: '', txt: 'Olá, {nome}! Tudo bem?\n\n' + FIM.trim() }
};
let modelo = 'feliz', mexeu = false;
$('mods').innerHTML = Object.entries(MODELOS).map(([k, m]) => `<button type="button" data-m="${k}">${m.nome}</button>`).join('');
function usa(k) {
  modelo = k; mexeu = false; $('msg').value = MODELOS[k].msg; $('txt').value = MODELOS[k].txt; $('cta').value = $('link').value = '';
  $('mods').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === k));
  const p = MODELOS[k].pdf; document.querySelectorAll('[data-arte]').forEach(x => { x.hidden = !!p; }); $('pdf').hidden = !p; if (p) $('pdf-ver').href = p;
  desenha(); conta();
}
$('mods').onclick = e => { const b = e.target.closest('[data-m]'); if (b && (!mexeu || confirm('Trocar o modelo apaga o que você escreveu. Trocar?'))) usa(b.dataset.m); };

// ===== arte =====
const W = 1672, H = 941, CX = 1159, AZUL = '#1A71FF', GRAFITE = '#282828', ctx = $('art').getContext('2d'), base = new Image(), capa = new Image();
let pronta = false;
const F = (peso, t) => `${peso} ${t}px GabaritoArte`;
function quebra(str, t, larg) {
  ctx.font = F(400, t); const ls = [];
  for (const par of str.trim().split(/\n+/)) {
    let l = '';
    for (const p of par.split(/\s+/).filter(Boolean)) { const n = l ? l + ' ' + p : p; if (l && ctx.measureText(n).width > larg) { ls.push(l); l = p; } else l = n; }
    if (l) ls.push(l);
  }
  return ls;
}
function linha(s, y, t, peso, cor) {
  ctx.font = F(peso, t); while (ctx.measureText(s).width > 800 && t > 13) ctx.font = F(peso, --t);
  ctx.fillStyle = cor; ctx.fillText(s, CX, y); return { l: ctx.measureText(s).width, t };
}
function desenha() {
  if (!pronta) return;
  if (MODELOS[modelo].pdf) { ctx.drawImage(capa, 0, 0, W, H); $('art').setAttribute('aria-label', 'Capa do cartão ' + MODELOS[modelo].nome); return; }
  ctx.drawImage(base, 0, 0, W, H); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const m = $('msg').value.trim(), cta = $('cta').value.trim(), link = $('link').value.trim(), acao = !!(cta || link);
  if (m) {
    let t = 57, ls = quebra(m, t, 800); const alt = acao ? 300 : 354;
    while (ls.length * t * 1.23 > alt && t > 18) ls = quebra(m, --t, 800);
    ls.forEach((s, i) => linha(s, (acao ? 490 : 535) + (i - (ls.length - 1) / 2) * t * 1.23, t, 400, GRAFITE));
  }
  if (cta) linha(cta, link ? 704 : 753, 38, 400, GRAFITE);
  if (link) { const r = linha(link, 753, 36, 500, AZUL), y = 753 + r.t * .61; ctx.strokeStyle = AZUL; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(CX - r.l / 2, y); ctx.lineTo(CX + r.l / 2, y); ctx.stroke(); }
  $('art').setAttribute('aria-label', 'Prévia da arte. Coleve Informa. ' + [m, cta, link].filter(Boolean).join('. '));
}
const arquivo = async () => { const r = await fetch(MODELOS[modelo].pdf); if (!r.ok) throw new Error('o cartão não carregou. Tente de novo.'); const b = await r.blob(); if (await b.slice(0, 5).text() !== '%PDF-') throw new Error('o cartão não carregou. Tente de novo.'); return new Blob([b], { type: 'application/pdf' }); };
const foto = () => new Promise((ok, no) => $('art').toBlob(b => b ? ok(b) : no(new Error('não deu para gerar a arte')), 'image/jpeg', .93));
['msg', 'cta', 'link', 'txt'].forEach(k => { $(k).oninput = () => { mexeu = true; desenha(); conta(); }; });
$('baixar').onclick = async () => { const u = URL.createObjectURL(await foto()), a = document.createElement('a'); a.href = u; a.download = 'Coleve_Informa.jpg'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 2000); };

// ===== clientes =====
let emps = []; const marc = new Set();
const fone = t => { const d = String(t || '').replace(/\D/g, ''); return d.length === 10 || d.length === 11 ? '55' + d : d; };
const temZap = e => [12, 13].includes(fone(e.telefone).length);
function visiveis() { const q = sem($('busca').value.trim()), d = q.replace(/\D/g, ''); return emps.filter(e => !q || sem(e.empresa).includes(q) || (d.length > 2 && String(e.cnpj || '').replace(/\D/g, '').includes(d))); }
function lista() {
  $('emps').innerHTML = visiveis().map(e => `<li class="${temZap(e) ? '' : 'is-sem'}"><label><input type="checkbox" value="${e.empresa_id}"${marc.has(e.empresa_id) ? ' checked' : ''}${temZap(e) ? '' : ' disabled'}><span><b>${esc(e.empresa)}</b><small>${temZap(e) ? esc([e.nome, e.telefone].filter(Boolean).join(' · ')) : 'sem WhatsApp na ficha'}</small></span></label></li>`).join('') || '<li>Nenhum cliente encontrado.</li>';
  conta();
}
const escolhidos = () => emps.filter(e => marc.has(e.empresa_id));
const numeros = () => new Set(escolhidos().map(e => fone(e.telefone))).size;
function conta() {
  const n = numeros(), falta = !$('msg').value.trim() || !$('txt').value.trim();
  $('enviar').disabled = !n || falta || !pronta;
  $('enviar').textContent = falta ? 'Escreva a mensagem' : n ? `Conferir e enviar para ${n} WhatsApp${n > 1 ? 's' : ''}` : 'Marque os clientes';
  const v = visiveis().filter(temZap); $('todos').textContent = v.length && v.every(e => marc.has(e.empresa_id)) ? 'Desmarcar todos' : 'Marcar todos';
}
$('emps').onchange = e => { e.target.checked ? marc.add(e.target.value) : marc.delete(e.target.value); conta(); };
$('todos').onclick = () => { const v = visiveis().filter(temZap), tudo = v.every(e => marc.has(e.empresa_id)); v.forEach(e => tudo ? marc.delete(e.empresa_id) : marc.add(e.empresa_id)); lista(); };
$('busca').oninput = lista;

// ===== envio: confere tudo antes; o mesmo lote não sai duas vezes =====
let lote = null, blob = null, url = null, caminho = null, pdf = false;
$('enviar').onclick = async () => {
  desenha();
  let img; pdf = !!MODELOS[modelo].pdf;
  try { img = await foto(); blob = pdf ? await arquivo() : img; } catch (e) { return avisa(e.message); }
  if (url) URL.revokeObjectURL(url);
  url = URL.createObjectURL(img); $('d-pdf').hidden = !pdf; lote = crypto.randomUUID(); caminho = null;
  const es = escolhidos(), n = numeros(), primeiro = String(es[0].nome || '').trim().split(' ')[0] || '';
  $('d-t').textContent = `Enviar para ${n} WhatsApp${n > 1 ? 's' : ''}?`; $('d-img').src = url;
  $('d-txt').textContent = primeiro ? $('txt').value.trim().replaceAll('{nome}', primeiro) : $('txt').value.trim().replace(/,?\s*\{nome\}/g, '');
  $('d-para').textContent = es.map(e => e.empresa).join(', ') + (es.length > n ? '. Quem tem mais de uma empresa no mesmo número recebe uma vez só.' : '');
  $('d-erro').hidden = true; $('d-sim').disabled = false; $('dlg').showModal();
};
$('d-nao').onclick = () => $('dlg').close();
$('d-sim').onclick = async () => {
  $('d-sim').disabled = true;
  const falha = m => { $('d-erro').textContent = 'Não foi: ' + m; $('d-erro').hidden = false; $('d-sim').disabled = false; };
  try {
    if (!caminho) {
      const c = `informa/${crypto.randomUUID()}.${pdf ? 'pdf' : 'jpg'}`;
      const { error } = await banco.storage.from('onboarding').upload(c, blob, { contentType: pdf ? 'application/pdf' : 'image/jpeg' });
      if (error) return falha('a arte não subiu. Tente de novo.');
      caminho = c;
    }
    const { data, error } = await banco.rpc('informa_enviar', { p_lote: lote, p_empresas: [...marc], p_arte: caminho, p_titulo: $('msg').value.trim(), p_texto: $('txt').value.trim() });
    if (error) return falha(error.message || 'tente de novo');
    $('dlg').close(); marc.clear(); lista(); avisa(`Na fila do WhatsApp da Coleve: ${data.enviados}. Sai em instantes.`); historico(); setTimeout(historico, 30000);
  } catch { falha('a conexão caiu. Atualize a página e veja em Comunicados enviados antes de repetir.'); }
};
async function historico() {
  const { data, error } = await banco.rpc('informa_historico');
  $('hist').innerHTML = error ? '<li>Não deu para carregar.</li>' : (data || []).map(x => `<li><b>${esc(x.titulo)}</b><small>${new Date(x.em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })} · ${esc((x.quem || '').split(' ')[0])} · ${x.sairam} de ${x.total} enviados${x.falhas ? ` · não foi para ${esc(x.nao_foi)}` : ''}</small></li>`).join('') || '<li><small>Nenhum ainda.</small></li>';
}

usa('feliz');
const [{ data, error }] = await Promise.all([banco.rpc('informa_destinos'), historico()]);
emps = data || []; lista(); if (error) avisa('Não deu para carregar os clientes. Atualize a página.');
document.body.classList.remove('carregando');
base.onerror = () => avisa('A arte não carregou. Atualize a página.');
base.onload = async () => { capa.src = MODELOS.feliz.capa; await capa.decode().catch(() => avisa('A capa do cartão não carregou. Atualize a página.')); await Promise.all([400, 500].map(p => document.fonts.load(`${p} 57px GabaritoArte`))); pronta = true; desenha(); conta(); };
base.src = 'informa_base.png?v=1';
