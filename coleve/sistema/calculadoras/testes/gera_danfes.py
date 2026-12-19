"""Gera os DANFEs FICTÍCIOS dos testes (empresas, CNPJs e chaves inventados, sem valor fiscal).
uv run --no-project --with playwright==1.58.0 --with reportlab --with pymupdf python gera_danfes.py"""
import os
from playwright.sync_api import sync_playwright
from reportlab.pdfgen import canvas
A = os.path.dirname(os.path.abspath(__file__)) + '/'

def chave(uf, aamm, cnpj, num):
    k = f'{uf}{aamm}{cnpj}55001{num:09d}1{num:08d}'
    s, p = 0, 2
    for c in reversed(k): s += int(c) * p; p = 2 if p == 9 else p + 1
    r = s % 11
    return k + str(0 if r < 2 else 11 - r)
br = lambda v, c=2: f'{v:,.{c}f}'.replace(',', 'X').replace('.', ',').replace('X', '.')

# ---------- leiaute 1: HTML impresso pelo Chromium, rótulo em cima do valor, caixas com borda ----------
def html(d):
    cx = lambda r, v, w: f'<td style="width:{w}%"><i>{r}</i><b>{v}</b></td>'
    linha = lambda *c: '<table><tr>' + ''.join(cx(*x) for x in c) + '</tr></table>'
    k = d['chave']; t = d['tot']
    its = ''.join(f"<tr><td>{i['cod']}</td><td class=e>{i['desc']}</td><td>{i['ncm']}</td><td>{i['cst']}</td><td>{i['cfop']}</td><td>UN</td><td>{br(i['q'],4)}</td><td>{br(i['u'],4)}</td><td>{br(i['v'])}</td><td>{br(i['bc'])}</td><td>{br(i['icms'])}</td><td>{br(i['ipi'])}</td><td>{br(i['al'])}</td><td>{br(i['aipi'])}</td></tr>" for i in d['itens'])
    return f'''<meta charset=utf-8><style>body{{font:8px Arial;margin:0}}table{{width:100%;border-collapse:collapse;table-layout:fixed}}td,th{{border:1px solid #000;padding:1px 3px;vertical-align:top;overflow:hidden}}
    i{{display:block;font-style:normal;font-size:6px}}b{{display:block;font-weight:400;font-size:9px;min-height:11px}}h4{{font-size:7px;margin:5px 0 1px}}.it{{table-layout:auto}}.it td{{font-size:7px;border-width:0 1px}}.it th{{font-size:6px}}.e{{width:26%}}
    .m{{position:absolute;top:420px;left:120px;font-size:70px;color:#ccc;transform:rotate(-35deg)}}</style>
    {'<div class=m>CANCELADA</div>' if d.get('cancelada') else ''}
    <p>RECEBEMOS DE {d['emit']} OS PRODUTOS CONSTANTES DA NOTA FISCAL INDICADA AO LADO. DESTINATÁRIO: {d['dest']}</p>
    <table><tr><td style="width:40%"><b>{d['emit']}</b>Rua Inventada, 100, Centro</td><td style="width:15%"><b>DANFE</b>DOCUMENTO AUXILIAR DA NOTA FISCAL ELETRÔNICA<br>0 - ENTRADA 1 - SAÍDA: 1<br>Nº {d['num']:09d} SÉRIE 1</td>
    <td><i>CHAVE DE ACESSO</i><b>{' '.join(k[i:i+4] for i in range(0,44,4))}</b></td></tr></table>
    {linha(('NATUREZA DA OPERAÇÃO', d['nat'], 60), ('PROTOCOLO DE AUTORIZAÇÃO DE USO', 'SEM VALOR FISCAL', 40))}{linha(('INSCRIÇÃO ESTADUAL','110042490114',33),('INSCRIÇÃO ESTADUAL DO SUBST. TRIB.','',33),('CNPJ',d['cnpj'],34))}
    <h4>DESTINATÁRIO / REMETENTE</h4>{linha(('NOME / RAZÃO SOCIAL', d['dest'], 60), ('CNPJ / CPF', d['ddoc'], 22), ('DATA DA EMISSÃO', d['data'], 18))}
    {linha(('ENDEREÇO','Av. Fictícia, 200',50),('BAIRRO / DISTRITO','Centro',20),('CEP','01000-000',12),('DATA DA SAÍDA','',18))}{linha(('MUNICÍPIO',d['mun'],50),('UF',d['uf'],8),('FONE / FAX','(11) 0000-0000',20),('INSCRIÇÃO ESTADUAL',d['ie'],22))}
    <h4>CÁLCULO DO IMPOSTO</h4>{linha(('BASE DE CÁLCULO DO ICMS',br(t['bc']),18),('VALOR DO ICMS',br(t['icms']),16),('BASE DE CÁLCULO DO ICMS ST',br(t['bcst']),20),('VALOR DO ICMS ST',br(t['st']),16),('VALOR TOTAL DOS PRODUTOS',br(t['prod']),30))}
    {linha(('VALOR DO FRETE',br(t['frete']),16),('VALOR DO SEGURO',br(0),16),('DESCONTO',br(t['desc']),12),('OUTRAS DESPESAS ACESSÓRIAS',br(0),20),('VALOR DO IPI',br(t['ipi']),14),('VALOR TOTAL DA NOTA',br(t['nota']),22))}
    <h4>TRANSPORTADOR / VOLUMES TRANSPORTADOS</h4>{linha(('RAZÃO SOCIAL','O MESMO',50),('FRETE POR CONTA','0 - EMITENTE',20),('UF','GO',10),('CNPJ / CPF','',20))}
    <h4>DADOS DOS PRODUTOS / SERVIÇOS</h4><table class=it><tr><th>CÓDIGO</th><th>DESCRIÇÃO DO PRODUTO / SERVIÇO</th><th>NCM/SH</th><th>{d['cab']}</th><th>CFOP</th><th>UN</th><th>QUANT</th><th>VALOR UNIT</th><th>VALOR TOTAL</th><th>B.CÁLC ICMS</th><th>VALOR ICMS</th><th>VALOR IPI</th><th>ALÍQ. ICMS</th><th>ALÍQ. IPI</th></tr>{its}</table>
    <h4>DADOS ADICIONAIS</h4><table><tr><td style="height:60px"><i>INFORMAÇÕES COMPLEMENTARES</i>Documento fictício de teste.</td></tr></table>'''

