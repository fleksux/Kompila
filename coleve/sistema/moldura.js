// Sistema Coleve · moldura (02/12/2026): menu lateral fixo da Área do cliente.
// Cada página continua com o próprio conteúdo; a moldura troca a barra de cima pelo menu lateral
// (no celular: topo + menu de baixo + gaveta). Os elementos #avatar, #nome e #sair da página são
// MOVIDOS para a moldura, então o código da página que preenche nome e liga o Sair segue funcionando.

const BASE = new URL('./', import.meta.url).href;   // .../coleve/sistema/

const ICO = {
  painel: '<path d="M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-4H4zM14 4v4h6V4z"/>',
  docs: '<path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z"/><path d="M13 2.5V9h6.5M8 13h8M8 17h6"/>',
  pedido: '<path d="M4 5h16v11H8l-4 4z"/><path d="M8 10h8M8 13h5"/>',
  reg: '<path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  proc: '<path d="M4 21V5l8-3v19M12 9h8v12M7 8h2M7 12h2M7 16h2M15 13h2M15 17h2"/>',
  reun: '<path d="M4 6h16v15H4zM4 10h16M8 3v4M16 3v4"/>',
  video: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>',
  novo: '<circle cx="10" cy="8" r="3.5"/><path d="M3.5 20c.6-3.8 3.2-6 6.5-6 1.6 0 3 .5 4.1 1.4M18 14v6M15 17h6"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  feed: '<circle cx="5" cy="6" r="1.4"/><circle cx="5" cy="12" r="1.4"/><circle cx="5" cy="18" r="1.4"/><path d="M10 6h10M10 12h10M10 18h7"/>',
  tarefa: '<path d="M4 6h3M4 12h3M4 18h3M10 6h10M10 12h10M10 18h10"/>',
  dia: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',
  envio: '<path d="m4 12 16-8-6 16-2-6z"/><path d="m12 14 8-10"/>',
  onb: '<path d="M13 3 5 14h6l-1 7 8-11h-6l1-7Z"/>',
  importa: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  transf: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>',
  prop: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
  mkt: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/>',
  conv: '<path d="M4 5h16v11H9l-5 4z"/>',
  funil: '<path d="M3 4h18l-7 8.5V19l-4 2v-8.5z"/>',
  agenda: '<rect x="3" y="4.5" width="18" height="16" rx="2"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4M12 13v3l2 1.5"/>',
  parc: '<circle cx="8" cy="8" r="3"/><circle cx="16.5" cy="9" r="2.5"/><path d="M2.5 19c.5-3 2.7-5 5.5-5s5 2 5.5 5M14 14.3c.8-.4 1.6-.6 2.5-.6 2.4 0 4.2 1.7 4.6 4.8"/>',
  raio: '<path d="M13 3 5 14h6l-1 7 8-11h-6l1-7Z"/>',
  news: '<path d="M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M7 9h7M7 12.5h7M7 16h4"/>',
  calc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8.5 7.5h7M8.5 12h1M14.5 12h1M8.5 16.5h1M14.5 16.5h1"/>',
  mais: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>'
};
const svg = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICO[k]}</svg>`;

export const MENU_CLIENTE = [
  { id: 'painel', nome: 'Painel', href: '', ico: 'painel', curto: 'Painel' },
  { id: 'documentos', nome: 'Documentos', href: 'documentos/cliente.html', ico: 'docs', curto: 'Documentos' },
  { id: 'pedidos', nome: 'Pedidos e andamento', href: 'pedidos/cliente.html', ico: 'pedido', curto: 'Pedidos' },
  { id: 'regularidade', nome: 'Regularidade fiscal', href: 'regularidade/cliente.html', ico: 'reg', curto: 'Regularidade' },
  { id: 'processos', nome: 'Abertura e alterações', href: 'paralegal/cliente.html', ico: 'proc' },
  { id: 'reunioes', nome: 'Reuniões', href: 'reunioes-cliente.html', ico: 'reun' },
  { id: 'videos', nome: 'Vídeos de boas-vindas', href: 'onboarding/cliente.html', ico: 'video' }
];

// equipe (19/12/2026, pedido do Manu: "menos poluído, quando clica no botão ele abre a lista das funções"):
// o que se usa todo dia fica sempre à vista; o resto mora em tópicos que abrem e fecham.
// Tópicos pelo trabalho: vender → o cliente entra → o que vai e volta com ele → a rotina do mês → o time.
// Endereço (href), id e permissão de cada item são os mesmos de antes. Marketing (analista) só vê o que é dele.
export function menuEquipe(p) {
  const chefe = ['admin', 'gestor'].includes(p?.papel);
  // Manu 12/12: "o acesso da Paula restringe só para o módulo marketing"
  if (p?.area === 'marketing' && !chefe) return [{ itens: [{ id: 'marketing', nome: 'Marketing', href: 'marketing/', ico: 'mkt', curto: 'Marketing' }] }];
  return [
    { itens: [
      { id: 'painel', nome: 'Painel', href: '', ico: 'painel', curto: 'Painel' },
      { id: 'meudia', nome: 'Meu dia', href: 'tarefas/meu-dia/', ico: 'dia' },
      { id: 'tarefas', nome: 'Tarefas', href: 'tarefas/', ico: 'tarefa', curto: 'Tarefas' },
      { id: 'agenda', nome: 'Agenda', href: 'crm/agenda.html', ico: 'agenda', curto: 'Agenda' },
      { id: 'conversas', nome: 'Conversas', href: 'conversas/', ico: 'conv' },
      { id: 'clientes', nome: 'Clientes', href: 'clientes/', ico: 'proc' }] },
    { titulo: 'Vender', id: 'mold-vender', ico: 'funil', itens: [
      { id: 'crm', nome: 'CRM', href: 'crm/', ico: 'funil', curto: 'CRM' },
      { id: 'propostas', nome: 'Propostas', href: 'propostas/', ico: 'prop' },
      { id: 'parceiros', nome: 'Parceiros', href: 'parceiros/', ico: 'parc' }] },
    { titulo: 'Cliente novo', id: 'mold-novo', ico: 'novo', itens: [
      { id: 'onboarding', nome: 'Onboarding', href: 'onboarding/', ico: 'onb' },
      { id: 'paralegal', nome: 'Abertura e alterações', href: 'paralegal/', ico: 'docs' },
      { id: 'transferencias', nome: 'Troca de contador', href: 'clientes/transferencias/', ico: 'transf' }] },
    { titulo: 'Atendimento', id: 'mold-atende', ico: 'pedido', itens: [
      { id: 'pedidos', nome: 'Pedidos dos clientes', href: 'pedidos/', ico: 'pedido' },
      { id: 'docs_whatsapp', nome: 'Documentos recebidos', href: 'documentos-whatsapp/', ico: 'conv' },
      { id: 'envios', nome: 'Envios', href: 'envios/', ico: 'envio' }] },
    { titulo: 'Rotina do mês', id: 'mold-rotina', ico: 'reun', itens: [
      { id: 'fiscal', nome: 'Rotinas fiscais', href: 'tarefas/fiscal/', ico: 'agenda' },
      { id: 'bpo', nome: 'BPO financeiro', href: 'bpo/', ico: 'calc' },
      { id: 'dp', nome: 'Departamento pessoal', href: 'dp/', ico: 'parc' },
      { id: 'dominio', nome: 'Importar do Domínio', href: 'clientes/dominio.html', ico: 'importa' },
      { id: 'notas', nome: 'Notas baixadas', href: 'notas/', ico: 'docs' },
      { id: 'guias', nome: 'Guias para aprovar', href: 'guias/', ico: 'docs' },
      { id: 'regularidade', nome: 'Regularidade', href: 'regularidade/', ico: 'reg' },
      { id: 'certificados', nome: 'Certificados digitais', href: 'certificados/', ico: 'reg' },
      { id: 'imposto_renda', nome: 'Imposto de renda', href: 'imposto-de-renda/', ico: 'reg' },
      { id: 'calculadoras', nome: 'Calculadoras', href: 'calculadoras/', ico: 'calc' }] },
    { titulo: 'Time e gestão', id: 'mold-time', ico: 'parc', itens: [
      { id: 'feed', nome: 'Feed', href: 'feed/', ico: 'feed' },
      { id: 'reunioes', nome: 'Reuniões internas', href: 'tarefas/reunioes/', ico: 'reun' },
      { id: 'marketing', nome: 'Marketing', href: 'marketing/', ico: 'mkt' },
      ...(chefe ? [{ id: 'financeiro', nome: 'Financeiro', href: 'financeiro/', ico: 'prop' }] : []),
      { id: 'noticias', nome: 'Notícias', href: 'noticias/', ico: 'news' },
      { id: 'noticias_ev', nome: 'Eletromobilidade', href: 'noticias/?p=ev', ico: 'raio' }] }
  ];
}

// um tópico aberto por vez: o da página atual; fora dele, o último que a pessoa deixou aberto
const GUARDA = 'coleve_menu_topico';
const topicoGuardado = () => { try { return localStorage.getItem(GUARDA); } catch { return null; } };
const guardaTopico = id => { try { localStorage.setItem(GUARDA, id || ''); } catch {} };

const atual = () => {
  const aqui = location.pathname.replace(/index\.html$/, '');
  const base = new URL(BASE).pathname;
  const rel = aqui.startsWith(base) ? aqui.slice(base.length) : '';
  return MENU_CLIENTE.find(i => i.href && rel.startsWith(i.href))?.id || (rel === '' || rel.startsWith('feed') ? 'painel' : null);
};

export function montarMoldura({ empresa, equipe = null } = {}) {
  if (document.querySelector('.mold')) return;
  // marketing (analista) só usa o módulo Marketing: qualquer outra tela da equipe leva pra lá
  if (equipe && equipe.area === 'marketing' && !['admin', 'gestor'].includes(equipe.papel)
      && !location.pathname.startsWith(new URL(BASE).pathname + 'marketing/')) { location.replace(BASE + 'marketing/'); return; }
  if (!document.querySelector('link[href*="moldura.css"]'))
    document.head.insertAdjacentHTML('beforeend', `<link rel="stylesheet" href="${BASE}moldura.css?v=5">`);
  const grupos = equipe ? menuEquipe(equipe) : [{ itens: MENU_CLIENTE.slice(0, 4) }, { titulo: 'Acompanhar', itens: MENU_CLIENTE.slice(4) }];
  const todos = grupos.flatMap(g => g.itens);
  const ativo = equipe ? ativoEquipe(todos) : atual();
  const aberto = grupos.find(g => g.id && g.itens.some(i => i.id === ativo))?.id ?? topicoGuardado();
  const link = i => `<a href="${BASE}${i.href}"${i.id === ativo ? ' aria-current="page"' : ''} data-id="${i.id}">${svg(i.ico)}<span>${i.nome}</span></a>`;
  // grupo com id = tópico que abre e fecha (equipe); sem id = título fixo (cliente) ou itens sempre à vista
  const bloco = g => g.id
    ? `<div class="mold__top${g.itens.some(i => i.id === ativo) ? ' tem-atual' : ''}"><button type="button" class="mold__abre" aria-expanded="${g.id === aberto}" aria-controls="${g.id}">${svg(g.ico)}<span>${g.titulo}</span><em hidden></em>
        <svg class="mold__seta" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button>
        <div class="mold__sub" id="${g.id}" role="group" aria-label="${g.titulo}"${g.id === aberto ? '' : ' hidden'}>${g.itens.map(link).join('')}</div></div>`
    : (g.titulo ? `<p class="mold__grupo">${g.titulo}</p>` : '') + g.itens.map(link).join('');
  const aside = document.createElement('aside');
  aside.className = 'mold';
  aside.setAttribute('aria-label', equipe ? 'Menu da Área interna' : 'Menu da Área do cliente');
  if (equipe) aside.classList.add('mold--equipe');
  aside.innerHTML = `
    <a class="mold__marca" href="${BASE}"><img src="${BASE}../img/logo_ev.png" alt="Coleve eletromobilidade" width="900" height="270"></a>
    ${equipe ? '' : `<div class="mold__emp"><small>Área do cliente</small><b id="mold-emp">${empresa || '…'}</b></div>`}
    <nav class="mold__nav" aria-label="Telas">${grupos.map(bloco).join('')}</nav>
    <div class="mold__eu"></div>`;
  // nome, avatar e Sair da página vêm junto (mesmos elementos, mesmos ids)
  const eu = aside.querySelector('.mold__eu');
  const velho = document.querySelector('header.barra');
  const av = document.getElementById('avatar'), nome = document.getElementById('nome'), sair = document.getElementById('sair');
  const quem = document.createElement('div');
  if (av) eu.append(av); else eu.insertAdjacentHTML('beforeend', '<span class="avatar" id="avatar">·</span>');
  if (nome) quem.append(nome); else quem.insertAdjacentHTML('beforeend', '<b id="nome">…</b>');
  const papel = document.getElementById('papel');
  if (equipe && papel) quem.append(papel); else quem.insertAdjacentHTML('beforeend', `<small>${equipe ? 'Equipe' : 'Cliente'}</small>`);
  eu.append(quem);
  if (sair) eu.append(sair); else eu.insertAdjacentHTML('beforeend', '<button class="sair" id="sair" type="button">Sair</button>');
  if (!sair) eu.querySelector('#sair').addEventListener('click', async () => {
    const { banco } = await import('./conexao.js?v=2'); await banco.auth.signOut(); location.replace(BASE + '../entrar/');
  });
  velho?.setAttribute('hidden', '');

  const topo = document.createElement('div');
  topo.className = 'mold-topo';
  topo.innerHTML = `<button type="button" aria-label="Abrir o menu" data-abre>${svg('menu')}</button>
    <a href="${BASE}"><img src="${BASE}../img/logo_ev.png" alt="Coleve" width="900" height="270"></a><span id="mold-emp-m">${equipe ? 'Área interna' : empresa || ''}</span>`;
  const baixo = document.createElement('nav');
  baixo.className = 'mold-baixo';
  baixo.setAttribute('aria-label', 'Atalhos');
  const curtos = todos.filter(i => i.curto).slice(0, 4);
  baixo.innerHTML = curtos.map(i => `<a href="${BASE}${i.href}"${i.id === ativo ? ' aria-current="page"' : ''} data-id="${i.id}">${svg(i.ico)}${i.curto}</a>`).join('')
    + `<button type="button" data-abre${ativo && !curtos.some(i => i.id === ativo) ? ' aria-current="page"' : ''}>${svg('mais')}Mais</button>`;
  const veu = document.createElement('div');
  veu.className = 'mold-veu';
  document.body.prepend(aside, topo, veu);
  document.body.append(baixo);
  document.body.classList.add('mold-on');
  aside.querySelectorAll('.mold__abre').forEach(b => b.addEventListener('click', () => {
    const abrir = b.getAttribute('aria-expanded') !== 'true';
    aside.querySelectorAll('.mold__abre').forEach(x => {
      const on = x === b && abrir;
      x.setAttribute('aria-expanded', on);
      document.getElementById(x.getAttribute('aria-controls')).hidden = !on;
    });
    guardaTopico(abrir ? b.getAttribute('aria-controls') : '');
  }));
  for (const [id, n] of marcas) marcarMenu(id, n);
  let voltaFoco = null;
  const abre = v => {
    if (document.body.classList.contains('mold-aberto') === v) return;
    document.body.classList.toggle('mold-aberto', v);
    if (v) { voltaFoco = document.activeElement; (aside.querySelector('.mold__nav [aria-current]') || aside.querySelector('.mold__nav a'))?.focus(); } else voltaFoco?.focus?.();
  };
  document.querySelectorAll('[data-abre]').forEach(b => b.addEventListener('click', () => abre(true)));
  veu.addEventListener('click', () => abre(false));
  addEventListener('keydown', e => { if (e.key === 'Escape') abre(false); });
  if (!empresa && !equipe) import('./conexao.js?v=2').then(async ({ banco }) => {
    // Calculadoras só entra no menu do cliente com a chave geral ligada (calc_config, 0105)
    banco.rpc('calc_cliente_ativo').then(({ data }) => {
      if (data !== true) return;
      const aqui = location.pathname.endsWith('/calculadoras/cliente.html') ? ' aria-current="page"' : '';
      aside.querySelector('.mold__nav').insertAdjacentHTML('beforeend', `<a href="${BASE}calculadoras/cliente.html"${aqui} data-id="calculadoras">${svg('calc')}<span>Calculadoras</span></a>`);
    });
    // BPO financeiro (0128): só para o cliente que a equipe ligou
    banco.rpc('bpo_meus').then(({ data }) => {
      if (!data?.length) return;
      const aqui = location.pathname.endsWith('/bpo/cliente.html') ? ' aria-current="page"' : '';
      aside.querySelector('.mold__nav').insertAdjacentHTML('beforeend', `<a href="${BASE}bpo/cliente.html"${aqui} data-id="bpo">${svg('prop')}<span>Financeiro</span></a>`);
    });
    const { data: todas } = await banco.from('empresa').select('id,nome_fantasia,razao_social').order('criado_em');
    const data = [(todas || []).find(e => e.id === empresaAtiva()) || todas?.[0]].filter(Boolean);
    if (data?.[0] && document.getElementById('mold-emp')?.textContent === '…') nomeEmpresa(data[0].nome_fantasia || data[0].razao_social);
  });
}

// equipe: o item cujo endereço casa com mais letras da página atual
function ativoEquipe(itens) {
  const base = new URL(BASE).pathname, aqui = location.pathname.replace(/index\.html$/, '');
  const rel = aqui.startsWith(base) ? aqui.slice(base.length) : '';
  if (rel === '') return 'painel';
  if (rel.startsWith('noticias/') && /[?&]p=ev\b/.test(location.search)) return 'noticias_ev';
  return itens.filter(i => i.href && rel.startsWith(i.href)).sort((a, b) => b.href.length - a.href.length)[0]?.id || null;
}

// número ao lado do item (ex.: documentos novos). Com o tópico fechado, a soma aparece no tópico.
const marcas = new Map();
export function marcarMenu(id, n) {
  marcas.set(id, n || 0);   // guarda: a tela pode marcar antes de o menu existir
  const txt = v => v > 99 ? '99+' : v;
  document.querySelectorAll(`.mold [data-id="${id}"], .mold-baixo [data-id="${id}"]`).forEach(a => {
    a.querySelector('em')?.remove();
    if (n) a.insertAdjacentHTML('beforeend', `<em>${txt(n)}</em>`);
  });
  document.querySelectorAll('.mold__top').forEach(t => {
    const soma = [...t.querySelectorAll('a[data-id]')].reduce((s, a) => s + (marcas.get(a.dataset.id) || 0), 0);
    const em = t.querySelector('.mold__abre em');
    em.hidden = !soma; em.textContent = soma ? txt(soma) : '';
  });
}

// empresa escolhida pelo cliente com mais de uma empresa: vale em todas as telas (02/12/2026)
export const empresaAtiva = () => { try { return localStorage.getItem('coleve_empresa'); } catch { return null; } };
export const guardaEmpresa = id => { try { id ? localStorage.setItem('coleve_empresa', id) : localStorage.removeItem('coleve_empresa'); } catch {} };

export function nomeEmpresa(nome) {
  for (const id of ['mold-emp', 'mold-emp-m']) { const el = document.getElementById(id); if (el) el.textContent = nome || ''; }
}
