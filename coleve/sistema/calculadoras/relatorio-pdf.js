// Sistema Coleve · planejamento tributário · relatório em PDF com a arte da Coleve. Gerado no navegador, sem serviço externo.
// Recebe o resultado de motor-regimes.js; tipo: comparativo, simples, presumido ou real.
import { REGIMES, TRIBUTOS, MESES } from './motor-regimes.js?v=2';
import { brl, pct, diaBR, CALCULOS, EXPLICA, GLOSSARIO, naoDefinido, FORA_DA_CONTA, AVISO, fraseAtual, frasePrazo, frasesSensibilidade, frasesBase, fraseMargem, frasesSocio, faltaPeso } from './plan-textos.js?v=2';

export const TIPOS = { comparativo: 'comparar', simples: 'simples', presumido: 'presumido', real: 'real' };
const AQUI = import.meta.url, pega = f => fetch(new URL('./pdflib/' + f, AQUI)).then(r => { if (!r.ok) throw new Error('arquivo ' + f); return r.arrayBuffer(); });
let pronto;
const carrega = () => pronto ||= (async () => {
  const lib = await import('./pdflib/pdf-lib.esm.min.js');
  if (!globalThis.fontkit) await new Promise((ok, falha) => { const s = document.createElement('script'); s.src = new URL('./pdflib/fontkit.umd.min.js', AQUI); s.onload = ok; s.onerror = () => falha(new Error('fontkit')); document.head.append(s); });
  const [texto, negrito, titulo, branca, cor] = await Promise.all(['texto.ttf', 'negrito.ttf', 'titulo.ttf', 'logo_branca.png', 'logo_cor.png'].map(pega));
  return { lib, fontkit: globalThis.fontkit, texto, negrito, titulo, branca, cor };
})().catch(e => { pronto = null; throw e; });

