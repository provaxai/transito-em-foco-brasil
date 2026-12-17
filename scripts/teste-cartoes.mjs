// Testa a agenda dos flashcards (src/nucleo/agenda-cartoes.js): quatro respostas, intervalo que cresce, teto, data da prova e formato antigo.
import assert from 'node:assert/strict'
import { faseDaProva, pesoDeFraqueza, escolherFoco, ritmoParaVerTudo, textoDiasParaProva } from '../src/nucleo/reta-final.js'
import { sequenciaAtual, melhorSequencia, ultimosDias, ritmo, normalizarMeta, mensagemDeMeta, diaAntes, META_PADRAO } from '../src/nucleo/metas-cartoes.js'
import { proximo, normalizar, descreverIntervalo, diasAte, inicioDoDia, ehFirme, venceu, intervaloPrevisto, TETO_DIAS } from '../src/nucleo/agenda-cartoes.js'

const DIA = 86400000
const AGORA = new Date(2026, 11, 1, 15, 30).getTime() // 01/12/2026, 15h30 (horário local)
let ok = 0
const t = (nome, fn) => {
  fn()
  ok += 1
  console.log('ok   ', nome)
}
const dias = (c) => Math.round((c.vence - inicioDoDia(AGORA, 0)) / DIA)
/** Responde em sequência, sempre no dia em que o flashcard vence. */
function sequencia(notas, prova = null) {
  let c
  let agora = AGORA
  const saida = []
  for (const n of notas) {
    c = proximo(c, n, { agora, prova })
    saida.push(c.intervalo)
    agora = c.vence + 3600 * 1000 // 1h depois de começar o dia marcado
  }
  return saida
}

