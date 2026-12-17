// Revisão de erros: os intervalos crescem até 120 dias e nunca passam da véspera da prova.
import assert from 'node:assert/strict'

// Relógio e fuso fixos: o resultado não depende do dia, da hora nem do computador em que o teste roda.
process.env.TZ = 'America/Sao_Paulo'
const HORARIOS = ['00:30', '12:00', '23:30']

const guarda = {}
globalThis.localStorage = {
  getItem: (k) => guarda[k] ?? null,
  setItem: (k, v) => {
    guarda[k] = String(v)
  },
  removeItem: (k) => {
    delete guarda[k]
  },
}
globalThis.window = globalThis
const RealDate = Date
let deslocamento = 0
let agoraBase = 0
globalThis.Date = class extends RealDate {
  constructor(...a) {
    if (a.length) super(...a)
    else super(agoraBase + deslocamento)
  }
  static now() {
    return agoraBase + deslocamento
  }
}

const arm = await import('../src/nucleo/armazenamento.js')
const { registrarResposta, INTERVALOS_DIAS, salvarPlano, progresso } = arm
const DIA = 86400000
const limpar = () => {
  for (const k of Object.keys(guarda)) delete guarda[k]
  deslocamento = 0
}
let falhas = 0
const testes = []
const t = (nome, fn) => testes.push([nome, fn])
// O app marca a volta para o começo do dia: o teste conta dias de calendário, para não depender da hora em que roda.
const diasDeHojeAte = (ts) => Math.round((new Date(ts).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / DIA)
const diasAteVencer = (id) => diasDeHojeAte(progresso().respostas[id].vence)
const chegarNoDia = (id) => {
  deslocamento += progresso().respostas[id].vence - Date.now() + 3600000
}

/** Erra uma vez e acerta no dia marcado até a questão ser dominada; devolve os intervalos (em dias). */
function percorrer(id = 'q1') {
  registrarResposta(id, false)
  const passos = []
  for (let i = 0; i < 12; i++) {
    if (progresso().respostas[id].dominada) break
    chegarNoDia(id)
    const novo = registrarResposta(id, true)
    if (novo.dominada) break
    passos.push(diasDeHojeAte(novo.vence))
  }
  return { passos, final: progresso().respostas[id] }
}

t('os intervalos são 1, 3, 7, 15, 30, 60 e 120', () => {
  assert.deepEqual(INTERVALOS_DIAS, [1, 3, 7, 15, 30, 60, 120])
})
t('sem prova: 1, 3, 7, 15, 30, 60, 120 e depois dominada (8º acerto)', () => {
  limpar()
  const { passos, final } = percorrer()
  assert.deepEqual(passos, [1, 3, 7, 15, 30, 60, 120])
  assert.equal(final.dominada, true)
})
t('o primeiro acerto leva 1 dia depois do erro', () => {
  limpar()
  registrarResposta('q2', false)
  assert.equal(diasAteVencer('q2'), 0)
  deslocamento += 3600000
  registrarResposta('q2', true)
  assert.equal(diasAteVencer('q2'), 1)
})
t('errar no meio do caminho recomeça da caixa 0', () => {
  limpar()
  registrarResposta('q3', false)
  for (let i = 0; i < 4; i++) {
    chegarNoDia('q3')
    registrarResposta('q3', true)
  }
  assert.equal(progresso().respostas.q3.caixa, 4)
  chegarNoDia('q3')
  registrarResposta('q3', false)
  const r = progresso().respostas.q3
  assert.equal(r.caixa, 0)
  assert.equal(r.emRevisao, true)
  assert.ok(!r.dominada)
})
t('acertar antes do dia marcado não adianta o calendário', () => {
  limpar()
  registrarResposta('q4', false)
  deslocamento += 3600000
  registrarResposta('q4', true)
  const antes = progresso().respostas.q4.vence
  registrarResposta('q4', true)
  assert.equal(progresso().respostas.q4.vence, antes)
  assert.equal(progresso().respostas.q4.caixa, 1)
})
t('com prova daqui a 20 dias, nenhuma volta passa de 2 dias antes dela', () => {
  limpar()
  const d = new Date(Date.now() + 20 * DIA)
  const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  salvarPlano({ prova: iso, diasSemana: 5 })
  const limite = new RealDate(`${iso}T00:00:00`).getTime() - 2 * DIA
  registrarResposta('q5', false)
  for (let i = 0; i < 6; i++) {
    if (progresso().respostas.q5.dominada) break
    chegarNoDia('q5')
    const n = registrarResposta('q5', true)
    if (n.dominada) break
    const amanha = new Date().setHours(0, 0, 0, 0) + DIA
    assert.ok(n.vence <= Math.max(limite, amanha), `vence depois do limite: ${new RealDate(n.vence).toISOString()}`)
  }
})
t('prova já passada: intervalos normais', () => {
  limpar()
  salvarPlano({ prova: '2020-01-01', diasSemana: 5 })
  const { passos } = percorrer('q6')
  assert.deepEqual(passos, [1, 3, 7, 15, 30, 60, 120])
})
t('questão que estava na caixa 4 (regra antiga) segue para 30 dias', () => {
  limpar()
  guarda['pxlt:progresso:v1'] = JSON.stringify({
    respostas: { q7: { tentativas: 5, acertos: 4, erros: 1, ok: true, ultima: Date.now(), emRevisao: true, caixa: 4, vence: Date.now() - 1000 } },
    lidos: {},
    dias: {},
  })
  registrarResposta('q7', true)
  assert.equal(progresso().respostas.q7.caixa, 5)
  assert.equal(diasAteVencer('q7'), 30)
})
t('questão já dominada continua dominada', () => {
  limpar()
  guarda['pxlt:progresso:v1'] = JSON.stringify({
    respostas: { q8: { tentativas: 6, acertos: 6, erros: 0, ok: true, ultima: Date.now(), emRevisao: false, caixa: 5, vence: null, dominada: true } },
    lidos: {},
    dias: {},
  })
  registrarResposta('q8', true)
  assert.equal(progresso().respostas.q8.dominada, true)
})
for (const horario of HORARIOS) {
  agoraBase = new RealDate(`2026-01-15T${horario}:00-03:00`).getTime()
  deslocamento = 0
  assert.equal(new Date().getHours(), Number(horario.slice(0, 2)), 'o fuso de São Paulo não foi aplicado')
  console.log(`\n— relógio fixo em ${horario} (São Paulo)`)
  for (const [nome, fn] of testes) {
    try {
      fn()
      console.log('ok    ', nome)
    } catch (e) {
      falhas++
      console.log('FALHOU:', nome, e.message)
    }
  }
}
if (falhas) {
  console.log(`\n${falhas} falha(s)`)
  process.exit(1)
}
console.log('\nTODOS OS TESTES DE REVISÃO PASSARAM')
