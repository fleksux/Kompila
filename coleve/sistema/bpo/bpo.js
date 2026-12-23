// Sistema Coleve · BPO financeiro, telas da equipe (Emmanuel, 23/12/2026). Tabelas e regras: 0128. Quem vê o quê é o banco que decide.
import { banco, quemSou } from '../conexao.js?v=2';
import { numero, textoDoArquivo, lerOfx, sugerir } from './motor-bpo.js?v=1';
import { esc, reais, dm, dma, mesNome, htmlVisao, htmlProvisao } from './painel-bpo.js?v=1';

const eu = await quemSou().catch(() => null);
if (!eu?.pessoa?.ativo || eu.pessoa.tipo !== 'equipe') { location.replace('../../entrar/'); await new Promise(() => {}); }
const EU = eu.pessoa, chefe = ['admin', 'gestor'].includes(EU.papel), $ = id => document.getElementById(id);
$('nome').textContent = EU.nome;
$('avatar').textContent = EU.nome.split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase();
$('papel').textContent = EU.papel === 'admin' ? 'Acesso total' : 'Equipe';
$('sair').onclick = async () => { await banco.auth.signOut(); location.replace('../../entrar/'); };

const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
const ABAS = [['visao', 'Visão geral'], ['pagar', 'A pagar'], ['receber', 'A receber'], ['provisao', 'Provisão'], ['banco', 'Conciliação'], ['ajustes', 'Contas e acessos']];
let clientes = [], C = null, contas = [], cats = [], mes = hoje.slice(0, 7) + '-01', modo = 'semana', filtro = { sit: 'abertos', q: '' }, contaSel = null, soPend = true, vez = 0;

let relogio;
const avisa = t => { $('aviso').textContent = t; clearTimeout(relogio); relogio = setTimeout(() => $('aviso').textContent = '', 5000); };
const erroDe = e => /row-level|permission denied/i.test(e?.message || '') ? 'Você não tem permissão para isso.' : /duplicate key/i.test(e?.message || '') ? 'Já existe um cadastro igual.' : (e?.message || 'Não deu certo. Tente de novo.');
async function certo(promessa) { const { data, error } = await promessa; if (error) throw error; return data; }
// o banco devolve até 1000 linhas por vez
async function todas(consulta) { const T = []; for (let i = 0; ; i += 1000) { const L = await certo(consulta().range(i, i + 999)); T.push(...L); if (L.length < 1000) return T; } }

// ---------- janela única para todos os formulários ----------
function janela(titulo, corpo, salvar, { botao = 'Salvar', extra = '' } = {}) {
  const d = $('dlg');
  d.innerHTML = `<form method="dialog" novalidate><h2>${titulo}</h2>${corpo}<p class="erro" role="alert"></p><div class="pe">${extra}<button class="ui-btn" type="button" data-fecha>Fechar</button>${salvar ? `<button class="ui-btn ui-btn--pri" type="submit">${botao}</button>` : ''}</div></form>`;
  const f = d.querySelector('form'), erro = t => { f.querySelector('.erro').textContent = t; };
  f.querySelector('[data-fecha]').onclick = () => d.close();
  f.onsubmit = async ev => {
    ev.preventDefault(); if (!salvar) return;
    const b = f.querySelector('[type=submit]'); if (b.disabled) return; b.disabled = true; erro('');
    try { const msg = await salvar(Object.fromEntries(new FormData(f)), f); d.close(); if (msg) avisa(msg); await recarrega(); }
    catch (e) { erro(erroDe(e)); b.disabled = false; }
  };
  if (!d.open) d.showModal();
  return { f, erro };
}
const falta = t => { throw new Error(t); };
const val = (t, nome = 'o valor') => { const v = numero(t); return v == null || v <= 0 ? falta('Confira ' + nome + '.') : v; };
const opc = (L, sel, vazio) => (vazio != null ? `<option value="">${vazio}</option>` : '') + L.map(x => `<option value="${x.id}"${x.id === sel ? ' selected' : ''}>${esc(x.nome)}</option>`).join('');
const catsDe = (n, atual) => cats.filter(c => c.natureza === n && (c.ativo || c.id === atual));
const contasOn = () => contas.filter(c => c.ativo);
const campoV = v => v == null ? '' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2 });

