// Sistema Coleve · Calculadoras · leitura da nota fiscal (19/12/2026, pedido do Manu)
// Só transforma texto em dados: o XML da NF-e ou as palavras (com posição) de um DANFE em PDF. Nada sai do navegador.
// O conteúdo da nota não é confiável: quem desenha escapa tudo. Testes: node --test nota.test.js

export class ErroNota extends Error {}
const erro = (msg, codigo) => { const e = new ErroNota(msg); e.codigo = codigo; throw e; };
const MSG = {
  servico: 'Este arquivo é de nota de serviço (NFS-e). Serviço paga ISS, não DIFAL nem ICMS-ST. Mande a nota do produto (NF-e).',
  cancelada: 'Esta nota está cancelada, então não há imposto a calcular. Se outra nota entrou no lugar, mande o XML dela.',
  denegada: 'Esta nota foi denegada pela SEFAZ e não vale. Mande o XML da nota autorizada.',
  transporte: 'Este arquivo é de transporte (CT-e ou MDF-e), não da mercadoria. Mande o XML da nota do produto (NF-e).',
  naoEhNota: 'Este arquivo não parece ser uma nota fiscal de produto. Mande o XML da NF-e ou digite os valores abaixo.',
  escaneado: 'Este PDF é uma imagem (nota escaneada ou foto), sem texto para ler. Mande o XML da nota ou digite os valores abaixo.',
  varias: 'Este arquivo tem mais de uma nota. Mande uma nota por vez.',
  xml: 'O XML está incompleto ou com erro. Baixe de novo ou peça outra cópia ao fornecedor.'
};
export const UF_COD = { 11: 'RO', 12: 'AC', 13: 'AM', 14: 'RR', 15: 'PA', 16: 'AP', 17: 'TO', 21: 'MA', 22: 'PI', 23: 'CE', 24: 'RN', 25: 'PB', 26: 'PE', 27: 'AL', 28: 'SE', 29: 'BA', 31: 'MG', 32: 'ES', 33: 'RJ', 35: 'SP', 41: 'PR', 42: 'SC', 43: 'RS', 50: 'MS', 51: 'MT', 52: 'GO', 53: 'DF' };
const UFS = new Set(Object.values(UF_COD));
const c2 = x => Math.round(x * 100) / 100;
export const soma = (itens, k) => c2(itens.reduce((s, i) => s + (i[k] || 0), 0));
// origem da mercadoria sujeita aos 4% (Resolução do Senado 13/2012): 1, 2, 3 e 8. A 6 e a 7 (sem similar nacional) ficam fora.
export const ehImportado = orig => orig == null ? null : ['1', '2', '3', '8'].includes(String(orig));

