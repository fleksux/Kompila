// Sistema Coleve · consulta de CNPJ na base pública da Receita.
// BrasilAPI cai às vezes no navegador ("Failed to fetch", 08/12 com o Manu): tenta de novo e,
// se não vier, usa o minhareceita.org, que devolve os mesmos campos.
const FONTES = [
  d => `https://brasilapi.com.br/api/cnpj/v1/${d}`,
  d => `https://minhareceita.org/${d}`,
  d => `https://brasilapi.com.br/api/cnpj/v1/${d}`,
];

export class CnpjNaoAchado extends Error {}

export async function consultaCnpj(cnpj) {
  const d = String(cnpj || '').replace(/\D/g, '');
  let naoAchou = 0;
  for (const url of FONTES) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 8000);
    try {
      const r = await fetch(url(d), { signal: ctl.signal });
      if (r.status === 404) { naoAchou++; continue; }
      if (!r.ok) continue;
      const j = await r.json();
      if (j && j.razao_social) return j;
    } catch { /* rede, tempo ou bloqueio: próxima fonte */ }
    finally { clearTimeout(t); }
  }
  if (naoAchou) throw new CnpjNaoAchado('CNPJ não encontrado na Receita. Se a empresa é nova, a base pública pode levar alguns dias: preencha à mão.');
  throw new Error('A consulta da Receita não respondeu agora. Tente de novo em instantes ou preencha à mão.');
}