t('só "Bom": 1, 3, 7 e depois cresce multiplicando', () => {
  assert.deepEqual(sequencia(['bom', 'bom', 'bom', 'bom', 'bom']), [1, 3, 7, 18, 45])
})
t('o intervalo não passa do teto de 180 dias', () => {
  const s = sequencia(Array(12).fill('bom'))
  assert.equal(Math.max(...s), TETO_DIAS)
  assert.equal(s.at(-1), TETO_DIAS)
})
t('"Errei" volta para amanhã, zera a escada e conta o lapso', () => {
  let c = proximo(undefined, 'bom', { agora: AGORA })
  c = proximo(c, 'bom', { agora: c.vence + 1000 })
  const antes = c.facilidade
  const e = proximo(c, 'errei', { agora: c.vence + 1000 })
  assert.equal(e.intervalo, 1)
  assert.equal(e.caixa, 0)
  assert.equal(e.lapsos, 1)
  assert.ok(e.facilidade < antes)
  assert.equal(e.dominado, false)
})
t('depois de errar, a escada recomeça (1, 3, 7)', () => {
  assert.deepEqual(sequencia(['bom', 'bom', 'bom', 'errei', 'bom', 'bom', 'bom']), [1, 3, 7, 1, 1, 3, 7])
})
t('"Fácil" no começo salta a escada (3, 7, 15) e aumenta a facilidade', () => {
  assert.deepEqual(sequencia(['facil', 'facil', 'facil']), [3, 7, 15])
  const c = proximo(undefined, 'facil', { agora: AGORA })
  assert.ok(c.facilidade > 2.5)
})
t('"Difícil" cresce pouco e baixa a facilidade', () => {
  assert.equal(proximo(undefined, 'dificil', { agora: AGORA }).intervalo, 1)
  const base = { caixa: 4, intervalo: 10, facilidade: 2.5, vence: AGORA - 1000, vistas: 5, acertos: 5, lapsos: 0 }
  const c = proximo(base, 'dificil', { agora: AGORA })
  assert.equal(c.intervalo, 12)
  assert.ok(c.facilidade < 2.5)
})
t('a facilidade nunca fica abaixo de 1,3', () => {
  let c = { caixa: 3, intervalo: 7, facilidade: 1.4, vence: 0, vistas: 4, acertos: 3, lapsos: 0 }
  for (let i = 0; i < 6; i++) c = proximo(c, 'errei', { agora: AGORA })
  assert.ok(c.facilidade >= 1.3)
})
t('acertar antes do dia marcado não adianta o calendário (mas conta como visto e acerto)', () => {
  const c1 = proximo(undefined, 'bom', { agora: AGORA })
  const c2 = proximo(c1, 'facil', { agora: AGORA + 1000 }) // ainda não venceu
  assert.equal(c2.vence, c1.vence)
  assert.equal(c2.intervalo, c1.intervalo)
  assert.equal(c2.vistas, 2)
  assert.equal(c2.acertos, 2)
})
t('com a prova em 20 dias, nenhum flashcard fica agendado para depois de 2 dias antes da prova', () => {
  const prova = '2026-12-21'
  assert.equal(diasAte(prova, AGORA), 20)
  const base = { caixa: 5, intervalo: 45, facilidade: 2.5, vence: AGORA - 1000, vistas: 9, acertos: 9, lapsos: 0 }
  const c = proximo(base, 'bom', { agora: AGORA, prova })
  assert.equal(c.intervalo, 18)
  assert.ok(dias(c) <= 18)
})
t('na reta final (prova em 2 dias ou menos) tudo volta amanhã', () => {
  const base = { caixa: 5, intervalo: 45, facilidade: 2.5, vence: AGORA - 1000, vistas: 9, acertos: 9, lapsos: 0 }
  assert.equal(proximo(base, 'bom', { agora: AGORA, prova: '2026-12-03' }).intervalo, 1)
  assert.equal(proximo(base, 'facil', { agora: AGORA, prova: '2026-12-02' }).intervalo, 1)
})
t('prova passada ou data inválida não limita', () => {
  const base = { caixa: 5, intervalo: 45, facilidade: 2.5, vence: AGORA - 1000, vistas: 9, acertos: 9, lapsos: 0 }
  assert.equal(proximo(base, 'bom', { agora: AGORA, prova: '2026-01-01' }).intervalo, 113)
  assert.equal(proximo(base, 'bom', { agora: AGORA, prova: 'lixo' }).intervalo, 113)
  assert.equal(diasAte(null, AGORA), null)
})
t('formato antigo: caixa 3 vira intervalo de 7 dias e segue a escada nova', () => {
  const antigo = { caixa: 3, vence: AGORA - 1000, vistas: 4, acertos: 4, ultima: AGORA - 8 * DIA }
  assert.equal(normalizar(antigo, AGORA).intervalo, 7)
  assert.equal(proximo(antigo, 'bom', { agora: AGORA }).intervalo, 18)
})
t('formato antigo "dominado" (sem vencimento) volta daqui a cerca de 30 dias, em vez de sumir', () => {
  const dominado = { caixa: 5, vence: null, dominado: true, vistas: 6, acertos: 6, ultima: AGORA - 2 * DIA }
  const n = normalizar(dominado, AGORA)
  assert.equal(n.intervalo, 30)
  assert.ok(n.vence > AGORA)
  assert.ok(ehFirme(n, AGORA))
  assert.equal(venceu(n, AGORA), false)
})
t('flashcard nunca visto não conta como "venceu": é novo', () => {
  assert.equal(venceu(undefined, AGORA), false)
  assert.equal(venceu(normalizar({}, AGORA), AGORA), false)
})
t('firme = intervalo de 21 dias ou mais', () => {
  const s = sequencia(['bom', 'bom', 'bom', 'bom'])
  assert.equal(s[3], 18)
  const c = proximo({ caixa: 4, intervalo: 18, facilidade: 2.5, vence: AGORA - 1, vistas: 5, acertos: 5, lapsos: 0 }, 'bom', { agora: AGORA })
  assert.equal(c.dominado, true)
  assert.equal(ehFirme(c, AGORA), true)
})
t('previsão para os botões bate com o resultado', () => {
  const c = proximo(undefined, 'bom', { agora: AGORA })
  const quando = c.vence + 1000
  for (const n of ['errei', 'dificil', 'bom', 'facil']) {
    assert.equal(intervaloPrevisto(c, n, { agora: quando }), proximo(c, n, { agora: quando }).intervalo)
  }
})
t('não altera o objeto recebido', () => {
  const c = { caixa: 1, intervalo: 1, facilidade: 2.5, vence: AGORA - 1, vistas: 1, acertos: 1, lapsos: 0 }
  const copia = JSON.stringify(c)
  proximo(c, 'bom', { agora: AGORA })
  assert.equal(JSON.stringify(c), copia)
})
t('texto dos botões', () => {
  assert.equal(descreverIntervalo(1), 'amanhã')
  assert.equal(descreverIntervalo(3), '3 dias')
  assert.equal(descreverIntervalo(14), '2 semanas')
  assert.equal(descreverIntervalo(21), '3 semanas')
  assert.equal(descreverIntervalo(30), '1 mês')
  assert.equal(descreverIntervalo(90), '3 meses')
})