// ---------- XML ----------
// leitor mínimo: elementos, texto, CDATA e as 5 entidades do XML. DOCTYPE e ENTITY são recusados, então não há entidade externa.
export function arvoreXML(txt) {
  if (/<!(DOCTYPE|ENTITY)/i.test(txt)) erro(MSG.xml, 'xml');
  const des = s => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(Math.min(0x10FFFF, e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) || 32 : +e.slice(1) || 32))
    : { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[e] ?? m);
  const raiz = { nome: '', filhos: [], texto: '', attr: '' }, pilha = [raiz];
  const re = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[([\s\S]*?)\]\]>|<(\/?)([\w.:-]+)((?:[^<>"']|"[^"]*"|'[^']*')*?)(\/?)>/g;
  let fim = 0, m;
  while ((m = re.exec(txt))) {
    const topo = pilha[pilha.length - 1]; topo.texto += des(txt.slice(fim, m.index)); fim = re.lastIndex;
    if (m[1] != null) { topo.texto += m[1]; continue; }
    if (!m[3]) continue;
    const nome = m[3].replace(/^.*:/, '');
    if (m[2]) { if (pilha.length < 2 || pilha.pop().nome !== nome) erro(MSG.xml, 'xml'); continue; }
    const no = { nome, filhos: [], texto: '', attr: m[4] || '' }; topo.filhos.push(no);
    if (!m[5]) { pilha.push(no); if (pilha.length > 60) erro(MSG.xml, 'xml'); }
  }
  if (pilha.length !== 1 || !raiz.filhos.length) erro(MSG.xml, 'xml');
  return raiz;
}
const filho = (no, ...cam) => cam.reduce((n, k) => n?.filhos.find(f => f.nome === k), no);
const todos = (no, nome, v = []) => { for (const f of no.filhos) { if (f.nome === nome) v.push(f); todos(f, nome, v); } return v; };
const tx = (no, ...cam) => { const n = filho(no, ...cam); return n ? n.texto.trim() : ''; };
const nu = (no, ...cam) => { const t = tx(no, ...cam); const v = Number(t); return t && Number.isFinite(v) ? v : 0; };
const nul = (no, ...cam) => tx(no, ...cam) === '' ? null : nu(no, ...cam);

export function lerXML(txt) {
  const r = arvoreXML(txt.replace(/^\uFEFF/, ''));
  const nomes = new Set(); (function v(n) { for (const f of n.filhos) { nomes.add(f.nome); v(f); } })(r);
  const infs = todos(r, 'infNFe');
  if (todos(r, 'infEvento').some(e => ['110111', '110112'].includes(tx(e, 'tpEvento')))) erro(MSG.cancelada, 'cancelada');
  if (!infs.length) {
    if ([...nomes].some(n => /nfs-?e|infdps|^rps$|listanotafiscalservico/i.test(n))) erro(MSG.servico, 'servico');
    if (nomes.has('infCte') || nomes.has('infMDFe')) erro(MSG.transporte, 'transporte');
    erro(MSG.naoEhNota, 'nao_e_nota');
  }
  if (infs.length > 1) erro(MSG.varias, 'varias');
  const cStat = todos(r, 'infProt').map(p => tx(p, 'cStat'))[0] || '';
  if (['101', '151', '155'].includes(cStat)) erro(MSG.cancelada, 'cancelada');
  if (['110', '205', '301', '302', '303'].includes(cStat)) erro(MSG.denegada, 'denegada');
  const inf = infs[0], ide = filho(inf, 'ide'), emit = filho(inf, 'emit'), dest = filho(inf, 'dest'), tot = filho(inf, 'total', 'ICMSTot');
  if (!ide || !emit) erro(MSG.xml, 'xml');
  const itens = todos(inf, 'det').map((d, i) => {
    const p = filho(d, 'prod'), imp = filho(d, 'imposto'), icms = filho(imp, 'ICMS')?.filhos[0], uf = filho(imp, 'ICMSUFDest'), ibs = filho(imp, 'IBSCBS', 'gIBSCBS');
    const fora = tx(p, 'indTot') === '0';   // item que não compõe o total da nota
    return { n: i + 1, codigo: tx(p, 'cProd'), descricao: tx(p, 'xProd'), ncm: tx(p, 'NCM'), cest: tx(p, 'CEST'), cfop: tx(p, 'CFOP'),
      origem: tx(icms, 'orig') || null, cst: tx(icms, 'CST') || null, csosn: tx(icms, 'CSOSN') || null, quantidade: nu(p, 'qCom'), unitario: nu(p, 'vUnCom'),
      valor: fora ? 0 : nu(p, 'vProd'), frete: nu(p, 'vFrete'), seguro: nu(p, 'vSeg'), outras: nu(p, 'vOutro'), desconto: nu(p, 'vDesc'), ipi: nu(imp, 'IPI', 'IPITrib', 'vIPI'),
      aliquota: nul(icms, 'pICMS'), icms: nu(icms, 'vICMS'), mvaNota: nul(icms, 'pMVAST'), st: c2(nu(icms, 'vICMSST') + nu(icms, 'vFCPST')),
      difal: c2(nu(uf, 'vICMSUFDest') + nu(uf, 'vFCPUFDest')), internaNota: nul(uf, 'pICMSUFDest'),
      novos: c2(nu(ibs, 'vIBS') + nu(ibs, 'gCBS', 'vCBS') + nu(imp, 'IS', 'vIS')) };
  });
  if (!itens.length) erro(MSG.xml, 'xml');
  const chave = (inf.attr.match(/Id\s*=\s*["']NFe(\w{44})["']/) || [])[1] || '';
  const total = k => tot ? nu(tot, k) : null;
  const nota = { fonte: 'xml', chave, numero: tx(ide, 'nNF'), modelo: tx(ide, 'mod'), data: (tx(ide, 'dhEmi') || tx(ide, 'dEmi')).slice(0, 10), natureza: tx(ide, 'natOp'),
    finalidade: tx(ide, 'finNFe'), entrada: tx(ide, 'tpNF') === '0', consumidorFinal: tx(ide, 'indFinal') || null, interna: tx(ide, 'idDest') ? tx(ide, 'idDest') === '1' : null, teste: tx(ide, 'tpAmb') === '2',
    emit: { nome: tx(emit, 'xNome'), doc: tx(emit, 'CNPJ') || tx(emit, 'CPF'), ie: tx(emit, 'IE'), uf: tx(emit, 'enderEmit', 'UF'), crt: tx(emit, 'CRT') || null },
    dest: { nome: tx(dest, 'xNome'), doc: tx(dest, 'CNPJ') || tx(dest, 'CPF'), pf: !!tx(dest, 'CPF'), ie: tx(dest, 'IE'), uf: tx(dest, 'enderDest', 'UF'), indIE: tx(dest, 'indIEDest') || null },
    itens, tot: { produtos: total('vProd'), frete: total('vFrete'), seguro: total('vSeg'), outras: total('vOutro'), desconto: total('vDesc'), ipi: total('vIPI'), icms: total('vICMS'),
      st: tot ? c2(nu(tot, 'vST') + nu(tot, 'vFCPST')) : null, difal: tot ? c2(nu(tot, 'vICMSUFDest') + nu(tot, 'vFCPUFDest')) : null, nota: total('vNF') },
    faltou: [], avisos: [], ok: true, falaEmUso: USO.test(limpa(tx(inf, 'infAdic', 'infCpl'))) };
  if (nota.tot.produtos != null && Math.abs(nota.tot.produtos - soma(itens, 'valor')) > 0.02) nota.avisos.push('A soma dos itens não bate com o total de produtos que está na própria nota.');
  return fecha(nota);
}
function fecha(n) {
  if (n.teste) n.avisos.push('Nota emitida em ambiente de teste, sem valor fiscal.');
  if (n.modelo === '65') n.avisos.push('Esta é uma NFC-e (cupom de venda no balcão).');
  return n;
}

// ---------- DANFE em PDF ----------
// palavras: [{ pagina, x, x2, y, t }], com y crescendo para baixo. O desenho do DANFE muda por emissor, então só entra o que é seguro:
// a chave de acesso passa pelo dígito verificador, cada item precisa fechar quantidade × unitário, e as somas precisam bater com os totais.
const limpa = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
const USO = /DESTINAD[AO]S? (A|AO|PARA) (O |SEU )?USO ?(E|OU|\/) ?(AO )?CONSUMO/;
const ehNum = t => /^-?(\d{1,3}(\.\d{3})+|\d+)(,\d+)?$|^\d+\.\d{4,10}$/.test(t);
export function numBR(t) {
  if (/^\d+\.\d{4,10}$/.test(t)) return Number(t);
  return Number(t.replace(/\./g, '').replace(',', '.'));
}
export function chaveValida(k) {
  if (!/^\d{6}[0-9A-Z]{12}\d{26}$/.test(k) || !UF_COD[k.slice(0, 2)] || !['55', '65'].includes(k.slice(20, 22))) return false;
  let p = 2, s = 0;
  for (let i = 42; i >= 0; i--) { s += (k.charCodeAt(i) - 48) * p; p = p === 9 ? 2 : p + 1; }   // CNPJ com letra vale o código ASCII menos 48
  const r = s % 11; return (r < 2 ? 0 : 11 - r) === +k[43];
}

function linhasDe(palavras) {
  const L = [];
  for (const w of [...palavras].sort((a, b) => a.pagina - b.pagina || a.y - b.y || a.x - b.x)) {
    const u = L[L.length - 1];
    if (u && u.pagina === w.pagina && Math.abs(u.y - w.y) <= 2.4) u.w.push(w); else L.push({ pagina: w.pagina, y: w.y, w: [w] });
  }
  for (const l of L) { l.w.sort((a, b) => a.x - b.x); l.t = limpa(l.w.map(w => w.t).join(' ')); }
  return L;
}
// acha o rótulo e devolve as palavras logo abaixo, dentro da coluna dele (ou depois dos dois pontos, na mesma linha)
function campoDe(linhas, re, aceita, altura = 24) {
  for (let i = 0; i < linhas.length; i++) {
    const l = linhas[i], g = new RegExp(re.source, 'g'); let m;
    while ((m = g.exec(l.t))) {
      let pos = 0, a = -1, b = -1;
      l.w.forEach((w, k) => { const n = limpa(w.t).length; if (pos + n > m.index && a < 0) a = k; if (pos < m.index + m[0].length) b = k; pos += n + 1; });
      if (a < 0) continue;
      const x0 = l.w[a].x - 4, x1 = l.w[b + 1] ? l.w[b + 1].x - 1 : 1e4;
      const lado = l.w.slice(b + 1); const dp = l.w[b].t.endsWith(':') ? lado : lado[0]?.t === ':' ? lado.slice(1) : null;
      if (dp?.length) { const v = aceita(dp.map(w => w.t)); if (v != null) return v; }
      for (let j = i + 1; j < linhas.length && linhas[j].pagina === l.pagina && linhas[j].y - l.y <= altura; j++) {
        const ws = linhas[j].w.filter(w => (w.x + w.x2) / 2 >= x0 && (w.x + w.x2) / 2 <= x1); if (!ws.length) continue;
        const v = aceita(ws.map(w => w.t)); if (v != null) return v;
      }
    }
  }
  return null;
}
const valor = ws => { const t = ws.filter(w => !/^R\$?$/.test(w)).map(w => w.replace(/^R\$/, '')); return t.length === 1 && ehNum(t[0]) && /[,.]/.test(t[0]) ? numBR(t[0]) : null; };
const CST = ['00', '02', '10', '15', '20', '30', '40', '41', '50', '51', '53', '60', '61', '70', '90'], CSOSN = ['101', '102', '103', '201', '202', '203', '300', '400', '500', '900'];

// separa origem + CST ou origem + CSOSN. Código que serve para as duas leituras fica sem resposta.
export function lerCST(cod, rotulo = '') {
  const t = cod.replace(/\D/g, ''), so = { origem: null, cst: null, csosn: null };
  if (t.length === 4 && CSOSN.includes(t.slice(1)) && t[0] <= '8') return { origem: t[0], cst: null, csosn: t.slice(1) };
  if (t.length === 2 && CST.includes(t)) return { ...so, cst: t };
  if (t.length !== 3) return so;
  const a = CST.includes(t.slice(1)) && t[0] <= '8', b = CSOSN.includes(t), soCsosn = /CSOSN/.test(rotulo) && !/CST/.test(rotulo), soCst = /CST/.test(rotulo) && !/CSOSN/.test(rotulo);
  if (b && (!a || soCsosn)) return { ...so, csosn: t };
  if (a && (!b || soCst)) return { origem: t[0], cst: t.slice(1), csosn: null };
  return so;
}

function itensDe(linhas, faltou) {
  const ini = linhas.findIndex(l => /\bNCM\b|NCM\/SH/.test(l.t) && /CFOP/.test(l.t));
  const cab = ini < 0 ? '' : linhas[ini].t, cstDepois = /CST|CSOSN/.test(cab) && cab.search(/CST|CSOSN/) > cab.indexOf('CFOP');
  const itens = []; let atual = null, solto = 0, altura = 0;
  for (const l of linhas) {
    const iN = l.w.findIndex(w => /^\d{8}$|^\d{4}\.\d{2}\.\d{2}$/.test(w.t));
    let usado = false;
    if (iN > 0) {
      let k = iN + 1; const cods = [];
      while (l.w[k] && /^\d{1,4}([./]\d{1,3})?$/.test(l.w[k].t) && cods.length < 3) cods.push(l.w[k++].t);
      const ci = cods.map((c, j) => /^[1-7]\.?\d{3}$/.test(c) ? j : -1).filter(j => j >= 0), iC = ci.length ? (cstDepois ? ci[0] : ci[ci.length - 1]) : -1;
      // no laço acima a quantidade inteira ("10") também passa: devolve o que veio depois do CFOP e do CST
      const usa = iC < 0 ? 0 : iC + 1 + (cstDepois && cods[iC + 1] ? 1 : 0);
      const resto = l.w.slice(iN + 1 + usa).map(w => w.t).filter(t => ehNum(t)).map(numBR);
      const casas = l.w.slice(iN + 1 + usa).map(w => w.t).filter(t => ehNum(t)).map(t => (t.split(/[,.](?=\d+$)/)[1] || '').length);
      let it = null;
      if (iC >= 0) for (let i = 0; i < Math.min(2, resto.length) && !it; i++) for (let j = i + 2; j <= Math.min(i + 3, resto.length - 1) && !it; j++) {
        const folga = 0.011 + Math.abs(resto[i]) * 0.5 * 10 ** -Math.min(casas[i + 1], 10);
        if (resto[j] > 0 && Math.abs(resto[i] * resto[i + 1] - resto[j]) <= folga) it = { quantidade: resto[i], unitario: resto[i + 1], valor: resto[j], sobra: resto.slice(j + 1) };
      }
      if (it) {
        usado = true;
        const cst = cods.slice(0, usa).filter((_, j) => j !== iC).join(''), esqT = l.w.slice(0, iN), corte = esqT.findIndex((w, j) => j > 1 && w.x - esqT[j - 1].x2 > 10 && /^\d+$/.test(w.t)), esq = corte > 0 ? esqT.slice(0, corte) : esqT, comCod = esq.length > 1;
        const R = it.sobra; delete it.sobra;
        let icms = 0, aliquota = 0, p0 = -1, q0 = -1, a0 = -1;
        busca: for (let p = 0; p < R.length; p++) for (let q = p + 1; q < R.length; q++) for (let a = q + 1; a < R.length; a++)
          if (R[q] > 0 && R[a] > 0 && R[a] <= 35 && R[p] <= it.valor * 1.6 && Math.abs(R[p] * R[a] / 100 - R[q]) <= 0.02) { icms = R[q]; aliquota = R[a]; p0 = p; q0 = q; a0 = a; break busca; }
        let ipi = 0;
        for (let v = 0; v < R.length && !ipi; v++) for (let a = v + 1; a < R.length; a++)
          if (![p0, q0, a0].includes(v) && ![p0, q0, a0].includes(a) && R[v] > 0 && R[a] > 0 && Math.abs(it.valor * R[a] / 100 - R[v]) <= 0.02) { ipi = R[v]; break; }
        atual = { n: itens.length + 1, codigo: comCod ? esq[0].t : '', descricao: esq.slice(comCod ? 1 : 0).map(w => w.t).join(' '), ncm: l.w[iN].t.replace(/\D/g, ''), cest: '', cfop: cods[iC].replace('.', ''),
          ...lerCST(cst, cab), ...it, frete: 0, seguro: 0, outras: 0, desconto: 0, ipi, icms, aliquota, mvaNota: null, st: null, difal: null, internaNota: null, novos: 0,
          x0: esq[comCod ? 1 : 0].x - 3, x1: l.w[iN].x, pagina: l.pagina };
        itens.push(atual); altura = l.y;
      } else if (iC >= 0) solto++;
    }
    // descrição que continua na linha de baixo
    if (!usado && atual && l.pagina === atual.pagina && l.y > altura && l.y - altura < 13 && !/CALCULO DO ISS|DADOS ADICIONAIS|CONTINUA|INFORMACOES COMPL/.test(l.t)) {
      const ws = l.w.filter(w => w.x >= atual.x0 && w.x2 <= atual.x1 + 2);
      if (ws.length && ws.length === l.w.length) { atual.descricao += ' ' + ws.map(w => w.t).join(' '); altura = l.y; } else atual = null;
    }
  }
  for (const i of itens) { i.cest = (i.descricao.match(/CEST\D{0,3}(\d{2}\.?\d{3}\.?\d{2})/i) || ['', ''])[1].replace(/\D/g, ''); delete i.x0; delete i.x1; delete i.pagina; }
  if (solto) faltou.push(`${solto} ${solto > 1 ? 'itens' : 'item'} com número que não fechou`);
  return itens;
}

export function lerDanfe(palavras) {
  const deitado = palavras.filter(w => w.girado).map(w => limpa(w.t)).join(' ');   // marca d'água: só serve para o aviso de cancelada
  const linhas = linhasDe(palavras.filter(w => w.t.trim() && !w.girado));
  const tudo = linhas.map(l => l.t).join('\n'), junto = tudo.replace(/\s/g, '');
  if (junto.length < 60) erro(MSG.escaneado, 'escaneado');
  const chaves = new Set();
  for (const l of linhas) { const s = l.t.replace(/[^0-9A-Z]/g, ''); for (let i = 0; i + 44 <= s.length; i++) { const k = s.slice(i, i + 44); if (chaveValida(k)) chaves.add(k); } }
  const danfe = /DANFE|DOCUMENTO AUXILIAR DA NOTA FISCAL ELETR/.test(tudo);
  if (!chaves.size || !danfe) {
    if (/NFS-?E\b|DANFSE|NOTA FISCAL (ELETRONICA )?DE SERVICO|PRESTADOR DE SERVICO/.test(tudo)) erro(MSG.servico, 'servico');
    if (/\bDACTE\b|\bDAMDFE\b|CONHECIMENTO DE TRANSPORTE ELETR/.test(tudo)) erro(MSG.transporte, 'transporte');
    if (!danfe) erro(MSG.naoEhNota, 'nao_e_nota');
  }
  if (/\bCANCELAD[AO]\b/.test(deitado) || linhas.some(l => /^\W*(NF-?E |NOTA (FISCAL )?)?CANCELADA\W*$|CANCELAMENTO (DE NF-?E )?HOMOLOGADO/.test(l.t))) erro(MSG.cancelada, 'cancelada');
  if (chaves.size > 1) {   // a chave de nota referenciada aparece nos dados adicionais; a da nota vem primeiro, junto do rótulo
    const i = linhas.findIndex(l => /CHAVE DE ACESSO/.test(l.t));
    const perto = [...chaves].filter(k => linhas.slice(Math.max(0, i - 3), i + 6).some(l => l.t.replace(/[^0-9A-Z]/g, '').includes(k)));
    if (perto.length !== 1 || (tudo.match(/PROTOCOLO DE AUTORIZACAO/g) || []).length > 1 && new Set(linhas.filter(l => /DESTINATARIO ?\/ ?REMETENTE/.test(l.t)).map(l => l.pagina)).size > 1) erro(MSG.varias, 'varias');
    chaves.clear(); chaves.add(perto[0]);
  }
  const chave = [...chaves][0] || '', faltou = [];
  const imp = linhas.findIndex(l => /CALCULO DO IMPOSTO/.test(l.t));
  // o canhoto também fala em destinatário: vale o título do quadro, o último antes do cálculo do imposto
  const ini = linhas.findLastIndex((l, i) => (imp < 0 || i < imp) && /^DESTINATARIO( ?\/ ?REMETENTE)?$/.test(l.t.trim()));
  const trans = linhas.findIndex((l, i) => i > imp && /TRANSPORTADOR/.test(l.t)), bDest = ini < 0 ? [] : linhas.slice(ini, imp > ini ? imp : ini + 12), bImp = linhas.slice(Math.max(0, imp), trans > imp ? trans : imp + 12);
  const junta = ws => ws.join(' ').trim() || null;
  const uf = campoDe(bDest, /\bUF\b/, ws => ws.map(limpa).find(w => UFS.has(w)) || null);
  const doc = campoDe(bDest, /(CPF ?\/ ?)?CNPJ( ?\/ ?(CPF|ID\.? EST\w*))*/, ws => { const d = limpa(ws.join('')).replace(/[^0-9A-Z]/g, ''); return /^\d{11}$|^[0-9A-Z]{12}\d{2}$/.test(d) && d !== chave.slice(6, 20) ? d : null; });
  const ie = campoDe(bDest, /INSCRICAO ESTADUAL|\bINSC\.? EST\w*\.?/, ws => { const t = limpa(ws.join(' ')); return /ISENT/.test(t) ? 'ISENTO' : /^[\d./ -]{6,20}$/.test(t) ? t.replace(/\D/g, '') : null; });
  const data = campoDe(linhas, /DATA D[AE] EMISSAO|\bEMISSAO\b/, ws => { const m = ws.join(' ').match(/(\d{2})\/(\d{2})\/(\d{4})/); return m ? `${m[3]}-${m[2]}-${m[1]}` : null; });
  const T = (re) => campoDe(bImp, re, valor);
  const tot = { produtos: T(/(V(ALOR|\.)? ?)?TOTAL (DOS |DE |DOS ?)?PROD\w*/), frete: T(/(V(ALOR|\.|L\.?) ?)(DO )?FRETE/), seguro: T(/(V(ALOR|\.|L\.?) ?)(DO )?SEGURO/), desconto: T(/DESCONTO/), outras: T(/(OUTRAS )?DESP\S*( ACESS\S*)?/),
    ipi: T(/V(ALOR|\.)? ?(TOTAL )?(DO )?IPI/), icms: T(/VALOR DO ICMS(?! ?(S|ST|UF|DESON|INTER)\b| S)/), st: T(/VALOR (DO )?ICMS (S\S*|ST)( \S*TRIB\S*| ?T\.?)?/), difal: T(/V\S* ICMS UF DEST\S*/), fcpUF: T(/V\S* (DO )?FCP UF DEST\S*/), nota: T(/(V(ALOR|\.)? ?)?TOTAL DA NOTA/) };
  if (tot.difal != null) tot.difal = c2(tot.difal + (tot.fcpUF || 0)); delete tot.fcpUF;
  const itens = itensDe(linhas, faltou), ok = v => v != null;
  for (const [v, n] of [[chave, 'chave de acesso'], [uf, 'estado de quem compra'], [data, 'data de emissão'], [ok(tot.produtos), 'total dos produtos'], [ok(tot.nota), 'total da nota'], [ok(tot.frete), 'frete'], [ok(tot.desconto), 'desconto'], [ok(tot.outras), 'outras despesas'], [ok(tot.ipi), 'IPI'], [ok(tot.st), 'ICMS-ST destacado']]) if (!v) faltou.push(n);
  const nota = { fonte: 'pdf', chave, numero: chave ? String(+chave.slice(25, 34)) : '', modelo: chave.slice(20, 22), data: data || '', natureza: campoDe(linhas, /NATUREZA D[AE] OPERACAO/, junta) || '', finalidade: null, entrada: false, consumidorFinal: null, interna: null, teste: /SEM VALOR FISCAL/.test(tudo + deitado),
    emit: { nome: (palavras.filter(w => !w.girado).map(w => w.t).join(' ').match(/RECEBEMOS DE (.{3,80}?),? (?:OS|AS) (?:PRODUTOS|MERCADORIAS)/i) || ['', ''])[1], doc: chave.slice(6, 20), ie: '', uf: UF_COD[chave.slice(0, 2)] || '', crt: null },
    dest: { nome: campoDe(bDest, /NOME ?\/ ?RAZAO SOCIAL|RAZAO SOCIAL/, junta) || '', doc: doc || '', pf: doc?.length === 11, ie: ie || '', uf: uf || '', indIE: null }, itens, tot, faltou, avisos: [], ok: true, falaEmUso: USO.test(tudo.replace(/\n/g, ' ')) };
  if (data && chave && data.slice(2, 4) + data.slice(5, 7) !== chave.slice(2, 6)) { nota.data = ''; faltou.push('data de emissão (diferente da chave)'); }
  // conferência: sem soma que bata, a leitura não vira conta
  const s = soma(itens, 'valor'), bate = (a, b) => Math.abs(a - b) <= 0.02 + itens.length * 0.005;
  if (!itens.length) { nota.ok = false; nota.avisos.push('Não consegui ler os itens deste PDF.'); }
  else if (tot.produtos == null && tot.nota == null) { nota.ok = false; nota.avisos.push('Não achei os totais da nota para conferir os itens.'); }
  else if (tot.produtos != null && !bate(s, tot.produtos)) { nota.ok = false; nota.avisos.push('A soma dos itens que consegui ler não bate com o total de produtos da nota.'); }
  if (nota.ok && tot.nota != null) {
    const conta = c2((tot.produtos ?? s) - (tot.desconto || 0) + (tot.frete || 0) + (tot.seguro || 0) + (tot.outras || 0) + (tot.ipi || 0) + (tot.st || 0));
    if (!bate(conta, tot.nota)) {
      nota.avisos.push(`Produtos, frete, desconto, IPI e ST que li somam ${conta.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}, mas o total da nota é ${tot.nota.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}.`);
      nota.ok = false;
    }
  }
  if (nota.ok) {
    if (tot.ipi != null && !bate(soma(itens, 'ipi'), tot.ipi)) { rateia(itens, 'ipi', tot.ipi); nota.avisos.push('O IPI por item não ficou legível: dividi o total entre os itens pelo valor de cada um.'); }
    if (tot.icms == null || !bate(soma(itens, 'icms'), tot.icms)) { for (const i of itens) { i.icms = 0; i.aliquota = null; } nota.avisos.push('O ICMS por item não ficou legível: a conta usa a alíquota interestadual da regra.'); }
    for (const k of ['frete', 'seguro', 'outras', 'desconto']) if (tot[k]) rateia(itens, k, tot[k]);
    if (itens.length > 1 && ['frete', 'seguro', 'outras', 'desconto'].some(k => tot[k])) nota.avisos.push('Frete, seguro, desconto e outras despesas vêm só no total do PDF: dividi entre os itens pelo valor de cada um.');
  }
  return fecha(nota);
}
// divide o total pelos itens, com a sobra de centavos no último
export function rateia(itens, k, total) {
  const base = soma(itens, 'valor'); let falta = total;
  itens.forEach((i, n) => { i[k] = n === itens.length - 1 ? c2(falta) : c2(total * i.valor / base); falta = c2(falta - i[k]); });
}

// ---------- arquivo ----------
export async function lerArquivo(arq) {
  if (arq.size > 20 * 1024 * 1024) erro('Arquivo grande demais (máximo de 20 MB). Mande o XML da nota.', 'grande');
  const bytes = new Uint8Array(await arq.arrayBuffer());
  const comeco = new TextDecoder('latin1').decode(bytes.slice(0, 1024));
  if (comeco.includes('%PDF-')) return lerDanfe(await (await import('./pdf-texto.js?v=1')).palavrasDoPDF(bytes, erro));
  if (/^\s*(\u00EF\u00BB\u00BF)?\s*</.test(comeco)) {
    const cod = /encoding\s*=\s*["'](iso-8859-1|windows-1252|latin1)["']/i.test(comeco) ? 'windows-1252' : 'utf-8';
    if (/<html|<!doctype html/i.test(comeco)) erro(MSG.naoEhNota, 'nao_e_nota');
    return lerXML(new TextDecoder(cod).decode(bytes));
  }
  if (/^(\u0089PNG|\u00FF\u00D8|GIF8|RIFF)/.test(comeco) || /ftyphei/.test(comeco)) erro(MSG.escaneado, 'escaneado');
  erro(MSG.naoEhNota, 'nao_e_nota');
}
