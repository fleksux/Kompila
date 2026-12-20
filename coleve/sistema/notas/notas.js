// Sistema Coleve · Notas baixadas (Manu 19/12/2026): o Claude dele baixa as notas da Qive para o Drive e avisa aqui a contagem.
// 20/12/2026: o próprio sistema busca no SIEG, guarda no Drive e compara as quantidades (função sieg, 0113).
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

// ===== SIEG =====
const mesAtual = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }).slice(0, 7);
const mesBR = m => m.slice(5, 7) + '/' + m.slice(0, 4);
const GRUPO = (lado, t) => t === 2 ? (lado === 'emit' ? 'CT-e emitidos' : 'CT-e tomados') : t === 3 ? (lado === 'emit' ? 'serviços prestados' : 'serviços tomados') : t > 3 ? 'cupons fiscais' : lado === 'emit' ? 'vendas' : 'compras';
let S = null, D = null;
async function siegSituacao() {
  const { data } = await banco.from('sieg_config').select('ativo,desde,ultima_rodada,erro,chave_em').maybeSingle();
  S = data;
  $('sieg').hidden = !chefe || !S; $('conf').hidden = !S?.ativo;
  $('sieg').textContent = S?.ativo ? 'Ajustar o SIEG' : 'Ligar o SIEG';
  if (!S?.ativo) return;
  const { data: dr } = await banco.rpc('sieg_drive_situacao');
  D = dr?.email ? dr : null;
  $('cf-drive').hidden = !!D?.clientes; $('cf-ligar').hidden = !chefe;
  $('cf-ligar').textContent = D ? 'Ligar de novo' : 'Ligar o Drive da Coleve';
  if (D && !D.clientes) $('cf-drive-t').innerHTML = D.total ? '<b>Não achei a pasta Coleve Clientes</b> no Drive de ' + esc(D.email) + '. Confira o nome da pasta ou se ela está compartilhada com esse e-mail, e ligue de novo.' : '<b>Falta um passo para guardar as notas na pasta Coleve Clientes.</b> Ligue de novo e, na tela do Google, marque a caixinha que deixa ver e organizar os arquivos do Drive.'; $('cf-claude').hidden = !D; $('cf-lista').hidden = !D; $('cf-mes').parentElement.hidden = !D;
  if (!D) { $('cf-sit').textContent = ''; return; }
  const antes = $('cf-mes').value, meses = [];
  for (let m = mesAtual; m >= S.desde.slice(0, 7);) { meses.push(m); const d = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 2, 1)); m = d.toISOString().slice(0, 7); }
  $('cf-mes').innerHTML = meses.map(m => `<option value="${m}">${mesBR(m)}</option>`).join('');
  if (meses.includes(antes)) $('cf-mes').value = antes;
  await siegLista();
}
async function siegLista() {
  const { data, error } = await banco.rpc('sieg_conferencia', { p_mes: $('cf-mes').value + '-01' });
  if (error) { $('cf-lista').innerHTML = '<p class="gu-vazio">Não deu para carregar. Atualize a página.</p>'; return; }
  const emp = new Map();
  for (const r of data) {
    const e = emp.get(r.empresa_id) || emp.set(r.empresa_id, { nome: r.empresa, g: new Map(), baixando: false, erro: null, contado: true }).get(r.empresa_id);
    if (r.baixando) e.baixando = true; if (r.erro) e.erro = r.erro; if (!r.contado_em) e.contado = false;
    const n = GRUPO(r.lado, r.tipo), g = e.g.get(n) || e.g.set(n, { sieg: 0, drive: 0, canc: 0, falta: 0 }).get(n);
    g.sieg += r.no_sieg; g.drive += r.no_drive; g.canc += r.canceladas; g.falta += Math.max(0, r.no_sieg - r.no_drive);
  }
  const todas = [...emp.values()], com = todas.filter(e => e.erro || [...e.g.values()].some(g => g.sieg || g.drive));
  const espera = todas.filter(e => !e.contado && !com.includes(e)), sem = todas.filter(e => e.contado && !com.includes(e));
  $('cf-sit').textContent = S.erro ? S.erro : S.ultima_rodada ? `Última busca: ${quando(S.ultima_rodada)}. A conferência roda todo dia às 7h.` : 'Ligado. A primeira busca começa em até um minuto.';
  $('cf-sit').insertAdjacentHTML('beforeend', ` Guardando no Drive de ${esc(D.email)}. <a href="https://drive.google.com/drive/folders/${encodeURIComponent(D.pasta)}" target="_blank" rel="noopener noreferrer">Abrir a pasta</a>`);
  $('cf-lista').innerHTML = com.map(e => {
    const gs = [...e.g].filter(([, g]) => g.sieg || g.drive), falta = gs.reduce((s, [, g]) => s + g.falta, 0);
    const st = e.baixando ? ['env', 'Baixando'] : e.erro ? ['atraso', 'Vai tentar de novo'] : falta ? ['atraso', falta === 1 ? 'Falta 1 nota' : `Faltam ${falta} notas`] : !e.contado ? ['novo', 'Contando'] : ['ok', 'Confere'];
    return `<div class="nb-emp"><div>${esc(e.nome)}${e.erro ? `<small>${esc(e.erro)}</small>` : ''}</div><div class="nb-tipos">${gs.map(([n, g]) => `<span>${n}: <b>${g.drive}</b> de ${g.sieg}${g.canc ? ` (${g.canc} ${g.canc === 1 ? 'cancelada' : 'canceladas'})` : ''}</span>`).join('')}<em class="nb-st nb-st--${st[0]}">${st[1]}</em></div></div>`;
  }).join('') + (espera.length ? `<p class="nb-sem">Na fila para contar: ${espera.map(e => esc(e.nome)).join(', ')}.</p>` : '')
    + (sem.length ? `<p class="nb-sem">Sem nota no SIEG neste mês: ${sem.map(e => esc(e.nome)).join(', ')}.</p>` : '');
}
$('cf-mes').onchange = siegLista;
$('cf-ligar').onclick = async () => {
  $('cf-ligar').disabled = true;
  const { data, error } = await banco.functions.invoke('drive', { body: { acao: 'url_notas', volta: location.href.split('#')[0].split('?')[0] } });
  if (error || !data?.url) { $('cf-ligar').disabled = false; avisa('Não deu para abrir o Google. Tente de novo.'); return; }
  location.href = data.url;
};
$('sieg').onclick = () => {
  $('ds-t').textContent = S.ativo ? 'Ajustar o SIEG' : 'Ligar o SIEG'; $('ds-k').value = ''; $('ds-msg').textContent = '';
  $('ds-m').max = mesAtual; $('ds-m').value = S.desde.slice(0, 7) > mesAtual ? mesAtual : S.desde.slice(0, 7);
  $('ds-off').hidden = !S.ativo; $('ds-ok').textContent = S.ativo ? 'Conferir e trocar a chave' : 'Conferir e ligar';
  $('d-sieg').showModal(); $('ds-k').focus();
};
$('d-sieg').addEventListener('close', () => { $('ds-k').value = ''; });
$('ds-f').onsubmit = async ev => {
  ev.preventDefault();
  $('ds-ok').disabled = true; $('ds-msg').textContent = 'Conferindo a chave no SIEG…';
  const { data, error } = await banco.functions.invoke('sieg', { body: { acao: 'ligar', chave: $('ds-k').value.trim(), desde: $('ds-m').value } });
  $('ds-ok').disabled = false;
  if (error || !data?.ok) {
    const j = await error?.context?.json?.().catch(() => null);
    $('ds-msg').textContent = j?.erro || data?.erro || 'Não deu para conferir. Tente de novo.'; return;
  }
  $('d-sieg').close(); avisa('SIEG ligado.'); siegSituacao();
};
$('ds-off').onclick = async () => {
  if (!confirm('Desligar o SIEG? As notas que já estão no Drive continuam lá. A chave é apagada do sistema.')) return;
  const { error } = await banco.rpc('sieg_desligar');
  if (error) { $('ds-msg').textContent = 'Não deu para desligar.'; return; }
  $('d-sieg').close(); avisa('SIEG desligado.'); siegSituacao();
};
$('cf-claude').onclick = async () => {
  const t = `As notas fiscais dos clientes da Coleve ficam no Google Drive, guardadas pelo sistema a partir do SIEG. Use essas pastas só para ler: não baixe de outro lugar, não mova, não renomeie e não apague.

Pasta no Drive da Coleve: https://drive.google.com/drive/folders/${D.pasta}
Caminho: nome do cliente e CNPJ / FISCAL / AAAA-MM
O mês da pasta é o da emissão da nota.

Pastas de cada mês:
1. SAÍDAS: NF-e emitida pelo cliente. Confira natureza e CFOP, porque devolução e remessa também ficam aqui.
2. ENTRADAS: NF-e recebida.
3. SERVIÇO PRESTADO e SERVIÇO TOMADO: NFS-e.
4. CUPONS: NFC-e e CF-e.
5. CT-E EMITIDO e CT-E TOMADO: frete.
6. CANCELAMENTOS E EVENTOS: arquivo que começa com CANCELAMENTO traz a chave da nota cancelada. Essa nota fica fora da soma, mesmo estando na pasta dela. Arquivo com CANCELADA no nome também fica fora.

O nome do arquivo tem data, tipo, número e chave de acesso. O XML é o original, sem alteração.

Faça a apuração paralela do mês por empresa: quantidade e valor total de cada pasta, sem as canceladas, e os impostos conforme o regime da empresa. Ela serve para conferir a apuração oficial do Domínio, não para substituir. Diga sempre quantos arquivos leu, para eu comparar com a tela Notas do sistema, e aponte qualquer arquivo que não conseguiu ler.`;
  try { await navigator.clipboard.writeText(t); avisa('Instruções copiadas. Cole no Claude.'); } catch { avisa('O navegador não deixou copiar.'); }
};

const voltou = new URLSearchParams(location.search);
if (voltou.get('drive')) {
  avisa(voltou.get('drive') === 'ok' ? 'Drive da Coleve ligado. A busca começa em até um minuto.' : 'O Drive não foi ligado: ' + (voltou.get('motivo') || 'tente de novo') + '.');
  history.replaceState(null, '', location.pathname);
}
await Promise.all([situacao(), carrega(), siegSituacao()]);
// com o SIEG ligado quem baixa é o sistema, não o Claude (Emmanuel, 20/12/2026 15h55)
if (S?.ativo) { $('ligar').hidden = true; $('guia').textContent = 'O sistema baixa as notas do SIEG e guarda no Drive. O que entrou a cada dia aparece aqui.'; }
document.body.classList.remove('carregando');
