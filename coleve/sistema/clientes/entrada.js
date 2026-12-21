// Sistema Coleve · avisar a equipe da entrada do cliente (Manu 21/12/2026, migração 0124)
// Uma mensagem por modelo, já preenchida com o cadastro e a proposta aceita; o Manu completa, escolhe quem recebe,
// marca os anexos (o RG do sócio para o pró-labore) e dispara pelo WhatsApp da Coleve. Mensagem interna: nunca vai ao cliente.
import { banco } from '../conexao.js?v=2';
import { comunicadoPng } from './comunicado.js?v=1';

const $ = id => document.getElementById(id);
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const reais = v => 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dataBR = d => d ? String(d).slice(0, 10).split('-').reverse().join('/') : '';
const P = '(preencher)';
const AREAS = { financeiro: 'Financeiro', folha: 'Folha', fiscal: 'Fiscal', contabil: 'Contábil', paralegal: 'Paralegal', parceiro: 'Parceiro', geral: 'Geral' };

const honorario = d => !d.honorario ? P : d.primeira ? `${reais(d.primeira)} no 1º mês e ${reais(d.honorario)} a partir do 2º` : reais(d.honorario);
const responsaveis = d => d.socios?.length ? d.socios.map(s => `${s.nome}${s.administrador ? ' (administrador)' : ''}`).join(' / ') : (d.contato_nome || P);
const nome = d => d.razao_social || d.nome_fantasia || P;

export const MODELOS = {
  financeiro: { titulo: 'Financeiro: cadastro na Omie e cobrança', area: 'financeiro', texto: d => `Olá!
Segue o novo cliente da Coleve para o cadastro na Omie e a cobrança.

*Informações do cliente*
• Empresa: ${nome(d)}
• CNPJ: ${d.cnpj || P}
• Responsável: ${responsaveis(d)}
• Telefone: ${d.telefone || P}
• E-mail: ${d.email || P}
• Endereço: ${d.endereco || P}
• Atividade principal: ${d.cnae || P}
• Data de constituição: ${dataBR(d.abertura) || P}
• Regime tributário: ${d.regime || P}
• Valor do honorário: ${honorario(d)}
• Primeiro vencimento: ${dataBR(d.primeiro_vencimento) || P}
• Início de vigência: ${d.vigencia || P}
• Parceiro: ${P}
• Peculiaridades: ${P}
• Observação: ${P}

*O que fazer*
• Cadastrar o cliente na Omie.
• Criar a recorrência do contrato e enviar a cobrança, com o primeiro vencimento em ${dataBR(d.primeiro_vencimento) || P}.

O contrato já foi feito pelo sistema. Qualquer dúvida, me avise.
Obrigado!` },
  folha: { titulo: 'Pró-labore (folha)', area: 'folha', anexoRg: true, texto: d => `Olá!
Por gentileza, pode iniciar o pró-labore com o valor de um salário mínimo para a empresa abaixo:

• Razão social: ${nome(d)}
• CNPJ: ${d.cnpj || P}
${d.socios?.length ? d.socios.map((s, i) => `• Sócio ${i + 1}: ${s.nome} · CPF ${s.cpf || P}`).join('\n') : `• Sócio: ${P} · CPF ${P}`}
• Vigência: ${d.vigencia || P}
• Observação: pró-labore de um salário mínimo

O RG do sócio segue em anexo.
Obrigado!` },
  parceiro: { titulo: 'Parceiro: comissão de 10%', area: 'parceiro', texto: d => `Olá!
Passando para avisar que o cliente *${d.nome_fantasia || nome(d)}* fechou com a Coleve.

• Honorário mensal: ${honorario(d)}
• Comissão de vocês: 10%, a partir de ${dataBR(d.primeiro_vencimento) || P}

Obrigado pela parceria!` },
  geral: { titulo: 'Equipe: entrada do cliente', area: 'geral', texto: d => `Olá, equipe!
Novo cliente na Coleve: *${d.nome_fantasia || nome(d)}* (${d.regime || P}), CNPJ ${d.cnpj || P}.

• Início do atendimento: ${d.vigencia || P}
• Contato: ${d.contato_nome || P}, ${d.telefone || P}

O onboarding já está no sistema, com as tarefas de cada área.` }
};

// a imagem vai para o Storage (bucket onboarding, só a equipe) e vira documento da empresa, que o envio anexa
async function guardaComunicado(modelo, texto) {
  const blob = await comunicadoPng(modelo, texto);
  const caminho = `comunicados/${empresaId}/${Date.now()}-${modelo}.png`;
  const up = await banco.storage.from('onboarding').upload(caminho, blob, { contentType: 'image/png' });
  if (up.error) throw new Error(up.error.message);
  const { data: { session } } = await banco.auth.getSession();
  const { data, error } = await banco.from('documento').insert({ empresa_id: empresaId, nome: `Comunicado ${MODELOS[modelo].titulo.split(':')[0]}.png`, tipo: 'outro',
    arquivo: 'storage:onboarding/' + caminho, mime: 'image/png', tamanho: blob.size, enviado_por: session.user.id, visivel_cliente: false }).select('id').single();
  if (error) throw new Error(error.message);
  return data.id;
}

let empresaId = null, dados = null, destinos = [], docs = [];

