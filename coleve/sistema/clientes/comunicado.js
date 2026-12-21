// Sistema Coleve · comunicado interno em imagem (Manu aprovou o visual em 21/12/2026 20h05)
// Lê o texto que o Manu revisou na janela (linhas "• Rótulo: valor") e desenha o cartão da Coleve: faixa azul com a marca,
// selo lima, caixinhas das informações, fluxo em 3 passos e rodapé. Sai em PNG para ir anexado no WhatsApp e no e-mail.
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const b64 = buf => { let s = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };

const DESTAQUE = /^(valor do honorário|honorário|honorário mensal|comissão|comissão de vocês|valor)$/i;
const LARGO = /^(empresa|razão social|cliente|responsável|endereço|atividade principal|parceiro|peculiaridades|observação|contato|sócio.*|honorário.*|valor do honorário)$/i;

const VISUAL = {
  financeiro: { tag: 'Financeiro · Omie e cobrança', h1: 'Novo cliente na Coleve', sub: 'Cadastro na Omie, recorrência e boleto.', fluxoT: 'O que fazer',
    fluxo: v => [['Cadastrar na Omie', 'Dados do cliente acima'], ['Criar a recorrência', 'Conforme o contrato'], ['Enviar o boleto', `1º vencimento ${v('primeiro vencimento')}`]],
    nota: 'O contrato já foi feito e enviado para assinatura pelo sistema da Coleve.' },
  folha: { tag: 'Folha · Pró-labore', h1: 'Iniciar pró-labore', sub: 'Um salário mínimo para a empresa abaixo.', fluxoT: 'O que fazer',
    fluxo: v => [['Cadastrar o sócio', 'Com o RG em anexo'], ['Lançar o pró-labore', `Vigência ${v('vigência')}`], ['Enviar as guias', 'INSS do pró-labore']],
    nota: 'O RG do sócio segue em anexo. A procuração do certificado é feita pela Coleve.' },
  parceiro: { tag: 'Parceiro · Comissão', h1: 'Cliente fechado!', sub: 'Obrigado pela parceria. Segue o resumo da comissão.', fluxoT: 'Como funciona',
    fluxo: v => [['Cliente fechou', 'Contrato enviado'], ['1º pagamento', `Vencimento ${(v('comissão de vocês').match(/\d{2}\/\d{2}\/\d{4}/) || [v('a partir de')])[0]}`], ['Sua comissão', '10% de cada mensalidade paga']],
    nota: 'Qualquer dúvida sobre o repasse, é só chamar a Coleve.' },
  geral: { tag: 'Equipe · Entrada do cliente', h1: 'Novo cliente na Coleve', sub: 'Boas-vindas! Cada área já tem as suas tarefas.', fluxoT: 'Como segue',
    fluxo: v => [['Onboarding no sistema', 'Tarefas de cada área'], ['Documentos e acessos', 'Com o contato do cliente'], ['Início do atendimento', v('início do atendimento')]],
    nota: 'Dúvidas sobre o cliente: falar com o Emmanuel.' }
};

const CSS = `
.cv{width:1080px;background:#fff;font-family:ColeveG,system-ui,sans-serif;color:#14213D;box-sizing:border-box}
.cv *{box-sizing:border-box;margin:0}
.cv-top{background:#1A71FF;color:#fff;padding:52px 72px 56px;position:relative;overflow:hidden}
.cv-top img{height:58px;display:block}
.cv-tag{display:inline-block;margin-top:40px;background:#B9FC01;color:#0B2A66;font-weight:700;font-size:22px;letter-spacing:.08em;text-transform:uppercase;padding:10px 18px;border-radius:999px}
.cv-top h1{font-size:64px;line-height:1.05;font-weight:800;margin-top:22px}
.cv-top p{font-size:26px;opacity:.9;margin-top:14px}
.cv-asa{position:absolute;right:-120px;top:-80px;width:420px;height:420px;border-radius:50%;border:70px solid rgba(185,252,1,.18)}
.cv-corpo{padding:48px 72px 40px}
.cv h2{font-size:22px;letter-spacing:.1em;text-transform:uppercase;color:#1A71FF;font-weight:700;margin:0 0 18px}
.cv-grade{display:grid;grid-template-columns:1fr 1fr;grid-auto-flow:dense;gap:14px;margin-bottom:40px}
.cv-it{background:#F4F7FD;border-radius:16px;padding:18px 22px}
.cv-it.l{grid-column:1/3}
.cv-it small{display:block;font-size:17px;color:#5B6B8C;font-weight:600;margin-bottom:6px}
.cv-it b{font-size:24px;font-weight:700;line-height:1.25;word-break:break-word}
.cv-it.d{background:#0B2A66;color:#fff}.cv-it.d small{color:#B9FC01}
.cv-fluxo{display:flex}
.cv-passo{flex:1;border:2px solid #1A71FF;border-radius:18px;padding:22px 20px}
.cv-passo i{display:flex;width:40px;height:40px;border-radius:50%;background:#1A71FF;color:#fff;font-style:normal;font-weight:800;font-size:20px;align-items:center;justify-content:center;margin-bottom:14px}
.cv-passo b{display:block;font-size:23px;line-height:1.2}
.cv-passo span{display:block;font-size:18px;color:#5B6B8C;margin-top:8px;line-height:1.3}
.cv-seta{width:44px;display:flex;align-items:center;justify-content:center;color:#1A71FF;font-size:34px;font-weight:800}
.cv-nota{margin-top:28px;background:#F4FFD9;border-left:8px solid #B9FC01;border-radius:12px;padding:18px 22px;font-size:21px;line-height:1.35}
.cv-pe{padding:26px 72px;border-top:1px solid #E3E9F5;display:flex;justify-content:space-between;font-size:18px;color:#5B6B8C}
.cv-pe b{color:#1A71FF}`;

