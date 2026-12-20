// Sistema Coleve · "Como a Coleve pode ajudar?" no topo da Área do cliente (Manu, 20/12/2026 19h12:
// "um layout muito mais simplista, uma caixa de conversação, e a partir do que o cliente quiser você indica o que ele tem que fazer").
// Sem IA: o texto do cliente é comparado com palavras de cada assunto e a resposta leva para a tela certa do sistema.
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const sem = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ');

// cada assunto: palavras (sem acento), resposta e botões. p = pedido com o tipo já marcado; l = outra tela.
const ASSUNTOS = [
  { n: 'andamento', pal: ['andamento', 'status', 'meu pedido', 'pedi ', 'ja pedi', 'quando fica', 'quando sai', 'acompanhar', 'resposta'],
    r: 'Para ver como estão os seus pedidos:', b: [['Ver o andamento', 'l', 'pedidos/cliente.html#andamento']] },
  { n: 'segunda via', pal: ['segunda via', '2 via', '2a via', 'via da guia', 'boleto', 'guia vencida', 'venceu', 'atrasad', 'nova guia', 'reemitir', 'reemissao'],
    r: 'A Coleve emite a segunda via para você. Escolha qual guia:', b: [['DAS (Simples)', 'p', '2via_das'], ['DARF', 'p', '2via_darf'], ['FGTS', 'p', '2via_fgts'], ['GPS (INSS)', 'p', '2via_gps']] },
  { n: 'guias', pal: ['guia', 'imposto', 'das ', 'darf', 'pagar', 'pagamento', 'quanto pago', 'tributo', 'simples nacional'],
    r: 'As guias que a Coleve manda ficam em Documentos. Se precisa de uma guia nova ou vencida, peça a segunda via:', b: [['Ver as minhas guias', 'l', 'documentos/cliente.html#recebidos'], ['Pedir segunda via do DAS', 'p', '2via_das'], ['Pedir segunda via de DARF', 'p', '2via_darf']] },
  { n: 'certidao', pal: ['certidao', 'cnd', 'negativa', 'regularidade', 'licitacao', 'debito', 'pendencia fiscal', 'situacao fiscal'],
    r: 'Veja a situação da sua empresa ou peça a certidão que precisa:', b: [['Ver a regularidade', 'l', 'regularidade/cliente.html'], ['Certidão federal', 'p', 'cnd_federal'], ['Certidão estadual', 'p', 'cnd_estadual'], ['Certidão municipal', 'p', 'cnd_municipal'], ['FGTS', 'p', 'crf_fgts'], ['Trabalhista', 'p', 'cndt']] },
  { n: 'enviar', pal: ['enviar', 'mandar', 'anexar', 'subir', 'extrato', 'documento do mes', 'notas de compra', 'comprovante', 'recibo', 'xml', 'planilha'],
    r: 'Para mandar arquivos para a Coleve (extratos, notas, comprovantes):', b: [['Enviar documento', 'l', 'documentos/cliente.html#mandar']] },
  { n: 'documentos', pal: ['documento', 'arquivo', 'contrato social', 'balanco', 'balancete', 'dre', 'recebi', 'baixar'],
    r: 'Tudo o que a Coleve mandou para você fica em Documentos:', b: [['Ver os meus documentos', 'l', 'documentos/cliente.html#recebidos'], ['Enviar documento', 'l', 'documentos/cliente.html#mandar']] },
  { n: 'admissao', pal: ['admiss', 'contratar', 'contratacao', 'funcionario novo', 'registrar funcionario', 'carteira assinada', 'novo funcionario'],
    r: 'Para registrar um funcionário novo:', b: [['Admissão de funcionário', 'p', 'dp_admissao']] },
  { n: 'demissao', pal: ['demiss', 'demitir', 'desligar funcionario', 'rescisao', 'pedido de demissao', 'aviso previo'],
    r: 'Para desligar um funcionário:', b: [['Demissão de funcionário', 'p', 'dp_demissao']] },
  { n: 'ferias', pal: ['ferias'], r: 'Para programar as férias de um funcionário:', b: [['Férias de funcionário', 'p', 'dp_ferias']] },
  { n: 'folha', pal: ['folha', 'salario', 'holerite', 'pro labore', 'prolabore', 'inss', 'fgts', 'hora extra', 'vale'],
    r: 'Dúvida ou ajuste na folha, salário ou pró-labore:', b: [['Dúvida ou ajuste na folha', 'p', 'dp_folha'], ['Segunda via do FGTS', 'p', '2via_fgts']] },
  { n: 'alteracao', pal: ['alterar', 'alteracao', 'endereco', 'mudar endereco', 'mudanca de endereco', 'socio', 'capital social', 'contrato social', 'cnae', 'atividade'],
    r: 'Para mudar algo no contrato da empresa (endereço, sócios, atividade):', b: [['Alteração contratual', 'p', 'alteracao'], ['Acompanhar alterações', 'l', 'paralegal/cliente.html']] },
  { n: 'abertura', pal: ['abrir empresa', 'abertura', 'nova empresa', 'outra empresa', 'filial', 'cnpj novo'],
    r: 'Para abrir uma empresa ou uma filial:', b: [['Abrir empresa nova', 'p', 'abertura_empresa'], ['Abrir filial', 'p', 'abertura_filial']] },
  { n: 'faturamento', pal: ['faturamento', 'declaracao', 'comprovante de renda', 'financiamento', 'emprestimo', 'banco pediu'],
    r: 'Para pedir a declaração de faturamento:', b: [['Declaração de faturamento', 'p', 'decl_faturamento']] },
  { n: 'nota', pal: ['nota fiscal', 'nfse', 'nfe', 'emitir nota', 'nota de servico', 'cancelar nota', 'nota errada'],
    r: 'Dúvida sobre uma nota fiscal que você emitiu:', b: [['Dúvida sobre nota fiscal', 'p', 'nota_duvida']] },
  { n: 'reuniao', pal: ['reuniao', 'conversar', 'falar com', 'ligar', 'ligacao', 'atendimento', 'emmanuel', 'manu', 'marcar'],
    r: 'Você pode marcar uma reunião com o Emmanuel, escolhendo o horário:', b: [['Marcar reunião', 'p', 'reuniao']] }
];
const ATALHOS = [['Segunda via de guia', 'segunda via'], ['Certidão', 'certidao'], ['Enviar documento', 'enviar'], ['Funcionários', 'folha'], ['Ver meus pedidos', 'andamento'], ['Falar com a Coleve', 'reuniao']];

