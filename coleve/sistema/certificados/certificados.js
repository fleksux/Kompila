// Certificados digitais (0129, Manu 26/12/2026): só leitura. Dados = cópia da planilha da Coleve; situação e dias calculados em regras.js.
import { banco, quemSou } from '../conexao.js?v=2';
import { montarMoldura } from '../moldura.js?v=23';
import { situacao, dias } from './regras.js?v=1';
const eu = await quemSou().catch(() => null);
if (!eu?.pessoa?.ativo || eu.pessoa.tipo !== 'equipe') { location.replace('../../entrar/'); throw 0; }
const P = eu.pessoa;
if (P.area === 'marketing' && !['admin', 'gestor'].includes(P.papel)) { location.replace('../'); throw 0; }
const $ = id => document.getElementById(id), esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
$('nome').textContent = P.nome;
$('avatar').textContent = (P.nome || '?').split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase();
$('papel').textContent = P.papel === 'admin' ? 'Acesso total' : 'Equipe';
$('sair').onclick = async () => { await banco.auth.signOut(); location.replace('../../entrar/'); };
montarMoldura({ equipe: P });
const HOJE = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const [emps, certs] = await Promise.all([
  banco.from('empresa').select('id,razao_social,nome_fantasia,cnpj').eq('ativo', true).eq('teste', false),
  banco.from('certificado_controle').select('*')]);
const falhou = emps.error || certs.error;
const por = Object.fromEntries((certs.data || []).map(c => [c.empresa_id, c]));
const LISTA = falhou ? [] : emps.data.map(e => {
  const c = por[e.id];
  return { id: e.id, nome: e.nome_fantasia || e.razao_social, cnpj: e.cnpj || '', precisa: c?.precisa ?? true, arquivo: c?.arquivo ?? 'nao', vencimento: c?.vencimento ?? null,
    obs: c ? c.observacao : 'Cliente ativo que não está na planilha.', propria: (e.cnpj || '').replace(/\D/g, '') === '53075440000174' };
});
const ultima = (certs.data || []).map(c => c.importado_em).sort().at(-1);
if (ultima) $('fonte').textContent = 'Dados da planilha da Coleve, copiados em ' + new Date(ultima).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) + '.';
const NOMES = { vencido: 'Vencido', vence: 'Vence em breve', confirmar: 'Confirmar validade', sem: 'Sem certificado', valido: 'Válido', dispensado: 'Não precisa' };
const ORDEM = Object.keys(NOMES), br = s => s.split('-').reverse().join('/');
const linhas = LISTA.map(c => ({ ...c, st: situacao(c, HOJE), n: c.vencimento ? dias(c.vencimento, HOJE) : null }))
  .sort((a, b) => ORDEM.indexOf(a.st) - ORDEM.indexOf(b.st) || (a.n ?? 1e9) - (b.n ?? 1e9) || a.nome.localeCompare(b.nome));
let filtro = '';
const grande = c => c.n === null ? 'Sem data' : c.n === 0 ? 'Vence hoje' : `${c.n < 0 ? 'Há ' : ''}${Math.abs(c.n)} ${Math.abs(c.n) === 1 ? 'dia' : 'dias'}`;
const linha = c => c.n === null ? (c.st === 'sem' ? 'Falta emitir ou receber' : c.st === 'confirmar' ? 'Falta anotar o vencimento' : 'Precisa de um novo') : c.n < 0 ? `Venceu em ${br(c.vencimento)}` : `Vence em ${br(c.vencimento)}`;
// certificado válido com observação = tem algo a conferir: isso fica à vista, o texto abre no botão
const alerta = c => c.vencimento && c.arquivo === 'nao' ? 'Falta o arquivo' : c.st === 'valido' && c.obs && !c.propria ? 'Conferir' : '';
const cartao = c => `<li class="ct-card"><b class="ct-nome">${esc(c.nome)}</b>
  <strong${c.n === null ? ' class="sem-data"' : ''}>${grande(c)}</strong><p>${linha(c)}</p>
  ${c.propria ? '<span class="ct-nota">Nosso certificado</span>' : alerta(c) ? `<span class="ct-nota ct-alerta">${alerta(c)}</span>` : ''}
  ${c.obs ? `<button type="button" class="ct-ver" aria-expanded="false" aria-controls="o-${c.id}" aria-label="Observação de ${esc(c.nome)}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4h12v9H9l-3.5 3v-3H4z"/></svg></button>` : ''}
  ${c.obs ? `<div class="ct-obs" id="o-${c.id}" hidden><p>${esc(c.obs)}</p><small>CNPJ ${esc(c.cnpj)}</small><button type="button" class="ct-fecha" aria-label="Fechar observação"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15"/></svg></button></div>` : ''}</li>`;
