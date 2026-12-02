// Sistema Coleve · leitura do arquivo exportado do Domínio (relação de empresas), sem dependência e sem rede.
// O Domínio (Thomson Reuters) não tem API aberta: a equipe exporta a relação de empresas e sobe aqui.
//
// SUPOSIÇÕES DE LAYOUT (TODO confirmar com o Manu, com um arquivo real exportado do Domínio da Coleve):
//  1. Formato: texto separado por ponto e vírgula, vírgula, tabulação ou barra vertical (CSV/TXT). Planilha .xls/.xlsx:
//     salvar como CSV antes (leitura de Excel direto não implementada).
//  2. Codificação: o Domínio costuma gravar em Windows-1252 (ANSI); se não for UTF-8 válido, lê como Windows-1252.
//  3. Pode haver linhas de título do relatório antes do cabeçalho; o cabeçalho é a 1ª linha que tem nome/razão social
//     e CNPJ (ou código). Rodapé com total ("Total de empresas") é ignorado.
//  4. Colunas reconhecidas pelo nome (sem acento, sem caixa); a tela deixa trocar a coluna de cada campo:
//     código, razão social/nome, fantasia/apelido, CNPJ/CPF/inscrição federal, inscrição estadual, inscrição municipal/CCM,
//     município/cidade, UF, regime/tributação, CNAE, data de abertura/início das atividades, endereço (+ número, complemento,
//     bairro juntos), CEP, cliente desde.
//  5. Regime escrito como "Simples Nacional", "Lucro Presumido", "Lucro Real", "MEI/SIMEI" (o banco traduz em dominio_regime).
//  6. Datas em DD/MM/AAAA.

export const CAMPOS = {
  codigo: { nome: 'Código no Domínio', chaves: ['codigo', 'cod', 'cod empresa', 'codigo empresa', 'codigo da empresa', 'empresa cod'] },
  razao_social: { nome: 'Razão social', chaves: ['razao social', 'nome', 'nome da empresa', 'nome empresarial', 'empresa', 'razao'] },
  nome_fantasia: { nome: 'Nome fantasia', chaves: ['nome fantasia', 'fantasia', 'apelido'] },
  cnpj: { nome: 'CNPJ/CPF', chaves: ['cnpj', 'cnpj cpf', 'cpf cnpj', 'inscricao federal', 'cgc', 'cnpj/cpf', 'cpf/cnpj', 'inscricao'] },
  inscricao_estadual: { nome: 'Inscrição estadual', chaves: ['inscricao estadual', 'insc estadual', 'ie', 'insc est'] },
  inscricao_municipal: { nome: 'Inscrição municipal', chaves: ['inscricao municipal', 'insc municipal', 'im', 'ccm', 'insc mun'] },
  municipio: { nome: 'Município', chaves: ['municipio', 'cidade'] },
  uf: { nome: 'UF', chaves: ['uf', 'estado'] },
  regime: { nome: 'Regime', chaves: ['regime', 'regime tributario', 'tributacao', 'forma de tributacao', 'regime de tributacao'] },
  cnae_principal: { nome: 'CNAE', chaves: ['cnae', 'cnae principal', 'atividade principal'] },
  data_abertura: { nome: 'Data de abertura', chaves: ['data abertura', 'data de abertura', 'abertura', 'inicio atividades', 'inicio das atividades', 'data de inicio das atividades'] },
  endereco: { nome: 'Endereço', chaves: ['endereco', 'logradouro'] },
  numero_end: { nome: 'Número (endereço)', chaves: ['numero', 'nro', 'n'], junta: 'endereco' },
  complemento: { nome: 'Complemento', chaves: ['complemento'], junta: 'endereco' },
  bairro: { nome: 'Bairro', chaves: ['bairro'], junta: 'endereco' },
  cep: { nome: 'CEP', chaves: ['cep'] },
  inicio_atendimento: { nome: 'Cliente desde', chaves: ['cliente desde', 'inicio do contrato', 'data de cadastro', 'data cadastro'] }
};

