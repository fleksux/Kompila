// Sistema Coleve · a proposta que o cliente lê (24/11/2026)
// Um lugar só: o link do cliente, a prévia da equipe, o PDF e o texto do WhatsApp saem daqui,
// sempre dos números que o banco calculou (gatilho proposta_calcula). Nada de preço escrito na tela.

const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const reais = v => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: Number(v) % 1 ? 2 : 0 });
const dataBR = d => d ? String(d).slice(0, 10).split('-').reverse().join('/') : '';
const primeiro = n => (n || '').trim().split(/\s+/)[0] || '';

// linha da tabela proposta (v_proposta) + planos -> o mesmo formato que proposta_publica devolve
export function deLinha(p, planos) {
  const pl = planos.find(x => x.codigo === p.plano_codigo) || {};
  return {
    numero: p.numero, razao_social: p.razao_social, nome_fantasia: p.nome_fantasia, contato_nome: p.contato_nome,
    municipio: p.municipio, uf: p.uf, segmento: p.segmento, abrir_empresa: p.abrir_empresa, abertura_gratis: p.abertura_gratis,
    qtd_cnpj: p.qtd_cnpj, motivo: p.motivo, observacao: p.observacao,
    preco_tabela: p.preco_tabela, desconto_pct: p.desconto_pct, preco_final: p.preco_final,
    validade: p.validade, status: p.status, aceita_em: p.aceita_em, aceite_nome: p.aceite_nome, vencida: p.vencida,
    plano: { codigo: pl.codigo, nome: pl.nome, resumo: pl.resumo, inclui: pl.inclui || [] },
    outros: planos.filter(x => x.ativo && x.codigo !== p.plano_codigo).map(x => ({ nome: x.nome, preco: x.preco })),
    todos: planos.filter(x => x.ativo).map(x => ({ codigo: x.codigo, nome: x.nome, preco: x.preco, resumo: x.resumo })),
    vendedor: p.vendedor_nome, emitida: p.enviada_em || p.criado_em
  };
}

const nomeEmpresa = d => d.nome_fantasia || d.razao_social;

// texto pro WhatsApp: curto, sem negrito nem lista, um preço, um link
export function textoWhats(d, link) {
  const oi = primeiro(d.contato_nome) ? `Olá, ${primeiro(d.contato_nome)}! ` : 'Olá! ';
  const mais = d.qtd_cnpj > 1 ? ` por empresa (${d.qtd_cnpj} empresas)` : '';
  return [
    `${oi}Segue a proposta da Coleve para a ${nomeEmpresa(d)}.`,
    `O plano que recomendamos é o ${d.plano.nome}: ${reais(d.preco_final)} por mês${mais}.` + (d.abrir_empresa && d.abertura_gratis ? ' A abertura da empresa fica por nossa conta.' : ''),
    d.motivo || '',
    `Os detalhes e o botão para aceitar estão aqui: ${link}`,
    `A proposta vale até ${dataBR(d.validade)}. Qualquer dúvida, me chama por aqui.`
  ].filter(Boolean).join('\n\n');
}

