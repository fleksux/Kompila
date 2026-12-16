#!/usr/bin/env python3
"""Páginas de tema (16/12/2026, Alex: "vc vai criar paginas especiais para os temas").
Uma página por busca forte do Google (autocompletar + Trends). O texto mora em TEMAS; o visual vem do molde
crm/crm-para-equipe-de-vendas/index.html (mesmo <style>). Só fato da base da Liz (conectores/kompila/v6) e preço de 17/11.
Uso: python3 scripts/gerar_temas.py && python3 scripts/montar_site.py
"""
import html, json, re
from pathlib import Path
R = Path(__file__).resolve().parent.parent
DATA = '2026-12-16'
ESTILO = re.search(r'<style>(.*?)</style>', (R / 'crm/crm-para-equipe-de-vendas/index.html').read_text(), re.S).group(1)
EXTRA = '''
.ilu.foto img{height:100%;min-height:360px;object-position:center}.ilu.tela img{object-fit:contain}.ilu.liz img{width:auto;height:480px;max-width:100%;object-fit:contain;padding:10px 0}
.tab{margin-top:32px;overflow-x:auto;background:#fff;border-radius:20px;box-shadow:var(--sh)}.tab table{width:100%;min-width:640px;border-collapse:collapse;font-size:15.5px;line-height:1.5;text-align:left}
.tab th,.tab td{padding:18px 22px;border-bottom:1px solid var(--line);vertical-align:top}.tab tr:last-child td{border-bottom:0}.tab thead th{font:600 12.5px var(--mono);letter-spacing:.06em;color:var(--mu)}.tab td:first-child{font-weight:700}.tab th:last-child,.tab td:last-child{background:var(--gs)}
.preco1{margin-top:32px;background:var(--carb);color:#fff;border-radius:24px;padding:40px;display:grid;grid-template-columns:auto 1fr;gap:44px;align-items:center}.preco1 .v{font-size:60px;font-weight:900;letter-spacing:-.04em;line-height:1.05;white-space:nowrap}.preco1 .v small{display:block;font:500 13px var(--mono);letter-spacing:.02em;color:var(--g);margin-bottom:8px}.preco1 .v i{font-style:normal;font-size:17px;font-weight:500;letter-spacing:0;color:#A3A8B0}.preco1 p{font-size:17px;line-height:1.6;color:#C9CDD4}.preco1 p b{color:#fff}
.rel{margin-top:26px;display:flex;flex-wrap:wrap;gap:10px}.rel a{background:#fff;border:1px solid var(--line);border-radius:12px;padding:13px 18px;font-weight:600;font-size:15px;text-decoration:none}.rel a:hover{border-color:var(--gd);color:var(--gd)}
@media(max-width:960px){.preco1{grid-template-columns:1fr;padding:30px 24px;gap:20px;text-align:left}.preco1 .v{font-size:48px}.tab{text-align:left}.rel{justify-content:center}.ilu.foto img{min-height:240px}.ilu.liz img{height:340px}}
@media(max-width:700px){.tab{background:none;box-shadow:none;overflow:visible}.tab table{min-width:0}.tab table,.tab tbody,.tab tr,.tab td{display:block}.tab thead{display:none}.tab tr{background:#fff;border-radius:18px;box-shadow:var(--sh);margin-bottom:12px;overflow:hidden}.tab td{padding:11px 20px;border-bottom:0}.tab td:first-child{font-size:17px;padding-top:18px}.tab td:not(:first-child)::before{content:attr(data-c);display:block;font:600 11.5px var(--mono);color:var(--mu);margin-bottom:2px}.tab td:last-child{padding:13px 20px 16px;margin-top:6px}}
'''
CONS = 'https://wa.me/5511967342512?text=Ol%C3%A1%2C%20vim%20pelo%20site%20Kompila'
PRECO = 'A partir de R$ 578 por mês, por número de WhatsApp, com a IA atendendo e o CRM junto. Cada número a mais soma R$ 578 por mês.'
FORA = 'Implantação, integração com outros sistemas e o custo de envio da Meta são à parte. Sem multa e sem fidelidade.'
P_PRECO = ('Quanto custa?', PRECO + ' ' + FORA)
P_NUM = ('Preciso trocar o número da empresa?', 'Na maioria dos casos, não. O número atual entra na API oficial do WhatsApp. Isso depende da elegibilidade do número, e a equipe confere antes de confirmar.')
P_INV = ('A IA inventa preço ou condição?', 'Não. Ela responde com o que a empresa aprovou. O que não está confirmado, ela diz que a equipe verifica.')
P_GENTE = ('A IA substitui o vendedor?', 'Não. Ela faz o primeiro atendimento, entende o que a pessoa precisa e entrega a conversa pronta. Negociar e fechar continua sendo trabalho de gente.')
P_AUDIO = ('Ela entende áudio?', 'Sim. A mensagem de voz é transcrita e a IA responde ao que foi dito.')
COMECO = [('A gente entende o seu negócio', 'O que pode ser dito, o que precisa perguntar e quando chamar uma pessoa.'), ('Testa antes do cliente', 'A IA roda primeiro com contatos de teste, e você vê as respostas.'), ('Liga aos poucos', 'A passagem para os clientes reais é gradual, com acompanhamento.')]

