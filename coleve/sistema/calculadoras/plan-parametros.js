// Sistema Coleve · planejamento tributário · tabelas e alíquotas de 2027 (plan_parametro). Todos da equipe leem; só administrador altera. O ISS de cada cidade fica em iss-tela.js.
import { diaBR } from './plan-textos.js?v=2';
import { lerNumero } from './icms-tela.js?v=2';
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const SIT = { definido: ['Definido em lei', 'ca-ok'], estimativa: ['Estimativa', 'ca-duvida'], interpretacao: ['Em discussão', 'ca-duvida'] };
const ROT = { limite: 'Limite no ano', sublimite: 'Sublimite (ICMS, ISS e IBS)', excesso_pct: 'Folga (%)', inicio_limite_mes: 'Limite por mês, empresa nova', inicio_sublimite_mes: 'Sublimite por mês, empresa nova', fator_r: 'Fator R (%)', iss_max: 'ISS máximo (%)', hibrido_exclui_icms_iss: 'Híbrido: tirar ICMS e ISS da base da CBS', cbs_referencia: 'CBS de referência (%)', cbs_reducao: 'Redução de 2027 (pontos)', ibs: 'IBS (%)', inclui: 'CBS e IBS entram na base', aliquota: 'Alíquota (%)', adicional: 'Adicional (%)', parcela_mes: 'Parcela sem adicional, por mês', prejuizo_max: 'Trava do prejuízo (%)', acrescimo_acima: 'Acréscimo acima de', acrescimo_irpj: 'Acréscimo no IRPJ', acrescimo_csll: 'Acréscimo na CSLL', desde_mes: 'Desde o mês', pct: 'Percentual', patronal: 'INSS da empresa (%)', rat: 'RAT (%)', terceiros: 'Terceiros (%)', fgts: 'FGTS (%)', inss: 'INSS do sócio (%)', inss_teto: 'Teto do INSS', irrf: 'Tabela do IRRF', ate: 'Até', aliq: 'Alíquota (%)', ded: 'Parcela a deduzir', pd: 'Parcela a deduzir', partilha: 'Partilha (%)', faixas: 'Faixas', tributos: 'Ordem da partilha', redistribuicao_iss: 'Quando o ISS para em 5%', desconto_simplificado: 'Desconto simplificado', reducao: 'Redução', zera_ate: 'Zera até', fim: 'Vai até', fixo: 'Valor fixo', fator: 'Fator', max: 'Máximo', lucro_mes: 'Lucro por mês sem retenção', lucro_aliq: 'Retenção (%)', renda_ano: 'Renda mínima no ano', renda_ano_max: 'Renda com alíquota cheia', padrao: 'Padrão (%)', min: 'Mínimo (%)', cidades: 'Cidades conferidas', cidade: 'Cidade', uf: 'UF', nota: 'Observação', fonte: 'Link', dispositivo: 'Lei', nome: 'Nome', exemplos: 'Exemplos', anexo: 'Anexo do Simples (R = fator R)', irpj: 'IRPJ', csll: 'CSLL', cbs: 'CBS', cpp: 'INSS', iss: 'ISS', icms: 'ICMS', ipi: 'IPI', local: 'Imposto local', mono: 'CBS já paga (%)', st: 'ST já paga (%)', transporte: 'Transporte', veda_simples: 'Motivo da vedação', margem: 'Margem (%)', credito_fornecedor_simples: 'Crédito do fornecedor do Simples (%)', simples_2027: 'Opção pelo Simples', hibrido_1: 'Híbrido, 1º semestre', hibrido_2: 'Híbrido, 2º semestre' };
const rot = k => ROT[k] || (/^(I|II|III|IV|V)$/.test(k) ? 'Anexo ' + k : k);

