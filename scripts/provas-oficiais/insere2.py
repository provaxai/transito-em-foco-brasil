# Questões de múltipla escolha de provas antigas da PRF (Funrio 2009 e Cespe 2008), conferidas com a lei atual.
import json, glob, os, re, sys

P = r'C:\Users\fmtol\Desktop\ProvaX\1-site-app\public\conteudo\legislacao-transito'
t = open(r'C:\tmp\provas\n\2009-prova_funrio.txt', encoding='utf8', errors='replace').read()
t = re.sub(r'pcimarkpci \S+\n', '', t)
t = re.sub(r'www\.pciconcursos\.com\.br\n', '', t)

GAB_FUNRIO = 'DBCEDABBECEACCEDACEDXDDBDACBEBCACXDCBABCDBAEDECXDBDBDBCDCACABEDEEDACEAEBAEBEABBE'  # caderno 1, questões 1 a 80


def questao_funrio(n):
    m = re.search(r'Questão %d\n(.*?)(?=\nQuestão %d\n|\n\n\n\nPágina)' % (n, n + 1), t, flags=re.S)
    assert m, n
    corpo = re.sub(r'\s+', ' ', m.group(1)).strip()
    # separa enunciado e alternativas A) ... E)
    pos = []
    ini = 0
    for letra in 'ABCDE':
        k = corpo.find(letra + ') ', ini)
        assert k >= 0, (n, letra)
        pos.append(k)
        ini = k + 3
    enun = corpo[:pos[0]].strip()
    ops = []
    for i, k in enumerate(pos):
        fim = pos[i + 1] if i + 1 < 5 else len(corpo)
        ops.append(corpo[k + 3:fim].strip())
    return enun, ops


