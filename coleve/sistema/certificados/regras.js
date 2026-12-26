// Certificados digitais: regras da planilha do Manu (26/12/2026). Situação e dias são calculados aqui, nunca importados.
export const REGRAS = { avisos: [45, 30, 15], diarioAPartirDe: 7 };
const utc = s => { const [a, m, d] = s.split('-').map(Number); return Date.UTC(a, m - 1, d); };
export const dias = (venc, hoje) => Math.round((utc(venc) - utc(hoje)) / 864e5);

// c: { precisa, arquivo: 'sim'|'nao'|'antigo', vencimento: 'AAAA-MM-DD'|null }
export function situacao(c, hoje) {
  if (c.precisa === false) return 'dispensado';
  if (c.vencimento) {
    const n = dias(c.vencimento, hoje);
    return n < 0 ? 'vencido' : n <= REGRAS.avisos[0] ? 'vence' : 'valido';
  }
  return c.arquivo === 'antigo' ? 'vencido' : c.arquivo === 'sim' ? 'confirmar' : 'sem';
}

// quem recebe aviso interno hoje; null = ninguém. Cliente nunca entra aqui.
export function avisoHoje(c, hoje) {
  const s = situacao(c, hoje), semana = new Date(utc(hoje)).getUTCDay(), util = semana > 0 && semana < 6;
  const dois = ['Alexandre', 'Emmanuel'];
  if (s === 'vence') { const n = dias(c.vencimento, hoje); return REGRAS.avisos.includes(n) || n <= REGRAS.diarioAPartirDe ? dois : null; }
  if (s === 'vencido') return util ? dois : null;
  if (s === 'sem') return semana === 1 ? dois : null;
  if (s === 'confirmar') return semana === 1 ? ['Alexandre'] : null;   // frequência não definida na planilha: semanal até decidirem
  return null;
}