TEMAS = {
 'ia-para-whatsapp': dict(
  nome='IA para WhatsApp', titulo='IA para WhatsApp da empresa: atende, anota e avisa a equipe | Kompila',
  desc='IA para WhatsApp que responde seu cliente 24 horas, entende áudio e passa a conversa pronta para a equipe. A partir de R$ 578 por mês, com CRM junto.',
  h1='IA para WhatsApp que responde <em>enquanto você trabalha.</em>',
  lead='O cliente escreve às 23h e recebe resposta. De manhã, sua equipe abre a conversa já sabendo <b>o que ele quer e o que falta para fechar.</b>',
  cta='Quero ver respondendo', img=('tech/img/liz-fone.webp', 'Liz, a IA de atendimento da Kompila, com o celular na mão', 397, 900, 'liz'),
  curta='IA para WhatsApp é um atendimento que lê a mensagem do cliente, entende o que ele precisa e responde com as informações aprovadas pela empresa. A da Kompila se chama Liz: atende 24 horas pela API oficial da Meta, entende áudio, anota tudo no CRM e chama uma pessoa quando precisa. Custa a partir de R$ 578 por mês, por número.',
  rot='No dia a dia', h2='O que ela faz <em>em cada conversa.</em>',
  lista=[('Responde na hora', 'Resposta mediana de 15 segundos, também à noite e no fim de semana.'), ('Entende áudio e foto', 'O áudio é transcrito. Pela foto ela não confirma medida nem preço, só com o que a empresa aprovou.'), ('Pergunta o que falta', 'As perguntas são as que o seu vendedor faria, na ordem dele.'), ('Anota no CRM', 'Nome, pedido e histórico ficam na ficha do cliente.'), ('Chama uma pessoa', 'Passa para o vendedor da vez, com o resumo da conversa.'), ('Segura quem ficou sem resposta', 'Se o vendedor não responde em 5 minutos, a conversa vai para o próximo da fila.')],
  trot='Comparando', th2='Três jeitos de <em>pôr IA no WhatsApp.</em>',
  tab=(['', 'Resposta automática do app', 'Montar sozinho', 'Kompila'], [('O que faz', 'Manda um texto fixo, igual para todos', 'O que você conseguir configurar', 'Conversa com as regras da sua empresa'), ('Quem monta', 'Você', 'Você ou alguém da equipe', 'A Kompila monta, testa e ajusta'), ('Registro do cliente', 'Fica na conversa', 'Depende da ferramenta', 'CRM junto, com ficha e histórico'), ('Quando trava', 'O cliente espera', 'Depende do que você montou', 'Chama uma pessoa da equipe')]),
  faq=[('Como colocar IA no WhatsApp da empresa?', 'O número da empresa entra na API oficial da Meta, a IA recebe as regras do negócio, passa por um teste e só então começa a responder clientes. Na Kompila, quem faz essa parte é a nossa equipe.'), ('Funciona com o WhatsApp Business?', 'Sim. O número que você usa no WhatsApp Business pode entrar na API oficial, se for elegível. A equipe confere isso antes.'), P_AUDIO, P_INV, P_NUM, P_PRECO],
  fecho=('Manda a dúvida que seu cliente <em>sempre manda.</em>', 'Conta o que a sua empresa faz e a gente mostra como seria a resposta.')),
 'agente-de-ia-para-whatsapp': dict(
  nome='Agente de IA para WhatsApp', titulo='Agente de IA para WhatsApp: o que faz e como funciona | Kompila',
  desc='O que é um agente de IA para WhatsApp, o que ele faz sozinho, quando chama uma pessoa e a diferença para o chatbot de menu. Explicado para o dono da empresa.',
  h1='Agente de IA para WhatsApp: <em>ele responde e faz.</em>',
  lead='Chatbot de menu pede para digitar 1 ou 2. O agente de IA <b>entende a frase do cliente</b>, anota, move a venda de fase e chama o vendedor certo.',
  cta='Quero um na minha empresa', img=('tech/img/shot_pipe.webp', 'Pipeline do CRM da Kompila com os clientes em cada fase da venda', 1736, 1120, 'tela'),
  curta='Agente de IA para WhatsApp é uma IA que conversa com o cliente e também executa tarefas: registra o contato, qualifica, marca reunião conforme as regras da empresa, avisa o vendedor e move a venda no CRM. A diferença para o chatbot de menu é que o cliente escreve do jeito dele, sem opção numerada.',
  rot='O que ele faz', h2='Conversa, anota <em>e toca o próximo passo.</em>',
  lista=[('Qualifica', 'Descobre o que a pessoa quer, para quando e o que falta para o orçamento.'), ('Distribui', 'Cada contato tem dono, em rodízio entre quem está disponível.'), ('Agenda', 'Marca reunião ou visita conforme as regras da sua operação.'), ('Cobra a equipe', 'Passou do prazo, o vendedor é avisado e a conversa segue para outro.'), ('Move a venda', 'O cliente muda de fase no CRM conforme a conversa anda.'), ('Programa a volta', 'Retomada em 1, 3, 7 e 14 dias, dentro das regras do WhatsApp e com autorização do contato.')],
  trot='Qual a diferença', th2='Chatbot de menu ou <em>agente de IA?</em>',
  tab=(['', 'Chatbot de menu', 'Agente de IA da Kompila'], [('Como o cliente fala', 'Escolhe uma opção', 'Escreve ou manda áudio do jeito dele'), ('Pergunta fora do roteiro', 'Volta para o menu', 'Responde com o que a empresa aprovou ou chama uma pessoa'), ('Depois da conversa', 'Alguém copia os dados', 'A ficha e a fase da venda já estão no CRM'), ('Bom para', 'Poucas perguntas, sempre iguais', 'Venda por conversa, orçamento e agendamento')]),
  faq=[('Qual a diferença entre agente de IA e chatbot?', 'O chatbot de menu segue um caminho fixo. O agente de IA entende texto livre e áudio, responde com as regras da empresa e executa tarefas, como registrar o contato e avisar o vendedor.'), ('O agente de IA decide preço sozinho?', 'Não. Preço, prazo e condição saem do que a empresa aprovou. Valor sensível pode exigir a aprovação de uma pessoa.'), ('Preciso saber programar?', 'Não. A Kompila monta, testa e ajusta o agente com as regras do seu negócio.'), P_GENTE, P_PRECO],
  fecho=('Qual tarefa do WhatsApp <em>você passaria adiante hoje?</em>', 'Conta para a gente. Começamos por ela.')),
 'quanto-custa-chatbot-com-ia': dict(
  nome='Quanto custa um chatbot com IA', titulo='Quanto custa um chatbot com IA para WhatsApp em 2026 | Kompila',
  desc='Quanto custa um chatbot com IA para WhatsApp: mensalidade, implantação e custo da Meta. Na Kompila, a partir de R$ 578 por mês com CRM. Veja o que entra na conta.',
  h1='Quanto custa um chatbot com IA <em>para WhatsApp?</em>',
  lead='A conta tem três partes: mensalidade, implantação e envio da Meta. Muita proposta mostra só a primeira. <b>Aqui estão as três.</b>',
  cta='Quero o valor do meu caso', img=('tech/img/liz-fala.webp', 'Liz, a IA da Kompila, explicando', 443, 900, 'liz'),
  curta='Na Kompila, a IA atendendo no WhatsApp com o CRM junto custa a partir de R$ 578 por mês, por número de WhatsApp. Cada número a mais soma R$ 578 por mês. Implantação, integração com outros sistemas e o custo de envio da Meta são à parte. Não tem multa nem fidelidade.',
  rot='O que muda o valor', h2='Seis perguntas que <em>mudam o preço.</em>',
  lista=[('Quantos números?', 'A mensalidade é por número de WhatsApp.'), ('Vai ligar em outro sistema?', 'Agenda, loja ou sistema de gestão entram como integração.'), ('A IA só responde ou também agenda?', 'Quanto mais tarefas, mais regras para montar e testar.'), ('Sua empresa vai chamar o cliente?', 'Mensagem que a empresa inicia usa modelo aprovado e tem custo da Meta.'), ('Já tem as respostas escritas?', 'Tabela, política de troca e dúvidas comuns prontas encurtam a implantação.'), ('Quem ajusta depois?', 'Se a ferramenta é só o programa, esse tempo é seu. Na Kompila, a equipe ajusta.')],
  trot='Compare propostas', th2='O que perguntar <em>antes de assinar.</em>',
  tab=(['Item', 'O que perguntar', 'Na Kompila'], [('Mensalidade', 'É por número, por usuário ou por conversa?', 'Por número, a partir de R$ 578'), ('CRM', 'Está incluído ou é outro contrato?', 'Incluído'), ('Implantação', 'Quem monta as respostas e testa?', 'A nossa equipe. Valor à parte, conforme o projeto'), ('Envio da Meta', 'Está na mensalidade?', 'À parte, pela tabela da Meta'), ('Saída', 'Tem multa ou fidelidade?', 'Não tem')]),
  faq=[('Quanto custa um agente de IA para WhatsApp?', 'Na Kompila é a mesma conta: a partir de R$ 578 por mês por número, com a IA atendendo e o CRM junto. Implantação, integrações e envio da Meta são à parte.'), ('Existe chatbot grátis para WhatsApp?', 'O WhatsApp Business tem mensagem de saudação e de ausência sem custo. Elas mandam um texto fixo. Para conversar, entender o pedido e registrar o cliente, é preciso uma ferramenta de IA.'), ('A Meta cobra por mensagem?', 'A Meta tem tabela própria, que muda conforme o país e o tipo de mensagem. Esse custo é separado da mensalidade da Kompila. Confira sempre a tabela em vigor.'), ('Tem fidelidade?', 'Não. Sem multa e sem fidelidade. É só avisar antes do dia da cobrança para não gerar o mês seguinte.'), ('Por que o valor final depende do projeto?', 'Porque cada empresa tem uma demanda. O valor certo sai depois que a equipe entende o seu negócio e onde ele trava.')],
  fecho=('Quer o número <em>do seu caso?</em>', 'Conta quantos WhatsApps você tem e o que quer resolver. A equipe monta o valor com você.')),
 'crm/crm-com-whatsapp': dict(
  nome='CRM com WhatsApp', titulo='CRM com WhatsApp integrado e IA para pequena empresa | Kompila',
  desc='CRM com WhatsApp integrado: cada conversa vira ficha, tem dono e anda nas fases da venda. Com IA que responde e cobra a equipe. A partir de R$ 578 por mês.',
  h1='CRM com WhatsApp integrado, <em>que se preenche sozinho.</em>',
  lead='Ninguém precisa copiar conversa para planilha. O cliente chamou, <b>virou ficha, ganhou dono e entrou na fase certa</b> da venda.',
  cta='Quero ver o CRM', img=('img/home/tela-crm-conversas.webp', 'Tela de conversas do CRM da Kompila com o WhatsApp integrado', 1440, 900, 'tela'),
  curta='CRM com WhatsApp integrado é um sistema em que as conversas do WhatsApp da empresa viram fichas de cliente, com responsável e fase da venda. O kompila .crm usa a API oficial da Meta, junta WhatsApp e Instagram numa tela e tem uma IA que responde, registra e cobra a equipe. Custa a partir de R$ 578 por mês.',
  rot='O que você passa a ver', h2='A resposta para o que <em>todo dono pergunta.</em>',
  lista=[('Quem está sem resposta?', 'A fila mostra quem espera e há quanto tempo.'), ('De quem é esse cliente?', 'Todo contato tem um responsável.'), ('Em que pé está a venda?', 'Pipeline com as fases da sua empresa, não um modelo pronto.'), ('Qual anúncio trouxe venda?', 'A origem da campanha fica ligada ao contato até o fechamento.'), ('Por que a gente perdeu?', 'Perder exige motivo, e o motivo marca a data de voltar.'), ('O que o vendedor combinou?', 'A conversa fica no sistema da empresa, não no celular de alguém.')],
  trot='Comparando', th2='Planilha, app ou <em>CRM com WhatsApp?</em>',
  tab=(['', 'Planilha', 'Só o WhatsApp Business', 'kompila .crm'], [('Quem preenche', 'O vendedor, quando lembra', 'Etiqueta na mão', 'A própria conversa'), ('Vendedor saiu', 'Fica o que ele anotou', 'Depende de quem tem o aparelho', 'O histórico fica na empresa'), ('Cliente sem resposta', 'Ninguém vê', 'Só quem abre o aplicativo', 'Aparece na fila e avisa'), ('Resultado do mês', 'Você monta', 'Não mostra vendas por fase', 'Na tela, por pessoa e por origem')]),
  faq=[('Qual o melhor CRM para WhatsApp?', 'O que a sua equipe usa de verdade. Confira se ele usa a API oficial da Meta, se registra a conversa sozinho, se mostra quem está sem resposta e se tem as fases da sua venda.'), ('Já uso outro CRM. Preciso trocar?', 'Pode substituir, mas não precisa. Conta o que o seu ainda não resolve, e a equipe vê com você como fica a ligação entre os dois.'), ('Funciona no celular?', 'Sim. O acesso é pelo navegador e no celular funciona como aplicativo, sem baixar em loja.'), ('O vendedor precisa aprender um sistema novo?', 'Ele continua atendendo pelo WhatsApp. O sistema registra, cobra prazo e move as fases.'), P_NUM, P_PRECO],
  fecho=('Quantos clientes estão <em>sem resposta agora?</em>', 'Se você não sabe, esse é o primeiro número que o CRM te mostra.')),
 'whatsapp-api-oficial': dict(
  nome='WhatsApp API oficial', titulo='WhatsApp API oficial: como funciona e o que custa | Kompila',
  desc='Como funciona a API oficial do WhatsApp, a janela de 24 horas, os modelos aprovados, o que a Meta cobra e o que muda para a sua empresa. Guia direto, sem jargão.',
  h1='WhatsApp API oficial, <em>sem complicação.</em>',
  lead='É o jeito que a Meta criou para a empresa ligar o WhatsApp num sistema. Veja <b>quando vale a pena, o que tem custo e como não perder o número.</b>',
  cta='Quero ligar meu número', img=('tech/img/liz-aponta.webp', 'Liz, a IA da Kompila, apontando para a explicação', 621, 900, 'liz'),
  curta='A API oficial do WhatsApp é o acesso da Meta que permite ligar o número da empresa a um CRM, a uma IA e a vários atendentes. Quando o cliente escreve, a empresa responde livremente por 24 horas. Depois disso, para iniciar a conversa, precisa de um modelo de mensagem aprovado. A Meta cobra pelos envios conforme a tabela dela.',
  rot='As regras', h2='Seis coisas que <em>você precisa saber.</em>',
  lista=[('Janela de 24 horas', 'Conta a partir da última mensagem do cliente. Dentro dela, a resposta é livre.'), ('Modelo aprovado', 'Fora da janela, a empresa só chama com um texto que a Meta aprovou.'), ('Autorização', 'O contato precisa ter aceitado receber mensagens da empresa.'), ('Custo da Meta', 'A tabela muda por país e tipo de mensagem. É separada da mensalidade do sistema.'), ('Número da empresa', 'O número fica no nome da empresa, e o histórico fica no sistema.'), ('Bloqueio', 'A API oficial não libera spam. Reclamação e bloqueio de clientes derrubam a qualidade do número.')],
  trot='Aplicativo ou API', th2='Qual serve <em>para você?</em>',
  tab=(['', 'App WhatsApp Business', 'API oficial com a Kompila'], [('Para quem', 'Uma ou poucas pessoas atendendo', 'Equipe, IA e CRM no mesmo número'), ('Atendentes', 'O celular e os aparelhos conectados', 'Cada pessoa com o próprio login'), ('IA que conversa', 'Depende do que a Meta liberar no app', 'Com as regras da sua empresa'), ('Histórico', 'No aparelho e nos conectados', 'No CRM da empresa'), ('Mensagem em volume', 'Lista de transmissão limitada', 'Modelo aprovado, com custo da Meta')]),
  faq=[('Quanto custa a API oficial do WhatsApp?', 'São dois custos: o da Meta, pela tabela de mensagens dela, e o do sistema que você usa. Na Kompila, o sistema com IA e CRM começa em R$ 578 por mês, por número. O envio da Meta é à parte.'), ('Posso continuar usando o WhatsApp no celular?', 'Em muitos casos, sim. A Meta tem um modo em que o aplicativo do celular e a API funcionam juntos no mesmo número. Depende da elegibilidade, e a equipe confere antes.'), ('Posso mandar mensagem para toda a minha lista?', 'Só para quem autorizou, com modelo aprovado e com o custo da Meta por mensagem.'), ('A API oficial evita bloqueio do número?', 'Ela é o caminho permitido pela Meta, e isso reduz o risco de usar ferramenta não autorizada. Mesmo assim, spam e reclamação podem limitar o número.'), P_NUM],
  fecho=('Seu número já pode <em>entrar na API?</em>', 'Manda para a gente como você usa o WhatsApp hoje. A equipe confere e explica o caminho.')),
 'whatsapp-com-varios-atendentes': dict(
  nome='WhatsApp com vários atendentes', titulo='WhatsApp com vários atendentes no mesmo número | Kompila',
  desc='Como ter vários atendentes no mesmo número de WhatsApp, cada um com o próprio login, sem dois responderem o mesmo cliente. Com IA, fila e CRM na mesma tela.',
  h1='Vários atendentes, <em>um número só.</em>',
  lead='Cada pessoa entra com o login dela. O cliente fala com um número, <b>e todo mundo sabe quem está atendendo.</b>',
  cta='Quero organizar minha equipe', img=('img/mock-fila.webp', 'Tela da fila de atendimento do CRM da Kompila', 1440, 900, 'tela'),
  curta='Para ter vários atendentes no mesmo WhatsApp há dois caminhos. No aplicativo WhatsApp Business, você conecta outros aparelhos ao celular da empresa. Com a API oficial ligada a um CRM, cada atendente tem o próprio login, cada conversa tem um responsável e o gerente vê quem está sem resposta.',
  rot='O que acaba', h2='Os problemas de <em>dividir o mesmo celular.</em>',
  lista=[('Dois respondendo o mesmo cliente', 'Cada conversa tem um responsável na tela.'), ('"Achei que você tinha respondido"', 'Quem está esperando aparece na fila, com o tempo.'), ('Cliente esperando o vendedor voltar', 'Em 5 minutos sem resposta, a conversa vai para o próximo.'), ('Senha e aparelho passando de mão em mão', 'Cada pessoa tem acesso próprio, e você tira o acesso de quem saiu.'), ('Histórico que some', 'A conversa fica no sistema da empresa.'), ('Noite e domingo no vazio', 'A IA responde e deixa tudo pronto para a equipe.')],
  trot='Os dois caminhos', th2='Aparelho conectado ou <em>login por pessoa?</em>',
  tab=(['', 'Aparelhos conectados', 'Kompila'], [('Como entra', 'Lendo o código com o celular da empresa', 'Login de cada atendente'), ('Quem respondeu', 'Difícil saber', 'Fica registrado'), ('Divisão dos clientes', 'Combinada entre a equipe', 'Rodízio automático'), ('Fora do horário', 'Mensagem fixa de ausência', 'A IA atende e anota'), ('Visão do gerente', 'Abrir conversa por conversa', 'Fila, tempo e resultado por pessoa')]),
  faq=[('Quantos atendentes podem usar o mesmo número?', 'No sistema da Kompila, cada pessoa da equipe usa o próprio login no mesmo número. A mensalidade é por número de WhatsApp.'), ('O cliente percebe que mudou de atendente?', 'Ele continua na mesma conversa, com o mesmo número. Quem assume recebe o histórico e o resumo.'), ('Dá para ver o tempo de resposta de cada um?', 'Sim. O gerente vê quem está esperando, há quanto tempo e o resultado por pessoa.'), P_NUM, P_PRECO],
  fecho=('Quantas pessoas respondem <em>o seu WhatsApp?</em>', 'Conta como vocês se dividem hoje. A gente mostra como ficaria.')),
 'ia-para-clinicas': dict(
  nome='IA para clínicas', titulo='IA para clínicas: atendimento e agenda no WhatsApp | Kompila',
  desc='IA para clínica médica, odontológica e de estética: responde dúvidas no WhatsApp, anota o pedido de consulta e chama a recepção. Caso clínico vai sempre para gente.',
  h1='IA para clínicas: o paciente chama à noite <em>e não fica esperando.</em>',
  lead='Endereço, convênio, preparo e pedido de horário respondidos no WhatsApp. <b>Dúvida clínica vai sempre para a sua equipe.</b>',
  cta='Quero na minha clínica', img=('blog/img/clinica-dentro.webp', 'Dentista mostrando exame ao paciente no consultório', 1600, 1195, 'foto'),
  curta='IA para clínicas é um atendimento que responde os pacientes no WhatsApp com as informações aprovadas pela clínica: endereço, horários, convênios e preparo. Ela registra o pedido de consulta e passa para a recepção. Não dá diagnóstico nem orientação de tratamento. Na Kompila, custa a partir de R$ 578 por mês, por número.',
  rot='Na recepção', h2='O que sai da mão <em>de quem atende.</em>',
  lista=[('As mesmas perguntas', 'Convênio, endereço, estacionamento e preparo saem do texto que a clínica aprovou.'), ('Pedido de horário', 'A IA anota especialidade, período e convênio. A agenda segue as regras da clínica.'), ('Mensagem da noite', '33% dos agendamentos são feitos fora do horário comercial (Doctoralia, Perfil Paciente Digital 2025).'), ('Telefone tocando', '34% das clínicas recebem mais de 50 ligações por dia (Panorama Doctoralia/Feegow 2024).'), ('Orçamento sem retorno', 'A retomada é programada, com a autorização do paciente.'), ('Caso clínico', 'Sintoma, dor ou urgência: chama uma pessoa da equipe.')],
  trot='Limite claro', th2='O que fica com a IA <em>e o que fica com gente.</em>',
  tab=(['Situação', 'IA de atendimento', 'Equipe da clínica'], [('"Atende meu convênio?"', 'Responde com a lista aprovada', 'Mantém a lista em dia'), ('"Quero marcar consulta"', 'Anota o pedido e segue a regra da agenda', 'Confirma casos especiais'), ('"Estou com dor, o que eu tomo?"', 'Não orienta e chama a equipe', 'Avalia e responde'), ('"Quanto custa o tratamento?"', 'Só informa o que a clínica autorizou', 'Avalia e passa o orçamento')]),
  faq=[('A IA pode dar orientação médica?', 'Não. Ela cuida de informação e de agenda. Sintoma, exame e tratamento vão para a equipe da clínica.'), ('Serve para clínica odontológica e de estética?', 'Sim. As perguntas e as respostas são montadas para cada clínica, com o que ela aprovou.'), ('Ela marca direto na agenda que eu já uso?', 'Conta qual sistema você usa. A equipe analisa a integração no seu caso antes de confirmar.'), ('E os dados dos pacientes?', 'Cada empresa fica num espaço separado, com acesso por usuário. CPF e cartão não ficam guardados. Detalhes de conformidade a equipe trata com você na reunião.'), P_PRECO],
  fecho=('Quantos pacientes chamaram <em>depois que a recepção saiu?</em>', 'Conta como é o seu atendimento hoje e a gente mostra por onde começar.')),
 'ia-para-imobiliarias': dict(
  nome='IA para imobiliárias', titulo='IA para imobiliárias: atende o lead e passa ao corretor | Kompila',
  desc='IA para imobiliária que responde o interessado no WhatsApp, pergunta região, tipo e valor e passa para o corretor da vez com o resumo. Com CRM imobiliário junto.',
  h1='IA para imobiliárias: o lead de domingo <em>não espera até segunda.</em>',
  lead='A IA pergunta o tipo de imóvel, a região e a faixa de valor. <b>O corretor recebe a conversa pronta para marcar a visita.</b>',
  cta='Quero na minha imobiliária', img=('blog/img/imobiliaria-dentro.webp', 'Corretor mostrando apartamento com varanda a um casal', 1600, 1195, 'foto'),
  curta='IA para imobiliárias é um atendimento que responde o interessado no WhatsApp, entende o que ele procura e passa para o corretor da vez com o resumo. Na Kompila ela vem com CRM: cada lead tem dono, prazo e origem do anúncio. Se o corretor não responde em 5 minutos, o lead vai para o próximo. A partir de R$ 578 por mês.',
  rot='Do anúncio à visita', h2='Onde o lead <em>se perde hoje.</em>',
  lista=[('Chega fora do horário', '51% dos leads imobiliários chegam fora do horário comercial (DataLais/Lastro, maio de 2026).'), ('Espera demais', 'O tempo médio para responder um pedido de aluguel é de 6h17 (Plaza, 2025).'), ('Vai cru para o corretor', 'A IA pergunta tipo, região, faixa de valor e forma de compra.'), ('Fica com quem está na rua', 'O rodízio passa para quem está disponível.'), ('Some depois da primeira conversa', 'Retomada em 1, 3, 7 e 14 dias, com a autorização do contato.'), ('Ninguém sabe de qual anúncio veio', 'A origem acompanha o lead até o fechamento.')],
  trot='Quem faz o quê', th2='A IA prepara, <em>o corretor fecha.</em>',
  tab=(['Etapa', 'IA de atendimento', 'Corretor'], [('Primeiro contato', 'Responde na hora e entende o que a pessoa procura', 'Recebe o resumo'), ('Visita', 'Registra o interesse e segue a regra da agenda', 'Confirma e acompanha'), ('Financiamento', 'Pergunta se vai usar e anota', 'Orienta e encaminha'), ('Proposta', 'Registra a fase no CRM', 'Negocia e fecha')]),
  faq=[('A IA substitui o corretor?', 'Não. Ela faz o primeiro atendimento e a qualificação. Visita, negociação e fechamento continuam com o corretor.'), ('Tem CRM imobiliário junto?', 'Sim. O CRM tem as fases da sua venda ou locação, o responsável por cada lead e a origem do anúncio.'), ('Recebe lead de portal?', 'Conta quais portais e qual sistema você usa. A equipe analisa a integração no seu caso antes de confirmar.'), ('A IA inventa valor de imóvel?', 'Não. Preço e condição saem só do que a imobiliária aprovou.'), P_NUM, P_PRECO],
  fecho=('Quantos leads do fim de semana <em>viraram visita?</em>', 'Conta como sua imobiliária atende hoje. A gente mostra onde o lead está parando.')),
 'ia-para-advogados': dict(
  nome='IA para advogados', titulo='IA para WhatsApp de advogados: triagem e organização | Kompila',
  desc='IA para escritório de advocacia no WhatsApp: recebe quem chama, organiza área e documentos e passa para o advogado. Sem orientação jurídica e sem promessa.',
  h1='IA para advogados: <em>a triagem chega organizada.</em>',
  lead='Quem procura o escritório recebe resposta, conta o assunto e informa o que tem em mãos. <b>A orientação jurídica fica só com o advogado.</b>',
  cta='Quero no meu escritório', img=('blog/img/contabilidade-dentro.webp', 'Profissional conversando com cliente à mesa, com documentos e notebook', 1600, 1195, 'foto'),
  curta='IA para advogados no WhatsApp é um atendimento que recebe quem já procurou o escritório, pergunta a área e o assunto, organiza o que a pessoa tem de documento e passa para o advogado responsável. Ela não dá orientação jurídica, não promete resultado e não informa honorários sem autorização. Na Kompila, a partir de R$ 578 por mês.',
  rot='No escritório', h2='O que ela <em>organiza.</em>',
  lista=[('Quem chama durante a audiência', 'A pessoa recebe resposta e deixa o assunto registrado.'), ('Área certa', 'Família, trabalho, cível: a conversa vai para quem cuida.'), ('Áudio longo', 'O áudio vira texto e fica na ficha.'), ('Lista de documentos', 'Segue a lista que o escritório definiu para cada assunto.'), ('"Como está meu processo?"', 'Registra o pedido e chama o responsável.'), ('Histórico', 'Tudo fica no sistema do escritório, com acesso por usuário.')],
  trot='Limite claro', th2='O que a IA faz <em>e o que não faz.</em>',
  tab=(['Assunto', 'IA de atendimento', 'Advogado'], [('Primeiro contato', 'Recebe, pergunta a área e registra', 'Avalia o caso'), ('"Tenho direito?"', 'Não opina e encaminha', 'Orienta'), ('Documentos', 'Pede o que está na lista do escritório', 'Analisa'), ('Honorários', 'Encaminha ao responsável', 'Combina com o cliente')]),
  faq=[('A IA dá orientação jurídica?', 'Não. Ela recebe, organiza e encaminha. Quem orienta é o advogado.'), ('E as regras de publicidade da OAB?', 'O escritório aprova cada texto antes de ligar. A IA responde quem procurou o escritório, sem promessa de resultado. A conferência das regras da OAB é do escritório.'), ('Os dados ficam separados?', 'Sim. Cada empresa fica num espaço isolado, com acesso por usuário e papel.'), P_AUDIO, P_PRECO],
  fecho=('Quem responde o WhatsApp <em>quando você está em audiência?</em>', 'Conta como o escritório recebe quem chama. A gente mostra como organizar.')),
}