// ---------- lançamento ----------
function abrirNovo(n) {
  const { f } = janela(n === 'P' ? 'Nova conta a pagar' : 'Nova conta a receber', `
    <label class="tudo">${n === 'P' ? 'Para quem' : 'De quem'}<input class="ui-in" name="favorecido" maxlength="120" required autofocus></label>
    <label>Valor<input class="ui-in" name="valor" inputmode="decimal" placeholder="0,00"></label>
    <label>Vencimento<input class="ui-in" name="vencimento" type="date" value="${hoje}"></label>
    <label>Categoria<select class="ui-in" name="categoria">${opc(catsDe(n), null, 'Sem categoria')}</select></label>
    <label>Descrição<input class="ui-in" name="descricao" maxlength="200"></label>
    <label>Repetição<select class="ui-in" name="modo"><option value="">Uma vez</option><option value="repete">Todo mês, mesmo valor</option><option value="parcela">Dividir o valor em parcelas</option></select></label>
    <label data-vezes hidden>Quantas vezes<input class="ui-in" name="vezes" type="number" min="2" max="120" value="12"></label>
    <label class="tudo">Observação da equipe (o cliente não vê)<textarea class="ui-txt" name="obs" rows="2"></textarea></label>`, async d => {
    if (!d.favorecido.trim()) falta('Diga o nome.');
    if (!d.vencimento) falta('Escolha o vencimento.');
    const vezes = d.modo ? Math.trunc(+d.vezes) : 1; if (d.modo && !(vezes >= 2 && vezes <= 120)) falta('Escolha de 2 a 120 vezes.');
    await certo(banco.rpc('bpo_lancar', { p_cliente: C.id, p_natureza: n, p_favorecido: d.favorecido, p_vencimento: d.vencimento, p_valor: val(d.valor), p_descricao: d.descricao, p_categoria: d.categoria || null, p_observacao: d.obs, p_vezes: vezes, p_modo: d.modo || 'repete' }));
    return vezes > 1 ? vezes + ' lançamentos criados.' : 'Lançado.';
  });
  f.modo.onchange = () => { f.querySelector('[data-vezes]').hidden = !f.modo.value; };
}
async function abrirLancamento(id) {
  const [l, B, X] = await Promise.all([certo(banco.from('v_bpo_lancamento').select('*').eq('id', id).single()), certo(banco.from('bpo_baixa').select('*').eq('lancamento_id', id).order('data')), certo(banco.from('bpo_anexo').select('*').eq('lancamento_id', id).order('criado_em'))]);
  const fechado = l.status === 'cancelado', nc = k => contas.find(c => c.id === k)?.nome || '';
  const { f, erro } = janela(esc(l.favorecido), fechado ? `<p class="tudo bp-dica">Lançamento cancelado, ${reais(l.valor)}, vencimento ${dma(l.vencimento)}.</p>` : `
    <label class="tudo">Nome<input class="ui-in" name="favorecido" maxlength="120" value="${esc(l.favorecido)}"></label>
    <label>Valor<input class="ui-in" name="valor" inputmode="decimal" value="${campoV(l.valor)}"></label>
    <label>Vencimento<input class="ui-in" name="vencimento" type="date" value="${l.vencimento}"></label>
    <label>Categoria<select class="ui-in" name="categoria">${opc(catsDe(l.natureza, l.categoria_id), l.categoria_id, 'Sem categoria')}</select></label>
    <label>Descrição<input class="ui-in" name="descricao" maxlength="200" value="${esc(l.descricao)}"></label>
    <label class="tudo">Observação da equipe (o cliente não vê)<textarea class="ui-txt" name="obs" rows="2">${esc(l.observacao)}</textarea></label>
    ${B.length ? `<div class="tudo"><b>Baixas</b><ul class="bp-hist">${B.map(b => `<li><span>${dma(b.data)} · ${reais(b.total)} · ${esc(nc(b.conta_id))}${b.extrato_id ? ' · conciliada' : ''}</span><button class="bp-liga bp-liga--ruim" type="button" data-desfaz="${b.id}">Desfazer</button></li>`).join('')}</ul></div>` : ''}
    <div class="tudo"><b>Anexos</b><ul class="bp-hist">${X.map(x => `<li><span>${esc(x.nome)}</span><button class="bp-liga" type="button" data-ver="${esc(x.caminho)}">Abrir</button></li>`).join('')}</ul>
      <input type="file" data-anexo accept=".pdf,.png,.jpg,.jpeg,.webp" aria-label="Anexar boleto ou comprovante"></div>`, fechado ? null : async d => {
    if (!d.favorecido.trim()) falta('Diga o nome.'); if (!d.vencimento) falta('Escolha o vencimento.');
    await certo(banco.from('bpo_lancamento').update({ favorecido: d.favorecido, valor: val(d.valor), vencimento: d.vencimento, categoria_id: d.categoria || null, descricao: d.descricao.trim() || null, observacao: d.obs.trim() || null }).eq('id', id).select('id').single());
    return 'Salvo.';
  }, { extra: fechado || B.length ? '' : '<button class="ui-btn ui-btn--fan" type="button" data-cancela style="margin-right:auto">Cancelar lançamento</button>' });
  const age = fn => async ev => { const b = ev.currentTarget; b.disabled = true; try { await fn(b); } catch (e) { erro(erroDe(e)); b.disabled = false; } };
  f.querySelectorAll('[data-desfaz]').forEach(b => b.onclick = age(async () => { await certo(banco.from('bpo_baixa').delete().eq('id', b.dataset.desfaz).select('id').single()); await recarrega(); await abrirLancamento(id); }));
  f.querySelectorAll('[data-ver]').forEach(b => b.onclick = age(async () => {
    const aba = open('', '_blank'); try { const u = await certo(banco.storage.from('bpo').createSignedUrl(b.dataset.ver, 300)); if (aba) aba.location = u.signedUrl; else location.href = u.signedUrl; } catch (e) { aba?.close(); throw e; } b.disabled = false; }));
  const c = f.querySelector('[data-cancela]');
  if (c) c.onclick = age(async () => {
    if (!c.dataset.sim) { c.dataset.sim = 1; c.textContent = 'Clique de novo para cancelar'; c.disabled = false; return; }
    await certo(banco.from('bpo_lancamento').update({ status: 'cancelado' }).eq('id', id).select('id').single()); $('dlg').close(); avisa('Lançamento cancelado.'); await recarrega(); });
  const an = f.querySelector('[data-anexo]');
  if (an) an.onchange = async () => {
    const a = an.files[0]; if (!a) return;
    if (a.size > 20 * 1024 * 1024) { erro('O arquivo passa de 20 MB.'); return; }
    an.disabled = true;
    try {
      const caminho = `${C.id}/${id}/${crypto.randomUUID()}.${(a.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '')}`;
      await certo(banco.storage.from('bpo').upload(caminho, a, { contentType: a.type }));
      await certo(banco.from('bpo_anexo').insert({ cliente_id: C.id, lancamento_id: id, nome: a.name.slice(0, 200), caminho, mime: a.type, tamanho: a.size }));
      await recarrega(); await abrirLancamento(id);
    } catch (e) { erro(erroDe(e)); an.disabled = false; }
  };
}
function abrirBaixa(l) {
  if (!contasOn().length) { avisa('Cadastre primeiro uma conta em Contas e acessos.'); location.hash = 'ajustes'; return; }
  const p = l.natureza === 'P';
  janela(p ? 'Dar baixa no pagamento' : 'Dar baixa no recebimento', `
    <p class="tudo bp-dica">${esc(l.favorecido)} · em aberto ${reais(l.aberto)}</p>
    <label>${p ? 'Pago em' : 'Recebido em'}<input class="ui-in" name="data" type="date" max="${hoje}" value="${hoje}"></label>
    <label>Conta<select class="ui-in" name="conta">${opc(contasOn())}</select></label>
    <label>Quanto abate<input class="ui-in" name="valor" inputmode="decimal" value="${campoV(l.aberto)}"></label><span></span>
    <label>Juros e multa<input class="ui-in" name="juros" inputmode="decimal" placeholder="0,00"></label>
    <label>Desconto<input class="ui-in" name="desconto" inputmode="decimal" placeholder="0,00"></label>
    <p class="tudo bp-dica">Isto só registra. O pagamento continua sendo feito no banco.</p>`, async d => {
    const opt = t => t.trim() ? val(t, 'juros e desconto') : 0;
    if (!d.data) falta('Escolha a data.');
    await certo(banco.rpc('bpo_baixar', { p_lancamento: l.id, p_conta: d.conta, p_data: d.data, p_valor: val(d.valor), p_juros: opt(d.juros), p_desconto: opt(d.desconto) }));
    return 'Baixa registrada.';
  }, { botao: 'Dar baixa' });
}

