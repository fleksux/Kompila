// Sistema Coleve · o "WhatsApp interno" no canto de toda tela da equipe.
// Abre as conversas por cima (iframe em modo mini), sem sair do que está fazendo.
import { banco, quemSou } from './conexao.js?v=2';

const eu = await quemSou().catch(() => null);
if (eu?.pessoa?.tipo === 'equipe') {
  // moldura (menu lateral) em toda tela da equipe, 02/12/2026
  const { montarMoldura, marcarMenu } = await import('./moldura.js?v=21');
  montarMoldura({ equipe: eu.pessoa });
  // marketing não vê dado de cliente: some o Clientes do menu (no celular, a barra fica com 5)
  if (eu.pessoa.area === 'marketing' && !['admin', 'gestor'].includes(eu.pessoa.papel)) {
    document.querySelectorAll('.barra__nav a[href$="clientes/"], .barra__nav a[href$="propostas/"]').forEach(a => a.remove());
    document.querySelectorAll('.barra__nav').forEach(n => n.style.setProperty('grid-template-columns', 'repeat(5,1fr)', 'important'));
  }
  const base = new URL('conversas/?mini=1', import.meta.url).href;
  document.head.insertAdjacentHTML('beforeend', `<style>
    .cc-bot{position:fixed;right:20px;bottom:20px;z-index:60;width:48px;height:48px;border:0;border-radius:50%;background:#14171C;box-shadow:0 6px 18px rgb(16 24 40 / .22);cursor:pointer;display:grid;place-items:center;transition:transform .2s}
    .cc-bot:hover{transform:scale(1.06)}
    .cc-bot svg{width:22px;height:22px;fill:none;stroke:#fff;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
    .cc-bot b{position:absolute;top:-2px;right:-2px;min-width:20px;height:20px;padding:0 5px;border-radius:999px;background:#B9FC01;color:#14171C;font:700 11px Gabarito,sans-serif;display:grid;place-items:center;box-shadow:0 0 0 2px #fff}
    .cc-bot b:empty{display:none}
    .cc-painel{position:fixed;right:20px;bottom:80px;z-index:60;width:min(400px,calc(100vw - 24px));height:min(620px,calc(100vh - 120px));border-radius:14px;overflow:hidden;background:#fff;display:flex!important;flex-direction:column;box-shadow:0 18px 50px rgb(16 24 40 / .22);outline:1px solid #E6E8EC;transform-origin:bottom right;transition:transform .2s,opacity .2s}
    .cc-painel[hidden]{transform:scale(.9);opacity:0;pointer-events:none}
    .cc-painel iframe{flex:1;width:100%;border:0;display:block}
    .cc-topo{display:flex;align-items:center;gap:8px;padding:10px 10px 10px 16px;background:#14171C;color:#fff}
    .cc-topo b{flex:1;font:800 14px Gabarito,sans-serif}
    .cc-abrir{height:28px;padding:0 12px;border-radius:999px;background:rgb(255 255 255 / .14);color:#fff;font:700 12px Gabarito,sans-serif;text-decoration:none;display:grid;place-items:center;z-index:2}
    .cc-fechar{width:28px;height:28px;border:0;border-radius:50%;background:rgb(255 255 255 / .14);color:#fff;font-size:18px;cursor:pointer}
    @media (max-width:600px){.cc-painel{right:0;bottom:0;width:100vw;height:100dvh;border-radius:0}.cc-bot{right:16px;bottom:16px}}
  </style>`);
  document.body.insertAdjacentHTML('beforeend', `
    <button class="cc-bot" id="cc-bot" type="button" aria-label="Conversas do time" aria-expanded="false"><svg viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4V5Z"/><path d="M8 9h8M8 12h5"/></svg><b id="cc-n"></b></button>
    <div class="cc-painel" id="cc-painel" hidden role="dialog" aria-label="Conversas">
      <div class="cc-topo"><b>Conversas do time</b><a class="cc-abrir" href="${base.replace('?mini=1', '')}" title="Abrir em tela cheia">Tela cheia</a>
      <button class="cc-fechar" id="cc-fechar" type="button" aria-label="Fechar">×</button></div>
    </div>`);
  const bot = document.getElementById('cc-bot'), painel = document.getElementById('cc-painel'), n = document.getElementById('cc-n');
  let carregado = false;
  const abre = aberto => {
    painel.hidden = !aberto; bot.setAttribute('aria-expanded', aberto);
    if (aberto && !carregado) { painel.insertAdjacentHTML('beforeend', `<iframe src="${base}" title="Conversas do time"></iframe>`); carregado = true; }
  };
  bot.onclick = () => abre(painel.hidden);
  document.getElementById('cc-fechar').onclick = () => abre(false);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !painel.hidden) abre(false); });

  // não lidas: conta no banco e escuta mensagem nova; o mesmo número vai no item Conversas do menu
  const poe = t => { n.textContent = t || ''; marcarMenu('conversas', t || 0); };
  const conta = async () => {
    const { data } = await banco.rpc('meus_canais');
    const t = (data || []).reduce((s, c) => s + c.nao_lidas, 0);
    poe(t);
  };
  window.addEventListener('message', e => { if (e.origin === location.origin && 'coleveNaoLidas' in (e.data || {})) poe(e.data.coleveNaoLidas); });
  banco.channel('coleve-canto').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'mensagem' },
    ({ new: m }) => { if (m.autor_id !== eu.pessoa.id && painel.hidden) poe((+n.textContent || 0) + 1); }).subscribe();
  conta();

  // conta como online pros outros enquanto qualquer tela do sistema estiver aberta
  const presenca = banco.channel('coleve-online', { config: { presence: { key: eu.pessoa.id } } });
  presenca.subscribe(st => { if (st === 'SUBSCRIBED') presenca.track({ em: new Date().toISOString() }); });
}
