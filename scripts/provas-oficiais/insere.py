import json, glob, os, re, sys, unicodedata
sys.path.insert(0, r'C:\tmp\provas')
from novas import QUESTOES

P = r'C:\Users\fmtol\Desktop\ProvaX\1-site-app\public\conteudo\legislacao-transito'
PROVAS = {'2021': '2021-prova.txt', '2019': '2019-prova.txt', '2013': '2013-prova.txt'}
SO_DEPOIS = {  # itens cuja linha no PDF traz texto de outro item grudado: corta depois do trecho
    ('2019', 78): '4,4 metros.',
}
ENUNCIADO_COMPLETO = {
    ('2019', 87): ('No que se refere aos procedimentos para aplicação de penalidades previstos no CTB e nas resoluções do CONTRAN, julgue o item subsecutivo. '
                   'Situação hipotética: Em operação de fiscalização em uma rodovia federal, a equipe da PRF verificou que o condutor de um quadriciclo não fazia '
                   'uso do capacete. O policial que abordou o condutor o liberou, considerando que o uso de capacete pelo condutor desse tipo de veículo se '
                   'restringe à condução em vias urbanas pavimentadas. Assertiva: Nessa situação, foram adequadas as condutas do policial e do condutor.'),
}
textos = {}
for k, f in PROVAS.items():
    t = open(os.path.join(r'C:\tmp\provas\n', f), encoding='utf8', errors='replace').read()
    textos[k] = t


def item(prova, n):
    if (prova, n) in ENUNCIADO_COMPLETO:
        return ENUNCIADO_COMPLETO[(prova, n)]
    m = re.search(r'(?m)^%d ([^\n]+)$' % n, textos[prova])
    assert m, ('item não achado', prova, n)
    s = m.group(1).strip()
    corte = SO_DEPOIS.get((prova, n))
    if corte:
        s = s[: s.index(corte) + len(corte)]
    return re.sub(r'\s+', ' ', s)


def ler(a):
    for f in glob.glob(os.path.join(P, 'aula-*.json')):
        d = json.load(open(f, encoding='utf8'))
        if d['numero'] == a:
            return f, d
    raise SystemExit('aula %s não achada' % a)


aplicar = '--aplicar' in sys.argv
por_aula = {}
for q in QUESTOES:
    por_aula.setdefault(q[0], []).append(q)

total = 0
for a, lista in sorted(por_aula.items()):
    f, d = ler(a)
    ids = [x['id'] for b in d['blocos'] for x in b['questoes']]
    pref = re.match(r'(a\d+)-', ids[0]).group(1)
    ps = [int(re.search(r'-p(\d+)$', i).group(1)) for i in ids if re.search(r'-p(\d+)$', i)]
    prox = (max(ps) if ps else 0) + 1
    novos_por_bloco = {}
    for (aula, bloco, prova, num, prefixo, gab, fonte, coment, disp) in lista:
        enun = item(prova, num)
        if (prova, num) not in ENUNCIADO_COMPLETO and prefixo:
            enun = prefixo + ' ' + enun
        qid = '%s-p%02d' % (pref, prox)
        prox += 1
        assert qid not in ids, qid
        q = {
            'id': qid,
            'tipo': 'ce',
            'fonte': {'origem': 'prova', 'texto': fonte, 'conferido': True},
            'enunciado': enun,
            'gabarito': gab,
            'comentario': coment,
            'dispositivo': disp,
        }
        novos_por_bloco.setdefault(bloco, []).append(q)
        total += 1
        print('%-8s A%s.%s %s %s %s' % (qid, aula, bloco, prova, num, gab))
    for bloco, qs in novos_por_bloco.items():
        d['blocos'][bloco - 1]['questoes'][0:0] = qs
    if aplicar:
        open(f, 'w', encoding='utf8', newline='').write(json.dumps(d, ensure_ascii=False, indent=2))
print('total', total, 'APLICADO' if aplicar else '(simulação)')