def item(cod, desc, ncm, cst, cfop, q, u, al, ipi=0):
    v = round(q * u, 2); return dict(cod=cod, desc=desc, ncm=ncm, cst=cst, cfop=cfop, q=q, u=u, v=v, bc=v if al else 0, icms=round(v * al / 100, 2), al=al, ipi=round(v * ipi / 100, 2), aipi=ipi)
def nota(num, uf, cnpj, its, dest, cab='O/CST', frete=0, desc=0, st=0, **k):
    s = lambda c: round(sum(i[c] for i in its), 2)
    t = dict(bc=s('bc'), icms=s('icms'), bcst=0, st=st, prod=s('v'), frete=frete, desc=desc, ipi=s('ipi')); t['nota'] = round(t['prod'] + frete - desc + t['ipi'] + st, 2)
    f = f'{cnpj[:2]}.{cnpj[2:5]}.{cnpj[5:8]}/{cnpj[8:12]}-{cnpj[12:]}'
    return dict(num=num, chave=chave(uf, '2612', cnpj, num), cnpj=f, itens=its, tot=t, cab=cab, data='10/12/2026', emit='FORNECEDOR FICTICIO LTDA', nat='VENDA DE MERCADORIA', **dict(dict(dest='COMPRADOR FICTICIO LTDA', ddoc='22.333.444/0001-81', ie='123.456.789.112', mun='SÃO PAULO', uf='SP'), **dest), **k)