// ---------- vistas ----------
const ST = { vencido: ['ruim', 'Vencido'], previsto: ['neutro', 'Previsto'], aprovado: ['ok', 'Aprovado'], parcial: ['at', 'Pago em parte'], pago: ['ok', 'Pago'], cancelado: ['neutro', 'Cancelado'] };
async function vistaLanc(n) {
  let q = () => { let x = banco.from('v_bpo_lancamento').select('*').eq('cliente_id', C.id).eq('natureza', n).eq('transferencia', false);
    x = filtro.sit === 'abertos' ? x.not('situacao', 'in', '(pago,cancelado)') : filtro.sit === 'vencido' ? x.eq('situacao', 'vencido') : filtro.sit === 'pago' ? x.eq('situacao', 'pago') : x;
    return x.order('vencimento', { ascending: filtro.sit !== 'pago' && filtro.sit !== 'todos' }).order('id'); };
  const L = await todas(q);
  const mostra = () => {
    const t = filtro.q.trim().toLowerCase(), F = L.filter(l => !t || [l.favorecido, l.descricao, l.categoria].join(' ').toLowerCase().includes(t)), V = F.slice(0, 300);
    const aberto = F.filter(l => !['pago', 'cancelado'].includes(l.situacao)).reduce((a, l) => a + Number(l.aberto), 0);
    $('lanc').innerHTML = !F.length ? '<p class="pn-vazio">Nada aqui com este filtro.</p>' : `<table class="bp-tab bp-tab--lanc"><thead><tr><th>${n === 'P' ? 'Para quem' : 'De quem'}</th><th>Categoria</th><th>Vencimento</th><th>Situação</th><th class="n">Valor</th><th></th></tr></thead><tbody>
      ${V.map(l => { const s = ST[l.situacao === 'pago' && n === 'R' ? 'pago' : l.situacao], on = !['pago', 'cancelado'].includes(l.situacao); return `<tr><td><b>${esc(l.favorecido)}</b><small>${[l.descricao, l.parcelas ? `${l.parcela} de ${l.parcelas}` : '', l.anexos ? l.anexos + ' anexo' + (l.anexos > 1 ? 's' : '') : ''].filter(Boolean).map(esc).join(' · ')}</small></td>
        <td class="cat">${esc(l.categoria || 'Sem categoria')}</td><td>${dma(l.vencimento)}</td><td><span class="pn-st pn-st--${s[0]}">${n === 'R' ? s[1].replace('Pago', 'Recebido') : s[1]}</span></td>
        <td class="n"><b>${reais(l.valor)}</b>${on && Number(l.pago) ? `<small>falta ${reais(l.aberto)}</small>` : ''}</td>
        <td class="a">${n === 'P' && on && l.status === 'previsto' ? `<button class="bp-liga" type="button" data-aprova="${l.id}">Aprovar</button>` : ''}${on ? `<button class="bp-liga" type="button" data-baixa="${l.id}">Dar baixa</button>` : ''}<button class="bp-liga" type="button" data-abre="${l.id}">Abrir</button></td></tr>`; }).join('')}</tbody></table>
      <p class="bp-dica" style="margin-top:12px">${F.length} lançamento${F.length > 1 ? 's' : ''}${aberto ? ' · em aberto ' + reais(aberto) : ''}${F.length > V.length ? ' · mostrando os primeiros 300, use a busca' : ''}</p>`;
    const acha = id => L.find(l => l.id === id);
    $('lanc').querySelectorAll('[data-abre]').forEach(b => b.onclick = () => abrirLancamento(b.dataset.abre).catch(e => avisa(erroDe(e))));
    $('lanc').querySelectorAll('[data-baixa]').forEach(b => b.onclick = () => abrirBaixa(acha(b.dataset.baixa)));
    $('lanc').querySelectorAll('[data-aprova]').forEach(b => b.onclick = async () => { b.disabled = true; try { await certo(banco.from('bpo_lancamento').update({ status: 'aprovado' }).eq('id', b.dataset.aprova).select('id').single()); await recarrega(); } catch (e) { avisa(erroDe(e)); b.disabled = false; } });
  };
  return [`<div class="bp-barra"><select class="ui-in" id="f-sit" aria-label="Situação">${[['abertos', 'Em aberto'], ['vencido', 'Vencidos'], ['pago', n === 'P' ? 'Pagos' : 'Recebidos'], ['todos', 'Todos']].map(o => `<option value="${o[0]}"${o[0] === filtro.sit ? ' selected' : ''}>${o[1]}</option>`).join('')}</select>
    <input class="ui-in" id="f-q" type="search" placeholder="Procurar" aria-label="Procurar" value="${esc(filtro.q)}"><div class="fim"><button class="ui-btn ui-btn--pri" id="novo" type="button">${n === 'P' ? 'Nova conta a pagar' : 'Nova conta a receber'}</button></div></div>
    <article class="pn-c" id="lanc"></article>`, () => { mostra(); $('novo').onclick = () => abrirNovo(n); $('f-q').oninput = () => { filtro.q = $('f-q').value; mostra(); }; $('f-sit').onchange = () => { filtro.sit = $('f-sit').value; recarrega(); }; }];
}

