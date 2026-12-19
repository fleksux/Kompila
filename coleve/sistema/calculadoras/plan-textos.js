// Sistema Coleve · planejamento tributário · frases em linguagem de empresário, usadas pela tela e pelo PDF.
import { REGIMES } from './motor-regimes.js?v=2';
export const brl = v => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/\u00a0/g, ' ').replace(/^-R\$ /, '- R$ ');
export const pct = (v, d = 1) => Number(v || 0).toLocaleString('pt-BR', { maximumFractionDigits: d }) + '%';
export const diaBR = d => d ? new Date(String(d).length === 10 ? d + 'T12:00:00' : d).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '';

export const CALCULOS = {
  simples: { nome: 'Simples Nacional 2027', curto: 'Simples Nacional', ids: ['puro', 'hibrido'], resumo: 'Puro e híbrido lado a lado, com o crédito que o seu cliente recebe em cada um.' },
  presumido: { nome: 'Lucro Presumido', curto: 'Lucro Presumido', ids: ['presumido'], resumo: 'IRPJ e CSLL por trimestre, CBS, IBS, ICMS ou ISS e INSS da folha.' },
  real: { nome: 'Lucro Real', curto: 'Lucro Real', ids: ['real'], resumo: 'Imposto sobre o lucro de verdade, com créditos, prejuízo anterior e folha.' },
  comparar: { nome: 'Comparar regimes', curto: 'Comparativo', ids: ['puro', 'hibrido', 'presumido', 'real'], resumo: 'Simples, Presumido e Real na mesma conta, imposto por imposto.' }
};
export const EXPLICA = {
  puro: 'Uma guia só (DAS) com todos os impostos, inclusive CBS e IBS.',
  hibrido: 'A guia do Simples continua, mas CBS e IBS são pagos por fora, com débito e crédito.',
  presumido: 'O governo presume um lucro sobre a venda e cobra IRPJ e CSLL em cima dele.',
  real: 'IRPJ e CSLL saem do lucro de verdade, depois das despesas.'
};
export const GLOSSARIO = [
  ['CBS', 'imposto federal sobre vendas que substitui PIS e Cofins em 2027.'],
  ['IBS', 'imposto novo dos estados e municípios. Em 2027 ainda é um teste de 0,1%.'],
  ['IRPJ e CSLL', 'impostos federais sobre o lucro da empresa.'],
  ['ICMS e ISS', 'impostos do estado (mercadorias) e da cidade (serviços). Continuam cheios em 2027.'],
  ['INSS da empresa', 'parte da empresa sobre folha e pró-labore. Não inclui o que é descontado da pessoa.'],
  ['Crédito', 'imposto pago na compra que a empresa desconta do imposto da venda.'],
  ['RBT12', 'faturamento somado dos 12 meses que definem a faixa do Simples.']
];
const dentro = (r, k) => r?.base?.[k]?.inclui ?? true;
export const naoDefinido = r => [
  `Base do ICMS: a Fazenda do Estado de São Paulo diz que CBS e IBS entram na base do ICMS a partir de 2027 (Respostas à Consulta 32931/2025 e 40123/2026). ${dentro(r, 'icms') ? 'A conta segue essa regra.' : 'A conta deixa os dois de fora.'} Há ações na Justiça contra ela.`,
  `Base do ISS: a Prefeitura de São Paulo comunicou que CBS e IBS entram na base do ISS a partir de 2027. ${dentro(r, 'iss') ? 'A conta segue essa regra, em todas as cidades.' : 'A conta deixa os dois de fora.'} Há ação na Justiça contra ela, e cada cidade pode decidir diferente.`,
  'Simples híbrido: não achamos regra oficial sobre tirar da base da CBS e do IBS o ICMS e o ISS pagos na guia. A conta não tira.',
  'Lucro Presumido: a Receita ainda não explicou como dividir o 1º trimestre da CSLL, quando o acréscimo passa de 10% para 20% em março. A conta separa mês a mês.',
  'INSS e imposto de renda do sócio: as tabelas de 2027 ainda não saíram. Usamos as de 2026.',
  'Lucro distribuído pelo Simples: a Receita cobra os 10% acima de R$ 50 mil por mês também no Simples, e há ações na Justiça contra isso.'
];
export const FORA_DA_CONTA = 'FGTS (igual em todos os regimes), IPI, Imposto Seletivo, ICMS antecipado e DIFAL nas compras, benefícios fiscais do estado, ISS fixo, impostos retidos na nota, desoneração da folha, juros sobre capital próprio e crédito de máquinas.';
export const AVISO = 'Simulação com os dados informados e a legislação conferida até a data do relatório. Não é garantia de resultado. Antes de mudar de regime, a Coleve confere os números da empresa.';