CN = '11222333000181'
varios = nota(101, 31, CN, [item('A1', 'CARREGADOR VEICULAR 7KW CEST 10.017.00', '85044010', '000', '6102', 2, 1500, 12), item('B2', 'CABO IMPORTADO TIPO 2 COM 5 METROS E CONECTOR REFORCADO PARA USO EXTERNO', '85444200', '100', '6102', 4, 250.5, 4, 5), item('C3', 'SUPORTE DE PAREDE', '73269090', '000', '6102', 10, 33.3333, 12)], {}, frete=120, desc=50)
simples = nota(102, 41, CN, [item('S1', 'CADEIRA DE ESCRITORIO', '94013090', '0102', '6108', 1, 800, 0)], dict(dest='PESSOA FICTICIA', ddoc='111.444.777-35', ie='', mun='SALVADOR', uf='BA'), cab='CSOSN')
st = nota(103, 31, CN, [item('T1', 'LAMPADA LED 9W', '85395200', '010', '6403', 100, 10, 12)], {}, st=150.43)
cancelada = nota(104, 31, CN, [item('T1', 'LAMPADA LED 9W', '85395200', '000', '6102', 1, 10, 12)], {}, cancelada=True)
quebrada = nota(105, 31, CN, [item('Q1', 'PRODUTO UM', '85395200', '000', '6102', 1, 100, 12)], {}); quebrada['tot']['prod'] = 300; quebrada['tot']['nota'] = 300

# ---------- leiaute 2: desenhado com reportlab, fonte padrão sem embutir, rótulos abreviados, colunas extras e descrição em várias linhas ----------
def leiaute2(arq):
    c = canvas.Canvas(A + arq, pagesize=(595, 842), invariant=1); Y = lambda y: 842 - y
    def tx(x, y, s, f=8, dir=False): c.setFont('Helvetica', f); (c.drawRightString if dir else c.drawString)(x, Y(y), s)
    def cel(x, x2, y, r, v, num=False): c.rect(x, Y(y + 18), x2 - x, 18); tx(x + 2, y + 6, r, 5); tx(x2 - 3 if num else x + 2, y + 15, v, 8, num)
    k = chave(42, '2612', '44555666000107', 777)
    tx(30, 8, 'RECEBEMOS DE METALURGICA INVENTADA SA OS PRODUTOS LISTADOS NA NOTA AO LADO. VALOR TOTAL: R$ 2.750,00,', 5); tx(30, 14, 'DESTINATÁRIO: OBRA FICTICIA - CPF/CNPJ: 22.333.444/0001-81.', 5)
    tx(30, 30, 'METALURGICA INVENTADA SA', 11); tx(250, 30, 'DANFE', 12); tx(250, 40, 'Documento Auxiliar da Nota Fiscal Eletrônica', 5); tx(250, 50, 'N. 000.000.777  Série 001'); tx(345, 26, 'Chave de acesso', 5); tx(345, 38, '-'.join([k[:2], k[2:6], k[6:20], k[20:22], k[22:25], k[25:34], k[34:]]), 7)
    cel(30, 345, 60, 'NATUREZA DE OPERAÇÃO', 'Venda prod. estabelecimento'); cel(345, 565, 60, 'PROTOCOLO DE AUTORIZAÇÃO', 'HOMOLOGACAO SEM VALOR FISCAL')
    cel(30, 200, 78, 'INSCRIÇÃO ESTADUAL', '999888777'); cel(200, 565, 78, 'CNPJ', '44.555.666/0001-07')
    tx(30, 102, 'DESTINATÁRIO/REMETENTE', 6)
    cel(30, 345, 104, 'RAZÃO SOCIAL', 'Obra Ficticia Construções Ltda'); cel(345, 480, 104, 'CPF / CNPJ / ID Estrangeiro', '22.333.444/0001-81'); cel(480, 565, 104, 'DATA DE EMISSÃO', '05/12/2026')
    cel(30, 300, 122, 'MUNICÍPIO', 'Belo Horizonte'); cel(300, 400, 122, 'FONE', '3130000000'); cel(400, 430, 122, 'UF', 'MG'); cel(430, 565, 122, 'INSC. ESTADUAL', '0621234560089')
    tx(30, 145, 'CÁLCULO DO IMPOSTO', 6)
    for i, (r, v) in enumerate([('BASE CÁLC. ICMS', '2.750,00'), ('VALOR DO ICMS', '259,60'), ('BASE CÁLC. ICMS SUBST.', '0,00'), ('VALOR ICMS SUBST.', '0,00'), ('V. TOTAL PRODUTOS', '2.500,00')]): cel(30 + i * 107, 137 + i * 107, 148, r, v, True)
    for i, (r, v) in enumerate([('VALOR FRETE', '0,00'), ('VALOR SEGURO', '0,00'), ('DESCONTO', '0,00'), ('DESPESAS ACESSÓRIAS', '0,00'), ('VALOR TOTAL IPI', '250,00'), ('V. TOTAL DA NOTA', '2.750,00')]): cel(30 + i * 89, 119 + i * 89, 166, r, v, True)
    tx(30, 198, 'TRANSPORTADOR/VOLUMES', 6); cel(30, 345, 201, 'RAZÃO SOCIAL', 'Transportes Inventados'); cel(345, 375, 201, 'UF', 'RS')
    tx(30, 233, 'DADOS DO PRODUTO/SERVIÇO', 6)
    col = [(30, 'CÓD'), (62, 'DESCRIÇÃO'), (190, 'NCM/SH'), (228, 'CST'), (248, 'CFOP'), (270, 'UNID'), (310, 'QTDE'), (345, 'V. UNIT.'), (380, 'V. TOTAL'), (412, 'BC ICMS'), (440, 'V. ICMS'), (466, 'BC ST'), (490, 'V. ST'), (515, 'V. IPI'), (540, '% ICMS'), (565, '% IPI')]
    tx(166, 243, 'GARANTIA', 5)
    for i, (x, r) in enumerate(col): tx(x, 243, r, 5, i > 5)
    def it(y, cod, desc, *v):
        tx(30, y, cod, 6); tx(176, y, '12', 6); [tx(62, y + 7 * n, d, 6) for n, d in enumerate(desc)]
        for (x, _), s, i in zip(col[2:], v, range(20)): tx(x, y, s, 6, i > 3)
    it(255, '10.200-X', ['Torre metálica galvanizada', 'para iluminação externa', 'altura 6 metros'], '9405.49.00', '0/00', '6.101', 'PC', '2', '850,00', '1.700,00', '1.870,00', '224,40', '0,00', '0,00', '170,00', '12,00', '10,00')
    it(285, '10.300', ['Motor importado'], '8501.10.19', '2/00', '6.102', 'PC', '1', '800,00', '800,00', '880,00', '35,20', '0,00', '0,00', '80,00', '4,00', '10,00')
    tx(30, 700, 'DADOS ADICIONAIS', 6); tx(30, 710, 'Pedido 123. Ref. NF 55 de 01/11/2026. Mercadoria destinada a uso e consumo. Documento inventado para teste.', 6)
    c.save()