async function vistaBanco() {
  const B = contasOn().filter(c => c.tipo !== 'caixa');
  if (!B.length) return ['<article class="pn-c"><p class="pn-vazio">Para conciliar, cadastre a conta do banco em <a href="#ajustes">Contas e acessos</a>.</p></article>', () => {}];
  const k = B.find(c => c.id === contaSel) || B[0]; contaSel = k.id;
  const [linhas, lanc, brutas] = await Promise.all([
    todas(() => { let x = banco.from('v_bpo_extrato').select('*').eq('conta_id', k.id); if (soPend) x = x.in('situacao', ['pendente', 'parcial']); return x.order('data', { ascending: false }).order('id'); }),
    todas(() => banco.from('v_bpo_lancamento').select('id,natureza,favorecido,vencimento,aberto,situacao').eq('cliente_id', C.id).not('situacao', 'in', '(pago,cancelado)').order('id')),
    todas(() => banco.from('bpo_baixa').select('id,conta_id,data,total,extrato_id,bpo_lancamento!inner(natureza,favorecido)').eq('conta_id', k.id).order('id'))]);
  const baixas = brutas.map(b => ({ ...b, natureza: b.bpo_lancamento.natureza, favorecido: b.bpo_lancamento.favorecido }));
  const V = linhas.slice(0, 200), sug = new Map(V.map(l => [l.id, ['pendente', 'parcial'].includes(l.situacao) ? sugerir(l, lanc, baixas)[0] : null]));
  const dif = k.banco_saldo == null ? null : Math.round((k.saldo - k.banco_saldo) * 100) / 100;
  const html = `<div class="bp-barra"><select class="ui-in" id="b-conta" aria-label="Conta">${opc(B, k.id)}</select><label class="bp-dica"><input type="checkbox" id="b-pend"${soPend ? ' checked' : ''}> só o que falta conciliar</label>
      <div class="fim"><input type="file" id="ofx" accept=".ofx" hidden><button class="ui-btn ui-btn--pri" id="sobe" type="button">Subir extrato OFX</button></div></div>
    <section class="pn-kpis"><div class="pn-kpi"><small>Saldo no sistema</small><strong>${reais(k.saldo)}</strong><span>pelas baixas desta conta</span></div>
      <div class="pn-kpi"><small>Saldo no banco</small><strong>${k.banco_saldo == null ? 'sem extrato' : reais(k.banco_saldo)}</strong><span>${k.banco_saldo_em ? 'no extrato de ' + dma(k.banco_saldo_em) : 'vem no arquivo OFX'}</span></div>
      <div class="pn-kpi"><small>Diferença</small><strong class="${dif ? 'bp-sai' : ''}">${dif == null ? '' : reais(dif)}</strong><span>${dif == null ? 'aparece depois do extrato' : dif ? 'confira o que falta conciliar e o saldo inicial' : 'tudo bate'}</span></div>
      <div class="pn-kpi"><small>Falta conciliar</small><strong>${k.a_conciliar}</strong><span>linha${k.a_conciliar === 1 ? '' : 's'} do extrato</span></div></section>
    <article class="pn-c" id="linhas">${V.length ? V.map(l => { const s = sug.get(l.id), pend = ['pendente', 'parcial'].includes(l.situacao); return `<div class="bp-linha"><span class="d">${dm(l.data)}</span><span class="t">${esc(l.descricao || 'sem descrição')}${l.ignorado_motivo ? `<small class="bp-dica"> · ignorada: ${esc(l.ignorado_motivo)}</small>` : ''}</span>
      <span class="v ${l.valor > 0 ? 'bp-ent' : 'bp-sai'}">${reais(l.valor)}</span><span class="s">${pend ? `${l.situacao === 'parcial' ? `<span>falta ${reais(l.resta)}</span>` : ''}${s ? `<span>${esc(s.favorecido)}, ${s.tipo === 'baixa' ? 'baixa de' : 'vence'} ${dm(s.data)}</span><button class="ui-btn ui-btn--pri" type="button" data-casa="${l.id}">Confirmar</button>` : ''}<button class="bp-liga" type="button" data-escolhe="${l.id}">${s ? 'Outro' : 'Escolher'}</button><button class="bp-liga" type="button" data-cria="${l.id}">Lançar</button><button class="bp-liga" type="button" data-ignora="${l.id}">Ignorar</button>`
        : l.situacao === 'ignorado' ? `<button class="bp-liga" type="button" data-volta="${l.id}">Voltar</button>` : `<span class="pn-st pn-st--ok">Conciliada</span><button class="bp-liga" type="button" data-solta="${l.id}">Desfazer</button>`}</span></div>`; }).join('') + (linhas.length > 200 ? `<p class="bp-dica">Mostrando 200 de ${linhas.length} linhas.</p>` : '')
      : `<p class="pn-vazio">${soPend ? 'Nada para conciliar nesta conta.' : 'Nenhum extrato importado.'}</p>`}</article>`;
  const casar = (l, s) => s.tipo === 'baixa' ? certo(banco.from('bpo_baixa').update({ extrato_id: l.id }).eq('id', s.id).select('id').single())
    : certo(banco.rpc('bpo_baixar', { p_lancamento: s.id, p_conta: k.id, p_data: l.data, p_valor: Math.min(Number(s.valor), Number(l.resta)), p_extrato: l.id }));
  return [html, () => {
    $('b-conta').onchange = () => { contaSel = $('b-conta').value; recarrega(); };
    $('b-pend').onchange = () => { soPend = $('b-pend').checked; recarrega(); };
    $('sobe').onclick = () => $('ofx').click();
    $('ofx').onchange = async () => {
      const a = $('ofx').files[0]; if (!a) return; $('sobe').disabled = true; $('sobe').textContent = 'Lendo…';
      try {
        const r = lerOfx(textoDoArquivo(new Uint8Array(await a.arrayBuffer())));
        if (!r.linhas.length) throw new Error('O arquivo não tem lançamentos.');
        const x = await certo(banco.rpc('bpo_extrato_importar', { p_conta: k.id, p_linhas: r.linhas, p_saldo: r.saldo, p_saldo_em: r.saldoEm }));
        avisa(`${x.novas} linha${x.novas === 1 ? ' nova' : 's novas'}${x.repetidas ? `, ${x.repetidas} já estava${x.repetidas === 1 ? '' : 'm'} aqui` : ''}${r.puladas ? `, ${r.puladas} sem data ou valor` : ''}.`);
      } catch (e) { avisa(erroDe(e)); }
      await recarrega();
    };
    const liga = (nome, fn) => $('linhas').querySelectorAll(`[data-${nome}]`).forEach(b => b.onclick = async () => { const l = V.find(x => x.id === b.dataset[nome]); b.disabled = true; try { await fn(l); } catch (e) { avisa(erroDe(e)); } b.disabled = false; });
    liga('casa', async l => { await casar(l, sug.get(l.id)); await recarrega(); });
    liga('solta', async l => { await certo(banco.from('bpo_baixa').update({ extrato_id: null }).eq('extrato_id', l.id).select('id')); avisa('Conciliação desfeita. A baixa continua no lançamento.'); await recarrega(); });
    liga('volta', async l => { await certo(banco.from('bpo_extrato').update({ ignorado_motivo: null }).eq('id', l.id).select('id').single()); await recarrega(); });
    liga('ignora', l => janela('Ignorar esta linha', `<p class="tudo bp-dica">${esc(l.descricao)} · ${reais(l.valor)}. Ela fica fora do saldo do sistema.</p><label class="tudo">Motivo<input class="ui-in" name="m" maxlength="120" autofocus></label>`, async d => { if (!d.m.trim()) falta('Diga o motivo.'); await certo(banco.from('bpo_extrato').update({ ignorado_motivo: d.m.trim() }).eq('id', l.id).select('id').single()); return 'Linha ignorada.'; }, { botao: 'Ignorar' }));
    liga('cria', l => { const n = l.valor > 0 ? 'R' : 'P'; janela('Lançar o que veio do banco', `<p class="tudo bp-dica">${dma(l.data)} · ${esc(l.descricao)} · ${reais(l.resta)}</p><label>${n === 'P' ? 'Para quem' : 'De quem'}<input class="ui-in" name="f" maxlength="120" value="${esc((l.descricao || '').slice(0, 120))}" autofocus></label><label>Categoria<select class="ui-in" name="c">${opc(catsDe(n), null, 'Sem categoria')}</select></label>`,
      async d => { if (!d.f.trim()) falta('Diga o nome.'); await certo(banco.rpc('bpo_lancar_do_extrato', { p_extrato: l.id, p_favorecido: d.f, p_categoria: d.c || null })); return 'Lançado e conciliado.'; }, { botao: 'Lançar' }); });
    liga('escolhe', l => {
      const n = l.valor > 0 ? 'R' : 'P', op = [...baixas.filter(b => !b.extrato_id && b.natureza === n && Number(b.total) <= Number(l.resta)).map(b => ({ tipo: 'baixa', id: b.id, valor: b.total, t: `Baixa de ${dma(b.data)} · ${b.favorecido} · ${reais(b.total)}` })),
        ...lanc.filter(x => x.natureza === n).sort((a, b) => a.vencimento.localeCompare(b.vencimento)).map(x => ({ tipo: 'lancamento', id: x.id, valor: x.aberto, t: `Vence ${dma(x.vencimento)} · ${x.favorecido} · ${reais(x.aberto)}` }))];
      if (!op.length) { avisa('Não há lançamento em aberto para casar. Use Lançar.'); return; }
      janela('Escolher o lançamento', `<p class="tudo bp-dica">${dma(l.data)} · ${esc(l.descricao)} · falta ${reais(l.resta)}. Se o lançamento for menor, a linha continua aberta para somar outros.</p><label class="tudo">Lançamento<select class="ui-in" name="o">${op.map((o, i) => `<option value="${i}">${esc(o.t)}</option>`).join('')}</select></label>`,
        async d => { await casar(l, op[+d.o]); return 'Conciliado.'; }, { botao: 'Conciliar' });
    });
  }];
}