export async function gerarPDF(dados, rec) {
  const { lib, fontkit, ...A } = rec || await carrega(), { PDFDocument, rgb } = lib;
  const { r, nome, tipo, data, conferido, fontes = [], observacao } = dados, calc = CALCULOS[TIPOS[tipo]], ids = calc.ids;
  const pdf = await PDFDocument.create(); pdf.registerFontkit(fontkit);
  const [F, N, T] = await Promise.all([A.texto, A.negrito, A.titulo].map(b => pdf.embedFont(b))), branca = await pdf.embedPng(A.branca), cor = await pdf.embedPng(A.cor);
  pdf.setTitle(`Planejamento tributário 2027: ${calc.curto}`); pdf.setAuthor('Coleve Contabilidade'); pdf.setLanguage('pt-BR');
  const hex = h => rgb(...[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255));
  const [AZUL, NAVY, LIMA, GRAFITE, CINZA, GELO, FIO, BRANCO] = ['#1A71FF', '#071A44', '#B9FC01', '#282828', '#5F6B7E', '#F1F5FC', '#D9E1EE', '#FFFFFF'].map(hex);
  const L = 595.28, H = 841.89, M = 44, W = L - 2 * M, tem = new Set(F.getCharacterSet()); let p, y;
  const limpa = t => [...String(t ?? '').replace(/\s+/g, ' ')].map(c => tem.has(c.codePointAt(0)) ? c : '').join('');
  const larg = (t, s, f = F) => f.widthOfTextAtSize(limpa(t), s);
  const escreve = (t, x, yy, s = 10, f = F, c = GRAFITE) => p.drawText(limpa(t), { x, y: yy, size: s, font: f, color: c });
  const direita = (t, x, yy, s, f, c) => escreve(t, x - larg(t, s, f), yy, s, f, c);
  const quebra = (t, w, s, f = F) => { const ls = []; let l = ''; for (const q of limpa(t).split(/(?<!R\$) /)) { const n = l ? l + ' ' + q : q; if (l && larg(n, s, f) > w) { ls.push(l); l = q; } else l = n; } if (l) ls.push(l); return ls; };
  const nova = () => { p = pdf.addPage([L, H]); y = H - 48; const g = cor.scaleToFit(64, 18); p.drawImage(cor, { x: M, y: y - 6, ...g }); direita(`Planejamento tributário 2027 · ${calc.curto}`, L - M, y, 8.5, F, CINZA); y -= 18; p.drawLine({ start: { x: M, y }, end: { x: L - M, y }, thickness: .7, color: FIO }); y -= 22; };
  const cabe = h => { if (y - h < 62) nova(); };
  const par = (t, { x = M, w = W, s = 10, f = F, c = GRAFITE, lin = s * 1.38, depois = 6 } = {}) => { for (const l of quebra(t, w, s, f)) { cabe(lin); escreve(l, x, y - s, s, f, c); y -= lin; } y -= depois; };
  const titulo = (t, junto = 60) => { y -= 8; cabe(28 + junto); escreve(t, M, y - 14, 14, T, NAVY); y -= 26; };
  const item = t => { const ls = quebra(t, W - 14, 9.5); cabe(Math.min(ls.length, 2) * 13.2); p.drawCircle({ x: M + 3, y: y - 6, size: 1.8, color: AZUL }); par(t, { x: M + 14, w: W - 14, s: 9.5, lin: 13.2, depois: 4 }); };

  // ---------- abertura ----------
  p = pdf.addPage([L, H]); const cab = 168;
  p.drawRectangle({ x: 0, y: H - cab, width: L, height: cab, color: NAVY }); p.drawRectangle({ x: 0, y: H - cab - 4, width: L, height: 4, color: LIMA });
  const lg = branca.scaleToFit(120, 32); p.drawImage(branca, { x: M, y: H - 38 - lg.height, ...lg });
  direita(diaBR(data), L - M, H - 56, 10, F, hex('#C9D6F2'));
  escreve('Planejamento tributário 2027', M, H - 108, 24, T, BRANCO);
  let sub = `${calc.curto} · ${nome}`; while (larg(sub, 12) > W) sub = sub.slice(0, -2); escreve(sub, M, H - 130, 12, F, hex('#C9D6F2'));
  const en = r.entrada; escreve(`Faturamento de ${brl(en.ano)} ${en.meses < 12 ? `em ${en.meses} meses` : 'no ano'} (média de ${brl(en.media)} por mês)`, M, H - 149, 10, F, hex('#C9D6F2'));
  y = H - cab - 26;

  // ---------- destaque ----------
  const podem = ids.filter(k => r.regimes[k].pode).sort((a, b) => r.regimes[a].liquido - r.regimes[b].liquido), foco = podem[0], R = foco && r.regimes[foco];
  {
    const frases = (tipo === 'comparativo' ? [fraseAtual(r), frasePrazo(r)] : ids.length > 1 ? [`A menor das duas formas nesta simulação. ${EXPLICA[foco] || ''}`] : [EXPLICA[ids[0]]]).filter(Boolean);
    const ls = frases.flatMap(t => quebra(t, W - 36, 10)), h = 84 + ls.length * 14;
    p.drawRectangle({ x: M, y: y - h, width: W, height: h, color: GELO }); p.drawRectangle({ x: M, y: y - h, width: 4, height: h, color: AZUL });
    escreve(!R ? 'Não disponível para esta empresa' : tipo === 'comparativo' ? 'O menor nesta simulação' : ids.length > 1 ? 'A menor forma nesta simulação' : 'Total de impostos', M + 18, y - 20, 9.5, N, AZUL);
    escreve(R ? R.nome : calc.curto, M + 18, y - 44, 20, T, NAVY);
    if (R) { direita(`${brl(R.liquido)} no ano`, L - M - 16, y - 44, 16, T, NAVY); direita(`${brl(R.liquido / en.meses)} por mês · ${pct(R.carga, 2)} do faturamento`, L - M - 16, y - 62, 10, F, CINZA); }
    let yy = y - 80; for (const l of R ? ls : quebra(r.regimes[ids[0]].motivos.join(' '), W - 36, 10)) { escreve(l, M + 18, yy, 10); yy -= 14; }
    y -= h + 18;
  }
  const falta = faltaPeso(r, ids);
  if (falta.length) par(`Estimativa inicial. Ainda faltam dados da empresa: ${falta.join(', ')}. ${ids.includes('real') && fraseMargem(r) ? fraseMargem(r) + ' ' : ''}Veja adiante o que foi presumido.`, { s: 9.5, f: N, c: hex('#7A5A00'), depois: 8 });

  // ---------- barras ----------
  if (ids.length > 1) {
    titulo(ids.length > 2 ? 'Quanto cada regime custa no ano' : 'Quanto cada forma custa no ano', 100); const max = Math.max(...ids.map(k => r.regimes[k].liquido), 1), x0 = M + 112, wB = W - 112 - 150;
    for (const k of ids) { const x = r.regimes[k], alt = x.pode ? 24 : 24 + quebra(x.motivos[0], W - 112, 8.5).length * 11; cabe(alt);
      escreve(x.nome, M, y - 12, 10.5, k === foco ? N : F); p.drawRectangle({ x: x0, y: y - 16, width: Math.max(2, wB * x.liquido / max), height: 14, color: !x.pode ? FIO : k === foco ? AZUL : hex('#A9C8FF') });
      direita(`${brl(x.liquido)}  (${pct(x.carga, 1)})`, L - M, y - 12, 10, k === foco ? N : F, x.pode ? GRAFITE : CINZA); y -= 24;
      if (!x.pode) par('Não disponível. ' + x.motivos[0], { x: x0, w: W - 112, s: 8.5, c: CINZA, lin: 11, depois: 0 }); }
    y -= 6;
  }

  // ---------- tabela ----------
  const tabela = (linhas, { primeira = 150 } = {}) => { const cw = (W - primeira) / ids.length; linhas.forEach(([rot, vs, forte, topo]) => { const fs = ids.length > 2 ? 9.2 : 10, qs = quebra(rot, primeira - 8, fs, forte ? N : F), h = 8 + Math.max(1, qs.length) * 11.5; cabe(h);
    if (topo) p.drawRectangle({ x: M, y: y - h, width: W, height: h, color: GELO });
    qs.forEach((l, i) => escreve(l, M + 4, y - 12.5 - i * 11.5, fs, forte ? N : F)); vs.forEach((v, i) => direita(v, M + primeira + cw * (i + 1) - 4, y - 12.5, fs, forte ? N : F)); y -= h; p.drawLine({ start: { x: M, y }, end: { x: L - M, y }, thickness: .5, color: FIO }); }); y -= 8; };
  titulo('Imposto por imposto, no ano', 120);
  const ls = [['', ids.map(k => REGIMES[k]), true, true]];
  for (const [t, n] of Object.entries(TRIBUTOS)) if (ids.some(k => r.regimes[k].tributos[t])) ls.push([n, ids.map(k => brl(r.regimes[k].tributos[t]))]);
  ls.push(['Total de impostos', ids.map(k => brl(r.regimes[k].total)), true, true]);
  if (ids.some(k => r.regimes[k].extra)) { ls.push(['CBS e IBS somados ao preço', ids.map(k => r.regimes[k].extra ? '- ' + brl(r.regimes[k].extra) : brl(0))]); ls.push(['Custo para a empresa', ids.map(k => brl(r.regimes[k].liquido)), true, true]); }
  ls.push(['Média por mês', ids.map(k => brl(r.regimes[k].liquido / en.meses))]); if (ids.includes('real')) ls.push(['Sobra depois dos impostos', ids.map(k => brl(r.regimes[k].sobra))]);
  if (en.b2b) ls.push(['Crédito que os clientes empresas aproveitam', ids.map(k => brl(r.regimes[k].creditoCliente))]);
  tabela(ls);
  if (ids.length > 1 && ids.includes('hibrido')) {
    par(`Crédito do cliente: quem compra de você e está no regime regular desconta a CBS e o IBS da sua nota. ${en.b2b ? `No puro o crédito é de ${pct(r.regimes.puro.creditoPct, 2)} da venda; no híbrido, de ${pct(r.regimes.hibrido.creditoPct, 2)}.` : 'No puro ele desconta só a parte que está na guia do Simples; no híbrido, o imposto cheio.'}`, { s: 9.5, c: CINZA });
    if (r.regimes.hibrido.prazo.length) par('Prazo do híbrido: ' + (frasePrazo(r) && tipo === 'comparativo' ? r.regimes.hibrido.prazo.slice(1) : r.regimes.hibrido.prazo).join(' '), { s: 9.5, c: CINZA });
  }

  if (tipo === 'real' && r.margens) { titulo('Total no ano em cada margem', 70); const cw = W / 9; cabe(40); r.margens.forEach((m, i) => { const eu = Math.abs(m.margem - en.margem) < 0.05; if (eu) p.drawRectangle({ x: M + cw * i, y: y - 36, width: cw, height: 36, color: GELO });
    direita(`${m.margem}%`, M + cw * (i + 1) - 5, y - 13, 9, N, eu ? AZUL : CINZA); direita(m.total == null ? 'não cabe' : Math.round(m.total).toLocaleString('pt-BR'), M + cw * (i + 1) - 5, y - 28, 9, eu ? N : F); }); y -= 44;
    par(`Em reais. ${en.margemEstimada ? fraseMargem(r) : `A margem informada é de ${pct(en.margem)}.`}${r.margens.some(m => m.total == null) ? ' Não cabe: os custos informados não deixam essa sobra.' : ''}`, { s: 9.5, c: CINZA }); }

  const sens = [...frasesSensibilidade(r).filter(([n]) => tipo === 'comparativo' || (tipo === 'simples' && n !== 'Margem da empresa') || (tipo === 'real' && n === 'Margem da empresa')), ...(tipo === 'comparativo' ? frasesBase(r) : [])];
  if (sens.length) { titulo('O que mais muda a resposta'); for (const [n, t] of sens) { cabe(40); par(n, { s: 10.5, f: N, depois: 1 }); par(t, { s: 10, depois: 8 }); } }

  // ---------- como chegamos ----------
  titulo('Como chegamos nestes valores', 70);
  for (const k of ids) { const x = r.regimes[k]; if (ids.length > 1) { cabe(84); par(x.nome, { s: 11.5, f: T, c: AZUL, depois: 3 }); }
    for (const m of x.memoria) { const a = quebra(m.explica + '.', W - 100, 9.2); cabe(Math.min(a.length, 4) * 12.4 + 28); escreve(m.nome, M, y - 10, 10, N); if (m.valor) direita(brl(m.valor), L - M, y - 10, 10, N); y -= 15; par(m.explica.replace(/\.$/, '') + '.', { w: W - 100, s: 9.2, lin: 12.4, depois: 1 }); par(m.lei, { w: W - 100, s: 8, c: CINZA, lin: 10.5, depois: 8 }); }
  }
  if (tipo === 'simples' && r.regimes.puro.pode) { titulo('Guia do Simples mês a mês', 100);
    tabela([['Mês', ['Puro', 'Híbrido (guia mais CBS e IBS)'], true, true], ...r.regimes.puro.meses.map((m, i) => [`${MESES[m.mes]} · ${m.anexo}, ${m.faixa}ª faixa`, ['puro', 'hibrido'].map(k => { const z = r.regimes[k].meses[i]; return brl(z.das) + (k === 'hibrido' && z.hibrido ? ' mais CBS e IBS' : ''); })])]); }

  titulo('O que foi informado e o que foi presumido'); 
  item(`Atividade: ${en.atividades.map(a => `${a.nome}${en.atividades.length > 1 ? ` (${pct(a.parte)})` : ''}`).join(', ')}. Folha de ${brl(en.folha)} e pró-labore de ${brl(en.prolabore)} por mês.`);
  item('O preço final ao cliente foi mantido igual em todos os regimes' + (en.porFora ? ', menos nas vendas para empresas, em que CBS e IBS são somados ao preço.' : '.'));
  for (const q of r.premissas) if (ids.includes('real') || q.campo !== 'margem') item('Presumido: ' + q.texto);
  for (const a of r.avisos) item(a);
  if (observacao) item(observacao);
  titulo('Sócio: pró-labore e lucro'); for (const t of frasesSocio(r, ids)) item(t);
  titulo('O que ainda não está definido'); for (const t of naoDefinido(r)) item(t);
  par('Fora da conta: ' + FORA_DA_CONTA, { s: 9.5, c: CINZA });
  titulo('Palavras deste relatório'); for (const [a, b] of GLOSSARIO) item(`${a}: ${b}`);
  titulo('Base legal'); for (const f of fontes) par(f, { s: 8.8, lin: 12, depois: 3 });
  par(`Legislação conferida em ${diaBR(conferido)}, para o ano de 2027. Mudou a lei, a conta precisa ser refeita.`, { s: 9.5, f: N });
  y -= 4; { const a = quebra(AVISO, W - 28, 9.5); cabe(a.length * 13 + 22); p.drawRectangle({ x: M, y: y - a.length * 13 - 18, width: W, height: a.length * 13 + 18, color: GELO }); a.forEach((l, i) => escreve(l, M + 14, y - 18 - i * 13, 9.5)); }

  const ps = pdf.getPages(); ps.forEach((q, i) => { p = q; p.drawLine({ start: { x: M, y: 46 }, end: { x: L - M, y: 46 }, thickness: .7, color: FIO });
    escreve('Coleve Contabilidade · CRC-SP 2SP048990 · Travessa Dona Paula, 13, Higienópolis, São Paulo · WhatsApp (11) 92002-7321', M, 32, 7.8, F, CINZA); direita(`${i + 1} de ${ps.length}`, L - M, 32, 7.8, F, CINZA); });
  return pdf.save();
}