def esc(s): return html.escape(s, quote=True)
def pag(slug, t):
    niv = slug.count('/') + 1; r = '../' * niv; url = f'https://kompila.com.br/{slug}/'
    img, alt, w, h, tipo = t['img']; og = 'crm' if slug.startswith('crm/') else 'chatbot'
    ld = lambda o: '<script type="application/ld+json">' + json.dumps(o, ensure_ascii=False, separators=(',', ':')) + '</script>'
    tit = t['titulo']; mig = [('Kompila', 'https://kompila.com.br/')] + ([('kompila .crm', 'https://kompila.com.br/crm/')] if niv == 2 else []) + [(t['nome'], url)]
    lds = '\n'.join([
        ld({'@context': 'https://schema.org', '@type': 'WebPage', 'name': tit, 'description': t['desc'], 'url': url, 'inLanguage': 'pt-BR', 'datePublished': DATA, 'dateModified': DATA, 'about': {'@type': 'SoftwareApplication', 'name': 'Kompila · Liz, IA de atendimento com CRM', 'applicationCategory': 'BusinessApplication', 'operatingSystem': 'Web, WhatsApp', 'url': 'https://kompila.com.br/chatbot/', 'offers': {'@type': 'Offer', 'price': '578', 'priceCurrency': 'BRL', 'description': 'A partir de, por mês, por número de WhatsApp'}}, 'publisher': {'@type': 'Organization', '@id': 'https://kompila.com.br/#org', 'name': 'Kompila', 'url': 'https://kompila.com.br/'}}),
        ld({'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [{'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in t['faq']]}),
        ld({'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [{'@type': 'ListItem', 'position': i + 1, 'name': n, 'item': u} for i, (n, u) in enumerate(mig)]})])
    cab, linhas = t['tab']
    tab = '<thead><tr>' + ''.join(f'<th scope="col">{esc(c)}</th>' for c in cab) + '</tr></thead><tbody>' + ''.join('<tr>' + ''.join(f'<td data-c="{esc(k)}">{esc(c)}</td>' for k, c in zip(cab, l)) + '</tr>' for l in linhas) + '</tbody>'
    rel = ''.join(f'<a href="{r}{s}/">{esc(x["nome"])}</a>' for s, x in TEMAS.items() if s != slug)
    migh = f'<a href="{r}">Kompila</a> / ' + (f'<a href="{r}crm/">kompila .crm</a> / ' if niv == 2 else '') + esc(t['nome'])
    return f'''<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{esc(tit)}</title>
<meta name="description" content="{esc(t['desc'])}">
<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">
<link rel="canonical" href="{url}">
<link rel="icon" href="{r}favicon.ico">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@500;600;700&display=swap" rel="stylesheet">
<meta property="og:title" content="{esc(tit)}"><meta property="og:description" content="{esc(t['desc'])}">
<meta property="og:image" content="https://kompila.com.br/img/og/{og}.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:type" content="website"><meta property="og:url" content="{url}"><meta property="og:locale" content="pt_BR"><meta property="og:site_name" content="Kompila">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="https://kompila.com.br/img/og/{og}.jpg">
{lds}
<link rel="stylesheet" href="{r}css/regua.css?v=20261216">
<style>{ESTILO}{EXTRA}</style>
</head>
<body class="kr">
<header class="kr-nav"></header>
<main>
<section class="topo"><div class="shell grid">
  <div>
    <div class="migalha">{migh}</div>
    <h1>{t['h1']}</h1>
    <p class="lead">{t['lead']}</p>
    <div class="btns"><a data-liz class="btn esc" href="#liz">{esc(t['cta'])}</a><a class="btn cla" href="{CONS}" target="_blank" rel="noopener">Falar com um consultor</a></div>
  </div>
  <figure class="ilu {tipo}"><img src="{r}{img}" alt="{esc(alt)}" width="{w}" height="{h}" fetchpriority="high"></figure>
</div></section>

<section class="resposta"><div class="shell">
  <div class="caixa"><div class="rot">Resposta curta</div><p>{esc(t['curta'])}</p></div>
</div></section>

<section><div class="shell">
  <div class="rot">{esc(t['rot'])}</div><h2>{t['h2']}</h2>
  <ul class="lista">{''.join(f'<li><b>{esc(a)}</b><span>{esc(b)}</span></li>' for a, b in t['lista'])}</ul>
</div></section>

<section><div class="shell">
  <div class="rot">{esc(t['trot'])}</div><h2>{t['th2']}</h2>
  <div class="tab"><table>{tab}</table></div>
</div></section>

<section><div class="shell">
  <div class="rot">Como começa</div><h2>Três passos <em>pra ligar.</em></h2>
  <div class="passos">{''.join(f'<article><div class="n">0{i+1}</div><h3>{esc(a)}</h3><p>{esc(b)}</p></article>' for i, (a, b) in enumerate(COMECO))}</div>
</div></section>

<section id="preco"><div class="shell">
  <div class="rot">Preço</div><h2>Quanto custa <em>na Kompila.</em></h2>
  <div class="preco1"><div class="v"><small>a partir de</small>R$ 578<i> /mês</i></div><p><b>Por número de WhatsApp, com a IA atendendo e o CRM junto.</b> Cada número a mais soma R$ 578 por mês. {FORA}</p></div>
</div></section>

<section class="faq"><div class="shell">
  <div class="rot">Perguntas</div><h2>O que perguntam.</h2>
  <div class="lista-p">{''.join(f'<details><summary>{esc(q)}</summary><p>{esc(a)}</p></details>' for q, a in t['faq'])}</div>
</div></section>

<section><div class="shell"><div class="rot">Veja também</div><nav class="rel" aria-label="Assuntos relacionados">{rel}</nav></div></section>

<div class="shell"><div class="fecho"><div><h2>{t['fecho'][0]}</h2><p>{esc(t['fecho'][1])}</p><div class="btns"><a data-liz class="btn ver" href="#liz">Chamar no chat</a><a class="btn cla" href="{CONS}" target="_blank" rel="noopener">Falar com um consultor</a></div></div><img src="{r}img/liz_10_comemorando.webp" alt="Liz, a IA da Kompila, comemorando" width="180" height="241" loading="lazy"></div>
<div class="cred"><a href="https://kompila.com.br/">Desenvolvido por <b>[ <i>kompila</i> ]</b> · 2026</a></div></div>
</main>
<footer class="kr-foot"></footer>
<script src="https://crm.kompila.com.br/liz.js" data-chave="kmp_kompila" defer></script>
<script src="https://crm.kompila.com.br/acessos.js" data-chave="kmp_kompila" defer></script>
<script src="https://crm.kompila.com.br/medicao.js" data-ga="G-L4B7092014" defer></script>
<script src="/js/pixel.js?v=3" defer></script>
<script src="/js/anima.js?v=20261109" defer></script>
</body>
</html>
'''

if __name__ == '__main__':
    for s, t in TEMAS.items():
        p = R / s / 'index.html'; p.parent.mkdir(parents=True, exist_ok=True); p.write_text(pag(s, t))
        print(s, len(t['titulo']), len(t['desc']), len(t['curta'].split()))