export function montarParametros(el, { banco, linhas, admin, avisa, recarrega }) {
  el.innerHTML = `<p class="ca-info">Tabelas, limites e alíquotas usados nas contas de 2027, com a lei e a data da conferência. ${admin ? 'Se a lei mudar, cadastre uma nova vigência: as simulações salvas continuam com o valor do dia.' : 'Só administrador altera.'}</p>
    <div class="ca-rola"><table class="ca-tab pt-param"><thead><tr><th>Tabela</th><th>Situação</th><th>Vale desde</th><th>Base legal</th><th>Conferida</th><th></th></tr></thead><tbody>${linhas.map(l => `<tr><td><b>${esc(l.nome)}</b>${l.observacao ? `<small>${esc(l.observacao)}</small>` : ''}</td><td><span class="ui-selo ${SIT[l.situacao][1]}">${SIT[l.situacao][0]}</span></td><td>${diaBR(l.vigencia_inicio)}</td><td>${l.fonte_url ? `<a href="${esc(l.fonte_url)}" target="_blank" rel="noopener">${esc(l.dispositivo || 'Abrir')}</a>` : esc(l.dispositivo)}</td><td>${diaBR(l.conferido_em)}</td><td><button class="ui-btn" type="button" data-p="${l.id}" aria-label="${admin ? 'Editar' : 'Ver'} ${esc(l.nome)}">${admin ? 'Editar' : 'Ver'}</button></td></tr>`).join('') || '<tr><td colspan="6">Nenhuma tabela cadastrada.</td></tr>'}</tbody></table></div>`;
  el.onclick = ev => { const b = ev.target.closest('[data-p]'); if (b) abre(linhas.find(l => l.id === b.dataset.p)); };

  function campos(v, cam) {
    if (Array.isArray(v) && v.every(x => typeof x !== 'object')) return `<div class="pt-vet">${v.map((x, i) => folha(x, [...cam, i], '')).join('')}</div>`;
    if (v && typeof v === 'object') return Object.entries(v).map(([k, x]) => x && typeof x === 'object' ? `<details${cam.length ? '' : ' class="pt-g"'}><summary>${Array.isArray(v) ? esc(x.nome || x.cidade || `${Number(k) + 1}ª linha`) : esc(rot(k))}</summary><div>${campos(x, [...cam, k])}</div></details>` : folha(x, [...cam, k], rot(k))).join('');
    return '';
  }
  const folha = (x, cam, nome) => { const c = esc(JSON.stringify(cam)), t = x === null ? 'nulo' : typeof x; return t === 'boolean' ? `<label class="cx-chk"><input type="checkbox" data-cam="${c}" data-t="boolean"${x ? ' checked' : ''}> <span>${esc(nome)}</span></label>` : `<label class="cx-campo">${nome ? `<span>${esc(nome)}</span>` : ''}<input class="ui-in" data-cam="${c}" data-t="${t}"${nome ? '' : ` aria-label="Valor ${Number(cam.at(-1)) + 1}"`} value="${esc(t === 'number' ? x.toLocaleString('pt-BR', { maximumFractionDigits: 6 }) : x ?? '')}"${t === 'nulo' ? ' placeholder="sem limite" disabled' : ''}></label>`; };

  function abre(l) {
    const D = document.getElementById('dlg');
    D.innerHTML = `<form method="dialog"><h2 id="dlg-t">${esc(l.nome)}</h2><fieldset class="pt-pf"${admin ? '' : ' disabled'}>${campos(l.valor, [])}
      <div class="cx-grade"><label class="cx-campo"><span>Situação</span><select class="ui-in" name="situacao">${Object.entries(SIT).map(([k, [n]]) => `<option value="${k}"${k === l.situacao ? ' selected' : ''}>${n}</option>`).join('')}</select></label><label class="cx-campo"><span>Vale desde</span><input class="ui-in" type="date" name="vigencia_inicio" value="${esc(l.vigencia_inicio)}"></label>
      <label class="cx-campo ca-larga"><span>Base legal</span><input class="ui-in" name="dispositivo" value="${esc(l.dispositivo)}"></label><label class="cx-campo ca-larga"><span>Link da fonte</span><input class="ui-in" type="url" name="fonte_url" value="${esc(l.fonte_url)}"></label>
      <label class="cx-campo ca-larga"><span>Observação</span><textarea class="ui-txt" rows="2" name="observacao">${esc(l.observacao)}</textarea></label><label class="cx-chk ca-larga"><input type="checkbox" name="conferi"> <span>Conferi na fonte oficial hoje</span></label></div></fieldset>
      <p class="ca-erro" role="alert"></p><footer><button class="ui-btn ui-btn--fan" value="fechar">${admin ? 'Cancelar' : 'Fechar'}</button>${admin ? '<button class="ui-btn" type="button" data-nova>Salvar como nova vigência</button><button class="ui-btn ui-btn--pri" type="button" data-salvar>Salvar</button>' : ''}</footer></form>`;
    const f = D.querySelector('form'), erro = D.querySelector('.ca-erro');
    f.addEventListener('submit', e => { if (e.submitter?.value !== 'fechar') e.preventDefault(); });
    const grava = async nova => {
      const valor = structuredClone(l.valor);
      for (const i of f.querySelectorAll('[data-cam]')) { if (i.disabled) continue; const cam = JSON.parse(i.dataset.cam), k = cam.pop(), o = cam.reduce((a, b) => a[b], valor), v = i.dataset.t === 'boolean' ? i.checked : i.dataset.t === 'number' ? lerNumero(i.value) : i.value.trim(); if (v === '' && i.dataset.t === 'number') { erro.textContent = 'Tem número em branco. Use zero se não houver.'; i.focus(); return; } o[k] = v; }
      for (const [n, a] of l.chave === 'simples_anexos' ? Object.entries(valor) : []) for (const x of a.faixas) if (Math.abs(x.partilha.reduce((p, q) => p + q, 0) - 100) > 0.011) return erro.textContent = `A partilha do Anexo ${n} não soma 100%.`;
      const v = { valor, situacao: f.elements.situacao.value, vigencia_inicio: f.elements.vigencia_inicio.value, ...Object.fromEntries(['dispositivo', 'fonte_url', 'observacao'].map(k => [k, f.elements[k].value.trim() || null])) };
      if (!v.vigencia_inicio) return erro.textContent = 'Preencha Vale desde.';
      if (v.fonte_url && !/^https?:\/\//.test(v.fonte_url)) return erro.textContent = 'O link da fonte precisa começar com http.';
      if (nova && v.vigencia_inicio === l.vigencia_inicio) return erro.textContent = 'Para uma nova vigência, mude a data em Vale desde.';
      if (f.elements.conferi.checked) v.conferido_em = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
      const { data, error } = await (nova ? banco.from('plan_parametro').insert({ ano: l.ano, chave: l.chave, nome: l.nome, conferido_em: null, ...v }) : banco.from('plan_parametro').update(v).eq('id', l.id)).select('id');
      if (error || !data?.length) return erro.textContent = error?.code === '23505' ? 'Já existe uma vigência com essa data.' : 'Não deu para salvar. Só administrador altera.';
      D.close(); avisa('Tabela salva.'); recarrega();
    };
    if (admin) { D.querySelector('[data-salvar]').onclick = () => grava(false); D.querySelector('[data-nova]').onclick = () => grava(true); }
    D.showModal();
  }
}
