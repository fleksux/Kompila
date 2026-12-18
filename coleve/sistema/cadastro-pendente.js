// Sistema Coleve · alterações cadastrais pendentes (Manu 18/12/2026, migração 0087).
// O que o cliente preenche nos checklists (abertura e alteração) chega aqui:
//   telefone e e-mail de contato com a ficha vazia já foram preenchidos sozinhos (aparece no histórico);
//   todo o resto espera o Manu (admin ou gestor) aprovar ou recusar, um por um. Aprovou = grava na ficha.
// Usado no card do Paralegal e na ficha do cliente: desenhaCadastro(elemento, { empresa | processo, aoMudar }).
import { banco } from './conexao.js?v=2';

const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const quando = d => d ? new Date(d).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
const ORIGEM = { checklist_abertura: 'checklist de abertura', checklist_alteracao: 'checklist de alteração' };
const ST = { aprovado: 'Aprovado', recusado: 'Recusado', automatico: 'Preenchido sozinho (ficha estava vazia)' };

if (!document.getElementById('cad-pend-css')) {
  const s = document.createElement('style'); s.id = 'cad-pend-css';
  s.textContent = `.cadp{display:grid;gap:8px;font-size:13px}
  .cadp__aviso{margin:0;padding:8px 10px;border-radius:10px;background:#FFF4E5;color:#7C2D12;font-weight:600}
  .cadp__ok{margin:0;color:var(--ui-txt-3,#8A93A3)}
  .cadp__grupo{border:1px solid var(--ui-linha,#E3E8F1);border-radius:10px;padding:8px 10px}
  .cadp__grupo > b{display:block;font-size:12px;margin-bottom:4px}
  .cadp__l{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;padding:6px 0;border-top:1px solid var(--ui-linha,#EEF1F6)}
  .cadp__l:first-of-type{border-top:0}
  .cadp__l > span{min-width:0;overflow-wrap:anywhere}
  .cadp__l small{display:block;color:var(--ui-txt-3,#8A93A3);font-size:11px}
  .cadp__l s{color:#9AA3B2}
  .cadp__l ins{text-decoration:none;font-weight:700;color:#1259D6}
  .cadp__bt{flex:none;display:inline-flex;gap:4px}
  .cadp__bt button{font:inherit;font-size:12px;font-weight:700;border-radius:8px;border:1px solid var(--ui-linha,#D8DEE9);background:#fff;padding:4px 9px;cursor:pointer}
  .cadp__bt button[data-sim]{background:#16A34A;border-color:#16A34A;color:#fff}
  .cadp__espera{font-size:11px;color:var(--ui-txt-3,#8A93A3);flex:none}
  .cadp details summary{cursor:pointer;color:var(--ui-txt-3,#8A93A3);font-size:12px}
  .cadp__hist{list-style:none;margin:6px 0 0;padding:0;display:grid;gap:4px;font-size:12px}
  .cadp__hist em{font-style:normal;font-weight:700}
  .cadp__soc{margin:0;font-size:12px;color:var(--ui-txt-2,#4B5565)}`;
  document.head.appendChild(s);
}

export async function desenhaCadastro(el, { empresa = null, processo = null, aoMudar = null } = {}) {
  if (!el) return 0;
  const { data, error } = await banco.rpc('cadastro_pendencias', { p_empresa: empresa, p_processo: processo });
  if (error) { el.innerHTML = `<p class="cadp__ok">Não carregou as alterações cadastrais.</p>`; return 0; }
  if (!data?.empresa_id) { el.innerHTML = '<p class="cadp__ok">O card não está ligado a um cliente: o que o cliente preencher não vai para nenhuma ficha.</p>'; return 0; }
  const { data: socios } = await banco.from('empresa_socio').select('nome,percentual,administrador').eq('empresa_id', data.empresa_id).eq('ativo', true).order('nome');
  const itens = data.itens || [];
  const pend = itens.filter(i => i.status === 'pendente');
  const hist = itens.filter(i => i.status !== 'pendente');
  const grupos = new Map();
  for (const i of pend) { const k = i.socio ? 'Sócio: ' + i.socio : 'Dados da empresa'; if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(i); }
  const linha = i => `<div class="cadp__l"><span>${esc(i.rotulo.replace(/^Sócio: /, ''))}
      <small>Hoje: ${i.atual ? `<s>${esc(i.atual)}</s>` : 'vazio'}</small>
      <small>Novo: <ins>${esc(i.novo)}</ins> · ${esc(ORIGEM[i.origem] || '')}${i.card ? ' ' + esc(i.card) : ''} · ${quando(i.em)}</small></span>
    ${data.pode_decidir ? `<span class="cadp__bt"><button type="button" data-cadp="${i.id}" data-sim>Aprovar</button><button type="button" data-cadp="${i.id}">Recusar</button></span>`
      : '<span class="cadp__espera">aguarda admin ou gestor</span>'}</div>`;
  el.innerHTML = `<div class="cadp">
    ${pend.length ? `<p class="cadp__aviso">${pend.length} ${pend.length === 1 ? 'alteração cadastral pendente' : 'alterações cadastrais pendentes'}. Nada muda na ficha sem aprovação.</p>`
      : '<p class="cadp__ok">Nenhuma alteração cadastral pendente.</p>'}
    ${[...grupos].map(([g, is]) => `<div class="cadp__grupo"><b>${esc(g)}</b>${is.map(linha).join('')}</div>`).join('')}
    ${(socios || []).length ? `<p class="cadp__soc"><b>Sócios na ficha:</b> ${socios.map(s => esc(s.nome) + (s.percentual != null ? ' ' + String(s.percentual).replace('.', ',').replace(/,00$/, '') + '%' : '') + (s.administrador ? ' (adm.)' : '')).join(', ')}</p>` : ''}
    ${hist.length ? `<details><summary>Histórico (${hist.length})</summary><ul class="cadp__hist">${hist.map(i => `<li><em>${esc(ST[i.status] || i.status)}</em> · ${esc(i.rotulo)}${i.socio ? ' de ' + esc(i.socio) : ''}: ${esc(i.atual || 'vazio')} → ${esc(i.novo)}
        <small>${i.quem ? ' por ' + esc(i.quem) : ''} em ${quando(i.decidido_em)}${i.motivo && i.status !== 'automatico' ? ' · ' + esc(i.motivo) : ''}</small></li>`).join('')}</ul></details>` : ''}
  </div>`;
  el.onclick = async ev => {
    const b = ev.target.closest('[data-cadp]'); if (!b) return;
    const sim = b.hasAttribute('data-sim');
    let motivo = null;
    if (!sim) { motivo = prompt('Recusar: a ficha fica como está. Motivo (opcional):', ''); if (motivo === null) return; }
    b.disabled = true;
    const { error: e2 } = await banco.rpc('cadastro_decidir', { p_id: b.dataset.cadp, p_aprovar: sim, p_motivo: motivo });
    if (e2) { b.disabled = false; alert('Não salvou: ' + (e2.message || '')); return; }
    await desenhaCadastro(el, { empresa: data.empresa_id, aoMudar });
    aoMudar?.(sim);
  };
  return pend.length;
}
