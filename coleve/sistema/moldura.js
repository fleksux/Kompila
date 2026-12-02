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
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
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

const atual = () => {
  const aqui = location.pathname.replace(/index\.html$/, '');
  const base = new URL(BASE).pathname;
  const rel = aqui.startsWith(base) ? aqui.slice(base.length) : '';
  return MENU_CLIENTE.find(i => i.href && rel.startsWith(i.href))?.id || (rel === '' || rel.startsWith('feed') ? 'painel' : null);
};

export function montarMoldura({ empresa } = {}) {
  if (document.querySelector('.md')) return;
  const ativo = atual();
  const link = i => `<a href="${BASE}${i.href}"${i.id === ativo ? ' aria-current="page"' : ''} data-id="${i.id}">${svg(i.ico)}<span>${i.nome}</span></a>`;
  const aside = document.createElement('aside');
  aside.className = 'md';
  aside.setAttribute('aria-label', 'Menu da Área do cliente');
  aside.innerHTML = `
    <a class="md__marca" href="${BASE}"><img src="${BASE}../img/logo_ev.png" alt="Coleve eletromobilidade" width="900" height="270"></a>
    <div class="md__emp"><small>Área do cliente</small><b id="md-emp">${empresa || '…'}</b></div>
    <nav class="md__nav">${MENU_CLIENTE.slice(0, 4).map(link).join('')}
      <p class="md__grupo">Acompanhar</p>${MENU_CLIENTE.slice(4).map(link).join('')}</nav>
    <div class="md__eu"></div>`;
  // nome, avatar e Sair da página vêm junto (mesmos elementos, mesmos ids)
  const eu = aside.querySelector('.md__eu');
  const velho = document.querySelector('header.barra');
  const av = document.getElementById('avatar'), nome = document.getElementById('nome'), sair = document.getElementById('sair');
  const quem = document.createElement('div');
  if (av) eu.append(av); else eu.insertAdjacentHTML('beforeend', '<span class="avatar" id="avatar">·</span>');
  if (nome) quem.append(nome); else quem.insertAdjacentHTML('beforeend', '<b id="nome">…</b>');
  quem.insertAdjacentHTML('beforeend', '<small>Cliente</small>');
  eu.append(quem);
  if (sair) eu.append(sair); else eu.insertAdjacentHTML('beforeend', '<button class="sair" id="sair" type="button">Sair</button>');
  if (!sair) eu.querySelector('#sair').addEventListener('click', async () => {
    const { banco } = await import('./conexao.js?v=2'); await banco.auth.signOut(); location.replace(BASE + '../entrar/');
  });
  velho?.setAttribute('hidden', '');

  const topo = document.createElement('div');
  topo.className = 'md-topo';
  topo.innerHTML = `<button type="button" aria-label="Abrir o menu" data-abre>${svg('menu')}</button>
    <a href="${BASE}"><img src="${BASE}../img/logo_ev.png" alt="Coleve" width="900" height="270"></a><span id="md-emp-m">${empresa || ''}</span>`;
  const baixo = document.createElement('nav');
  baixo.className = 'md-baixo';
  baixo.setAttribute('aria-label', 'Atalhos');
  baixo.innerHTML = MENU_CLIENTE.slice(0, 4).map(i => `<a href="${BASE}${i.href}"${i.id === ativo ? ' aria-current="page"' : ''} data-id="${i.id}">${svg(i.ico)}${i.curto}</a>`).join('')
    + `<button type="button" data-abre${['processos', 'reunioes', 'videos'].includes(ativo) ? ' aria-current="page"' : ''}>${svg('mais')}Mais</button>`;
  const veu = document.createElement('div');
  veu.className = 'md-veu';
  document.body.prepend(aside, topo, veu);
  document.body.append(baixo);
  document.body.classList.add('md-on');
  const abre = v => document.body.classList.toggle('md-aberto', v);
  document.querySelectorAll('[data-abre]').forEach(b => b.addEventListener('click', () => abre(true)));
  veu.addEventListener('click', () => abre(false));
  addEventListener('keydown', e => { if (e.key === 'Escape') abre(false); });
  if (!empresa) import('./conexao.js?v=2').then(async ({ banco }) => {
    const { data } = await banco.from('empresa').select('nome_fantasia,razao_social').order('criado_em').limit(1);
    if (data?.[0] && document.getElementById('md-emp')?.textContent === '…') nomeEmpresa(data[0].nome_fantasia || data[0].razao_social);
  });
}

// número ao lado do item (ex.: documentos novos)
export function marcarMenu(id, n) {
  document.querySelectorAll(`.md [data-id="${id}"], .md-baixo [data-id="${id}"]`).forEach(a => {
    a.querySelector('em')?.remove();
    if (n) a.insertAdjacentHTML('beforeend', `<em>${n > 99 ? '99+' : n}</em>`);
  });
}

export function nomeEmpresa(nome) {
  for (const id of ['md-emp', 'md-emp-m']) { const el = document.getElementById(id); if (el) el.textContent = nome || ''; }
}
