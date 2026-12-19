// NF-e FICTÍCIAS dos testes (empresas, CNPJs e chaves inventados, ambiente de homologação)
const icms = { normal: (o, cst, v, al, st = '') => `<ICMS${cst}><orig>${o}</orig><CST>${cst}</CST><modBC>3</modBC><vBC>${v}</vBC><pICMS>${al}</pICMS><vICMS>${(v * al / 100).toFixed(2)}</vICMS>${st}</ICMS${cst}>`,
  simples: (o, cs, st = '') => `<ICMSSN${cs}><orig>${o}</orig><CSOSN>${cs}</CSOSN>${st}</ICMSSN${cs}>` };
const det = (n, p, imp, extra = '') => `<det nItem="${n}"><prod><cProd>${n}</cProd><xProd>${p.d}</xProd><NCM>${p.ncm}</NCM>${p.cest ? `<CEST>${p.cest}</CEST>` : ''}<CFOP>${p.cfop}</CFOP><uCom>UN</uCom><qCom>1.0000</qCom><vUnCom>${p.v}</vUnCom><vProd>${p.v.toFixed(2)}</vProd>${p.frete ? `<vFrete>${p.frete}</vFrete>` : ''}<indTot>1</indTot></prod><imposto><ICMS>${imp}</ICMS>${p.ipi ? `<IPI><cEnq>999</cEnq><IPITrib><CST>50</CST><vIPI>${p.ipi}</vIPI></IPITrib></IPI>` : ''}${extra}</imposto></det>`;
const nfe = ({ uf = 'MG', ufD = 'SP', crt = 3, ind = 1, fim = 0, fin = 1, dets, vProd, vST = 0, vDif = 0, vIPI = 0, vFrete = 0, vNF, cStat = 100, idDest = 2, data = '2026-12-10' }) => `<?xml version="1.0" encoding="UTF-8"?>
<nfeProc xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00"><NFe><infNFe Id="NFe31261211222333000181550010000001011000001010" versao="4.00">
<ide><cUF>31</cUF><natOp>VENDA FICTICIA</natOp><mod>55</mod><serie>1</serie><nNF>101</nNF><dhEmi>${data}T10:00:00-03:00</dhEmi><tpNF>1</tpNF><idDest>${idDest}</idDest><tpAmb>2</tpAmb><finNFe>${fin}</finNFe><indFinal>${fim}</indFinal></ide>
<emit><CNPJ>11222333000181</CNPJ><xNome>FORNECEDOR FICTICIO LTDA</xNome><enderEmit><UF>${uf}</UF></enderEmit><IE>1</IE><CRT>${crt}</CRT></emit>
<dest><CNPJ>22333444000181</CNPJ><xNome>COMPRADOR FICTICIO &amp; CIA</xNome><enderDest><UF>${ufD}</UF></enderDest><indIEDest>${ind}</indIEDest></dest>${dets.join('')}
<total><ICMSTot><vICMS>0</vICMS><vICMSUFDest>${vDif}</vICMSUFDest><vST>${vST}</vST><vProd>${vProd}</vProd><vFrete>${vFrete}</vFrete><vSeg>0</vSeg><vDesc>0</vDesc><vIPI>${vIPI}</vIPI><vOutro>0</vOutro><vNF>${vNF ?? vProd}</vNF></ICMSTot></total></infNFe></NFe>
<protNFe><infProt><cStat>${cStat}</cStat></infProt></protNFe></nfeProc>`;
const carr = { d: 'Carregador veicular', ncm: '85044010', cfop: '6102' }, lamp = { d: 'Lâmpada LED', ncm: '85395200', cest: '0900500', cfop: '6403' };
const comST = (v, st, mva) => `<modBCST>4</modBCST><pMVAST>${mva}</pMVAST><vBCST>0</vBCST><pICMSST>18</pICMSST><vICMSST>${st}</vICMSST>`;
export const XML = {
  uso: nfe({ fim: 1, vProd: 3000, vIPI: 50, vNF: 3050, dets: [det(1, { ...carr, v: 2000 }, icms.normal(0, '00', 2000, 12)), det(2, { ...carr, d: 'Cabo importado', ncm: '85444200', v: 1000, ipi: 50 }, icms.normal(1, '00', 1050, 4))] }),
  revenda: nfe({ vProd: 1000, dets: [det(1, { ...carr, v: 1000 }, icms.normal(0, '00', 1000, 12))] }),
  venda: nfe({ uf: 'SP', ufD: 'BA', ind: 9, fim: 1, vProd: 10000, vDif: 1350, dets: [det(1, { ...carr, cfop: '6108', v: 10000 }, icms.normal(0, '00', 10000, 7), '<ICMSUFDest><vBCUFDest>10000</vBCUFDest><pICMSUFDest>20.5</pICMSUFDest><pICMSInter>7</pICMSInter><vFCPUFDest>0</vFCPUFDest><vICMSUFDest>1350.00</vICMSUFDest></ICMSUFDest>')] }),
  vendaSimples: nfe({ uf: 'SP', ufD: 'BA', crt: 1, ind: 9, fim: 1, vProd: 500, dets: [det(1, { ...carr, cfop: '6108', v: 500 }, icms.simples(0, '102'))] }),
  st: nfe({ vProd: 2000, vST: 300.86, vNF: 2300.86, dets: [1, 2].map(n => det(n, { ...lamp, v: 1000 }, icms.normal(0, '10', 1000, 12, comST(1000, 150.43, 50.24)))) }),
  stErrada: nfe({ vProd: 1000, vST: 132, vNF: 1132, dets: [det(1, { ...lamp, v: 1000 }, icms.normal(0, '10', 1000, 12, comST(1000, 132, 40)))] }),
  mista: nfe({ vProd: 1600, vST: 150.43, vNF: 1750.43, dets: [det(1, { ...lamp, v: 1000 }, icms.normal(0, '10', 1000, 12, comST(1000, 150.43, 50.24))), det(2, { ...carr, v: 500 }, icms.normal(0, '00', 500, 12)), det(3, { ...carr, d: 'Brinde', cfop: '6910', v: 100 }, icms.normal(0, '00', 100, 12))] }),
  devolucao: nfe({ fin: 4, vProd: 100, dets: [det(1, { ...carr, cfop: '6202', v: 100 }, icms.normal(0, '00', 100, 12))] }),
  interna: nfe({ uf: 'SP', idDest: 1, vProd: 100, dets: [det(1, { ...carr, cfop: '5102', v: 100 }, icms.normal(0, '00', 100, 18))] }),
  aliquotaErrada: nfe({ fim: 1, vProd: 1000, dets: [det(1, { ...carr, v: 1000 }, icms.normal(1, '00', 1000, 12))] }),
  cancelada: nfe({ cStat: 101, vProd: 100, dets: [det(1, { ...carr, v: 100 }, icms.normal(0, '00', 100, 12))] }),
  hostil: nfe({ vProd: 100, dets: [det(1, { ...carr, d: '&lt;img src=x onerror=window.__x=1&gt;&lt;script&gt;window.__x=1&lt;/script&gt;', v: 100 }, icms.normal(0, '00', 100, 12))] }),
  entidade: '<?xml version="1.0"?><!DOCTYPE a [<!ENTITY x SYSTEM "file:///etc/passwd">]><nfeProc><NFe><infNFe>&x;</infNFe></NFe></nfeProc>',
  servico: '<?xml version="1.0"?><CompNfse xmlns="http://www.abrasf.org.br/nfse.xsd"><Nfse><InfNfse><Numero>1</Numero></InfNfse></Nfse></CompNfse>',
  evento: '<procEventoNFe><evento><infEvento><tpEvento>110111</tpEvento></infEvento></evento></procEventoNFe>',
  outro: '<catalogo><livro>1</livro></catalogo>', quebrado: '<nfeProc><NFe><infNFe></NFe>'
};