// ---- meta diária, sequência e estatísticas (src/nucleo/metas-cartoes.js)
const HOJE = '2026-12-02'
t('meta: valores fora do intervalo ou inválidos viram o padrão ou o limite', () => {
  assert.equal(normalizarMeta(undefined), META_PADRAO)
  assert.equal(normalizarMeta('abc'), META_PADRAO)
  assert.equal(normalizarMeta(1), 5)
  assert.equal(normalizarMeta(999), 200)
  assert.equal(normalizarMeta(30.4), 30)
})
t('dia anterior atravessa mês e ano', () => {
  assert.equal(diaAntes('2026-03-01'), '2026-02-28')
  assert.equal(diaAntes('2027-01-01'), '2026-12-31')
  assert.equal(diaAntes('2026-12-02', 3), '2026-11-29')
})
t('sequência: conta os dias seguidos até hoje', () => {
  assert.equal(sequenciaAtual({ '2026-12-02': 4, '2026-12-01': 1, '2026-11-30': 9 }, HOJE), 3)
})
t('sequência: se ainda não estudou hoje, segue de ontem', () => {
  assert.equal(sequenciaAtual({ '2026-12-01': 2, '2026-11-30': 2 }, HOJE), 2)
})
t('sequência: pular um dia inteiro zera', () => {
  assert.equal(sequenciaAtual({ '2026-11-30': 5 }, HOJE), 0)
  assert.equal(sequenciaAtual({}, HOJE), 0)
  assert.equal(sequenciaAtual(undefined, HOJE), 0)
})
t('sequência: dia com zero não conta', () => {
  assert.equal(sequenciaAtual({ '2026-12-02': 3, '2026-12-01': 0, '2026-11-30': 8 }, HOJE), 1)
})
t('melhor sequência: pega a maior de todas', () => {
  const d = { '2026-10-01': 1, '2026-10-02': 1, '2026-10-03': 1, '2026-10-05': 1, '2026-12-01': 2, '2026-12-02': 2 }
  assert.equal(melhorSequencia(d), 3)
  assert.equal(melhorSequencia({}), 0)
  assert.equal(melhorSequencia({ lixo: 4, '2026-12-02': 1 }), 1)
})
t('últimos 7 dias: do mais antigo ao de hoje, com zero nos dias sem estudo', () => {
  const u = ultimosDias({ '2026-12-02': 12, '2026-11-30': 7 }, HOJE, 7)
  assert.equal(u.length, 7)
  assert.equal(u[0].dia, '2026-11-26')
  assert.equal(u[6].dia, HOJE)
  assert.deepEqual(u.map((x) => x.n), [0, 0, 0, 0, 7, 0, 12])
})
t('ritmo: junta hoje, meta, sequência, semana e dias estudados', () => {
  const r = ritmo({ '2026-12-02': 25, '2026-12-01': 5, '2026-10-10': 1 }, 20, HOJE)
  assert.equal(r.hoje, 25)
  assert.equal(r.meta, 20)
  assert.equal(r.sequencia, 2)
  assert.equal(r.melhor, 2)
  assert.equal(r.naSemana, 30)
  assert.equal(r.diasEstudados, 3)
})
t('mensagem de meta: batida e quanto falta', () => {
  assert.match(mensagemDeMeta({ hoje: 22, meta: 20, sequencia: 3 }), /Meta de hoje batida: 22 de 20\. Sequência: 3 dias seguidos\./)
  assert.match(mensagemDeMeta({ hoje: 8, meta: 20, sequencia: 1 }), /8 de 20 \(faltam 12\)\. Sequência: 1 dia\./)
  assert.doesNotMatch(mensagemDeMeta({ hoje: 5, meta: 20, sequencia: 0 }), /Sequência/)
})