export function fraseMenor(r, ids = Object.keys(REGIMES)) {
  if (!r.melhor) return 'Nenhum regime disponível';
  return r.regimes[ids.includes(r.melhor) ? r.melhor : ids[0]].nome;
}
export function fraseAtual(r) {
  if (!r.atual) return '';
  const a = r.regimes[r.atual], dif = r.economia;
  if (!a.pode) return `O regime de hoje (${a.nome}) não pode continuar em 2027 com estes números.`;
  if (r.atual === r.melhor || dif < 0.01) return `O regime de hoje (${a.nome}) já é o menor nesta simulação.`;
  return `São ${brl(dif)} a menos no ano do que no regime de hoje (${a.nome}).`;
}
export function frasePrazo(r) {
  if (!r.melhor || r.noPrazo === r.melhor || !r.noPrazo) return '';
  return `${r.regimes[r.melhor].prazo[0]} Entre os regimes que dá para usar em 2027, o menor é o ${r.regimes[r.noPrazo].nome}: ${brl(r.regimes[r.noPrazo].liquido)} no ano.`;
}
export function frasesSensibilidade(r) {
  const s = r.sensibilidade, l = [], usada = s.margem && `${pct(s.margem.atual)}${s.margem.estimada ? ' (estimativa)' : ''}`;
  if (s.margem) {
    const m = s.margem, rival = REGIMES[m.rival];
    l.push(['Margem da empresa', m.sempre === 'real' || (m.vira != null && !m.possivel) ? `Com estes custos, o Lucro Real fica abaixo do ${rival} em qualquer margem possível. A conta usa ${usada}.`
      : m.vira == null || m.vira < 0 ? `O Lucro Real só ficaria abaixo do ${rival} se a empresa desse prejuízo antes dos impostos. A conta usa ${usada}.`
      : `O Lucro Real passa a valer a pena, contra o ${rival}, se sobrar menos de ${pct(m.vira)} do faturamento antes dos impostos. A conta usa ${usada}.`]);
  }
  if (s.hibrido) l.push(['Venda para empresas', s.hibrido.sempre === 'puro' ? 'O Simples puro fica menor que o híbrido mesmo vendendo só para empresas.'
    : s.hibrido.sempre === 'hibrido' ? 'O híbrido fica menor que o puro mesmo sem vender para empresas.'
    : `O híbrido fica menor que o puro quando mais de ${pct(s.hibrido.vira)} das vendas são para empresas que aproveitam crédito e aceitam CBS e IBS somados ao preço. A conta usa ${pct(s.hibrido.atual)}${s.hibrido.atual && !s.hibrido.porFora ? ', sem somar ao preço' : ''}.`]);
  if (s.fatorR) l.push(['Folha e pró-labore (fator R)', s.fatorR.falta > 0
    ? `A folha é ${pct(s.fatorR.atual, 2)} do faturamento. Com mais ${brl(s.fatorR.falta)} por mês de folha ou pró-labore ela chega a 28% e o Simples usa a tabela menor: ${s.fatorR.economia > 0 ? `${brl(s.fatorR.economia)} a menos no ano, antes do INSS e do imposto de renda do sócio` : 'mas nesta conta não há ganho'}.`
    : `A folha é ${pct(s.fatorR.atual, 2)} do faturamento no mês mais baixo, acima dos 28% que garantem a tabela menor do Simples.`]);
  return l;
}
// CBS e IBS dentro da base do ICMS e do ISS: quanto o total do ano muda se a escolha for a contrária
export function frasesBase(r) {
  return Object.entries(r.base || {}).map(([k, b]) => {
    const n = k.toUpperCase(), ids = Object.keys(REGIMES).filter(x => r.regimes[x].pode), muda = ids.filter(x => Math.abs(b.dif[x]) >= 0.01), igual = ids.filter(x => !muda.includes(x)), nomes = l => l.map(x => REGIMES[x]).join(' e ');
    return [`CBS e IBS na base do ${n}`, `${b.inclui ? `A conta põe CBS e IBS dentro da base do ${n}, como orienta ${k === 'icms' ? 'o Estado' : 'a Prefeitura'} de São Paulo. Se ficarem de fora` : `A conta deixa CBS e IBS fora da base do ${n}. Se entrarem`}, no ano: ${[...muda.map(x => `${REGIMES[x]}, ${brl(Math.abs(b.dif[x]))} a ${b.dif[x] < 0 ? 'menos' : 'mais'}`), ...(igual.length ? [`${nomes(igual)}, sem mudança`] : [])].join('; ')}. ${b.troca ? `O menor passa a ser o ${REGIMES[b.menor]}.` : 'O menor regime continua o mesmo.'}`];
  });
}
export const fraseMargem = r => r.entrada.margemEstimada ? `O Lucro Real usa margem estimada de ${pct(r.entrada.margem)}, não o número da contabilidade.` : '';
export function frasesSocio(r, ids) {
  const s = r.socio, l = [];
  if (s.prolabore) l.push(`Pró-labore de ${brl(s.prolabore)} por sócio: desconta ${brl(s.inss)} de INSS e ${brl(s.irrf)} de imposto de renda por mês.`);
  const ret = ids.filter(k => r.regimes[k].pode && s.lucros[k].retido > 0);
  l.push(ret.length ? `Se todo o lucro for distribuído todo mês, passa de R$ 50 mil por sócio e tem 10% retido: ${ret.map(k => `${REGIMES[k]}, ${brl(s.lucros[k].retido)} por mês`).join('; ')}.` : 'O lucro distribuído fica abaixo de R$ 50 mil por mês por sócio, então não tem a retenção de 10%.');
  l.push('Quem recebe mais de R$ 600 mil no ano, somando tudo, pode pagar o imposto mínimo na declaração. Este bloco não entra na comparação.');
  return l;
}
// campos que, vazios, deixam o resultado só como ponto de partida
export const faltaPeso = (r, ids) => {
  const nomes = { compras: 'compras e despesas', margem: 'margem', folha: 'folha', prolabore: 'pró-labore', iss: 'ISS da cidade', icms: 'ICMS' };
  return [...new Set(r.premissas.map(p => p.campo))].filter(k => nomes[k] && (k !== 'margem' || ids.includes('real'))).map(k => nomes[k]);
};