// PDF da proposta: widescreen 16:9, no molde da proposta do Auto Posto Farol (11/11), com UM plano recomendado.
// 05/12: eram 2 páginas (capa + recibo do plano). Alex: "vc explicou o que é a Coleve? como funcionam os planos?
// respondeu as perguntas de um cliente?". Cada página responde uma pergunta de quem vai contratar. Texto só de fonte
// aprovada: proposta do Farol, site da Coleve (como funciona, atendimento, quem somos) e plano_comercial.
export function pdfHTML(d, { raizImg = '../img/' } = {}) {
  const ev = d.segmento === 'ev';
  const desconto = Number(d.desconto_pct) > 0;
  const mais = d.qtd_cnpj > 1 ? ` por empresa · ${d.qtd_cnpj} empresas` : '';
  const emitida = dataBR(d.emitida ? String(d.emitida).slice(0, 10) : new Date().toISOString().slice(0, 10));
  const onde = [d.municipio, d.uf].filter(Boolean).join('/');
  const quem = esc(primeiro(d.contato_nome) || nomeEmpresa(d));
  const empresa = esc(nomeEmpresa(d));
  const logo = (branco) => ev ? `<img class="pdf-logo" src="${raizImg}${branco ? 'logo_ev_branco.png' : 'logo_ev.png'}" alt="Coleve">`
                              : `<img class="pdf-logo${branco ? ' pdf-logo--branco' : ''}" src="${raizImg}logo_contabilidade.svg" alt="Coleve">`;
  const marcaPe = ev ? 'Coleve · contabilidade para eletromobilidade' : 'Coleve Contabilidade · CRC-SP 2SP048990';
  const pgs = [];
  const pg = (cls, corpo) => pgs.push({ cls, corpo });

  // 1. capa: quem, pra quem, plano e preço
  pg('pdf-capa', `
    <div class="pdf-capa__txt">
      ${logo(true)}
      <p class="pdf-pill">Proposta · ${empresa}</p>
      <p class="pdf-sec">${ev ? 'Contabilidade para eletromobilidade' : 'Proposta comercial'}</p>
      <h1>${ev ? 'O seu eletroposto merece uma contabilidade que <em>entende do assunto.</em>' : 'Contabilidade em dia e <em>número na mão</em> para decidir.'}</h1>
      <p class="pdf-para">Preparada para <b>${esc(d.contato_nome || nomeEmpresa(d))}</b>${d.contato_nome ? `, da ${empresa}` : ''}${onde ? `, em ${esc(onde)}` : ''}.</p>
      <div class="pdf-capa__plano">
        <div><span>Plano recomendado</span><b>${esc(d.plano.nome)}</b></div>
        <strong>${reais(d.preco_final)}<small>/mês${mais}</small></strong>
      </div>
      <p class="pdf-capa__datas">Emitida em ${emitida} · válida até ${dataBR(d.validade)}${d.vendedor ? ` · consultor ${esc(d.vendedor)}` : ''}</p>
    </div>
    <div class="pdf-capa__foto" style="background-image:url('${raizImg}${ev ? 'banner_hero.webp' : 'escritorio_2.webp'}')"></div>`);

  // 2. o ponto de partida (o que está em jogo)
  const pontos = ev ? [
    ['Quem paga a energia?', 'Titular da UC, dono do carregador, quem define o preço: cada papel muda a sua operação.'],
    ['Qual CNAE usar?', 'Ainda não existe um CNAE específico para eletroposto. A escolha precisa refletir o que você faz.'],
    ['ICMS ou ISS?', 'A discussão segue em aberto no país. O enquadramento correto depende de análise caso a caso.'],
    ['Sua história bate com a do Fisco?', 'Objeto social, CNAE, contratos e nota fiscal contando exatamente a mesma coisa.']
  ] : [
    ['CNAE e regime certos', 'Enquadramento certo para o seu modelo de operação, antes da primeira nota.'],
    ['Imposto sem passivo', 'Análise técnica de cada operação para pagar o que é devido, nem um real a mais.'],
    ['Contratos em ordem', 'Cada parte declarando o que é seu, sem surpresa na conversa com o Fisco.'],
    ['Quanto sobra no fim do mês', 'Relatórios para enxergar o que realmente fica, e não só o que entra.']
  ];
  pg('pdf-claro', `
    <div class="pdf-in">
      <p class="pdf-sec pdf-sec--azul">O ponto de partida</p>
      <h2>${ev ? (d.abrir_empresa ? 'A parte que ninguém conta <em>antes de abrir o CNPJ.</em>' : 'Quatro decisões que <em>o Fisco olha primeiro.</em>') : 'O que uma contabilidade <em>bem feita resolve.</em>'}</h2>
      <p class="pdf-lead">${ev ? 'Quatro decisões definem se o seu negócio de eletroposto é sólido, ou se as dúvidas vão aparecer depois, na conversa com o Fisco.' : 'Antes de falar de preço, o que precisa estar certo na sua empresa.'}</p>
      <div class="pdf-quatro">${pontos.map(([t, x], i) => `<div><span>0${i + 1}</span><b>${t}</b><p>${x}</p></div>`).join('')}</div>
    </div>`);

  // 3. afirmação
  pg('pdf-escuro pdf-afirma', `
    <div class="pdf-afirma__txt">
      ${logo(true)}
      <h2>Decidir agora leva <em>uma conversa.</em></h2>
      <p class="pdf-afirma__sub">Refazer depois leva tempo, dinheiro e paciência.</p>
      <p class="pdf-afirma__fim">Você não precisa resolver isso sozinho.</p>
    </div>
    <div class="pdf-afirma__foto" style="background-image:url('${raizImg}${ev ? 'banner_noite.webp' : 'escritorio_1.webp'}')"></div>`);

  // 4. quem é a Coleve
  const time = [['Fiscal', 'Tiago'], ['Contábil', 'Luismar'], ['Departamento pessoal', 'Renato'], ['BPO financeiro', 'Alexandre'], ['Paralegal', 'Willian'], ['Seu contato', 'Emmanuel']];
  const socios = [['socio_emmanuel', 'Emmanuel Gomes Luqueis', 'Fundador'], ['socio_luismar', 'Luismar Rodrigues', 'Sócio fundador'], ['socio_alexandre', 'Alexandre Guimarães', 'Sócio fundador'], ['socio_alex', 'Alex Reges', 'Sócio']];
  pg('pdf-nevoa', `
    <div class="pdf-in pdf-quem">
      <div>
        <p class="pdf-sec pdf-sec--azul">Por que Coleve</p>
        <h2>Suporte humano e estrutura digital${ev ? ', com <em>um núcleo dedicado à eletromobilidade.</em>' : '. <em>Um time por trás de cada número.</em>'}</h2>
        <p class="pdf-lead">Um consultor que fala a sua língua e uma plataforma que te dá controle. Mais do que uma prestadora de serviços: uma parceira do seu negócio.</p>
        <div class="pdf-time"><p>Um responsável por área</p>${time.map(([a, n]) => `<div><span>${a}</span><b>${n}</b></div>`).join('')}</div>
      </div>
      <div class="pdf-socios">${socios.map(([f, n, c]) => `<figure><div style="background-image:url('${raizImg}${f}.webp')"></div><figcaption><b>${n}</b><span>${c}</span></figcaption></figure>`).join('')}</div>
    </div>`);

  // 5. método (só eletromobilidade)
  if (ev) {
    const passos9 = ['Diagnóstico', 'Modelo operacional', 'Estrutura societária', 'CNAEs e objeto social', 'Regime tributário', 'Documentação fiscal', 'Contabilidade mensal', 'Departamento pessoal', 'Expansão'];
    pg('pdf-claro', `
      <div class="pdf-in">
        <p class="pdf-sec pdf-sec--azul">Método Coleve EV Structure™</p>
        <h2>Nove passos, <em>do diagnóstico à expansão.</em></h2>
        <p class="pdf-lead">Cada eletroposto é lido com o mesmo método, para que modelo, CNAE e regime contem a mesma história.</p>
        <ol class="pdf-nove">${passos9.map((t, i) => `<li><span>${String(i + 1).padStart(2, '0')}</span><b>${t}</b></li>`).join('')}</ol>
      </div>`);
  }

  // 6. como funciona (prazos reais do site)
  const jornada = [
    ['Diagnóstico', 'Você conta como opera. Em até 48 horas devolvemos o mapa: CNAE, regime e o que ajustar.'],
    ['Boas-vindas', '30 minutos online com o Emmanuel. Olhamos certidões, débitos e parcelamentos antes de assumir.'],
    ['Rotina organizada', 'Guias, apuração e memória de cálculo chegam prontas. Você manda os documentos uma vez por mês.'],
    ['Acompanhamento', 'O primeiro fechamento é revisado com o analista da sua área e o Emmanuel, junto com você.']
  ];
  pg(ev ? 'pdf-nevoa' : 'pdf-claro', `
    <div class="pdf-in">
      <p class="pdf-sec pdf-sec--azul">Como funciona</p>
      <h2>Do primeiro contato à rotina, <em>sem atrito.</em></h2>
      <ol class="pdf-jornada">${jornada.map(([t, x], i) => `<li><span>${i + 1}</span><b>${t}</b><p>${x}</p></li>`).join('')}</ol>
      <div class="pdf-sla">
        <div><strong>Na hora</strong><span>a assistente da Coleve responde no WhatsApp</span></div>
        <div><strong>Até 30 min</strong><span>para uma pessoa do time assumir a conversa</span></div>
        <div><strong>9h às 17h</strong><span>horário do time, com botão de urgência no canal</span></div>
      </div>
    </div>`);

  // 7. como funcionam os planos (todos, o recomendado em destaque)
  const todos = (d.todos && d.todos.length) ? d.todos : [{ codigo: d.plano.codigo, nome: d.plano.nome, preco: d.preco_final, resumo: d.plano.resumo }];
  const fiscais = todos.filter(x => !/completa/.test(x.codigo || '')), completas = todos.filter(x => /completa/.test(x.codigo || ''));
  const card = x => { const r = x.codigo === d.plano.codigo; return `<div class="pdf-pl${r ? ' pdf-pl--rec' : ''}">${r ? `<em>Recomendado para ${empresa}</em>` : ''}<b>${esc(String(x.nome).replace('Contabilidade Completa · ', ''))}</b><p>${esc(x.resumo || '')}</p><strong>${reais(r ? d.preco_final : x.preco)}<small>/mês</small></strong>${r && desconto ? `<s>${reais(x.preco)}</s>` : ''}</div>`; };
  pg(ev ? 'pdf-claro' : 'pdf-nevoa', `
    <div class="pdf-in">
      <p class="pdf-sec pdf-sec--azul">Como funcionam os planos</p>
      <h2>Duas famílias. <em>Você escolhe o quanto quer enxergar.</em></h2>
      <div class="pdf-planos">
        ${fiscais.length ? `<div class="pdf-fam"><p><b>Conformidade</b> impostos e declarações no prazo, sem a contabilidade completa</p><div class="pdf-fam__l">${fiscais.map(card).join('')}</div></div>` : ''}
        ${completas.length ? `<div class="pdf-fam pdf-fam--g"><p><b>Contabilidade completa</b> impostos, folha e contabilidade. Muda de quanto em quanto tempo você recebe o resultado da empresa</p><div class="pdf-fam__l">${completas.map(card).join('')}</div></div>` : ''}
      </div>
    </div>`);

  // 8. o plano recomendado e o investimento
  const vantagens = [
    d.abrir_empresa && d.abertura_gratis ? ['Abertura sem custo', 'A constituição da empresa fica por nossa conta, já no enquadramento certo.'] : null,
    d.abrir_empresa ? null : ['Troca sem dor de cabeça', 'Falamos com o contador atual e trazemos tudo para a Coleve.'],
    ['Consultor que fala a sua língua', 'Atendimento humano direto pelo WhatsApp, sem fila de chamado.'],
    ['Tudo numa plataforma', 'Guias, documentos e pedidos num lugar só, no celular.']
  ].filter(Boolean).slice(0, 3);
  const passos = [
    ['Você aceita', 'Pelo link que enviamos ou respondendo a mensagem.'],
    ['Contrato digital', 'Assinatura pelo celular, sem papel.'],
    [d.abrir_empresa ? 'Abrimos a empresa' : 'Assumimos a contabilidade', d.abrir_empresa ? 'E começamos com tudo no lugar.' : 'E você já começa com a gente no mês seguinte.']
  ];
  pg('pdf-prop', `
    <div class="pdf-prop__esq">
      <p class="pdf-sec pdf-sec--azul">Por que este plano</p>
      <h2>${esc(d.plano.nome)}</h2>
      <p class="pdf-motivo">${esc(d.motivo || d.plano.resumo)}</p>
      <ul class="pdf-inclui">${d.plano.inclui.map(i => `<li>${esc(i)}</li>`).join('')}</ul>
      <div class="pdf-vant">${vantagens.map(([t, x]) => `<div><b>${t}</b><p>${x}</p></div>`).join('')}</div>
      ${d.observacao ? `<p class="pdf-obs">${esc(d.observacao)}</p>` : ''}
    </div>
    <div class="pdf-prop__dir">
      <p class="pdf-sec">Investimento</p>
      <div class="pdf-preco">${desconto ? `<s>${reais(d.preco_tabela)}</s>` : ''}<strong>${reais(d.preco_final)}</strong><span>por mês${mais}</span>${desconto ? `<em>${Number(d.desconto_pct).toLocaleString('pt-BR', { maximumFractionDigits: 0 })}% de desconto</em>` : ''}</div>
      <p class="pdf-sec">Como começa</p>
      <ol class="pdf-passos">${passos.map(([t, x], i) => `<li><span>${i + 1}</span><div><b>${t}</b><p>${x}</p></div></li>`).join('')}</ol>
    </div>`);

  // 9. perguntas de quem vai contratar (só resposta com fonte)
  const faq = [
    d.abrir_empresa
      ? (d.abertura_gratis ? ['Quanto custa abrir a empresa?', 'Nada. A constituição fica por nossa conta, já no enquadramento certo.'] : null)
      : ['E o meu contador atual?', 'A Coleve fala com ele. Ele recebe um link e envia os documentos de cada área, sem precisar de login, e nós conferimos item por item antes de assumir.'],
    ['Quando a Coleve começa?', 'Depois do aceite, o contrato é assinado pelo celular e marcamos 30 minutos online com o Emmanuel para olhar certidões, débitos e parcelamentos.'],
    ['O que eu preciso mandar?', 'Os documentos do mês, uma vez por mês. Guias, apuração e memória de cálculo voltam prontas, na plataforma e no WhatsApp.'],
    ['Com quem eu falo?', 'Com o seu contato e um responsável por área. A assistente responde na hora e uma pessoa do time assume em até 30 minutos, das 9h às 17h.']
  ].filter(Boolean);
  pg('pdf-nevoa', `
    <div class="pdf-in">
      <p class="pdf-sec pdf-sec--azul">Perguntas de quem vai contratar</p>
      <h2>O que todo mundo <em>pergunta antes de fechar.</em></h2>
      <div class="pdf-faq">${faq.map(([q, r]) => `<div><b>${q}</b><p>${r}</p></div>`).join('')}</div>
    </div>`);

  // 10. comece agora
  pg('pdf-fecho', `
    <div class="pdf-fecho__txt">
      ${logo(true)}
      <p class="pdf-sec">Comece agora</p>
      <h2>${quem}, fale com um consultor Coleve e <em>tire as suas dúvidas.</em></h2>
      <div class="pdf-fecho__ct">
        <img src="${raizImg}qr_whatsapp.svg" alt="QR do WhatsApp da Coleve">
        <div><span>Aponte a câmera</span><b>WhatsApp (11) 92002-7321</b><p>Telefone (11) 96378-1010 · coleve.com.br</p><p>Travessa Dona Paula, 13 · Higienópolis · São Paulo</p></div>
      </div>
      <p class="pdf-capa__datas">Proposta ${esc(d.numero || 'rascunho')} · válida até ${dataBR(d.validade)}${d.vendedor ? ` · consultor ${esc(d.vendedor)}` : ''}</p>
    </div>
    <div class="pdf-capa__foto" style="background-image:url('${raizImg}${ev ? 'instalador.webp' : 'escritorio_3.webp'}')"></div>`);

  const n = pgs.length;
  return pgs.map((x, i) => `
  <section class="pdf-pg ${x.cls}">${x.corpo}${i ? `<footer class="pdf-rod"><span>${marcaPe}</span><span>${esc(d.numero || 'Rascunho')} · ${String(i + 1).padStart(2, '0')}/${String(n).padStart(2, '0')}</span></footer>` : ''}</section>`).join('');
}