async function vistaAjustes() {
  const [acessos, equipe, emps, logins] = chefe ? await Promise.all([certo(banco.from('bpo_acesso').select('pessoa_id').eq('cliente_id', C.id)), certo(banco.from('pessoa').select('id,nome,papel,area').eq('tipo', 'equipe').eq('ativo', true).order('nome')),
    C.empresa_id ? certo(banco.from('empresa_pessoa').select('pessoa_id,pessoa!empresa_pessoa_pessoa_id_fkey(nome,ativo)').eq('empresa_id', C.empresa_id)) : [], C.tipo === 'pf' ? certo(banco.from('pessoa').select('id,nome,email').eq('tipo', 'cliente').eq('ativo', true).order('nome')) : []]) : [[], [], [], []];
  const analistas = equipe.filter(p => !['admin', 'gestor'].includes(p.papel) && p.area !== 'marketing'), tem = id => acessos.some(a => a.pessoa_id === id);
  const veem = emps.filter(e => e.pessoa?.ativo).map(e => e.pessoa.nome);
  const html = `<section class="pn-grade">
    <article class="pn-c"><header><h2>Contas</h2></header>${contas.length ? `<ul class="pn-lista">${contas.map(c => `<li><span class="t"><b>${esc(c.nome)}</b><small>saldo inicial ${reais(c.saldo_inicial)} em ${dma(c.saldo_em)}${c.ativo ? '' : ' · desligada'}</small></span><span class="v">${reais(c.saldo)}</span><button class="bp-liga" type="button" data-conta="${c.id}">Editar</button></li>`).join('')}</ul>` : '<p class="pn-vazio">Cadastre o banco e o caixa para acompanhar o saldo.</p>'}
      <div class="bp-barra" style="margin:14px 0 0"><button class="ui-btn" type="button" id="nova-conta">Nova conta</button>${contasOn().length > 1 ? '<button class="ui-btn" type="button" id="transf">Transferir entre contas</button>' : ''}</div></article>
    <article class="pn-c"><header><h2>Categorias</h2></header>${['P', 'R'].map(n => `<p style="margin:0 0 8px"><b>${n === 'P' ? 'Saídas' : 'Entradas'}</b><br>${cats.filter(c => c.natureza === n && c.ativo).map(c => `<button class="bp-liga" type="button" data-cat="${c.id}">${esc(c.nome)}</button>`).join(' ')}</p>`).join('')}
      <div class="bp-barra" style="margin:6px 0 0"><button class="ui-btn" type="button" id="nova-cat">Nova categoria</button></div></article>
    ${chefe ? `<article class="pn-c"><header><h2>Quem da equipe atende</h2></header><p class="bp-dica">Admin e gestor já veem todos os clientes.</p>${analistas.length ? `<ul class="pn-lista">${analistas.map(p => `<li><span class="t"><b>${esc(p.nome)}</b></span><button class="ui-btn" type="button" data-acesso="${p.id}">${tem(p.id) ? 'Tirar acesso' : 'Dar acesso'}</button></li>`).join('')}</ul>` : '<p class="pn-vazio">Ninguém para liberar.</p>'}</article>
    <article class="pn-c"><header><h2>Área do cliente</h2></header>${C.tipo === 'pf' ? `<label class="bp-dica">Login que visualiza<br><select class="ui-in" id="login">${opc(logins.map(l => ({ id: l.id, nome: l.nome + (l.email ? ' · ' + l.email : '') })), C.pessoa_id, 'Nenhum')}</select></label>` : ''}
      <div class="bp-chave" style="margin-top:10px"><div><b>Visualização ${C.visivel_cliente ? 'ligada' : 'desligada'}</b><small>${C.visivel_cliente ? 'O cliente vê saldo, contas, provisão e resumo. Não lança nada.' : 'O cliente não vê nada do BPO.'}${C.empresa_id ? ' Login desta empresa: ' + (veem.length ? esc(veem.join(', ')) : 'nenhum') + '.' : ''}</small></div><button class="ui-btn" type="button" id="visivel">${C.visivel_cliente ? 'Desligar' : 'Ligar para o cliente'}</button></div></article>` : ''}</section>`;
  const formConta = c => janela(c ? 'Editar conta' : 'Nova conta', `<label>Nome<input class="ui-in" name="nome" maxlength="60" value="${esc(c?.nome)}" placeholder="Itaú, Nubank, Caixa" autofocus></label>
      <label>Tipo<select class="ui-in" name="tipo">${[['banco', 'Banco'], ['caixa', 'Dinheiro em caixa'], ['cartao', 'Cartão']].map(t => `<option value="${t[0]}"${c?.tipo === t[0] ? ' selected' : ''}>${t[1]}</option>`).join('')}</select></label>
      <label>Saldo inicial<input class="ui-in" name="saldo" inputmode="decimal" value="${campoV(c?.saldo_inicial ?? 0)}"></label><label>No começo do dia<input class="ui-in" name="em" type="date" value="${c?.saldo_em || hoje}"></label>
      ${c ? `<label class="tudo">Situação<select class="ui-in" name="ativo"><option value="1">Em uso</option><option value=""${c.ativo ? '' : ' selected'}>Desligada</option></select></label>` : ''}`, async d => {
      const s = numero(d.saldo); if (!d.nome.trim()) falta('Dê um nome para a conta.'); if (s == null || !d.em) falta('Confira o saldo e a data.');
      const x = { nome: d.nome.trim(), tipo: d.tipo, saldo_inicial: s, saldo_em: d.em };
      await certo(c ? banco.from('bpo_conta').update({ ...x, ativo: !!d.ativo }).eq('id', c.id).select('id').single() : banco.from('bpo_conta').insert({ ...x, cliente_id: C.id })); return 'Conta salva.';
    });
  const formCat = c => janela(c ? 'Editar categoria' : 'Nova categoria', `<label>Nome<input class="ui-in" name="nome" maxlength="60" value="${esc(c?.nome)}" autofocus></label>${c ? '<label>Situação<select class="ui-in" name="ativo"><option value="1">Em uso</option><option value="">Tirar da lista</option></select></label>' : '<label>Tipo<select class="ui-in" name="n"><option value="P">Saída</option><option value="R">Entrada</option></select></label>'}`, async d => {
      if (!d.nome.trim()) falta('Dê um nome.');
      await certo(c ? banco.from('bpo_categoria').update({ nome: d.nome.trim(), ativo: !!d.ativo }).eq('id', c.id).select('id').single() : banco.from('bpo_categoria').insert({ cliente_id: C.id, natureza: d.n, nome: d.nome.trim() })); return 'Categoria salva.';
    });
  return [html, () => {
    const v = $('vista'), age = (b, fn) => { if (b) b.onclick = async () => { b.disabled = true; try { await fn(b); } catch (e) { avisa(erroDe(e)); b.disabled = false; } }; };
    $('nova-conta').onclick = () => formConta(); $('nova-cat').onclick = () => formCat();
    v.querySelectorAll('[data-conta]').forEach(b => b.onclick = () => formConta(contas.find(c => c.id === b.dataset.conta)));
    v.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => formCat(cats.find(c => c.id === b.dataset.cat)));
    if ($('transf')) $('transf').onclick = () => janela('Transferir entre contas', `<label>Sai de<select class="ui-in" name="de">${opc(contasOn())}</select></label><label>Entra em<select class="ui-in" name="para">${opc(contasOn(), contasOn()[1].id)}</select></label><label>Valor<input class="ui-in" name="valor" inputmode="decimal" placeholder="0,00"></label><label>Data<input class="ui-in" name="data" type="date" max="${hoje}" value="${hoje}"></label>`,
      async d => { if (!d.data) falta('Escolha a data.'); await certo(banco.rpc('bpo_transferir', { p_de: d.de, p_para: d.para, p_data: d.data, p_valor: val(d.valor) })); return 'Transferência registrada.'; }, { botao: 'Registrar' });
    v.querySelectorAll('[data-acesso]').forEach(b => age(b, async () => { const p = b.dataset.acesso; await certo(tem(p) ? banco.from('bpo_acesso').delete().eq('cliente_id', C.id).eq('pessoa_id', p).select('pessoa_id').single() : banco.from('bpo_acesso').insert({ cliente_id: C.id, pessoa_id: p })); await recarrega(); }));
    if ($('login')) $('login').onchange = async () => { try { await certo(banco.from('bpo_cliente').update({ pessoa_id: $('login').value || null }).eq('id', C.id).select('id').single()); avisa('Login salvo.'); } catch (e) { avisa(erroDe(e)); } await carregaClientes(); await recarrega(); };
    age($('visivel'), async b => {
      if (!C.visivel_cliente && !b.dataset.sim) { b.dataset.sim = 1; b.textContent = 'Clique de novo para confirmar'; b.disabled = false; return; }
      await certo(banco.from('bpo_cliente').update({ visivel_cliente: !C.visivel_cliente }).eq('id', C.id).select('id').single()); await carregaClientes(); await recarrega();
    });
  }];
}

