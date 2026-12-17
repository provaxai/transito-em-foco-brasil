# Questões reais da PRF (provas oficiais) a acrescentar às aulas.
# Cada item: (aula, bloco, prova, item, prefixo, gabarito, nota_na_fonte, comentario, dispositivo)
# O enunciado vem da própria prova (texto do PDF oficial); o prefixo é o comando que a banca colocou antes do item.

C21 = 'Considerando as resoluções do Conselho Nacional de Trânsito (CONTRAN) e suas alterações, julgue o item que se segue.'
C21b = 'Ainda com relação às resoluções do CONTRAN e suas alterações, julgue o item subsequente.'
C21r = 'Acerca do registrador instantâneo e inalterável de velocidade e tempo, julgue o item a seguir.'
C21t = 'No que se refere à fiscalização do tempo de direção e de descanso do motorista profissional, julgue o item seguinte.'
C21p = 'Com relação a limites de peso e dimensões para a circulação de veículos em vias públicas, excetuadas as condições para a emissão das autorizações especiais de trânsito, julgue o item subsequente.'
C21c = 'No que concerne a campanha educativa de trânsito e fiscalização de peso dos veículos por balança rodoviária, julgue o item que se segue.'
C21a = 'Acerca dos requisitos mínimos de segurança para o transporte de cargas em veículos, julgue o próximo item.'

GODO = ('Ao final de uma festa, Godofredo e Antônio realizaram uma disputa automobilística com seus veículos, fazendo manobras arriscadas, '
        'em via pública, sem que tivessem autorização para tanto. Nessa contenda, houve colisão dos veículos, o que causou lesão corporal culposa '
        'de natureza grave em um transeunte. Considerando a situação hipotética apresentada e o disposto no Código de Trânsito Brasileiro, julgue o item a seguir.')
WELL = ('Wellington, maior e capaz, sem habilitação ou permissão para dirigir veículo automotor, tomou emprestado de Sandro, também maior e capaz, '
        'seu veículo, para visitar a namorada em um bairro próximo àquele onde ambos residiam. Sandro, mesmo ciente da falta de habilitação de '
        'Wellington, emprestou o veículo. Considerando a situação hipotética apresentada, julgue o item que se segue, à luz do Código de Trânsito Brasileiro.')
CEG = ('No dia 3/1/2019, às 21 horas, um policial rodoviário federal, em rodovia federal de pista simples, abordou um veículo do tipo cegonha — '
       'combinação de um caminhão-trator e um semirreboque —, com 22 metros de comprimento e distância entre eixos extremos de 18 metros, que '
       'transportava veículos nas plataformas inferior e superior. O disco-diagrama do registrador instantâneo e inalterável de velocidade e tempo '
       'do veículo mostrava superposição de registros, o que impossibilitava a leitura do tempo de movimentação do veículo e de suas interrupções. '
       'Na ficha de trabalho de autônomo do condutor constavam: data de saída = 3/1/2019 e hora de saída = 17 horas. Além disso, a autorização '
       'especial de trânsito de posse do condutor não permitia o tráfego em local e horário distintos do que prevê a norma aplicável. '
       'Considerando essa situação hipotética, julgue o próximo item, à luz do CTB e das resoluções do CONTRAN.')
OPER = ('Cada um dos itens a seguir apresenta uma situação hipotética relativa a operações de fiscalização em rodovias federais seguida de uma '
        'assertiva a ser julgada à luz do Código de Trânsito Brasileiro (CTB) e das resoluções do Conselho Nacional de Trânsito (CONTRAN).')

F21 = 'PRF 2021 · Cebraspe'
F19 = 'PRF 2019 · Cebraspe'
F13 = 'PRF 2013 · Cespe'

