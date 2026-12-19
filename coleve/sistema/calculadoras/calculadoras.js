// Sistema Coleve · Calculadoras (equipe): a página de caixas, as contas, as tabelas de alíquotas e a chave da versão do cliente.
import { banco, quemSou } from '../conexao.js?v=2';
import { montarICMS } from './icms-tela.js?v=2';
import { pct } from './motor-icms.js?v=1';
import { montarPlano } from './plan-tela.js?v=2';
import { montarParametros } from './plan-parametros.js?v=2';
import { montarISS } from './iss-tela.js?v=1';
import { CALCULOS } from './plan-textos.js?v=2';

const eu = await quemSou().catch(() => null);
if (!eu?.pessoa?.ativo) { location.replace('../../entrar/'); await new Promise(() => {}); }
if (eu.pessoa.tipo !== 'equipe') { location.replace('../'); await new Promise(() => {}); }
const P = eu.pessoa, chefe = ['admin', 'gestor'].includes(P.papel), $ = id => document.getElementById(id);
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const diaBR = d => d ? d.slice(0, 10).split('-').reverse().join('/') : '';
const hoje = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
$('nome').textContent = P.nome;
$('avatar').textContent = P.nome.split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase();
$('papel').textContent = { admin: 'Administrador', gestor: 'Gestor' }[P.papel] || 'Equipe';
$('sair').onclick = async () => { await banco.auth.signOut(); location.replace('../../entrar/'); };
const avisa = t => { const a = $('aviso'); a.textContent = t; a.classList.add('is-on'); clearTimeout(avisa.t); avisa.t = setTimeout(() => a.classList.remove('is-on'), 3500); };

// regime das empresas que a Coleve já tem no cadastro (a RLS decide o que cada um vê)
const regimePorCnpj = async docs => docs.length ? (await banco.from('empresa').select('cnpj,regime').in('cnpj', docs.map(d => d.replace(/^(.{2})(.{3})(.{3})(.{4})(.{2})$/, '$1.$2.$3/$4-$5')))).data || [] : [];

// calculadora nova = uma linha aqui e um arquivo que monta a tela dentro da seção. 'vistas' são as abas do topo dela.
const I = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const PLANO = [['simples', 'Simples'], ['presumido', 'Presumido'], ['real', 'Real'], ['comparar', 'Comparar'], ['iss-cidades', 'ISS por cidade'], ['tabelas-2027', 'Tabelas de 2027']];
const plano = (id, ico) => ({ id, nome: CALCULOS[id].nome, resumo: CALCULOS[id].resumo, ico: I(ico), vistas: PLANO, monta: el => montarPlano(el, id, plan) });
const CALCULADORAS = [
  { id: 'icms', nome: 'ICMS entre estados', resumo: 'DIFAL, ICMS-ST e DIFAL-ST, com a nota em XML ou PDF.', ico: I('<path d="M4 8h13M13 4l4 4-4 4M20 16H7M11 12l-4 4 4 4"/>'), vistas: [['icms', 'Calcular'], ['tabela', 'Tabela de alíquotas']], monta: el => montarICMS(el, { tabela, empresas: regimePorCnpj }) },
  plano('simples', '<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5"/>'),
  plano('presumido', '<path d="M19 5L5 19"/><circle cx="7.5" cy="7.5" r="2.5"/><circle cx="16.5" cy="16.5" r="2.5"/>'),
  plano('real', '<path d="M4 20h16M6 16l4-5 3 3 5-7"/>'),
  plano('comparar', '<path d="M6 20V10M12 20V4M18 20v-7"/>')
];
const OUTRAS = { tabela: { nome: 'ICMS entre estados', vistas: CALCULADORAS[0].vistas }, 'iss-cidades': { nome: 'ISS por cidade', vistas: PLANO }, 'tabelas-2027': { nome: 'Tabelas de 2027', vistas: PLANO } };

