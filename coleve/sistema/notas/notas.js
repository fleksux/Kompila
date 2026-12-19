// Sistema Coleve · Notas baixadas (Manu 19/12/2026): o Claude dele baixa as notas da Qive para o Drive e avisa aqui a contagem.
// Os arquivos ficam só no Drive. Quem grava é a função notas_aviso, com a chave gerada nesta tela (0110).
import { banco, quemSou } from '../conexao.js?v=2';

const eu = await quemSou().catch(() => null);
if (!eu?.pessoa?.ativo || eu.pessoa.tipo !== 'equipe') { location.replace('../../entrar/'); throw 0; }
const P = eu.pessoa, chefe = ['admin', 'gestor'].includes(P.papel);
if (P.area === 'marketing' && !chefe) { location.replace('../'); throw 0; }

const FUNCAO = 'https://hnuxwonsaijfxeqojlie.supabase.co/functions/v1/notas_aviso';
const $ = id => document.getElementById(id);
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const quando = d => new Date(d).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const TIPO = { venda: 'de venda', compra: 'de compra', servico_prestado: 'de serviço prestado', servico_tomado: 'de serviço tomado', outra: 'de outro tipo' };
let avisoT; const avisa = t => { $('aviso').textContent = t; clearTimeout(avisoT); avisoT = setTimeout(() => { $('aviso').textContent = ''; }, 6000); };

$('nome').textContent = P.nome;
$('avatar').textContent = (P.nome || '?').split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase();
$('papel').textContent = P.papel === 'admin' ? 'Acesso total' : 'Equipe';
$('sair').onclick = async () => { await banco.auth.signOut(); location.replace('../../entrar/'); };
document.querySelectorAll('[data-fecha]').forEach(b => { b.onclick = () => b.closest('dialog').close(); });

let sit = { tem: false };
async function situacao() {
  const { data } = await banco.rpc('notas_aviso_situacao');
  sit = data || { tem: false };
  $('guia').textContent = 'Quando o Claude termina de baixar as notas para o Drive, a contagem aparece aqui. '
    + (!sit.tem ? (chefe ? 'Ele ainda não está ligado.' : 'O aviso ainda não está ligado.') : sit.ultimo_uso ? `Último contato dele: ${quando(sit.ultimo_uso)}.` : 'A chave foi criada, mas ele ainda não fez contato.');
  $('ligar').hidden = !chefe;
  $('ligar').textContent = sit.tem ? 'Trocar a chave' : 'Ligar o Claude';
}