const painel = () => certo(banco.rpc('bpo_painel', { p_cliente: C.id, p_mes: mes }));
const VISTAS = {
  visao: async () => { const P = await painel(); const M = Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(+hoje.slice(0, 4), +hoje.slice(5, 7) - 1 - i, 1)).toISOString().slice(0, 10));
    return [`<div class="bp-barra"><select class="ui-in" id="mes" aria-label="Mês">${M.map(m => `<option value="${m}"${m === mes ? ' selected' : ''}>${mesNome(m)}</option>`).join('')}</select></div>${htmlVisao(P)}`, () => { $('mes').onchange = () => { mes = $('mes').value; recarrega(); }; }]; },
  pagar: () => vistaLanc('P'), receber: () => vistaLanc('R'),
  provisao: async () => [`<div class="bp-barra"><select class="ui-in" id="modo" aria-label="Período"><option value="semana">Por semana, 12 semanas</option><option value="mes"${modo === 'mes' ? ' selected' : ''}>Por mês, 6 meses</option></select></div><div class="pn-grade">${htmlProvisao(await painel(), modo)}</div>`, () => { $('modo').onchange = () => { modo = $('modo').value; recarrega(); }; }],
  banco: vistaBanco, ajustes: vistaAjustes
};
const aba = () => VISTAS[location.hash.slice(1)] ? location.hash.slice(1) : 'visao';