let tabela = [], ligada = false, parametros = [];
// planejamento tributário: quem vê clientes guarda e publica (a RLS confere de novo no banco)
const plan = { banco, avisa, pode: chefe || P.area !== 'marketing', P: null, fontes: [], conferido: null, empresas: [], leads: [], ufs: [], iss: [], envio: false, abrir: null };
async function carregaPlano() {
  const { data, error } = await banco.from('plan_parametro').select('*').eq('ano', 2027).is('vigencia_fim', null).lte('vigencia_inicio', '2027-12-31').order('vigencia_inicio', { ascending: false });
  if (error) return;
  parametros = (data || []).sort((a, b) => a.nome.localeCompare(b.nome) || b.vigencia_inicio.localeCompare(a.vigencia_inicio));
  const vale = Object.values(Object.fromEntries([...parametros].reverse().map(l => [l.chave, l])));   // a vigência mais nova de cada tabela
  plan.P = vale.length ? Object.fromEntries(vale.map(l => [l.chave, l.valor])) : null;
  plan.fontes = vale.filter(l => l.dispositivo && l.fonte_url).map(l => `${l.nome}: ${l.dispositivo}`);
  plan.conferido = vale.map(l => l.conferido_em).filter(Boolean).sort()[0] || null;
}
async function carregaISS() {
  const { data, error } = await banco.from('iss_municipio').select('*, quem:pessoa!iss_municipio_conferido_por_fkey(nome)').eq('ativo', true).order('cidade').order('item', { nullsFirst: true });
  if (!error) plan.iss = data || [];
}
async function carregaQuem() {
  if (!plan.pode) return;
  const [e, l, z] = await Promise.all([banco.from('empresa').select('id,razao_social,nome_fantasia,cnpj,regime,uf,municipio,teste').eq('ativo', true).order('razao_social'),
    banco.from('crm_oportunidade').select('id,empresa_nome,telefone,cidade,uf,funil').eq('ativo', true).is('empresa_id', null).order('empresa_nome'), banco.rpc('plan_envio_ativo')]);
  plan.empresas = (e.data || []).filter(x => !x.teste); plan.leads = (l.data || []).filter(x => x.funil !== 'ir_pf'); plan.envio = z.data === true;
}
async function carrega() {
  const [t, l] = await Promise.all([banco.from('calc_aliquota_uf').select('*').order('uf').order('vigencia_inicio', { ascending: false }), banco.rpc('calc_cliente_ativo')]);
  tabela = t.data || []; ligada = l.data === true;
  if (t.error) avisa('Não deu para carregar as alíquotas. Dá para digitar na mão.');
}

const nav = document.querySelector('.calc-vistas'), DESC = document.querySelector('.pn-cab p'), H1 = document.querySelector('.pn-cab h1'), volta = $('volta');
const uf = () => { const d = hoje(); return [...new Map(tabela.filter(l => (!l.vigencia_inicio || l.vigencia_inicio <= d) && (!l.vigencia_fim || l.vigencia_fim >= d)).map(l => [l.uf, l])).values()]; };
function caixas() {
  $('vista-caixas').innerHTML = CALCULADORAS.map(c => `<a class="cb" href="#${c.id}"><span class="cb__i">${c.ico}</span><b>${c.nome}</b><span>${c.resumo}</span></a>`).join('');
}
function mostra(v) {
  const c = CALCULADORAS.find(x => x.id === v), o = c || OUTRAS[v];
  nav.hidden = volta.hidden = !o; $('vista-caixas').hidden = !!o; $('vista-calculo').hidden = !c; $('vista-tabela').hidden = !o || !!c;
  H1.textContent = o ? o.nome : 'Calculadoras'; DESC.textContent = c ? c.resumo : o ? '' : 'Escolha a conta. Todas mostram como chegaram no valor e a base legal.'; DESC.hidden = !DESC.textContent;
  document.title = `${o ? o.nome : 'Calculadoras'} · Sistema Coleve`;
  if (!o) return caixas();
  nav.innerHTML = o.vistas.map(([id, n]) => `<a href="#${id}"${id === v ? ' aria-current="true"' : ''}>${n}</a>`).join(''); nav.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  if (c) { plan.ufs = uf(); if (c.id !== 'icms' || $('vista-calculo').dataset.calc !== c.id) c.monta($('vista-calculo')); $('vista-calculo').dataset.calc = c.id; }
  else if (v === 'tabela') { $('vista-tabela').onclick = null; desenhaTabela(); }
  else if (v === 'iss-cidades') montarISS($('vista-tabela'), { banco, linhas: plan.iss, chefe, avisa, atividades: (plan.P?.atividades || []).filter(a => a.local === 'iss'), clientes: plan.empresas, recarrega: async () => { await carregaISS(); if (location.hash === '#iss-cidades') mostra('iss-cidades'); } });
  else montarParametros($('vista-tabela'), { banco, linhas: parametros, admin: P.papel === 'admin', avisa, recarrega: async () => { await carregaPlano(); mostra('tabelas-2027'); } });
}
const rota = () => { const v = location.hash.slice(1); mostra(CALCULADORAS.some(c => c.id === v) || OUTRAS[v] ? v : ''); };
addEventListener('hashchange', () => { rota(); scrollTo({ top: 0 }); });

