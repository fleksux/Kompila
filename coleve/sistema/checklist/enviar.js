// Sistema Coleve · "Enviar checklist ao cliente" (tela do Imposto de renda e do Paralegal), Manu 18/12/2026.
// Gera (ou reaproveita) o link do checklist, copia, e se a equipe quiser manda pelo WhatsApp da Coleve (fila de Envios).
import { banco } from '../conexao.js?v=2';

const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const quando = d => d ? new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }) : '';

let dlg;
function monta() {
  if (dlg) return dlg;
  const st = document.createElement('style');
  st.textContent = `.ckm{width:min(520px,calc(100vw - 24px));border:0;border-radius:12px;padding:20px;box-shadow:0 20px 60px rgb(16 24 40 / .25)}
  .ckm::backdrop{background:rgb(16 24 40 / .45)}.ckm h2{margin:0 0 4px;font-size:17px;font-weight:700}.ckm p{margin:0 0 12px;font-size:13px;color:#5B6474}
  .ckm label{display:block;font-size:13px;font-weight:600;margin:12px 0 4px}.ckm input,.ckm textarea{width:100%;box-sizing:border-box;border:1px solid #DCE4F2;border-radius:8px;padding:9px 10px;font:inherit;font-size:14px}
  .ckm textarea{min-height:150px;resize:vertical}.ckm .ckm-link{display:flex;gap:8px}.ckm .ckm-link input{flex:1;background:#F4F6FA}
  .ckm footer{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px;margin-top:16px}.ckm .ckm-info{font-size:12px;color:#5B6474;margin-top:8px}`;
  document.head.append(st);
  dlg = document.createElement('dialog');
  dlg.className = 'ckm';
  dlg.innerHTML = `<h2>Enviar checklist ao cliente</h2>
    <p id="ckm-sub">O cliente abre pelo link, anexa os arquivos e preenche os dados. Sem login, só este checklist. A senha do Gov.br nunca é pedida.</p>
    <label for="ckm-url">Link</label>
    <div class="ckm-link"><input id="ckm-url" readonly><button class="ui-btn" type="button" id="ckm-copiar">Copiar</button><a class="ui-btn" id="ckm-abrir" target="_blank" rel="noopener">Ver</a></div>
    <p class="ckm-info" id="ckm-info"></p>
    <label for="ckm-tel">WhatsApp do cliente</label><input id="ckm-tel" inputmode="tel" placeholder="(11) 99999-9999">
    <label for="ckm-txt">Mensagem</label><textarea id="ckm-txt"></textarea>
    <footer><button class="ui-btn ui-btn--fan" type="button" id="ckm-fechar">Fechar</button>
      <button class="ui-btn" type="button" id="ckm-copiar-msg">Copiar mensagem</button>
      <button class="ui-btn ui-btn--pri" type="button" id="ckm-enviar">Mandar pelo WhatsApp da Coleve</button></footer>`;
  document.body.append(dlg);
  dlg.querySelector('#ckm-fechar').onclick = () => dlg.close();
  return dlg;
}

async function copia(t, bt) {
  try { await navigator.clipboard.writeText(t); } catch { const a = document.createElement('textarea'); a.value = t; document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); }
  const v = bt.textContent; bt.textContent = 'Copiado'; setTimeout(() => { bt.textContent = v; }, 1600);
}

// tipo: 'ir' | 'paralegal'; alvo: id; telefone sugerido
export async function enviarChecklist(tipo, alvo, telefone = '') {
  const d = monta();
  const { data, error } = await banco.rpc('checklist_link_gerar', { p_tipo: tipo, p_alvo: alvo, p_dias: null });
  if (error) { alert('Não gerou o link: ' + error.message); return; }
  const $ = s => d.querySelector(s);
  $('#ckm-url').value = data.url; $('#ckm-abrir').href = data.url;
  $('#ckm-txt').value = data.mensagem || data.url;
  $('#ckm-tel').value = telefone || '';
  $('#ckm-info').innerHTML = [`Vale até ${esc(quando(data.expira_em).slice(0, 5))}`,
    data.acessos ? `aberto ${data.acessos} ${data.acessos === 1 ? 'vez' : 'vezes'}, a última em ${esc(quando(data.ultimo_acesso_em))}` : 'ainda não aberto',
    data.enviado_em ? `enviado pelo WhatsApp em ${esc(quando(data.enviado_em))}` : ''].filter(Boolean).join(' · ');
  $('#ckm-copiar').onclick = e => copia(data.url, e.target);
  $('#ckm-copiar-msg').onclick = e => copia($('#ckm-txt').value, e.target);
  $('#ckm-enviar').onclick = async e => {
    const tel = $('#ckm-tel').value.trim();
    if (tel.replace(/\D/g, '').length < 10) return alert('Coloque o WhatsApp com DDD.');
    if (!confirm(`Mandar agora para ${tel} pelo WhatsApp da Coleve?`)) return;
    e.target.disabled = true;
    const r = await banco.rpc('checklist_link_enviar', { p_link: data.id, p_tel: tel, p_texto: $('#ckm-txt').value });
    e.target.disabled = false;
    if (r.error) return alert('Não foi: ' + r.error.message);
    e.target.textContent = 'Na fila de envio ✓';
    setTimeout(() => { e.target.textContent = 'Mandar pelo WhatsApp da Coleve'; }, 4000);
  };
  // o link já vai copiado (o Manu pediu "copia o link")
  copia(data.url, $('#ckm-copiar'));
  if (!d.open) d.showModal();
}