FUNRIO = [
    (1, 2, 41, 'D',
     'O art. 1º, § 1º, define trânsito exatamente assim. As outras alternativas erram: o dever de assegurar o trânsito seguro é do Sistema Nacional de Trânsito, e não "Estadual" (art. 1º, § 2º); a responsabilidade dos órgãos é objetiva e dispensa prova de culpa (§ 3º); a prioridade à defesa da vida inclui a preservação da saúde e do meio ambiente (§ 5º); e o Código vale também para veículos estrangeiros (art. 3º).',
     'CTB, art. 1º, §§ 1º, 2º, 3º e 5º, e art. 3º'),
    (5, 1, 42, 'B',
     'A pergunta é "quem NÃO compõe" o SNT. A Polícia Federal não está na lista do art. 7º. A alternativa B é a única que a inclui; todos os demais órgãos citados nas outras alternativas (órgãos executivos de trânsito e rodoviários, PRF, Polícias Militares, JARI, CONTRAN e CETRAN/CONTRANDIFE) compõem o Sistema.',
     'CTB, art. 7º'),
    (5, 2, 43, 'A',
     'Cabe ao CONTRAN estabelecer as normas regulamentares do Código e as diretrizes da Política Nacional de Trânsito e coordenar os órgãos do Sistema. As demais alternativas atribuem competências a quem não as tem: julgar recursos não é do órgão máximo executivo da União, e "supervisionar e coordenar os órgãos delegados" é dele (art. 19), e não da PRF (art. 20).',
     'CTB, art. 12, I e II; arts. 19 e 20'),
    (6, 1, 44, 'E',
     'O ciclista desmontado, empurrando a bicicleta, equipara-se ao pedestre em direitos e deveres. As outras alternativas misturam as regras: sem passeio nas áreas urbanas, o pedestre usa os bordos da pista, em fila única (§ 2º); nas vias rurais, sem acostamento, vai em sentido contrário ao dos veículos (§ 3º); nos trechos urbanos de vias rurais, os pedestres não devem usar o acostamento (§ 5º); e é onde HÁ obstrução da calçada que o órgão deve sinalizar e proteger o pedestre (§ 6º).',
     'CTB, art. 68, §§ 1º a 3º, 5º e 6º'),
    (7, 6, 45, 'D',
     'Nenhum projeto de edificação que possa virar polo atrativo de trânsito é aprovado sem anuência prévia do órgão com circunscrição sobre a via e sem área de estacionamento e indicação das vias de acesso. As outras erram: ondulações e sonorizadores são proibidos como redutores de velocidade, salvo casos especiais definidos pelo órgão competente nos padrões do CONTRAN (art. 94); obra ou evento exige permissão prévia, e quem sinaliza é o responsável por ele (art. 95, caput e § 1º); e o aviso de 48 horas à comunidade vale "salvo em casos de emergência" (art. 95, § 2º).',
     'CTB, arts. 93 a 95'),
    (15, 3, 47, 'C',
     'No homicídio culposo na direção de veículo, a pena aumenta de 1/3 à metade se o agente não tem PPD ou CNH, pratica o crime em faixa de pedestres ou na calçada, deixa de prestar socorro ou, no exercício da profissão, conduz veículo de transporte de passageiros (art. 302, § 1º). As outras erram: quem presta pronto e integral socorro não é preso em flagrante nem paga fiança (art. 301); racha só é crime quando NÃO autorizado (art. 308); e a multa reparatória não pode passar do prejuízo demonstrado (art. 297, § 1º).',
     'CTB, arts. 297, 301, 302, § 1º, e 308'),
    (2, 4, 49, 'D',
     'A livre circulação do veículo de emergência só vale quando ele está em serviço de urgência, com o alarme sonoro e a luz vermelha intermitente acionados. Na volta à base, sem urgência e sem os dispositivos, a ambulância é veículo comum: trafegar pelo acostamento infringe as normas de circulação (art. 193).',
     'CTB, arts. 29, VII, e 193'),
    (14, 4, 51, 'D',
     'No auto de infração, são obrigatórios a tipificação, o local, a data e a hora, os caracteres da placa e a identificação do agente ou do equipamento autuador. O prontuário do condutor e a assinatura do infrator constam apenas "sempre que possível".',
     'CTB, art. 280'),
    (9, 3, 52, 'B',
     'Novo CRV é obrigatório na transferência de propriedade, na mudança de município de domicílio ou residência, na alteração de característica do veículo e na mudança de categoria. Na transferência, o proprietário tem 30 dias para as providências; nos demais casos, as providências são imediatas (art. 123, § 1º). Por isso a alteração de característica é o caso de expedição imediata.',
     'CTB, art. 123, III e § 1º'),
    (14, 4, 53, 'D',
     'O STJ entende que, no processo administrativo para imposição de multa de trânsito, são necessárias as duas notificações: a da autuação (que abre a defesa prévia) e a da aplicação da penalidade (que abre o recurso). Sem a notificação da autuação, o apelo de Marcos Vinicius deveria ser acolhido.',
     'Súmula 312 do STJ; CTB, arts. 281 e 282'),
    (15, 3, 54, 'B',
     'Deixar de prestar socorro, quando possível sem risco pessoal, é causa de aumento de 1/3 à metade da pena do homicídio culposo na direção de veículo. A vítima ser ciclista, e não pedestre, é irrelevante para essa causa de aumento.',
     'CTB, art. 302, § 1º, III'),
]