export const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[º°ª.:_\-/]+/g, ' ').replace(/\s+/g, ' ').trim();

export function decodifica(buf) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf).replace(/^﻿/, ''); }
  catch { return new TextDecoder('windows-1252').decode(buf); }
}

export function separador(texto) {
  const amostra = texto.split(/\r?\n/).filter(l => l.trim()).slice(0, 15);
  const conta = s => amostra.reduce((n, l) => n + (l.split(s).length - 1), 0);
  return [';', '\t', '|', ','].map(s => [s, conta(s)]).sort((a, b) => b[1] - a[1])[0][0];
}

// CSV com aspas ("a;b" e "" dentro)
export function linhas(texto, sep = separador(texto)) {
  const out = []; let campo = '', linha = [], aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (aspas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') aspas = false;
      else campo += c;
    } else if (c === '"' && campo === '') aspas = true;
    else if (c === sep) { linha.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && texto[i + 1] === '\n') i++;
      linha.push(campo); out.push(linha); linha = []; campo = '';
    } else campo += c;
  }
  if (campo !== '' || linha.length) { linha.push(campo); out.push(linha); }
  return out.map(l => l.map(x => x.trim())).filter(l => l.some(x => x !== ''));
}

// qual coluna é cada campo (primeiro nome igual, depois nome que começa igual)
export function mapeia(cab) {
  const n = cab.map(norm); const usado = new Set(); const mapa = {};
  for (const modo of ['igual', 'comeca']) {
    for (const [k, c] of Object.entries(CAMPOS)) {
      if (mapa[k] != null) continue;
      const i = n.findIndex((h, j) => !usado.has(j) && h && c.chaves.some(ch => modo === 'igual' ? h === ch : ch.length > 2 && h.startsWith(ch + ' ')));
      if (i >= 0) { mapa[k] = i; usado.add(i); }
    }
  }
  return mapa;
}

export function achaCabecalho(ls) {
  for (let i = 0; i < Math.min(ls.length, 30); i++) {
    const m = mapeia(ls[i]);
    if (m.razao_social != null && (m.cnpj != null || m.codigo != null)) return i;
  }
  return -1;
}

const data = s => { const m = String(s || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : (/^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ''); };

// linhas do arquivo -> objetos que a função dominio_empresas espera
export function registros(ls, iCab, mapa) {
  const out = [];
  for (const l of ls.slice(iCab + 1)) {
    const v = k => mapa[k] != null ? (l[mapa[k]] ?? '').trim() : '';
    if (!v('razao_social') && !v('cnpj')) continue;
    if (/^total/i.test(norm(l[0])) || /total de empresas/i.test(norm(l.join(' ')))) continue;
    const end = [v('endereco'), v('numero_end'), v('complemento'), v('bairro')].filter(Boolean).join(', ');
    out.push({
      codigo: v('codigo'), razao_social: v('razao_social'), nome_fantasia: v('nome_fantasia'), cnpj: v('cnpj'),
      inscricao_estadual: /^isent/i.test(v('inscricao_estadual')) ? '' : v('inscricao_estadual'),
      inscricao_municipal: v('inscricao_municipal'), municipio: v('municipio'), uf: v('uf'), regime: v('regime'),
      cnae_principal: v('cnae_principal'), data_abertura: data(v('data_abertura')), endereco: end, cep: v('cep'),
      inicio_atendimento: data(v('inicio_atendimento'))
    });
  }
  return out;
}

export function lerArquivo(texto) {
  const ls = linhas(texto);
  const iCab = achaCabecalho(ls);
  if (iCab < 0) return { erro: 'Não achei o cabeçalho (coluna de nome ou razão social e de CNPJ ou código).', ls };
  const mapa = mapeia(ls[iCab]);
  return { ls, iCab, cab: ls[iCab], mapa, regs: registros(ls, iCab, mapa) };
}