// a página da proposta (link do cliente e prévia da equipe). opcoes.aceite = true mostra o botão de aceitar
export function docHTML(d, { raizImg = '../img/', aceite = false } = {}) {
  const ev = d.segmento === 'ev';
  const desconto = Number(d.desconto_pct) > 0;
  const mais = d.qtd_cnpj > 1 ? `<small>por empresa · ${d.qtd_cnpj} empresas</small>` : '';
  const passos = [
    ['Você aceita', 'Aqui mesmo, no botão abaixo. Leva 10 segundos.'],
    ['Contrato digital', 'Mandamos o contrato para assinar pelo celular, sem papel.'],
    [d.abrir_empresa ? 'Abrimos a empresa' : 'Assumimos a contabilidade', d.abrir_empresa ? 'Cuidamos da abertura e já começamos com tudo no lugar.' : 'Falamos com o contador atual e fazemos a troca para você.']
  ];
  const estado = d.status === 'aceita'
    ? `<div class="pc-ok"><b>Proposta aceita</b><span>${esc(d.aceite_nome || '')}${d.aceita_em ? ' · ' + new Date(d.aceita_em).toLocaleDateString('pt-BR') : ''}. A Coleve já foi avisada e vai te chamar com o contrato.</span></div>`
    : d.status === 'perdida' ? `<div class="pc-off">Esta proposta foi encerrada. Fale com a Coleve para uma nova.</div>`
    : d.vencida ? `<div class="pc-off">Esta proposta venceu em ${dataBR(d.validade)}. Fale com a Coleve para atualizar.</div>`
    : aceite ? `<form class="pc-aceite" id="pc-aceite"><label>Seu nome<input id="pc-nome" required autocomplete="name" placeholder="Nome de quem aceita" value="${esc(d.contato_nome || '')}"></label><button type="submit">Aceitar proposta</button><p id="pc-erro" role="alert"></p></form>`
    : '';
  return `
  <header class="pc-topo">
    <img src="${raizImg}${ev ? 'logo_ev.png' : 'logo_contabilidade.svg'}" alt="Coleve" class="pc-logo">
    <div class="pc-num"><b>${esc(d.numero || 'Rascunho')}</b><span>válida até ${dataBR(d.validade)}</span></div>
  </header>

  <section class="pc-abre">
    <p class="pc-sec">Proposta para ${esc(nomeEmpresa(d))}</p>
    <h1>${primeiro(d.contato_nome) ? esc(primeiro(d.contato_nome)) + ', este' : 'Este'} é o plano certo para ${d.abrir_empresa ? 'começar' : 'vocês'}.</h1>
  </section>

  <section class="pc-plano">
    <div class="pc-plano__cab">
      <div><p class="pc-tag">Recomendado</p><h2>${esc(d.plano.nome)}</h2><p class="pc-resumo">${esc(d.plano.resumo)}</p></div>
      <div class="pc-preco">${desconto ? `<s>${reais(d.preco_tabela)}</s>` : ''}<strong>${reais(d.preco_final)}</strong><span>por mês</span>${mais}${desconto ? `<em>${Number(d.desconto_pct).toLocaleString('pt-BR', { maximumFractionDigits: 0 })}% de desconto</em>` : ''}</div>
    </div>
    ${d.motivo ? `<div class="pc-porque"><b>Por que este plano</b><p>${esc(d.motivo)}</p></div>` : ''}
    <ul class="pc-inclui">${d.plano.inclui.map(i => `<li>${esc(i)}</li>`).join('')}</ul>
    ${d.abrir_empresa && d.abertura_gratis ? '<p class="pc-brinde">Abertura da empresa sem custo</p>' : ''}
    ${d.observacao ? `<p class="pc-obs">${esc(d.observacao)}</p>` : ''}
  </section>

  <section class="pc-passos">
    <p class="pc-sec">Como começa</p>
    <ol>${passos.map(([t, x], i) => `<li><span>${i + 1}</span><div><b>${t}</b><p>${x}</p></div></li>`).join('')}</ol>
  </section>

  <section class="pc-fim">${estado}</section>

  <footer class="pc-pe">
    ${d.outros.length ? `<p class="pc-outros">Outros planos: ${d.outros.map(o => `${esc(o.nome)} ${reais(o.preco)}`).join(' · ')}</p>` : ''}
    <p>Coleve Contabilidade · CRC-SP 2SP048990 · Travessa Dona Paula, 13 · Higienópolis, São Paulo · coleve.com.br</p>
  </footer>`;
}