// ---- reta final (src/nucleo/reta-final.js)
t('reta final: fase pela distância da prova', () => {
  assert.equal(faseDaProva(null), 'sem')
  assert.equal(faseDaProva(undefined), 'sem')
  assert.equal(faseDaProva(-1), 'passou')
  assert.equal(faseDaProva(0), 'ultima')
  assert.equal(faseDaProva(7), 'ultima')
  assert.equal(faseDaProva(8), 'reta')
  assert.equal(faseDaProva(30), 'reta')
  assert.equal(faseDaProva(31), 'longe')
})
t('reta final: peso de fraqueza (novo=0, firme sem erro=0, errado e difícil pesam mais)', () => {
  const firme = normalizar({ vistas: 5, acertos: 5, intervalo: 40, vence: AGORA + 10 * DIA, facilidade: 2.8, lapsos: 0 }, AGORA)
  const curto = normalizar({ vistas: 1, acertos: 1, intervalo: 1, vence: AGORA + DIA, facilidade: 2.5, lapsos: 0 }, AGORA)
  const errado = normalizar({ vistas: 4, acertos: 2, intervalo: 1, vence: AGORA - 1, facilidade: 1.7, lapsos: 2 }, AGORA)
  assert.equal(pesoDeFraqueza(undefined, false, AGORA), 0)
  assert.equal(pesoDeFraqueza(firme, false, AGORA), 0)
  assert.equal(pesoDeFraqueza(curto, false, AGORA), 2)
  assert.ok(pesoDeFraqueza(errado, false, AGORA) > pesoDeFraqueza(curto, false, AGORA))
  assert.ok(pesoDeFraqueza(firme, true, AGORA) >= 5)
  assert.ok(pesoDeFraqueza(undefined, true, AGORA) >= 5)
})
t('reta final: escolhe os mais fracos primeiro, sem os que não precisam, respeitando o limite', () => {
  const cartoes = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id }))
  const estados = {
    a: normalizar({ vistas: 5, intervalo: 40, vence: AGORA + 10 * DIA, facilidade: 2.8, lapsos: 0 }, AGORA),
    b: normalizar({ vistas: 3, intervalo: 1, vence: AGORA + DIA, facilidade: 2.5, lapsos: 0 }, AGORA),
    c: normalizar({ vistas: 6, intervalo: 1, vence: AGORA - 1, facilidade: 1.5, lapsos: 3 }, AGORA),
  }
  const todos = escolherFoco(cartoes, estados, new Set(['d']), { limite: 10, agora: AGORA }).map((x) => x.id)
  assert.deepEqual(todos, ['c', 'd', 'b']) // a é firme e e é novo: ficam de fora
  assert.deepEqual(escolherFoco(cartoes, estados, new Set(['d']), { limite: 1, agora: AGORA }).map((x) => x.id), ['c'])
})
t('reta final: ritmo para ver todos os novos até 2 dias antes da prova', () => {
  assert.equal(ritmoParaVerTudo(100, 12), 10)
  assert.equal(ritmoParaVerTudo(101, 12), 11)
  assert.equal(ritmoParaVerTudo(40, 2), 40)
  assert.equal(ritmoParaVerTudo(0, 10), null)
  assert.equal(ritmoParaVerTudo(50, null), null)
})
t('reta final: texto dos dias que faltam', () => {
  assert.equal(textoDiasParaProva(0), 'a prova é hoje')
  assert.equal(textoDiasParaProva(1), 'a prova é amanhã')
  assert.equal(textoDiasParaProva(12), 'faltam 12 dias para a prova')
})

console.log(`\nTODOS OS TESTES PASSARAM (${ok})`)