function abre(card, sim, foco) {
  document.querySelectorAll('.ct-obs:not([hidden])').forEach(o => { o.hidden = true; o.closest('li').querySelector('.ct-ver').setAttribute('aria-expanded', 'false'); delete o.closest('li').dataset.fixo; });
  if (sim) { card.querySelector('.ct-obs').hidden = false; card.querySelector('.ct-ver').setAttribute('aria-expanded', 'true'); }
  if (foco) card.querySelector(sim ? '.ct-fecha' : '.ct-ver').focus();
}
function pinta() {
  const q = $('busca').value.trim().toLowerCase();
  const ve = linhas.filter(c => (!filtro || c.st === filtro) && (!q || (c.nome + ' ' + c.cnpj + ' ' + c.cnpj.replace(/\D/g, '')).toLowerCase().includes(q)));
  $('filtros').innerHTML = [['', 'Todos'], ...Object.entries(NOMES).filter(([k]) => k !== 'dispensado' || linhas.some(c => c.st === k))].map(([k, t]) =>
    `<button type="button" data-f="${k}" data-s="${k}" aria-pressed="${filtro === k}"><b>${k ? linhas.filter(c => c.st === k).length : linhas.length}</b><span>${t}</span></button>`).join('');
  $('lista').innerHTML = ORDEM.filter(k => ve.some(c => c.st === k)).map(k => {
    const g = ve.filter(c => c.st === k);
    return `<section class="ct-grupo" data-s="${k}"><h2>${NOMES[k]} <span>${g.length}</span></h2><ul>${g.map(cartao).join('')}</ul></section>`;
  }).join('');
  $('vazio').textContent = falhou ? 'Não deu para carregar os certificados. Atualize a página.' : 'Nenhum cliente nesta busca.';
  $('vazio').hidden = ve.length > 0;
}
$('filtros').addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (!b) return; filtro = b.dataset.f; pinta(); document.querySelector(`[data-f="${filtro}"]`).focus(); });
$('busca').addEventListener('input', pinta);
// mouse: passar em cima mostra, sair esconde. Clique, toque ou teclado: fica aberto até fechar.
const L = $('lista');
L.addEventListener('click', e => { const card = e.target.closest('.ct-card'); if (e.target.closest('.ct-ver')) { abre(card, true, true); card.dataset.fixo = 1; } else if (e.target.closest('.ct-fecha')) abre(card, false, true); });
L.addEventListener('pointerover', e => { const b = e.target.closest('.ct-ver'); if (b && e.pointerType === 'mouse' && !L.querySelector('[data-fixo]')) abre(b.closest('.ct-card'), true); });
L.addEventListener('pointerout', e => { const card = e.target.closest('.ct-card'); if (card && e.pointerType === 'mouse' && !card.dataset.fixo && !card.contains(e.relatedTarget) && card.querySelector('.ct-obs:not([hidden])')) abre(card, false); });
addEventListener('keydown', e => { const o = document.querySelector('.ct-obs:not([hidden])'); if (e.key === 'Escape' && o) abre(o.closest('.ct-card'), false, true); });
pinta(); document.body.classList.remove('carregando');