let recursos = null;
async function carregaRecursos() {
  if (recursos) return recursos;
  const [fonte, logo] = await Promise.all([
    fetch(new URL('../../fonts/Gabarito-VariableFont_wght.ttf', import.meta.url)).then(r => r.arrayBuffer()),
    fetch(new URL('../../img/logo_contabilidade.svg', import.meta.url)).then(r => r.text())
  ]);
  const ff = new FontFace('ColeveG', fonte); await ff.load(); document.fonts.add(ff);
  recursos = { fonte64: b64(fonte), logo: 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(logo.replace(/#1a71ff/gi, '#ffffff')))) };
  return recursos;
}

// "• Rótulo: valor" -> [rótulo, valor], só antes da parte de ações ("*O que fazer*")
export function lerItens(texto) {
  const antes = texto.split(/\n\s*\*O que fazer\*/i)[0];
  return antes.split('\n').map(l => l.match(/^\s*[•\-]\s*([^:]{1,40}):\s*(.+)$/)).filter(Boolean).map(m => [m[1].trim(), m[2].trim()]);
}

function html(modelo, texto, logo) {
  const V = VISUAL[modelo] || VISUAL.geral, itens = lerItens(texto);
  const v = r => (itens.find(([k]) => k.toLowerCase() === r) || [, '(preencher)'])[1];
  const hoje = new Date().toLocaleDateString('pt-BR');
  return `<div class="cv"><div class="cv-top"><div class="cv-asa"></div><img src="${logo}" alt="Coleve"><span class="cv-tag">${esc(V.tag)}</span><h1>${esc(V.h1)}</h1><p>${esc(V.sub)}</p></div>
  <div class="cv-corpo"><h2>Informações</h2><div class="cv-grade">${itens.map(([k, val]) => `<div class="cv-it${LARGO.test(k) || val.length > 26 ? ' l' : ''}${DESTAQUE.test(k) ? ' d' : ''}"><small>${esc(k)}</small><b>${esc(val)}</b></div>`).join('')}</div>
  <h2>${esc(V.fluxoT)}</h2><div class="cv-fluxo">${V.fluxo(v).map(([b, s], i) => `${i ? '<div class="cv-seta">›</div>' : ''}<div class="cv-passo"><i>${i + 1}</i><b>${esc(b)}</b><span>${esc(s)}</span></div>`).join('')}</div>
  <div class="cv-nota">${esc(V.nota)}</div></div><div class="cv-pe"><span>Comunicado interno · ${hoje}</span><b>coleve.com.br</b></div></div>`;
}

// PNG do comunicado (1080 px de largura, altura do conteúdo)
export async function comunicadoPng(modelo, texto) {
  const { fonte64, logo } = await carregaRecursos();
  const corpo = html(modelo, texto, logo);
  const medir = document.createElement('div');
  medir.style.cssText = 'position:fixed;left:-20000px;top:0;width:1080px';
  medir.innerHTML = `<style>${CSS}</style>${corpo}`;
  document.body.appendChild(medir);
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const h = Math.ceil(medir.querySelector('.cv').getBoundingClientRect().height);
  medir.remove();
  const xhtml = new XMLSerializer().serializeToString(new DOMParser().parseFromString(`<div xmlns="http://www.w3.org/1999/xhtml"><style>@font-face{font-family:ColeveG;src:url(data:font/ttf;base64,${fonte64})}${CSS}</style>${corpo}</div>`, 'text/html').body.firstChild);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="${h}"><foreignObject width="100%" height="100%">${xhtml}</foreignObject></svg>`;
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await img.decode();
  const c = document.createElement('canvas'); c.width = 1080; c.height = h;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 1080, h); g.drawImage(img, 0, 0);
  return await new Promise((ok, erro) => c.toBlob(b => b ? ok(b) : erro(new Error('não deu para gerar a imagem')), 'image/png'));
}
