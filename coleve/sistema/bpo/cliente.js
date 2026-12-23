// Sistema Coleve · BPO financeiro na Área do cliente: só visualiza, e só quando a Coleve liga para aquele cliente (0128)
import { banco, quemSou } from '../conexao.js?v=2';
import { montarMoldura, empresaAtiva } from '../moldura.js?v=21';
import { esc, htmlVisao, htmlProvisao, mesNome } from './painel-bpo.js?v=1';
const eu = await quemSou().catch(() => null);
if (!eu?.pessoa?.ativo) { location.replace('../../entrar/'); await new Promise(() => {}); }
const P = eu.pessoa, $ = id => document.getElementById(id);
if (P.tipo === 'equipe') { location.replace('./'); await new Promise(() => {}); }
const { data: meus } = await banco.rpc('bpo_meus');
if (!meus?.length) { location.replace('../'); await new Promise(() => {}); }
$('nome').textContent = P.nome;
$('avatar').textContent = P.nome.split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase();
$('sair').onclick = async () => { await banco.auth.signOut(); location.replace('../../entrar/'); };
montarMoldura({});
$('cliente').innerHTML = meus.map(m => `<option value="${m.id}">${esc(m.nome)}</option>`).join('');
$('cliente').value = (meus.find(m => m.empresa_id && m.empresa_id === empresaAtiva()) || meus[0]).id;
$('cliente').hidden = meus.length < 2;
const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
$('mes').innerHTML = Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(+hoje.slice(0, 4), +hoje.slice(5, 7) - 1 - i, 1)).toISOString().slice(0, 10)).map(m => `<option value="${m}">${mesNome(m)}</option>`).join('');
let vez = 0;
async function desenha() {
  const n = ++vez, { data, error } = await banco.rpc('bpo_painel', { p_cliente: $('cliente').value, p_mes: $('mes').value });
  if (n !== vez) return;
  $('sub').textContent = data ? data.cliente.nome + ' · organizado pela Coleve' : '';
  $('vista').innerHTML = error || !data ? '<p class="pn-vazio">Não deu para abrir agora. Atualize a página ou fale com a Coleve.</p>'
    : htmlVisao(data) + `<div class="pn-grade" style="margin-top:12px">${htmlProvisao(data, 'mes')}</div>`;
}
$('cliente').onchange = $('mes').onchange = desenha;
await desenha();
document.body.classList.remove('carregando');
