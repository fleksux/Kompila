// Sistema Coleve · BPO financeiro: as contas, sem tela e sem banco (testadas em motor-bpo.test.js)
export const cent = v => Math.round(Number(v || 0) * 100);
export const maisDias = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const dias = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const limpo = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// "1.234,56", "1234.56" ou "1234,56" viram número; vazio ou inválido vira null
export function numero(t) {
  let s = String(t ?? '').replace(/[R$\s]/g, '');
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return /^[+-]?\d+(\.\d+)?$/.test(s) ? Math.round(Number(s) * 100) / 100 : null;
}

// OFX de banco brasileiro vem em UTF-8 ou Windows-1252
export function textoDoArquivo(bytes) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return new TextDecoder('windows-1252').decode(bytes); }
}
const desfaz = t => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const campo = (b, n) => { const m = b.match(new RegExp('<' + n + '>([^<\\r\\n]*)', 'i')); return m ? desfaz(m[1]) : ''; };
const dataOfx = t => /^\d{8}/.test(t) ? `${t.slice(0, 4)}-${t.slice(4, 6)}-${t.slice(6, 8)}` : null;
// no OFX o ponto é sempre decimal ("1.500" seria 1,5): só a vírgula muda a leitura
const valorOfx = t => { const s = t.replace(/\s/g, ''); return s.includes(',') ? numero(s) : (/^[+-]?\d*\.?\d+$/.test(s) ? Math.round(Number(s) * 100) / 100 : null); };

export function lerOfx(texto) {
  if (!/<OFX>/i.test(texto)) throw new Error('Este arquivo não é um extrato OFX.');
  const contas = new Set([...texto.matchAll(/<ACCTID>([^<\r\n]*)/gi)].map(m => m[1].trim()).filter(Boolean));
  if (contas.size > 1) throw new Error('O arquivo tem mais de uma conta. Baixe um OFX por conta.');
  const vistas = new Map(), linhas = []; let puladas = 0;
  for (const b of texto.split(/<STMTTRN>/i).slice(1).map(x => x.split(/<\/STMTTRN>|<\/BANKTRANLIST>/i)[0])) {
    const data = dataOfx(campo(b, 'DTPOSTED')); let valor = valorOfx(campo(b, 'TRNAMT'));
    if (!data || valor == null) { puladas++; continue; }
    if (!valor) continue;
    if (/^DEBIT$/i.test(campo(b, 'TRNTYPE')) && valor > 0) valor = -valor;
    const nome = campo(b, 'NAME'), memo = campo(b, 'MEMO');
    const descricao = [...new Set([nome, memo].filter(Boolean))].join(' · ');
    // o banco às vezes muda o código da linha (FITID) a cada download; data, valor, texto e ordem não mudam
    const base = [data, cent(valor), limpo(descricao)].join('|'), n = (vistas.get(base) || 0) + 1;
    vistas.set(base, n);
    linhas.push({ data, valor, descricao, chave: base + '|' + n });
  }
  const fim = texto.match(/<LEDGERBAL>([\s\S]*?)(<\/LEDGERBAL>|<AVAILBAL>|$)/i)?.[1] || '';
  return { linhas, puladas, conta: [...contas][0] || '', saldo: valorOfx(campo(fim, 'BALAMT') || 'x'), saldoEm: dataOfx(campo(fim, 'DTASOF')) };
}

// par de uma linha do extrato: primeiro baixa já feita à mão, depois lançamento em aberto do mesmo valor. Nunca concilia sozinho.
export function sugerir(linha, lancamentos, baixas) {
  const alvo = cent(linha.resta ?? Math.abs(linha.valor)), nat = linha.valor > 0 ? 'R' : 'P', txt = ' ' + limpo(linha.descricao) + ' ';
  const nome = f => limpo(f).split(' ').filter(p => p.length > 3 && txt.includes(' ' + p + ' ')).length;
  const lista = [];
  for (const b of baixas) {
    if (b.extrato_id || b.conta_id !== linha.conta_id || b.natureza !== nat || cent(b.total) !== alvo) continue;
    const d = Math.abs(dias(b.data, linha.data));
    if (d <= 5) lista.push({ tipo: 'baixa', id: b.id, favorecido: b.favorecido, data: b.data, valor: Number(b.total), nota: 100 - d * 4 + nome(b.favorecido) * 20 });
  }
  for (const l of lancamentos) {
    if (l.natureza !== nat || cent(l.aberto) !== alvo || ['pago', 'cancelado'].includes(l.situacao)) continue;
    const d = Math.abs(dias(l.vencimento, linha.data));
    if (d <= 15) lista.push({ tipo: 'lancamento', id: l.id, favorecido: l.favorecido, data: l.vencimento, valor: Number(l.aberto), nota: 80 - d * 4 + nome(l.favorecido) * 20 });
  }
  return lista.sort((a, b) => b.nota - a.nota);
}

export const saldoCaixa = contas => contas.filter(c => c.tipo !== 'cartao').reduce((a, c) => a + cent(c.saldo), 0) / 100;

// provisão: o que vence por semana (12) ou por mês (6) e o saldo que sobra. O vencido entra no primeiro período.
export function provisao(painel, modo = 'semana') {
  const hoje = painel.hoje, P = [];
  if (modo === 'semana') for (let i = 0; i < 12; i++) P.push({ de: maisDias(hoje, i * 7), ate: maisDias(hoje, i * 7 + 6) });
  else for (let i = 0; i < 6; i++) {
    const a = +hoje.slice(0, 4), m = +hoje.slice(5, 7) - 1 + i;
    P.push({ de: i ? new Date(Date.UTC(a, m, 1)).toISOString().slice(0, 10) : hoje, ate: new Date(Date.UTC(a, m + 1, 0)).toISOString().slice(0, 10) });
  }
  let s = cent(saldoCaixa(painel.contas));
  return P.map((p, i) => {
    const L = painel.abertos.filter(x => (i === 0 || x.vencimento >= p.de) && x.vencimento <= p.ate);
    const soma = n => L.filter(x => x.natureza === n).reduce((a, x) => a + cent(x.aberto), 0);
    const r = soma('R'), g = soma('P'); s += r - g;
    return { ...p, receber: r / 100, pagar: g / 100, saldo: s / 100, itens: L.length };
  });
}
export function porCategoria(pagos, natureza) {
  const m = new Map();
  for (const x of pagos.filter(p => p.natureza === natureza)) m.set(x.categoria || 'Sem categoria', (m.get(x.categoria || 'Sem categoria') || 0) + cent(x.total));
  return [...m].map(([nome, v]) => ({ nome, valor: v / 100 })).sort((a, b) => b.valor - a.valor);
}