export function achaAssunto(texto) {
  const t = ' ' + sem(texto) + ' ';
  let melhor = null, pontos = 0;
  for (const a of ASSUNTOS) {
    const p = a.pal.reduce((s, w) => s + (t.includes(sem(w)) ? w.length : 0), 0);
    if (p > pontos) { pontos = p; melhor = a; }
  }
  return melhor;
}

export function montarAjuda(lugar, BASE) {
  const box = document.createElement('section');
  box.className = 'aj';
  box.setAttribute('aria-labelledby', 'aj-t');
  box.innerHTML = `<h2 id="aj-t">Como a Coleve pode ajudar?</h2>
    <div class="aj-conversa" id="aj-conversa" aria-live="polite"></div>
    <form class="aj-caixa" id="aj-form"><input class="ui-in" id="aj-in" maxlength="300" autocomplete="off" placeholder="Escreva o que você precisa. Ex.: segunda via do DAS" aria-label="O que você precisa">
      <button class="ui-btn ui-btn--pri" type="submit">Enviar</button></form>
    <div class="aj-atalhos">${ATALHOS.map(([t, n]) => `<button type="button" class="aj-chip" data-n="${n}">${esc(t)}</button>`).join('')}</div>`;
  lugar.after(box);
  const conv = box.querySelector('#aj-conversa'), inp = box.querySelector('#aj-in');
  const botao = ([t, tipo, alvo], texto) => tipo === 'p'
    ? `<a class="aj-op" href="${BASE}pedidos/cliente.html#pedir=${encodeURIComponent(alvo)}" data-texto="${esc(texto)}">${esc(t)}</a>`
    : `<a class="aj-op" href="${BASE}${alvo}">${esc(t)}</a>`;
  const responde = (texto, a) => {
    if (texto) conv.insertAdjacentHTML('beforeend', `<p class="aj-eu">${esc(texto)}</p>`);
    conv.insertAdjacentHTML('beforeend', a
      ? `<div class="aj-coleve"><p>${esc(a.r)}</p><div class="aj-ops">${a.b.map(b => botao(b, texto)).join('')}</div></div>`
      : `<div class="aj-coleve"><p>Não encontrei uma opção pronta para isso. Mande como pedido para a Coleve, que a equipe responde:</p><div class="aj-ops">${botao(['Mandar para a Coleve', 'p', 'outro'], texto)}</div></div>`);
    conv.lastElementChild.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };
  box.querySelector('#aj-form').onsubmit = e => { e.preventDefault(); const t = inp.value.trim(); if (!t) return; inp.value = ''; responde(t, achaAssunto(t)); };
  box.querySelectorAll('.aj-chip').forEach(c => c.onclick = () => responde(c.textContent, ASSUNTOS.find(a => a.n === c.dataset.n)));
  // o que o cliente escreveu vai junto para a descrição do pedido
  conv.addEventListener('click', e => { const a = e.target.closest('.aj-op[data-texto]'); if (a?.dataset.texto) sessionStorage.setItem('coleve_pedido_texto', a.dataset.texto); });
}
