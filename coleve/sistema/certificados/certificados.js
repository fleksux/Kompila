// Certificados digitais (0129, Manu 26/12/2026): só leitura. Dados = cópia da planilha da Coleve; situação e dias calculados em regras.js.
import { banco, quemSou } from '../conexao.js?v=2';
import { montarMoldura } from '../moldura.js?v=22';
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
  return { nome: e.nome_fantasia || e.razao_social, cnpj: e.cnpj || '', precisa: c?.precisa ?? true, arquivo: c?.arquivo ?? 'nao', vencimento: c?.vencimento ?? null,
    obs: c ? c.observacao : 'Cliente ativo que não está na planilha.', propria: (e.cnpj || '').replace(/\D/g, '') === '53075440000174' };
});
const ultima = (certs.data || []).map(c => c.importado_em).sort().at(-1);
if (ultima) $('fonte').textContent = 'Dados da planilha da Coleve, copiados em ' + new Date(ultima).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) + '.';
const NOMES = { vencido: 'Vencido', vence: 'Vence em breve', confirmar: 'Confirmar validade', sem: 'Sem certificado', valido: 'Válido', dispensado: 'Não precisa' };
const ORDEM = Object.keys(NOMES), br = s => s.split('-').reverse().join('/');
const linhas = LISTA.map(c => ({ ...c, st: situacao(c, HOJE), n: c.vencimento ? dias(c.vencimento, HOJE) : null }))
  .sort((a, b) => ORDEM.indexOf(a.st) - ORDEM.indexOf(b.st) || (a.n ?? 1e9) - (b.n ?? 1e9) || a.nome.localeCompare(b.nome));
let filtro = '';
const prazo = n => n === null ? '' : n < 0 ? `há ${-n} ${n === -1 ? 'dia' : 'dias'}` : n === 0 ? 'hoje' : `em ${n} ${n === 1 ? 'dia' : 'dias'}`;
function pinta() {
  const q = $('busca').value.trim().toLowerCase();
  const ve = linhas.filter(c => (!filtro || c.st === filtro) && (!q || (c.nome + ' ' + c.cnpj + ' ' + c.cnpj.replace(/\D/g, '')).toLowerCase().includes(q)));
  $('filtros').innerHTML = [['', 'Todos'], ...Object.entries(NOMES).filter(([k]) => k !== 'dispensado' || linhas.some(c => c.st === k))].map(([k, t]) =>
    `<button type="button" data-f="${k}" data-s="${k}" aria-pressed="${filtro === k}"><b>${k ? linhas.filter(c => c.st === k).length : linhas.length}</b><span>${t}</span></button>`).join('');
  $('lista').innerHTML = ve.map(c => `<tr><td class="c-nome"><b>${esc(c.nome)}</b>${c.propria ? '<span class="ui-selo">Nosso certificado</span>' : ''}<small>${esc(c.cnpj)}</small></td>
    <td><span class="ct-st" data-s="${c.st}">${NOMES[c.st]}</span>${c.vencimento && c.arquivo === 'nao' ? '<small>Falta o arquivo</small>' : ''}</td>
    <td class="c-data">${c.vencimento ? `${br(c.vencimento)}<small>${prazo(c.n)}</small>` : '<span class="ct-nada">Sem data</span>'}</td><td class="c-obs">${esc(c.obs)}</td></tr>`).join('');
  $('vazio').textContent = falhou ? 'Não deu para carregar os certificados. Atualize a página.' : 'Nenhum cliente nesta busca.';
  $('vazio').hidden = ve.length > 0;
}
$('filtros').addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (!b) return; filtro = b.dataset.f; pinta(); document.querySelector(`[data-f="${filtro}"]`).focus(); });
$('busca').addEventListener('input', pinta);
pinta(); document.body.classList.remove('carregando');
