// Sistema Coleve · importar o cadastro de empresas do Domínio por arquivo (02/12/2026, migração 0048)
// Prévia sempre antes (dominio_empresas gravar=false); gravar só admin ou gestor, até 200 linhas por vez.
import { banco, quemSou } from '../conexao.js?v=2';
import { CAMPOS, decodifica, lerArquivo, registros } from './dominio-ler.js?v=1';

const eu = await quemSou().catch(() => null);
if (!eu?.pessoa?.ativo || eu.pessoa.tipo !== 'equipe') { location.replace('../../entrar/'); throw 0; }
const P = eu.pessoa;
if (P.area === 'marketing' && !['admin', 'gestor'].includes(P.papel)) { location.replace('../'); throw 0; }
const podeGravar = ['admin', 'gestor'].includes(P.papel);

const $ = id => document.getElementById(id);
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const avisa = t => { $('aviso').textContent = t; if (t) setTimeout(() => { if ($('aviso').textContent === t) $('aviso').textContent = ''; }, 5000); };
$('nome').textContent = P.nome; $('papel').textContent = P.papel || ''; $('avatar').textContent = (P.nome || '?')[0].toUpperCase();
$('sair').addEventListener('click', async () => { await banco.auth.signOut(); location.replace('../../entrar/'); });
document.body.classList.remove('carregando');

const NOMES = { codigo_dominio: 'Código', razao_social: 'Razão social', nome_fantasia: 'Fantasia', cnpj: 'CNPJ', inscricao_estadual: 'IE',
  inscricao_municipal: 'IM', municipio: 'Município', uf: 'UF', regime: 'Regime', cnae_principal: 'CNAE', data_abertura: 'Abertura',
  endereco: 'Endereço', cep: 'CEP', inicio_atendimento: 'Cliente desde' };
const ACAO = { nova: ['Empresa nova', 'dm-nova'], completa: ['Completa o cadastro', 'dm-completa'], igual: ['Nada a mudar', ''], erro: ['Não entra', 'dm-erro'] };

let lido = null, regs = [], arquivo = '', ultimaPrevia = null;

$('arq').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return;
  arquivo = f.name;
  if (/\.xlsx?$/i.test(f.name)) { avisa('Planilha do Excel: salve como CSV e suba de novo.'); return; }
  lido = lerArquivo(decodifica(await f.arrayBuffer()));
  $('p-previa').hidden = true;
  if (lido.erro) { avisa(lido.erro); $('p-mapa').hidden = true; return; }
  desenhaMapa();
});

function desenhaMapa() {
  const opc = sel => `<option value="">(não tem)</option>` + lido.cab.map((h, i) => `<option value="${i}"${sel === i ? ' selected' : ''}>${esc(h || 'coluna ' + (i + 1))}</option>`).join('');
  $('mapa').innerHTML = Object.entries(CAMPOS).map(([k, c]) => `<label><span>${esc(c.nome)}</span><select class="ui-in" data-k="${k}">${opc(lido.mapa[k])}</select></label>`).join('');
  regs = registros(lido.ls, lido.iCab, lido.mapa);
  $('mapa-info').textContent = `${regs.length} empresa(s) no arquivo. Confira a coluna de cada campo; o que não achei fica "(não tem)".`;
  $('p-mapa').hidden = false;
}
$('mapa').addEventListener('change', e => {
  const k = e.target.dataset.k; if (!k) return;
  if (e.target.value === '') delete lido.mapa[k]; else lido.mapa[k] = +e.target.value;
  regs = registros(lido.ls, lido.iCab, lido.mapa);
  $('mapa-info').textContent = `${regs.length} empresa(s) no arquivo.`;
  $('p-previa').hidden = true;
});

$('ver').addEventListener('click', async () => {
  if (!regs.length) return avisa('Nenhuma empresa no arquivo com essas colunas.');
  if (regs.length > 500) return avisa('Mais de 500 linhas: divida o arquivo.');
  $('ver').disabled = true;
  const { data, error } = await banco.rpc('dominio_empresas', { p_linhas: regs, p_gravar: false, p_arquivo: arquivo });
  $('ver').disabled = false;
  if (error) return avisa('Não deu para ver a prévia: ' + error.message);
  ultimaPrevia = data; desenhaPrevia(data);
});

function desenhaPrevia(d) {
  const r = d.resumo;
  $('resumo').innerHTML = [['Novas', r.novas, 'dm-nova'], ['Completam o cadastro', r.completadas, 'dm-completa'], ['Nada a mudar', r.iguais, ''], ['Não entram', r.erros, 'dm-erro']]
    .map(([t, n, c]) => `<span class="ui-selo ${c}">${t}: ${n}</span>`).join('');
  const campos = o => Object.entries(o || {}).map(([k, v]) => `<small><b>${esc(NOMES[k] || k)}</b> ${esc(v)}</small>`).join('');
  const divs = o => Object.entries(o || {}).map(([k, v]) => `<small class="dm-div"><b>${esc(NOMES[k] || k)}</b> sistema: ${esc(v.sistema)} · arquivo: ${esc(v.arquivo)}</small>`).join('');
  $('linhas').innerHTML = d.linhas.map(l => `<tr>
    <td>${l.linha}</td>
    <td>${esc(l.nome)}<small>${esc(l.cnpj || '')}${l.codigo ? ' · cód. ' + esc(l.codigo) : ''}</small></td>
    <td><span class="ui-selo ${ACAO[l.acao][1]}">${ACAO[l.acao][0]}</span>${l.erro ? `<small>${esc(l.erro)}</small>` : ''}</td>
    <td>${l.acao === 'igual' ? '' : campos(l.preenche)}</td>
    <td>${divs(l.diverge)}</td></tr>`).join('');
  const muda = r.novas + r.completadas;
  const motivo = !podeGravar ? 'Só admin ou gestor grava.' : regs.length > 200 ? 'Mais de 200 linhas: grave em partes (lote grande só com o ok do Alex).' : !muda ? 'Nada a gravar.' : '';
  $('gravar').disabled = !!motivo;
  $('gravar-info').textContent = motivo || `${r.novas} nova(s) e ${r.completadas} completada(s). Linhas com erro ficam de fora.`;
  $('p-previa').hidden = false;
}

$('gravar').addEventListener('click', async () => {
  const r = ultimaPrevia?.resumo; if (!r) return;
  if (!confirm(`Gravar ${r.novas} empresa(s) nova(s) e completar ${r.completadas}? Campo já preenchido não muda.`)) return;
  const boas = regs.filter((_, i) => ultimaPrevia.linhas[i]?.acao !== 'erro');
  $('gravar').disabled = true;
  const { data, error } = await banco.rpc('dominio_empresas', { p_linhas: boas, p_gravar: true, p_arquivo: arquivo, p_onboarding: $('onb').checked });
  if (error) { $('gravar').disabled = false; return avisa('Não gravou: ' + error.message); }
  avisa(`Gravado: ${data.resumo.novas} nova(s), ${data.resumo.completadas} completada(s).`);
  ultimaPrevia = null; $('gravar').disabled = true; $('gravar-info').textContent = 'Gravado. Suba outro arquivo para continuar.';
});