async function carregaClientes() {
  clientes = await certo(banco.from('bpo_cliente').select('*').eq('ativo', true).order('nome'));
  let g = null; try { g = localStorage.getItem('coleve_bpo'); } catch {}
  C = clientes.find(c => c.id === (C?.id || g)) || clientes[0] || null;
  $('cliente').hidden = !clientes.length; $('novo-cliente').hidden = !chefe;
  $('cliente').innerHTML = opc(clientes, C?.id);
}
async function recarrega() {
  const n = ++vez, a = aba();
  if (!C) { $('abas').hidden = true; $('vista').innerHTML = `<article class="pn-c"><p class="pn-vazio">${chefe ? 'Nenhum cliente no BPO ainda. Clique em Novo cliente para começar.' : 'Nenhum cliente liberado para você. Peça acesso a um gestor.'}</p></article>`; return; }
  try {
    const [k, c] = await Promise.all([certo(banco.from('v_bpo_conta').select('*').eq('cliente_id', C.id).order('nome')), certo(banco.from('bpo_categoria').select('*').eq('cliente_id', C.id).order('ordem').order('nome'))]);
    if (n !== vez) return; contas = k; cats = c;
    const pend = contas.reduce((s, x) => s + Number(x.a_conciliar), 0);
    $('abas').hidden = false; $('abas').innerHTML = ABAS.map(([id, nome]) => `<a href="#${id}"${id === a ? ' aria-current="page"' : ''}>${nome}${id === 'banco' && pend ? `<em>${pend}</em>` : ''}</a>`).join('');
    const [html, liga] = await VISTAS[a](); if (n !== vez) return;
    $('vista').innerHTML = html; liga();
  } catch (e) { if (n === vez) $('vista').innerHTML = `<p class="pn-vazio">${esc(erroDe(e))}</p>`; }
}
async function novoCliente() {
  const emps = (await todas(() => banco.from('empresa').select('id,razao_social,nome_fantasia').eq('ativo', true).order('razao_social'))).filter(e => !clientes.some(c => c.empresa_id === e.id)).map(e => ({ id: e.id, nome: e.nome_fantasia || e.razao_social }));
  const { f } = janela('Novo cliente no BPO', `<label class="tudo">Tipo<select class="ui-in" name="tipo"><option value="pj">Empresa já cadastrada</option><option value="pf">Pessoa física</option></select></label>
    <label class="tudo" data-pj>Empresa<select class="ui-in" name="empresa">${opc(emps, null, 'Escolha')}</select></label><label data-pf hidden>Nome<input class="ui-in" name="nome" maxlength="120"></label><label data-pf hidden>CPF<input class="ui-in" name="cpf" inputmode="numeric" maxlength="14"></label>
    <p class="tudo bp-dica">O cliente não vê nada até você ligar a visualização.</p>`, async d => {
    let x; if (d.tipo === 'pj') { const e = emps.find(y => y.id === d.empresa) || falta('Escolha a empresa.'); x = { tipo: 'pj', empresa_id: e.id, nome: e.nome }; }
    else { const cpf = d.cpf.replace(/\D/g, ''); if (!d.nome.trim()) falta('Diga o nome.'); if (cpf && cpf.length !== 11) falta('O CPF tem 11 números.'); x = { tipo: 'pf', nome: d.nome.trim(), cpf: cpf || null }; }
    C = await certo(banco.from('bpo_cliente').insert(x).select('*').single()); await carregaClientes(); try { localStorage.setItem('coleve_bpo', C.id); } catch {} location.hash = 'ajustes'; return 'Cliente criado. Cadastre a conta do banco.';
  }, { botao: 'Criar' });
  f.tipo.onchange = () => { const pf = f.tipo.value === 'pf'; f.querySelectorAll('[data-pf]').forEach(e => e.hidden = !pf); f.querySelector('[data-pj]').hidden = pf; };
}
$('novo-cliente').onclick = () => novoCliente().catch(e => avisa(erroDe(e)));
$('cliente').onchange = () => { C = clientes.find(c => c.id === $('cliente').value); contaSel = null; filtro = { sit: 'abertos', q: '' }; try { localStorage.setItem('coleve_bpo', C.id); } catch {} recarrega(); };
addEventListener('hashchange', recarrega);
try { await carregaClientes(); await recarrega(); } catch (e) { $('vista').innerHTML = `<p class="pn-vazio">${esc(erroDe(e))}</p>`; }
document.body.classList.remove('carregando');