const BASE = { unica: 'Única', dupla: 'Dupla', dupla_dif: 'Dupla com diferença' };
function desenhaTabela() {
  const d = hoje(), vale = l => (!l.vigencia_inicio || l.vigencia_inicio <= d) && (!l.vigencia_fim || l.vigencia_fim >= d);
  $('vista-tabela').innerHTML = `
    <div class="ca-cliente"><div><b>Área do cliente: ${ligada ? 'ligada' : 'desligada'}</b><span>${ligada ? 'O cliente vê Calculadoras no menu.' : 'O cliente ainda não vê as calculadoras.'}</span></div>
      <a class="ui-btn" href="cliente.html">Ver como o cliente</a>${P.papel === 'admin' ? `<button class="ui-btn" type="button" data-ligar>${ligada ? 'Desligar' : 'Ligar para os clientes'}</button>` : ''}</div>
    <p class="ca-info">Alíquota geral de cada estado, usada como ponto de partida na conta. ICMS é imposto estadual: a fonte é a lei do estado e o CONFAZ, não a Receita Federal. ${chefe ? 'Clique em Editar para corrigir ou cadastrar uma nova vigência.' : 'Só administrador e gestor alteram.'}</p>
    <div class="ca-rola"><table class="ca-tab"><thead><tr><th>Estado</th><th>Interna</th><th>FCP geral</th><th>Base na compra para uso</th><th>Vigência</th><th>Conferência</th><th>Fonte</th>${chefe ? '<th></th>' : ''}</tr></thead><tbody>
    ${tabela.map(l => `<tr${vale(l) ? '' : ' class="is-fora"'}><td><b>${l.uf}</b></td><td>${pct(l.aliquota_interna)}</td><td>${pct(l.fcp_geral)}</td>
      <td>${BASE[l.base_contribuinte] || 'Não informada'}${l.base_simples && l.base_simples !== l.base_contribuinte ? `<small>Simples: ${BASE[l.base_simples].toLowerCase()}</small>` : ''}</td>
      <td>${l.vigencia_inicio ? 'desde ' + diaBR(l.vigencia_inicio) : 'início não informado'}${l.vigencia_fim ? `<small>até ${diaBR(l.vigencia_fim)}</small>` : ''}</td>
      <td><span class="ui-selo ${l.a_confirmar ? 'ca-duvida' : 'ca-ok'}">${l.a_confirmar ? 'A confirmar' : 'Conferida'}</span><small>${diaBR(l.conferido_em)}${l.a_confirmar ? '. ' + esc(l.a_confirmar) : ''}</small></td>
      <td>${l.fonte_url ? `<a href="${esc(l.fonte_url)}" target="_blank" rel="noopener">${esc(l.dispositivo || 'Abrir')}</a>` : esc(l.dispositivo || '')}</td>
      ${chefe ? `<td><button class="ui-btn" type="button" data-editar="${l.id}" aria-label="Editar ${l.uf}">Editar</button></td>` : ''}</tr>`).join('') || `<tr><td colspan="8">Nenhuma alíquota cadastrada.</td></tr>`}
    </tbody></table></div>`;
}
$('vista-tabela').addEventListener('click', async e => {
  const ed = e.target.closest('[data-editar]'), li = e.target.closest('[data-ligar]');
  if (ed) edita(tabela.find(l => l.id === ed.dataset.editar));
  if (li) {
    if (!confirm(ligada ? 'Tirar as calculadoras da Área do cliente?' : 'Mostrar as calculadoras para todos os clientes?')) return;
    li.disabled = true;
    const { error } = await banco.rpc('calc_cliente_ligar', { p: !ligada });
    if (error) { li.disabled = false; return avisa('Não deu para mudar. Tente de novo.'); }
    ligada = !ligada; desenhaTabela(); avisa(ligada ? 'Ligada para os clientes.' : 'Desligada para os clientes.');
  }
});