async function carrega() {
  const { data, error } = await banco.from('notas_lote').select('id,origem,total,criado_em,notas_baixadas(empresa_id,empresa_nome,cnpj,tipo,quantidade,competencia,pasta_url)').order('criado_em', { ascending: false }).limit(60);
  if (error) { $('lista').innerHTML = '<p class="gu-vazio">Não deu para carregar. Atualize a página.</p>'; return; }
  if (!data.length) { $('lista').innerHTML = '<p class="gu-vazio">Nenhum aviso de notas até agora.</p>'; return; }
  $('lista').innerHTML = data.map(l => {
    const m = new Map();
    for (const n of l.notas_baixadas) { const k = n.cnpj || n.empresa_nome; if (!m.has(k)) m.set(k, []); m.get(k).push(n); }
    return `<article class="nb-lote"><header><b>${l.total === 1 ? '1 nota' : l.total + ' notas'}</b><span>${esc(l.origem)}, ${quando(l.criado_em)}</span></header>`
      + [...m.values()].map(g => {
        const meses = [...new Set(g.map(n => n.competencia).filter(Boolean))].sort().map(c => c.slice(5, 7) + '/' + c.slice(0, 4));
        const url = g.find(n => /^https:\/\/drive\.google\.com\//.test(n.pasta_url || ''))?.pasta_url;
        return `<div class="nb-emp"><div>${esc(g[0].empresa_nome)}${g[0].empresa_id ? '' : '<small>Não achei no cadastro de clientes</small>'}${meses.length ? `<small>Mês ${meses.join(', ')}</small>` : ''}</div>`
          + `<div class="nb-tipos">${g.map(n => `${n.quantidade} ${TIPO[n.tipo]}`).join(', ')}${url ? ` <a href="${esc(url)}" target="_blank" rel="noopener noreferrer">Abrir pasta</a>` : ''}</div></div>`;
      }).join('') + '</article>';
  }).join('');
}

const instrucoes = k => `Sempre que terminar de baixar notas fiscais da Qive para o Google Drive, avise o sistema da Coleve com uma chamada só, no fim do download. Mande apenas a contagem, nunca o arquivo, o XML ou a chave de acesso da nota.

POST ${FUNCAO}
Authorization: Bearer ${k}
Content-Type: application/json

{
  "lote": "2026-12-19T14:02",
  "origem": "Qive",
  "notas": [
    { "empresa": "Nome da empresa", "cnpj": "00.000.000/0000-00", "tipo": "venda", "quantidade": 12, "competencia": "2026-12", "pasta_url": "https://drive.google.com/drive/folders/..." }
  ]
}

Regras:
1. Uma linha para cada empresa, tipo e mês. O cnpj é o do nosso cliente.
2. tipo é um destes: venda (NF-e emitida pelo cliente), compra (NF-e recebida), servico_prestado (NFS-e emitida), servico_tomado (NFS-e recebida), outra.
3. Conte só as notas novas deste download.
4. lote é único para cada download. Se a chamada falhar, repita com o mesmo lote, que o sistema não conta duas vezes.
5. competencia e pasta_url são opcionais.
6. Se não baixou nenhuma nota nova, não chame.
7. Resposta certa: {"ok": true}. Se vier "erro", o texto diz o que corrigir.

Para testar sem registrar nada, mande {"teste": true}.
Se a sua rede bloquear o endereço, peça para liberar hnuxwonsaijfxeqojlie.supabase.co nas configurações de rede do Claude.
Guarde a chave em lugar seguro e não mostre em relatórios.`;

$('ligar').onclick = () => {
  $('dl-txt').textContent = sit.tem ? 'Ao gerar uma chave nova, a atual para de funcionar na hora e o Claude precisa receber as instruções de novo.'
    : 'Vou gerar uma chave e um texto pronto. É só copiar e colar no Claude que baixa as notas.';
  $('dl-inst').hidden = true; $('dl-inst').textContent = ''; $('dl-copia').hidden = true; $('dl-gera').hidden = false;
  $('dl-gera').textContent = sit.tem ? 'Gerar chave nova' : 'Gerar chave';
  $('d-ligar').showModal();
};
$('d-ligar').addEventListener('close', () => { $('dl-inst').textContent = ''; });
$('dl-gera').onclick = async () => {
  $('dl-gera').disabled = true;
  const { data, error } = await banco.rpc('notas_aviso_gerar_chave');
  $('dl-gera').disabled = false;
  if (error || !data) { avisa('Não deu para gerar a chave. Tente de novo.'); return; }
  $('dl-txt').textContent = 'Copie agora: a chave só aparece desta vez. Cole no Claude que baixa as notas.';
  $('dl-inst').textContent = instrucoes(data); $('dl-inst').hidden = false; $('dl-gera').hidden = true; $('dl-copia').hidden = false;
  situacao();
};
$('dl-copia').onclick = async () => {
  try { await navigator.clipboard.writeText($('dl-inst').textContent); avisa('Instruções copiadas.'); $('dl-copia').textContent = 'Copiado'; }
  catch { getSelection().selectAllChildren($('dl-inst')); avisa('Selecionei o texto, agora copie.'); }
};

await Promise.all([situacao(), carrega()]);
document.body.classList.remove('carregando');
