// Sistema Coleve · planejamento tributário · alíquota de ISS por cidade e serviço (iss_municipio).
// A equipe lê; gestor e administrador editam e confirmam. Quem confirmou e quando é o banco que grava.
import { lerNumero } from './icms-tela.js?v=2';
import { diaBR } from './plan-textos.js?v=2';
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const sem = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const num = v => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 3 });
const chave = x => `${sem(x.cidade)}/${x.uf}`, bonito = t => t === t.toUpperCase() ? t.toLowerCase().replace(/(^|\s)(?!d[aeo]s?\s)\S/g, c => c.toUpperCase()) : t;
let aberta = '';      // a cidade escolhida continua aberta depois de salvar

export function montarISS(el, { banco, linhas, chefe, avisa, atividades, clientes, recarrega }) {
  const cidades = [...new Map(linhas.map(l => [chave(l), l])).entries()].map(([k, l]) => ({ k, nome: `${l.cidade}/${l.uf}`, falta: linhas.filter(x => chave(x) === k && x.situacao !== 'confirmada').length }));
  const vazias = [...new Map(clientes.filter(e => e.municipio && e.uf && !cidades.some(c => c.k === `${sem(e.municipio)}/${e.uf}`)).map(e => [`${sem(e.municipio)}/${e.uf}`, { cidade: bonito(e.municipio), uf: e.uf }])).values()];
  if (!cidades.some(c => c.k === aberta)) aberta = (cidades.find(c => c.falta) || cidades[0])?.k || '';
  const minhas = linhas.filter(l => chave(l) === aberta), pend = minhas.filter(l => l.situacao !== 'confirmada'), cid = minhas[0];
  const situ = l => l.situacao === 'confirmada' ? `<span class="ui-selo ca-ok">Confirmada</span><small>${l.quem?.nome ? esc(l.quem.nome) + ', ' : ''}${diaBR(l.conferido_em)}</small>` : `<span class="ui-selo ca-duvida">A confirmar</span>${l.lido_em ? `<small>Lida na lei em ${diaBR(l.lido_em)}</small>` : ''}`;
  el.innerHTML = `<p class="ca-info">A conta puxa daqui o ISS da cidade e do serviço. Sem linha, usa 5%, que é o teto. Enquanto estiver a confirmar, a tela avisa. ${chefe ? '' : 'Só administrador e gestor alteram.'}</p>
    <div class="pt-issbar"><label class="cx-campo"><span>Cidade</span><select class="ui-in" data-cidade>${cidades.map(c => `<option value="${esc(c.k)}"${c.k === aberta ? ' selected' : ''}>${esc(c.nome)}${c.falta ? ` (${c.falta} a confirmar)` : ''}</option>`).join('') || '<option value="">Nenhuma</option>'}</select></label>
      ${chefe ? `${pend.length > 1 ? `<button class="ui-btn" type="button" data-todas>Confirmar as ${pend.length} de ${esc(cid.cidade)}</button>` : ''}<button class="ui-btn ui-btn--pri" type="button" data-nova>Nova alíquota</button>` : ''}</div>
    ${vazias.length ? `<p class="pt-alerta">Cidades de clientes ainda sem alíquota: ${vazias.map((v, i) => chefe ? `<button type="button" class="pt-link" data-vazia="${i}">${esc(v.cidade)}/${esc(v.uf)}</button>` : `${esc(v.cidade)}/${esc(v.uf)}`).join(', ')}.</p>` : ''}
    <div class="ca-rola"><table class="ca-tab pt-param pt-isstab"><thead><tr><th>Serviço</th><th>Alíquota</th><th>Situação</th><th>Lei</th>${chefe ? '<th></th>' : ''}</tr></thead><tbody>${minhas.map(l => `<tr><td><b>${esc(l.servico)}</b><small>${l.item ? `Item ${esc(l.item)} da LC 116` : 'Tudo que não tem linha própria'}${l.observacao ? '. ' + esc(l.observacao) : ''}</small></td><td>${num(l.aliquota)}%</td><td>${situ(l)}</td><td>${l.link ? `<a href="${esc(l.link)}" target="_blank" rel="noopener">${esc(l.lei || 'Abrir')}</a>` : esc(l.lei || '')}</td>
      ${chefe ? `<td><span class="pt-issac">${l.situacao === 'confirmada' ? '' : `<button class="ui-btn" type="button" data-ok="${l.id}" aria-label="Confirmar ${esc(l.servico)}">Confirmar</button>`}<button class="ui-btn ui-btn--fan" type="button" data-ed="${l.id}" aria-label="Editar ${esc(l.servico)}">Editar</button></span></td>` : ''}</tr>`).join('') || `<tr><td colspan="5">Nenhuma alíquota cadastrada.</td></tr>`}</tbody></table></div>`;

  const confirma = async (ids, b) => { b.disabled = true; const { data, error } = await banco.from('iss_municipio').update({ situacao: 'confirmada' }).in('id', ids).select('id'); if (error || !data?.length) { b.disabled = false; return avisa(error?.code === '23514' ? 'Falta a lei ou o link. Clique em Editar e preencha.' : 'Não deu para confirmar. Tente de novo.'); } avisa(data.length > 1 ? `${data.length} alíquotas confirmadas.` : 'Alíquota confirmada.'); recarrega(); };
  el.onclick = ev => {
    const b = ev.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.ok) confirma([d.ok], b);
    if ('todas' in d && confirm(`Você conferiu as ${pend.length} alíquotas de ${cid.cidade} na lei da cidade? Elas ficam confirmadas no seu nome.`)) confirma(pend.map(l => l.id), b);
    if (d.ed) edita(linhas.find(l => l.id === d.ed));
    if ('nova' in d) edita({ cidade: cid?.cidade || '', uf: cid?.uf || '', lei: cid?.lei, link: cid?.link });
    if (d.vazia) edita({ ...vazias[d.vazia] });
  };
  el.querySelector('[data-cidade]').onchange = ev => { aberta = ev.target.value; montarISS(el, { banco, linhas, chefe, avisa, atividades, clientes, recarrega }); el.querySelector('[data-cidade]').focus(); };

  function edita(l) {
    const D = document.getElementById('dlg'), c = (k, r, larga = '', extra = '', dica = '') => `<label class="cx-campo${larga}"><span>${r}</span><input class="ui-in" name="${k}" value="${esc(k === 'aliquota' && l[k] != null ? num(l[k]) : l[k])}" ${extra}>${dica ? `<small>${dica}</small>` : ''}</label>`;
    D.innerHTML = `<form method="dialog"><h2 id="dlg-t">${l.id ? 'Editar alíquota' : 'Nova alíquota'}</h2><div class="cx-grade">
      ${c('cidade', 'Cidade', '', 'autocomplete="off"')}${c('uf', 'Estado', '', 'maxlength="2" autocomplete="off" placeholder="SP"')}
      ${c('servico', 'Serviço', ' ca-larga', 'autocomplete="off" placeholder="Advocacia, ou Demais serviços"')}
      ${c('item', 'Item da LC 116', '', 'autocomplete="off" placeholder="17.14"', 'Vazio vale para os demais serviços.')}${c('aliquota', 'Alíquota (%)', '', 'inputmode="decimal" autocomplete="off"')}
      <label class="cx-campo ca-larga"><span>Puxar sozinho na atividade</span><select class="ui-in" name="tipo"><option value="">Nenhuma</option>${atividades.map(a => `<option value="${a.id}"${a.id === l.tipo ? ' selected' : ''}>${esc(a.nome)}</option>`).join('')}</select></label>
      ${c('lei', 'Lei e artigo', ' ca-larga', 'autocomplete="off"')}${c('link', 'Link da lei', ' ca-larga', 'type="url" autocomplete="off"')}
      <label class="cx-campo ca-larga"><span>Observação</span><textarea class="ui-txt" rows="2" name="observacao">${esc(l.observacao)}</textarea></label>
      <label class="cx-chk ca-larga"><input type="checkbox" name="conferi"${l.situacao === 'confirmada' ? ' checked' : ''}> <span>Conferi na lei da cidade</span></label></div>
      <p class="ca-erro" role="alert"></p><footer><button class="ui-btn ui-btn--fan" value="fechar">Cancelar</button>${l.id ? '<button class="ui-btn" type="button" data-tira>Tirar da lista</button>' : ''}<button class="ui-btn ui-btn--pri" type="button" data-salvar>Salvar</button></footer></form>`;
    const f = D.querySelector('form'), erro = D.querySelector('.ca-erro'), T = k => f.elements.namedItem(k).value.trim();   // namedItem: 'item' também é método da lista
    f.addEventListener('submit', e => { if (e.submitter?.value !== 'fechar') { e.preventDefault(); D.querySelector('[data-salvar]').click(); } });
    const manda = async v => { const q = l.id ? banco.from('iss_municipio').update(v).eq('id', l.id) : banco.from('iss_municipio').insert(v), { data, error } = await q.select('id');
      if (error || !data?.length) { erro.textContent = error?.code === '23505' ? 'Essa cidade já tem uma linha com esse item. Edite a que existe.' : 'Não deu para salvar. Só administrador e gestor alteram.'; return; }
      if (v.cidade) aberta = chave(v); D.close(); avisa(v.ativo === false ? 'Alíquota tirada da lista.' : 'Alíquota salva.'); recarrega(); };
    D.querySelector('[data-salvar]').onclick = () => {
      const v = { cidade: T('cidade'), uf: T('uf').toUpperCase(), item: T('item') || null, servico: T('servico'), tipo: T('tipo') || null, aliquota: lerNumero(T('aliquota')), lei: T('lei') || null, link: T('link') || null, observacao: T('observacao') || null, situacao: f.elements.conferi.checked ? 'confirmada' : 'a_confirmar' };
      if (v.cidade.length < 2 || !/^[A-Z]{2}$/.test(v.uf)) return erro.textContent = 'Preencha a cidade e a sigla do estado.';
      if (v.servico.length < 2) return erro.textContent = 'Preencha o serviço.';
      if (v.aliquota === '' || v.aliquota < 0 || v.aliquota > 5) return erro.textContent = 'A alíquota do ISS vai até 5%.';
      if (v.link && !/^https?:\/\//.test(v.link)) return erro.textContent = 'O link da lei precisa começar com http.';
      if (v.situacao === 'confirmada' && !v.lei && !v.link) return erro.textContent = 'Para confirmar, preencha a lei ou o link.';
      if (v.aliquota < 2 && !confirm('Menos de 2% só vale para obra (7.02 e 7.05) e transporte coletivo (16.01), pela LC 116. Salvar assim mesmo?')) return;
      manda(v);
    };
    const t = D.querySelector('[data-tira]'); if (t) t.onclick = () => { if (confirm('Tirar esta alíquota da lista? A conta deixa de usar.')) manda({ ativo: false }); };
    D.showModal();
  }
}