PRF2008 = [
    (38, 1, 'PRF 2008 · Cespe/Cebraspe',
     'Um veículo parado no leito da via pode atrapalhar o fluxo de veículos, além de possibilitar a ocorrência de acidentes. Por esse e outros motivos, o CTB prescreve as providências a serem tomadas para a imediata sinalização de advertência, como estabelecida pelo CONTRAN. Acerca dessas providências, assinale a opção correta.',
     ['A imobilização de veículo no leito viário, em situação de emergência, deverá ser sinalizada imediatamente, podendo o veículo, bem sinalizado, permanecer na via por, no máximo, uma hora.',
      'Na condição citada, o condutor deverá acionar de imediato as luzes de advertência (pisca-alerta) e colocar o triângulo de sinalização, ou equipamento similar, preso junto ao pára-choque traseiro do veículo.',
      'Na situação considerada, o equipamento de sinalização de emergência deverá ser instalado perpendicularmente ao eixo da via, e em condição de boa visibilidade.',
      'Na ausência do triângulo de segurança, a resolução referida indica a utilização de galhos vegetais para sinalização do veículo imobilizado no leito da via, já que ambos os dispositivos cumprem formalmente o mesmo objetivo.',
      'Ônibus ou caminhões imobilizados temporariamente no leito viário devem usar pelo menos dois triângulos para sinalização dos veículos.'],
     'C',
     'A Res. 36/1998 manda acionar o pisca-alerta e colocar o triângulo (ou equipamento similar) a pelo menos 30 metros da parte traseira do veículo, instalado perpendicularmente ao eixo da via e em condição de boa visibilidade. Não há limite de uma hora, o triângulo não vai preso ao para-choque, galhos não substituem o triângulo e não há regra de dois triângulos para ônibus e caminhões.',
     'Res. CONTRAN 36/1998, arts. 1º e parágrafo único; CTB, art. 46'),
    (5, 6, 'PRF 2008 · Cespe/Cebraspe',
     'As competências da PRF, no âmbito das rodovias e estradas federais, não incluem',
     ['realizar o patrulhamento ostensivo, mediante a execução de operações relacionadas com a segurança pública, com o objetivo de preservar a ordem, a incolumidade das pessoas, o patrimônio da União e o de terceiros.',
      'aplicar e arrecadar as multas impostas por infrações de trânsito, as medidas administrativas decorrentes e os valores provenientes de estada e remoção de veículos, objetos, animais e escolta de veículos de cargas superdimensionadas ou perigosas.',
      'realizar o patrulhamento ostensivo das ferrovias federais que margeiam as rodovias federais.',
      'integrar-se a outros órgãos e entidades do SNT para fins de arrecadação e compensação de multas impostas na área de sua competência, com vistas à unificação do licenciamento, à simplificação e à celeridade das transferências de veículos e de prontuários de condutores de uma para outra unidade da Federação.',
      'coletar dados estatísticos e elaborar estudos sobre acidentes de trânsito e suas causas, adotando ou indicando medidas operacionais preventivas e encaminhando-os ao órgão rodoviário federal.'],
     'C',
     'O art. 20 limita a atuação da PRF às rodovias e estradas federais. Patrulhar ferrovias não está entre as competências da PRF. As alternativas A (inciso II), B (III), D (X) e E (VII) reproduzem competências do art. 20.',
     'CTB, art. 20, II, III, VII e X'),
]

aplicar = '--aplicar' in sys.argv


def carregar(numero):
    for f in glob.glob(os.path.join(P, 'aula-*.json')):
        d = json.load(open(f, encoding='utf8'))
        if d['numero'] == numero:
            return f, d
    raise SystemExit('aula não achada %s' % numero)


novos = []  # (aula, bloco, fonte, enunciado, opcoes, gab, coment, disp)
for aula, bloco, n, gab, coment, disp in FUNRIO:
    assert GAB_FUNRIO[n - 1] == gab, ('gabarito não confere', n, GAB_FUNRIO[n - 1], gab)
    enun, ops = questao_funrio(n)
    novos.append((aula, bloco, 'PRF 2009 · Funrio', enun, ops, gab, coment, disp))
for aula, bloco, fonte, enun, ops, gab, coment, disp in PRF2008:
    novos.append((aula, bloco, fonte, enun, ops, gab, coment, disp))

por_aula = {}
for x in novos:
    por_aula.setdefault(x[0], []).append(x)

total = 0
for aula, lista in sorted(por_aula.items()):
    f, d = carregar(aula)
    ids = [q['id'] for b in d['blocos'] for q in b['questoes']]
    pref = re.match(r'(a\d+)-', ids[0]).group(1)
    ps = [int(re.search(r'-p(\d+)$', i).group(1)) for i in ids if re.search(r'-p(\d+)$', i)]
    prox = (max(ps) if ps else 0) + 1
    por_bloco = {}
    for (_, bloco, fonte, enun, ops, gab, coment, disp) in lista:
        assert len(ops) == 5 and gab in 'ABCDE'
        qid = '%s-p%02d' % (pref, prox)
        prox += 1
        assert qid not in ids
        q = {'id': qid, 'tipo': 'me', 'fonte': {'origem': 'prova', 'texto': fonte, 'conferido': True},
             'enunciado': enun, 'opcoes': ops, 'gabarito': gab, 'comentario': coment, 'dispositivo': disp}
        por_bloco.setdefault(bloco, []).append(q)
        total += 1
        print(qid, 'A%s.%s' % (aula, bloco), fonte, gab, '|', enun[:70])
    for bloco, qs in por_bloco.items():
        d['blocos'][bloco - 1]['questoes'][0:0] = qs
    if aplicar:
        open(f, 'w', encoding='utf8', newline='').write(json.dumps(d, ensure_ascii=False, indent=2))
print('total', total, 'APLICADO' if aplicar else '(simulação)')
