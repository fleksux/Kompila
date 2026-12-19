// Sistema Coleve · Calculadoras na Área do cliente. Só abre para o cliente com a chave geral ligada (calc_config).
import { banco, quemSou } from '../conexao.js?v=2';
import { montarMoldura, empresaAtiva } from '../moldura.js?v=20';
import { montarICMS } from './icms-tela.js?v=2';

const eu = await quemSou().catch(() => null);
if (!eu?.pessoa?.ativo) { location.replace('../../entrar/'); await new Promise(() => {}); }
const P = eu.pessoa, $ = id => document.getElementById(id);
if (P.tipo !== 'equipe') {
  const { data: ligada } = await banco.rpc('calc_cliente_ativo');
  if (ligada !== true) { location.replace('../'); await new Promise(() => {}); }
}
$('nome').textContent = P.nome;
$('avatar').textContent = P.nome.split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase();
$('sair').onclick = async () => { await banco.auth.signOut(); location.replace('../../entrar/'); };
montarMoldura(P.tipo === 'equipe' ? { empresa: 'Prévia' } : {});
$('previa').hidden = P.tipo !== 'equipe';

// a empresa escolhida já preenche o regime e o estado; a RLS só devolve as empresas da própria pessoa
let minha = {}, minhas = [];
if (P.tipo === 'cliente') {
  const { data: es } = await banco.from('empresa').select('id,cnpj,regime,uf').order('criado_em');
  minhas = es || [];
  const e = (es || []).find(x => x.id === empresaAtiva()) || es?.[0];
  if (e) minha = { regime: e.regime || '', uf: e.uf || '' };
}
const { data: tabela } = await banco.from('calc_aliquota_uf').select('*');
montarICMS($('vista-calculo'), { cliente: true, tabela: tabela || [], minha, empresas: async () => minhas });
document.body.classList.remove('carregando');