function desenhaDestinos() {
  const m = MODELOS[$('en-modelo').value];
  $('en-destinos').innerHTML = destinos.length
    ? destinos.map(x => `<label class="chk"><input type="checkbox" value="${x.id}"${x.area === m.area ? ' checked' : ''}> ${esc(x.nome)} <small>${esc(AREAS[x.area] || x.area)} · final ${esc(String(x.whatsapp).replace(/\D/g, '').slice(-4))}</small></label>`).join('')
    : '<p class="h3-dica">Ninguém cadastrado ainda. Use "+ Pessoa" para incluir.</p>';
}
function desenhaDocs() {
  const m = MODELOS[$('en-modelo').value];
  const rg = d => /\b(rg|identidade|cnh|documento com foto)\b/i.test(d.nome || '') || d.tipo === 'rg';
  $('en-docs').innerHTML = docs.length
    ? docs.map(d => `<label class="chk"><input type="checkbox" value="${d.id}"${m.anexoRg && rg(d) ? ' checked' : ''}> ${esc(d.nome)} <small>${dataBR(d.criado_em)}</small></label>`).join('')
    : '<p class="h3-dica">Esta empresa ainda não tem documentos no sistema.</p>';
  $('en-docs-t').hidden = false;
}
function trocaModelo() {
  const m = MODELOS[$('en-modelo').value];
  $('en-texto').value = m.texto(dados || {});
  desenhaDestinos(); desenhaDocs(); falta();
}
const falta = () => { const n = ($('en-texto').value.match(/\(preencher\)/g) || []).length; $('en-falta').textContent = n ? `Falta preencher ${n} ${n === 1 ? 'campo' : 'campos'}.` : ''; };

async function carregaDestinos() {
  const { data } = await banco.from('equipe_aviso_destino').select('id,nome,area,whatsapp').eq('ativo', true).order('area').order('nome');
  destinos = data || [];
}

export async function abrirEntrada(id) {
  empresaId = id; $('en-erro').textContent = ''; $('en-nova').hidden = true;
  $('en-texto').value = 'Carregando os dados do cliente...';
  $('dlg-entrada').showModal();
  const [r, , ds] = await Promise.all([
    banco.rpc('entrada_cliente_dados', { p_empresa: id }), carregaDestinos(),
    banco.from('documento').select('id,nome,tipo,criado_em').eq('empresa_id', id).order('criado_em', { ascending: false }).limit(30)
  ]);
  if (r.error) { $('en-erro').textContent = 'Não deu para ler o cliente: ' + r.error.message; return; }
  dados = r.data; docs = ds.data || [];
  trocaModelo();
}

export function iniciaEntrada() {
  $('en-modelo').innerHTML = Object.entries(MODELOS).map(([k, m]) => `<option value="${k}">${esc(m.titulo)}</option>`).join('');
  $('en-modelo').onchange = trocaModelo;
  $('en-texto').oninput = falta;
  $('en-fecha').onclick = () => $('dlg-entrada').close();
  $('en-ver').onclick = async () => {
    const w = window.open('', '_blank');
    try { const b = await comunicadoPng($('en-modelo').value, $('en-texto').value); if (w) w.location = URL.createObjectURL(b); }
    catch (e) { w?.close(); $('en-erro').textContent = 'Não deu para gerar a imagem: ' + e.message; }
  };
  $('en-mais').onclick = () => { $('en-nova').hidden = !$('en-nova').hidden; $('en-n-nome').focus(); };
  $('en-n-salva').onclick = async () => {
    const nome = $('en-n-nome').value.trim(), whatsapp = $('en-n-whats').value.trim(), area = $('en-n-area').value;
    if (!nome || whatsapp.replace(/\D/g, '').length < 10) { $('en-erro').textContent = 'Nome e WhatsApp com DDD, por favor.'; return; }
    const { error } = await banco.from('equipe_aviso_destino').insert({ nome, whatsapp, area });
    if (error) { $('en-erro').textContent = 'Não deu para salvar: ' + error.message; return; }
    $('en-n-nome').value = $('en-n-whats').value = ''; $('en-nova').hidden = true; $('en-erro').textContent = '';
    await carregaDestinos(); desenhaDestinos();
  };
  $('en-n-area').innerHTML = Object.entries(AREAS).map(([k, n]) => `<option value="${k}">${n}</option>`).join('');
  $('en-envia').onclick = async () => {
    const quem = [...$('en-destinos').querySelectorAll('input:checked')].map(i => i.value);
    const anexos = [...$('en-docs').querySelectorAll('input:checked')].map(i => i.value);
    const texto = $('en-texto').value.trim();
    if (!quem.length) { $('en-erro').textContent = 'Escolha quem recebe.'; return; }
    if (texto.includes(P) && !confirm('Ainda tem campo para preencher. Enviar assim mesmo?')) return;
    $('en-envia').disabled = true; $('en-erro').textContent = 'Gerando o comunicado...';
    // 21/12 (Manu aprovou 20h05): o comunicado visual vai anexado; sem ele, só com o "ok" do Manu
    const modelo = $('en-modelo').value;
    try { anexos.unshift(await guardaComunicado(modelo, texto)); }
    catch (e) {
      if (!confirm('Não deu para gerar a imagem do comunicado (' + e.message + '). Enviar só o texto?')) { $('en-envia').disabled = false; $('en-erro').textContent = ''; return; }
    }
    const { data, error } = await banco.rpc('entrada_cliente_enviar', { p_empresa: empresaId, p_texto: texto, p_destinos: quem, p_anexos: anexos.slice(0, 5),
      p_assunto: `Coleve: ${MODELOS[modelo].titulo} · ${dados?.nome_fantasia || dados?.razao_social || ''}` });
    $('en-envia').disabled = false;
    if (error) { $('en-erro').textContent = 'Não deu para enviar: ' + error.message; return; }
    $('dlg-entrada').close();
    $('aviso').textContent = `Comunicado enviado pelo WhatsApp para ${data.whatsapp} ${data.whatsapp === 1 ? 'pessoa' : 'pessoas'}`
      + (data.email ? ` e por e-mail para ${data.email}.` : data.email_desligado ? '. O e-mail do sistema está desligado: não saiu por e-mail.' : '.');
  };
}
