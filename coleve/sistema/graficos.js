// Sistema Coleve · gráficos (02/12/2026). SVG puro, sem biblioteca.
// Régua: barra de até 24 px, ponta arredondada 4 px e base reta, grade fina, 2 px de vão entre blocos,
// texto sempre na cor de texto (nunca na cor da série), dica ao passar o mouse e tabela escondida
// pra leitor de tela. Redesenha quando muda a largura.

const NS = 'http://www.w3.org/2000/svg';
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const T = { txt: '#1F2328', txt2: '#4B5563', txt3: '#8A919C', grade: '#EEF0F3', base: '#D9DDE3', sup: '#FFFFFF' };

// passo "redondo" pro eixo: 1, 2, 2.5, 5 x 10^n
function passo(max, n = 4) {
  if (max <= 0) return 1;
  const bruto = max / n, p = 10 ** Math.floor(Math.log10(bruto));
  return [1, 2, 2.5, 5, 10].map(m => m * p).find(s => s >= bruto);
}
const compacto = v => v >= 1e6 ? (v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mi'
  : v >= 1e4 ? (v / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 0 }) + ' mil'
  : v.toLocaleString('pt-BR', { maximumFractionDigits: 0 });

// coluna com só o topo arredondado (base reta no eixo)
function colPath(x, y, w, h, r = 4) {
  if (h <= 0) return '';
  r = Math.min(r, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

function dica(el) {
  let d = el.querySelector('.gf-dica');
  if (!d) { d = document.createElement('div'); d.className = 'gf-dica'; d.hidden = true; d.setAttribute('aria-hidden', 'true'); el.append(d); }
  return {
    mostra(html, x, y) {
      d.innerHTML = html; d.hidden = false;
      const w = el.clientWidth, dw = d.offsetWidth;
      d.style.left = Math.max(0, Math.min(w - dw, x - dw / 2)) + 'px';
      d.style.top = Math.max(0, y - d.offsetHeight - 10) + 'px';
    },
    esconde() { d.hidden = true; }
  };
}

function tabelaEscondida(el, titulo, cab, linhas) {
  el.querySelector('.gf-tab')?.remove();
  el.insertAdjacentHTML('beforeend', `<table class="gf-tab"><caption>${esc(titulo)}</caption><thead><tr>${cab.map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead>
    <tbody>${linhas.map(l => `<tr>${l.map((c, i) => i ? `<td>${esc(c)}</td>` : `<th scope="row">${esc(c)}</th>`).join('')}</tr>`).join('')}</tbody></table>`);
}

function observa(el, desenha) {
  let w = 0;
  const ro = new ResizeObserver(() => { if (el.clientWidth !== w) { w = el.clientWidth; desenha(); } });
  ro.observe(el);
}

/* Colunas de uma série (ou empilhadas, quando `series` tem mais de uma).
   dados: [{ rotulo, valores: [n, ...], dica? }]   series: [{ nome, cor }]
   formato: v => texto   destaque: índice da coluna marcada (rótulo de valor em cima)   altura: px */
export function colunas(el, { dados, series, formato = compacto, destaque = null, altura = 220, titulo = '' }) {
  el.classList.add('gf');
  const pilha = series.length > 1;
  const desenha = () => {
    el.querySelector('svg')?.remove();
    const W = Math.max(el.clientWidth, 240), H = altura;
    const totais = dados.map(d => d.valores.reduce((a, b) => a + (b || 0), 0));
    const st = Math.max(1, passo(Math.max(...totais, 1))), topo = Math.ceil(Math.max(...totais, 1) / st) * st;
    const ticks = []; for (let v = 0; v <= topo + 1e-9; v += st) ticks.push(v);
    const eixoW = Math.max(...ticks.map(t => formato(t).length)) * 6.4 + 8;
    const m = { t: destaque != null ? 22 : 10, r: 4, b: 26, l: eixoW };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const banda = iw / dados.length, bw = Math.min(24, banda * 0.62);
    const y = v => m.t + ih - (v / topo) * ih;
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.setAttribute('width', W); s.setAttribute('height', H);
    s.setAttribute('role', 'img'); s.setAttribute('aria-label', titulo);
    let h = '';
    for (const t of ticks) {
      h += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(t)}" y2="${y(t)}" stroke="${t ? T.grade : T.base}" stroke-width="1" shape-rendering="crispEdges"/>`;
      h += `<text x="${m.l - 8}" y="${y(t) + 4}" text-anchor="end" font-size="11" fill="${T.txt3}" style="font-variant-numeric:tabular-nums">${esc(formato(t))}</text>`;
    }
    const pular = banda < 30 ? Math.ceil(30 / banda) : 1;
    dados.forEach((d, i) => {
      const cx = m.l + banda * i + banda / 2, x = cx - bw / 2;
      let acc = 0;
      d.valores.forEach((v, k) => {
        if (!v) return;
        const y0 = y(acc), y1 = y(acc + v);
        acc += v;
        const ultimo = d.valores.slice(k + 1).every(z => !z);
        const gap = pilha && acc - v > 0 ? 2 : 0;   // vão de 2 px entre blocos da pilha
        const hh = y0 - y1 - gap;
        h += ultimo ? `<path d="${colPath(x, y1, bw, hh)}" fill="${series[k].cor}"/>`
                    : `<rect x="${x}" y="${y1}" width="${bw}" height="${Math.max(hh, 0)}" fill="${series[k].cor}"/>`;
      });
      if (i % pular === 0 || i === dados.length - 1)
        h += `<text x="${cx}" y="${H - 8}" text-anchor="middle" font-size="11" fill="${i === destaque ? T.txt : T.txt3}" font-weight="${i === destaque ? 600 : 400}">${esc(d.rotulo)}</text>`;
      if (i === destaque && totais[i])
        h += `<text x="${cx}" y="${y(totais[i]) - 7}" text-anchor="middle" font-size="11" font-weight="600" fill="${T.txt}">${esc(formato(totais[i]))}</text>`;
      h += `<rect class="gf-alvo" data-i="${i}" x="${m.l + banda * i}" y="${m.t}" width="${banda}" height="${ih}" fill="transparent"/>`;
    });
    s.innerHTML = h;
    el.prepend(s);
    const tip = dica(el);
    const marca = i => s.querySelectorAll('.gf-alvo').forEach(a => a.setAttribute('fill', +a.dataset.i === i ? 'rgb(26 113 255 / .06)' : 'transparent'));
    const sobre = i => {
      const d = dados[i];
      marca(i);
      tip.mostra(d.dica || `<b>${esc(d.rotulo)}</b>${series.map((se, k) => `<span><i style="background:${se.cor}"></i>${esc(se.nome)}: ${esc(formato(d.valores[k] || 0))}</span>`).join('')}`,
        m.l + banda * i + banda / 2, y(totais[i]));
    };
    s.querySelectorAll('.gf-alvo').forEach(a => { a.addEventListener('pointerenter', () => sobre(+a.dataset.i)); });
    s.addEventListener('pointerleave', () => { tip.esconde(); marca(-1); });
  };
  observa(el, desenha);
  tabelaEscondida(el, titulo, ['', ...series.map(s => s.nome)], dados.map(d => [d.rotulo, ...d.valores.map(v => formato(v || 0))]));
}

// legenda (2 séries ou mais)
export function legenda(series) {
  return `<ul class="gf-leg">${series.map(s => `<li><i style="background:${s.cor}"></i>${esc(s.nome)}</li>`).join('')}</ul>`;
}

// barra fina dividida em partes (um todo): [{ valor, cor, nome }]
export function barraPartes(partes, { alto = 8 } = {}) {
  const tot = partes.reduce((a, p) => a + p.valor, 0) || 1;
  const vivos = partes.filter(p => p.valor > 0);
  const nome = partes.map(p => `${p.nome}: ${p.valor}`).join(', ');
  return `<span class="gf-partes" style="height:${alto}px" role="img" aria-label="${esc(nome)}">${vivos.map(p =>
    `<i style="flex:${p.valor / tot};background:${p.cor}" title="${esc(p.nome)}: ${p.valor}"></i>`).join('')}</span>`;
}

/* Barras deitadas empilhadas, em HTML (nome à esquerda, total à direita).
   dados: [{ rotulo, valores: [n, ...], href? }]   series: [{ nome, cor }] */
export function barrasDeitadas(dados, series, { max = null, rotulo2 = 'atr.' } = {}) {
  const tot = d => d.valores.reduce((a, b) => a + (b || 0), 0);
  const M = max || Math.max(1, ...dados.map(tot));
  return `<ul class="gf-bd">${dados.map(d => {
    const t = tot(d);
    const partes = d.valores.map((v, k) => v ? `<i style="width:${v / M * 100}%;background:${series[k].cor}" title="${esc(series[k].nome)}: ${v}"></i>` : '').join('');
    const nome = series.map((s, k) => `${s.nome}: ${d.valores[k] || 0}`).join(', ');
    const rot = d.href ? `<a href="${esc(d.href)}">${esc(d.rotulo)}</a>` : esc(d.rotulo);
    return `<li><span class="gf-bd__r">${rot}</span><span class="gf-bd__b" role="img" aria-label="${esc(d.rotulo)}: ${esc(nome)}">${partes}</span><span class="gf-bd__v">${t}${d.valores[1] && rotulo2 ? ` <small>${d.valores[1]} ${rotulo2}</small>` : ''}</span></li>`;
  }).join('')}</ul>`;
}