def simples_pdf(arq, linhas):
    c = canvas.Canvas(A + arq, pagesize=(595, 842), invariant=1); c.setFont('Helvetica', 10)
    for i, l in enumerate(linhas): c.drawString(40, 800 - i * 16, l)
    c.save()
def escaneado(origem, arq):
    import fitz
    px = fitz.open(A + origem)[0].get_pixmap(dpi=70, colorspace=fitz.csGRAY); d = fitz.open(); p = d.new_page(width=595, height=842); p.insert_image(p.rect, stream=px.tobytes('jpeg')); d.save(A + arq, no_new_id=True)

if __name__ == '__main__':
    with sync_playwright() as pw:
        b = pw.chromium.launch(); p = b.new_page()
        for n, d in (('danfe1_varios_itens', varios), ('danfe1_simples_nao_contribuinte', simples), ('danfe1_st', st), ('danfe1_cancelada', cancelada), ('danfe1_soma_errada', quebrada)):
            p.set_content(html(d)); p.pdf(path=A + n + '.pdf', format='A4', margin=dict(top='8mm', left='8mm', right='8mm', bottom='8mm'))
        b.close()
    leiaute2('danfe2_outro_emissor.pdf')
    escaneado('danfe1_st.pdf', 'danfe_escaneado.pdf')
    simples_pdf('nfse.pdf', ['PREFEITURA DE CIDADE INVENTADA', 'NOTA FISCAL DE SERVIÇOS ELETRÔNICA - NFS-e', 'PRESTADOR DE SERVIÇOS: Empresa Ficticia', 'TOMADOR DE SERVIÇOS: Outra Ficticia', 'VALOR TOTAL DO SERVIÇO = R$ 100,00'])
    simples_pdf('outro_documento.pdf', ['Contrato de locação fictício, apenas para teste.', 'Este documento não é uma nota fiscal de produto e não tem itens.'])
