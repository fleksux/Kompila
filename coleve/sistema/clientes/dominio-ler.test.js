// deno test clientes/dominio-ler.test.js (sem rede)
import { decodifica, lerArquivo, linhas, mapeia, norm, separador } from './dominio-ler.js';
const igual = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m}: ${JSON.stringify(a)} != ${JSON.stringify(b)}`); };

const RELATORIO = [
  'Relação de Empresas',
  'Emitido em 02/12/2026',
  '',
  'Cód.;Razão Social;Apelido;CNPJ/CPF;Inscrição Estadual;Município;UF;Tributação;Data de início das atividades;Endereço;Número;Bairro;CEP',
  '101;"Empresa Teste; Coleve Ltda";Teste;00.000.000/0001-91;ISENTO;São Paulo;SP;Simples Nacional;15/01/2020;Rua A;10;Centro;01001-000',
  '102;Outra Ltda;;12345678000195;123.456.789.000;Campinas;sp;Lucro Presumido;;;;;',
  'Total de empresas: 2'
].join('\r\n');

Deno.test('relatório com título, aspas, ISENTO e rodapé', () => {
  const r = lerArquivo(RELATORIO);
  igual([r.iCab, r.regs.length], [2, 2], 'cabeçalho e linhas');
  igual(r.regs[0], { codigo: '101', razao_social: 'Empresa Teste; Coleve Ltda', nome_fantasia: 'Teste', cnpj: '00.000.000/0001-91',
    inscricao_estadual: '', inscricao_municipal: '', municipio: 'São Paulo', uf: 'SP', regime: 'Simples Nacional', cnae_principal: '',
    data_abertura: '2020-01-15', endereco: 'Rua A, 10, Centro', cep: '01001-000', inicio_atendimento: '' }, 'linha 1');
  igual([r.regs[1].cnpj, r.regs[1].regime, r.regs[1].data_abertura], ['12345678000195', 'Lucro Presumido', ''], 'linha 2');
});

Deno.test('separador e codificação', () => {
  igual([separador('a\tb\tc\n1\t2\t3'), separador('a,b\n1,2'), separador('a|b|c')], ['\t', ',', '|'], 'separadores');
  const ansi = new Uint8Array([0x52, 0x61, 0x7a, 0xe3, 0x6f]);    // "Razão" em Windows-1252
  igual([decodifica(ansi), decodifica(new TextEncoder().encode('﻿Razão'))], ['Razão', 'Razão'], 'ANSI e UTF-8 com BOM');
  igual(linhas('a;"b ""x""";c\n\n1;2;3'), [['a', 'b "x"', 'c'], ['1', '2', '3']], 'aspas dobradas e linha vazia');
});

Deno.test('mapeamento por nome sem acento; "Nome" vira razão social e "Nome fantasia" não rouba', () => {
  igual(norm('Inscrição Estadual'), 'inscricao estadual', 'norm');
  igual(mapeia(['Código', 'Nome fantasia', 'Nome', 'CNPJ', 'Regime tributário']), { codigo: 0, razao_social: 2, nome_fantasia: 1, cnpj: 3, regime: 4 }, 'mapa');
  igual(lerArquivo('x;y\n1;2').erro.startsWith('Não achei'), true, 'sem cabeçalho');
});