function edita(l) {
  const c = (k, r, tipo = 'text', extra = '') => `<label class="cx-campo${extra}"><span>${r}</span><input class="ui-in" name="${k}" type="${tipo}"${tipo === 'number' ? ' step="0.01" min="0" max="99"' : ''} value="${esc(l[k])}"></label>`;
  const s = (k, r, vazio) => `<label class="cx-campo"><span>${r}</span><select class="ui-in" name="${k}">${[['', vazio], ...Object.entries(BASE)].map(([v, n]) => `<option value="${v}"${(l[k] || '') === v ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`;
  const t = (k, r) => `<label class="cx-campo ca-larga"><span>${r}</span><textarea class="ui-txt" name="${k}" rows="2">${esc(l[k])}</textarea></label>`;
  const D = $('dlg');
  D.innerHTML = `<form method="dialog"><h2 id="dlg-t">Alíquotas de ${l.uf}</h2><div class="cx-grade">
    ${c('aliquota_interna', 'Alíquota interna (%)', 'number')}${c('fcp_geral', 'FCP geral (%)', 'number')}
    ${s('base_contribuinte', 'Base na compra para uso', 'Não informada')}${s('base_simples', 'Base se quem compra é do Simples', 'Igual à geral')}
    ${c('vigencia_inicio', 'Vale desde', 'date')}${c('vigencia_fim', 'Vale até (vazio = sem fim)', 'date')}
    ${c('dispositivo', 'Lei e artigo', 'text', ' ca-larga')}${c('fonte_url', 'Link da fonte', 'url', ' ca-larga')}
    ${t('fcp_nota', 'Observação do FCP')}${t('simples_nota', 'Regra do Simples na entrada')}${t('observacao', 'Observação da conferência')}
    ${t('a_confirmar', 'O que falta confirmar (vazio = conferida)')}
    <label class="cx-chk ca-larga"><input type="checkbox" name="conferi"> <span>Conferi na fonte oficial hoje</span></label></div>
    <p class="ca-erro" role="alert"></p>
    <footer><button class="ui-btn ui-btn--fan" value="fechar">Cancelar</button><button class="ui-btn" type="button" data-nova>Salvar como nova vigência</button><button class="ui-btn ui-btn--pri" type="button" data-salvar>Salvar</button></footer></form>`;
  const f = D.querySelector('form'), erro = D.querySelector('.ca-erro');
  const grava = async nova => {
    const v = Object.fromEntries(['dispositivo', 'fonte_url', 'fcp_nota', 'simples_nota', 'observacao', 'a_confirmar', 'vigencia_inicio', 'vigencia_fim', 'base_contribuinte', 'base_simples'].map(k => [k, f.elements[k].value.trim() || null]));
    v.aliquota_interna = f.elements.aliquota_interna.valueAsNumber; v.fcp_geral = f.elements.fcp_geral.valueAsNumber;
    if (f.elements.conferi.checked) v.conferido_em = hoje();
    if (!(v.aliquota_interna > 0) || !(v.fcp_geral >= 0)) return erro.textContent = 'Preencha a alíquota interna e o FCP (zero se não houver).';
    if (v.fonte_url && !/^https?:\/\//.test(v.fonte_url)) return erro.textContent = 'O link da fonte precisa começar com http.';
    if (nova && (!v.vigencia_inicio || v.vigencia_inicio === l.vigencia_inicio)) return erro.textContent = 'Para uma nova vigência, mude a data em Vale desde.';
    const q = nova ? banco.from('calc_aliquota_uf').insert({ uf: l.uf, ...v }) : banco.from('calc_aliquota_uf').update(v).eq('id', l.id);
    const { data, error } = await q.select('id');
    if (error || !data?.length) return erro.textContent = error?.code === '23505' ? 'Já existe uma linha deste estado com essa data de início.' : 'Não deu para salvar. Confira as datas e tente de novo.';
    D.close(); await carrega(); delete $('vista-calculo').dataset.calc; desenhaTabela(); avisa('Alíquota salva.');
  };
  f.addEventListener('submit', e => { if (e.submitter?.value !== 'fechar') e.preventDefault(); });
  D.querySelector('[data-salvar]').onclick = () => grava(false);
  D.querySelector('[data-nova]').onclick = () => grava(true);
  D.showModal();
}

await Promise.all([carrega(), carregaPlano(), carregaISS(), carregaQuem()]);
// link direto: #icms, #tabela, #simples, #presumido, #real, #comparar, #iss-cidades, #tabelas-2027; ?lead=, ?empresa= ou ?sim= já abrem preenchido
const busca = new URLSearchParams(location.search);
if (['lead', 'empresa', 'sim'].some(k => busca.get(k))) { plan.abrir = { lead: busca.get('lead'), empresa: busca.get('empresa'), sim: busca.get('sim') }; history.replaceState(null, '', location.pathname + (location.hash || '#comparar')); }
rota();
document.body.classList.remove('carregando');