QUESTOES = [
    # ---------- PRF 2021
    (20, 7, '2021', 61, C21, 'E', F21,
     'A fiscalização por videomonitoramento só pode ser feita em vias devidamente sinalizadas para esse fim. A segunda parte do item está certa (o agente informa no campo "observação" como a infração foi constatada), mas dizer que a sinalização é dispensável torna o item errado.',
     'Res. CONTRAN 909/2022, arts. 2º, parágrafo único, e 3º'),
    (21, 1, '2021', 65, C21b, 'C', F21,
     'Reboques e semirreboques levam só a PIV traseira. Em veículo com engate para reboque ou com carroceria intercambiável que eventualmente leve carga cobrindo a PIV traseira, é obrigatória uma segunda PIV traseira. É essa a ligação feita pelo item ("caso seja necessário").',
     'Res. CONTRAN 969/2022, arts. 2º, § 1º, e 4º'),
    (30, 2, '2021', 66, C21b, 'C', F21,
     'As lanternas especiais de emergência (azul, vermelha ou as duas) são de uso exclusivo de veículos de socorro de incêndio e salvamento, de polícia, de fiscalização e operação de trânsito e de ambulâncias, e só podem ser acionadas na efetiva prestação de serviço de urgência. O item resume essa regra de exclusividade; a lista completa do art. 5º inclui também o salvamento difuso.',
     'Res. CONTRAN 970/2022, art. 5º'),
    (50, 2, '2021', 67, C21b, 'E', F21,
     'O item descreve a infração concorrente (cometer uma infração implica necessariamente cometer outra: lavra-se um só AIT). Infrações concomitantes ocorrem de maneira independente uma da outra e geram um AIT para cada.',
     'MBFT (Res. CONTRAN 985/2022), Parte Geral, item 7 (autuação)'),
    (53, 1, '2021', 68, C21b, 'E', F21 + ' (adaptada à lei atual)',
     'Pela Res. 1.004/2023, que hoje rege o PNATRANS, os seis pilares são: gestão da segurança no trânsito, vias seguras, segurança veicular, educação para o trânsito, vigilância, promoção da saúde e atendimento às vítimas, e normatização e fiscalização. "Mobilidade e engenharia" não é um pilar. (Na prova de 2021, pela norma da época, o gabarito foi "certo".)',
     'Res. CONTRAN 1.004/2023, art. 6º'),
    (37, 2, '2021', 69, C21b, 'E', F21,
     'Mesmo com a autorização precária, a resolução veda passageiros em pé e passageiros com menos de 10 anos. O item troca esse limite por 18 anos.',
     'Res. CONTRAN 508/2014, art. 5º'),
    (29, 3, '2021', 70, C21b, 'E', F21,
     'Fora da área crítica de visão e da faixa de 2,5 cm nas bordas, a norma admite danos limitados: ônibus, micro-ônibus e caminhões, até 3 danos (trinca até 20 cm; fratura circular até 4 cm); demais veículos, até 2 (trinca até 10 cm; fratura circular até 4 cm). Ou seja, uma fratura circular pequena é permitida; o item erra ao exigir que não exista nenhuma.',
     'Res. CONTRAN 960/2022, arts. 14 a 16'),
    (35, 1, '2021', 71, C21r, 'C',  F21,
     'O cronotacógrafo deve mostrar, a qualquer momento, entre outras informações das últimas 24 horas, o tempo de movimentação do veículo e as suas interrupções.',
     'Res. CONTRAN 938/2022, art. 3º'),
    (35, 2, '2021', 72, C21r, 'C', F21,
     'Na fiscalização do cronotacógrafo, o agente deve identificar-se e assinar o verso do disco ou da fita diagrama e anotar o local, a data e o horário da fiscalização.',
     'Res. CONTRAN 938/2022, art. 6º, § 2º'),
    (35, 2, '2021', 73, C21r, 'E', F21,
     'As informações de cada período de 24 horas ficam à disposição por 90 dias. Em caso de acidente, as informações das últimas 24 horas ficam à disposição por 1 ano, e não por seis meses.',
     'Res. CONTRAN 938/2022, arts. 8º e 9º'),
    (19, 2, '2021', 74, C21p, 'C', F21,
     'O comprimento máximo de veículos não articulados que dispensam AET ou AE é de 14,00 m.',
     'Res. CONTRAN 882/2021, art. 4º'),
    (19, 3, '2021', 75, C21p, 'E', F21,
     'Na combinação de veículos de carga com mais de duas unidades, o PBTC é de 45 t (comprimento inferior a 17,5 m) ou, cumpridos os requisitos da CVC, de até 57 t. O limite de 60 t não existe na regra geral (acima disso só com AET).',
     'Res. CONTRAN 882/2021, arts. 6º a 9º'),
    (19, 2, '2021', 76, C21p, 'E', F21,
     'A largura máxima é de 2,60 m (2,80 m só para tratores e guindastes), e não 2,50 m.',
     'Res. CONTRAN 882/2021, art. 4º, I'),
    (35, 2, '2021', 79, C21t, 'E', F21,
     'A guarda, a preservação e a exatidão das informações do registrador instantâneo inalterável de velocidade e tempo são de responsabilidade do condutor, e não do proprietário do veículo.',
     'CTB, art. 67-E, § 4º'),
    (19, 5, '2021', 80, C21c, 'C', F21 + ' (adaptada à lei atual)',
     'A Res. 882/2021 admite tolerância de 5% sobre o PBT ou PBTC e de 12,5% sobre o peso por eixo na pesagem por equipamento. Na prova de 2021, pela norma da época, o gabarito foi "errado"; pela regra atual, o item está certo.',
     'Res. CONTRAN 882/2021, art. 50, II'),
    (19, 5, '2021', 81, C21c, 'E', F21,
     'A critério do agente, avaliados os riscos e as condições de segurança, pode ser dispensado o remanejamento ou o transbordo de produtos perigosos, produtos perecíveis, cargas vivas e passageiros. O item erra ao tirar os produtos perigosos dessa possibilidade.',
     'Res. CONTRAN 882/2021, art. 54, § 1º'),
    (19, 7, '2021', 83, C21a, 'C', F21,
     'É proibido usar cordas como dispositivo de amarração de carga; elas só podem ser usadas para fixar a lona de cobertura, quando exigível.',
     'Res. CONTRAN 552/2015, art. 4º, § 3º'),
    (19, 7, '2021', 84, C21a, 'C', F21,
     'Se não há pontos de amarração adequados ou em número suficiente, é permitido fixar os dispositivos de amarração no próprio chassi do veículo.',
     'Res. CONTRAN 552/2015, art. 4º, § 5º'),
    (19, 7, '2021', 85, C21a, 'E', F21,
     'Os dispositivos de amarração (cintas têxteis, correntes ou cabos de aço) devem ter resistência total à ruptura por tração de no mínimo 2 vezes o peso da carga, e não 1,50 vez.',
     'Res. CONTRAN 552/2015, art. 4º, caput'),

    # ---------- PRF 2019
    (15, 6, '2019', 51, GODO, 'C', F19,
     'Participar de racha (art. 308) é crime de perigo: basta gerar situação de risco à incolumidade pública ou privada. A lesão causada é um resultado a mais, que agrava a pena, mas o crime existe independentemente dela.',
     'CTB, art. 308, caput'),
    (15, 6, '2019', 52, GODO, 'C', F19,
     'Se do racha resulta lesão corporal grave e o agente não quis o resultado nem assumiu o risco de produzi-lo, a pena é de reclusão, de 3 a 6 anos.',
     'CTB, art. 308, § 1º'),
    (15, 1, '2019', 53, GODO, 'E', F19,
     'Na lesão corporal culposa, a regra é a Lei 9.099 (sem inquérito, com composição e transação). Mas ela não vale quando o agente participava de racha: nesse caso deve ser instaurado inquérito policial.',
     'CTB, art. 291, § 1º, II, e § 2º'),
    (15, 4, '2019', 54, 'Em cada um dos itens que se seguem, é apresentada uma situação hipotética de crime de trânsito, seguida de uma assertiva a ser julgada, com base no disposto no Código de Trânsito Brasileiro.', 'E', F19,
     'A omissão de socorro continua sendo crime mesmo que o socorro seja prestado por terceiros e mesmo que a vítima tenha só ferimentos leves. A conduta de Luciano é típica.',
     'CTB, art. 304, parágrafo único'),
    (15, 7, '2019', 58, WELL, 'E', F19,
     'O crime do art. 310 (entregar a direção a quem não é habilitado) não exige perigo de dano: o STJ o trata como crime de perigo abstrato (Súmula 575). Sandro responde mesmo que a condução não cause perigo concreto.',
     'CTB, art. 310'),
    (15, 7, '2019', 59, WELL, 'E', F19,
     'O crime de dirigir sem habilitação (art. 309) exige que a condução gere perigo de dano. Sem esse perigo, há apenas a infração administrativa do art. 162.',
     'CTB, art. 309'),
    (12, 7, '2019', 63, 'Em cada um dos itens que se seguem, é apresentada uma situação hipotética relativa a infrações previstas no Código de Trânsito Brasileiro, seguida de uma assertiva a ser julgada.', 'C', F19,
     'Estacionar afastado do meio-fio a mais de um metro é infração grave (art. 181, III), com multa e a medida administrativa de remoção do veículo.',
     'CTB, art. 181, III'),
    (12, 20, '2019', 64, 'Em cada um dos itens que se seguem, é apresentada uma situação hipotética relativa a infrações previstas no Código de Trânsito Brasileiro, seguida de uma assertiva a ser julgada.', 'E', F19,
     'Transitar produzindo fumaça, gases ou partículas acima dos níveis fixados pelo CONTRAN é só infração administrativa (art. 231, III: grave, com multa e retenção para regularização). Não existe crime de trânsito para essa conduta.',
     'CTB, art. 231, III'),
    (5, 6, '2019', 69, 'Com relação ao Sistema Nacional de Trânsito, julgue o item a seguir.', 'C', F19,
     'A PRF integra o SNT (art. 7º, V) e, no âmbito das rodovias e estradas federais, compete-lhe implementar as medidas da Política Nacional de Segurança e Educação de Trânsito.',
     'CTB, arts. 7º, V, e 20, VIII'),
    (5, 2, '2019', 70, 'Com relação ao Sistema Nacional de Trânsito, julgue o item a seguir.', 'E', F19,
     'O CONTRAN é o coordenador do Sistema e órgão máximo normativo e consultivo. O órgão máximo executivo de trânsito da União (na época da prova, o DENATRAN) é outro órgão, e não coordena o Sistema no lugar do CONTRAN.',
     'CTB, art. 7º, I'),
    (20, 4, '2019', 74, OPER, 'E', F19 + ' (gabarito conferido com a Res. 798/2020)',
     'Onde já há medidor fixo, o portátil só pode ser usado a pelo menos 500 m (vias urbanas e trechos rurais com características urbanas) ou 2.000 m (demais trechos rurais). Em curva fora do perímetro urbano, 1 km é pouco: o item está errado.',
     'Res. CONTRAN 798/2020, art. 7º, § 3º'),
    (28, 4, '2019', 76, 'De acordo com o que dispõem as resoluções do CONTRAN acerca do transporte de bicicletas em veículos automotores, julgue o item que se segue.', 'E', F19 + ' (gabarito conferido com a Res. 955/2022)',
     'A bicicleta é considerada carga indivisível. Nas caminhonetes e utilitários, o compartimento de carga aberto é admitido justamente no transporte de carga indivisível que ultrapasse o comprimento da caçamba. Logo, a circulação é permitida.',
     'Res. CONTRAN 955/2022, arts. 7º, parágrafo único, e 10'),
    (28, 4, '2019', 77, 'De acordo com o que dispõem as resoluções do CONTRAN acerca do transporte de bicicletas em veículos automotores, julgue o item que se segue.', 'E', F19 + ' (gabarito conferido com a Res. 955/2022)',
     'A quantidade máxima de bicicletas é a que o fabricante do dispositivo informa nas instruções. O balanço traseiro de 60% da distância entre eixos é limite da carga indivisível em caminhonetes e utilitários, e não o critério para o número de bicicletas.',
     'Res. CONTRAN 955/2022, arts. 7º, III, e 9º, III'),
    (28, 4, '2019', 78, 'De acordo com o que dispõem as resoluções do CONTRAN acerca do transporte de bicicletas em veículos automotores, julgue o item que se segue.', 'C', F19 + ' (gabarito conferido com a Res. 955/2022)',
     'A bicicleta sobre o teto não se submete ao limite de 50 cm das demais cargas; vale a altura máxima do veículo com a carga, que é de 4,40 m (regra geral de dimensões).',
     'Res. CONTRAN 955/2022, arts. 3º, VII, e 8º, § 2º; Res. CONTRAN 882/2021, art. 4º'),
    (3, 11, '2019', 79, CEG, 'C', F19,
     'A cegonha é veículo de transporte de carga: o limite é de 5h30 de direção ininterrupta. Pela ficha do autônomo, o condutor saiu às 17h e foi abordado às 21h, ou seja, dirigia havia 4 horas.',
     'CTB, art. 67-C'),
    (35, 2, '2019', 80, CEG, 'E', F19 + ' (gabarito conferido com a Res. 938/2022)',
     'Registrador viciado ou defeituoso é infração por si só. Poder comprovar o tempo de direção por outro meio (a ficha do autônomo) não afasta a penalidade pelo defeito do aparelho.',
     'CTB, art. 230, XIV; Res. CONTRAN 938/2022, art. 10'),
    (16, 4, '2019', 81, CEG, 'C', F19,
     'A combinação de 22 m passa de 19,80 m: circula do amanhecer ao pôr do sol e, à noite, só em pista dupla de duplo sentido com separadores físicos e duas ou mais faixas por sentido (em pista simples, só vazia ou com carga apenas na plataforma inferior). Às 21h, em pista simples e carregada nas duas plataformas, descumpre a restrição: auto de infração por desrespeito à autorização especial.',
     'Res. CONTRAN 735/2018, art. 4º, §§ 2º e 3º; CTB, art. 231, VI'),
    (28, 1, '2019', 87, 'No que se refere aos procedimentos para aplicação de penalidades previstos no CTB e nas resoluções do CONTRAN, julgue o item subsecutivo. Em operação de fiscalização em uma rodovia federal, a equipe da PRF verificou que o condutor de um quadriciclo não fazia uso do capacete.', 'E', F19 + ' (gabarito conferido com a Res. 940/2022)',
     'O capacete é obrigatório para condutor e passageiro de motocicleta, motoneta, ciclomotor, triciclo motorizado e quadriciclo motorizado em todas as vias públicas, e não só nas urbanas pavimentadas. Ficam de fora apenas triciclos e quadriciclos de cabine fechada.',
     'Res. CONTRAN 940/2022, arts. 1º e 2º'),
    (5, 6, '2019', 89, 'No que se refere aos procedimentos para aplicação de penalidades previstos no CTB e nas resoluções do CONTRAN, julgue o item subsecutivo.', 'E', F19,
     'No âmbito das rodovias federais, a PRF aplica as penalidades e arrecada as multas. A destinação da receita das multas está no art. 320 (sinalização, engenharia, policiamento, fiscalização, educação de trânsito etc.), e não há repasse ao DNIT.',
     'CTB, arts. 20, III, e 320'),

    # ---------- PRF 2013
    (5, 6, '2013', 110, '', 'C', F13,
     'A competência da PRF nas rodovias federais decorre de a rodovia ser federal (art. 20). A concessão transfere ao particular atividades administrativas (conservação, operação), não o patrulhamento ostensivo.',
     'CTB, art. 20, II e III'),
    (7, 6, '2013', 111, '', 'E', F13,
     'Obra que perturbe a circulação exige permissão prévia da autoridade de trânsito (art. 95). O descumprimento é punido com multa e mais multa diária, sem prejuízo das cominações cíveis e penais. O CTB não manda a PRF "interditar a obra" nem aplicar "penalidades civis".',
     'CTB, art. 95, caput e §§ 1º a 3º'),
]
