// Sistema Coleve · Calculadoras (equipe): calcular, conferir a tabela de alíquotas e ligar a versão do cliente.
import { banco, quemSou } from '../conexao.js?v=2';
import { montarICMS } from './icms-tela.js?v=2';
import { pct } from './motor-icms.js?v=1';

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

// calculadora nova = uma linha aqui e um arquivo que monta a tela dentro da seção
const CALCULADORAS = [{ id: 'icms', nome: 'ICMS entre estados', monta: (el, tabela) => montarICMS(el, { tabela, empresas: regimePorCnpj }) }];

let tabela = [], ligada = false;
async function carrega() {
  const [t, l] = await Promise.all([banco.from('calc_aliquota_uf').select('*').order('uf').order('vigencia_inicio', { ascending: false }), banco.rpc('calc_cliente_ativo')]);
  tabela = t.data || []; ligada = l.data === true;
  if (t.error) avisa('Não deu para carregar as alíquotas. Dá para digitar na mão.');
}

const vistas = [...CALCULADORAS.map(c => [c.id, CALCULADORAS.length > 1 ? c.nome : 'Calcular']), ['tabela', 'Tabela de alíquotas']];
const nav = document.querySelector('.calc-vistas');
function mostra(v) {
  const c = CALCULADORAS.find(x => x.id === v);
  nav.innerHTML = vistas.map(([id, n]) => `<button type="button" data-v="${id}"${id === v ? ' aria-current="true"' : ''}>${n}</button>`).join('');
  $('vista-calculo').hidden = !c; $('vista-tabela').hidden = !!c;
  if (c && $('vista-calculo').dataset.calc !== c.id) { c.monta($('vista-calculo'), tabela); $('vista-calculo').dataset.calc = c.id; }
  if (!c) desenhaTabela();
  history.replaceState(null, '', c ? location.pathname : '#tabela');
}
nav.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) mostra(b.dataset.v); });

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

await carrega();
mostra(location.hash === '#tabela' ? 'tabela' : CALCULADORAS[0].id);
document.body.classList.remove('carregando');
