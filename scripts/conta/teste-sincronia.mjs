// Testa a mesclagem e o motor de sincronização com um servidor de mentira (sem rede e sem conta real).
import assert from 'node:assert/strict'

const RAIZ = '../../src/nucleo/'
const { mesclarProgresso, mesclarCartoes, mesclarDocumentos, canonico } = await import(RAIZ + 'mesclar.js')

let falhas = 0
const t = (nome, fn) => {
  try {
    fn()
    console.log('ok   ', nome)
  } catch (e) {
    falhas++
    console.log('FALHA', nome, '\n     ', e.message.split('\n')[0])
  }
}

// ---------- mesclagem
const A = { respostas: { q1: { ok: true, tentativas: 3, acertos: 2, erros: 1, ultima: 100 }, q2: { ok: false, tentativas: 1, acertos: 0, erros: 1, ultima: 50, emRevisao: true, caixa: 0, vence: 60 } }, lidos: { b1: 10 }, dias: { '2026-11-01': 5, '2026-11-02': 2 }, ultimo: { aula: 'a1', bloco: 2, quando: 100 }, simulados: [{ quando: 300, pontos: 5 }], versao: 1 }
const B = { respostas: { q1: { ok: false, tentativas: 1, acertos: 0, erros: 1, ultima: 200, emRevisao: true, caixa: 0, vence: 210 }, q3: { ok: true, tentativas: 1, acertos: 1, erros: 0, ultima: 70 } }, lidos: { b1: 20, b2: 5 }, dias: { '2026-11-01': 3, '2026-11-03': 9 }, ultimo: { aula: 'a3', bloco: 1, quando: 150 }, simulados: [{ quando: 300, pontos: 5 }, { quando: 400, pontos: 7 }], versao: 1 }

t('resposta mais recente vence e contadores ficam com o maior valor', () => {
  const m = mesclarProgresso(A, B)
  assert.equal(m.respostas.q1.ok, false)
  assert.equal(m.respostas.q1.emRevisao, true)
  assert.equal(m.respostas.q1.tentativas, 3)
  assert.equal(m.respostas.q1.acertos, 2)
  assert.equal(m.respostas.q1.erros, 1)
  assert.deepEqual(Object.keys(m.respostas).sort(), ['q1', 'q2', 'q3'])
})
t('lidos, dias, ultimo e simulados', () => {
  const m = mesclarProgresso(A, B)
  assert.deepEqual(m.lidos, { b1: 20, b2: 5 })
  assert.deepEqual(m.dias, { '2026-11-01': 5, '2026-11-02': 2, '2026-11-03': 9 })
  assert.equal(m.ultimo.aula, 'a3')
  assert.deepEqual(m.simulados.map((s) => s.quando), [400, 300])
})
t('simulados: guarda só os 30 mais recentes', () => {
  const muitos = Array.from({ length: 40 }, (_, i) => ({ quando: i + 1 }))
  const m = mesclarProgresso({ simulados: muitos.slice(0, 25) }, { simulados: muitos.slice(15) })
  assert.equal(m.simulados.length, 30)
  assert.equal(m.simulados[0].quando, 40)
})
t('mesclar com vazio/nulo não muda nada (idempotente)', () => {
  const m = mesclarProgresso(A, null)
  assert.equal(canonico(m), canonico(mesclarProgresso(m, null)))
  assert.equal(canonico(mesclarProgresso(A, B)), canonico(mesclarProgresso(mesclarProgresso(A, B), B)))
  assert.equal(canonico(mesclarProgresso(A, B)), canonico(mesclarProgresso(B, A)))
})
t('cartões: o mais recente vence', () => {
  const x = { c1: { caixa: 1, vence: 10, vistas: 1, acertos: 1, ultima: 100 }, c2: { caixa: 2, vence: 5, vistas: 2, acertos: 2, ultima: 50 } }
  const y = { c1: { caixa: 0, vence: 20, vistas: 2, acertos: 1, ultima: 300 }, c3: { caixa: 1, vence: 9, vistas: 1, acertos: 1 } }
  const m = mesclarCartoes(x, y)
  assert.equal(m.c1.caixa, 0)
  assert.equal(m.c1.vistas, 2)
  assert.deepEqual(Object.keys(m).sort(), ['c1', 'c2', 'c3'])
})
t('cartões antigos (sem data) usam o número de vezes vistas', () => {
  const m = mesclarCartoes({ c: { caixa: 1, vistas: 1, acertos: 1 } }, { c: { caixa: 2, vistas: 2, acertos: 2 } })
  assert.equal(m.c.caixa, 2)
})

// ---------- motor, com um servidor de mentira
const mem = new Map()
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => void mem.set(k, String(v)), removeItem: (k) => void mem.delete(k) }
globalThis.window = { dispatchEvent() {}, addEventListener() {} }
globalThis.location = { origin: 'https://exemplo.test' }

const nuvem = { linha: null, pedidos: [] } // "banco" de mentira: a linha da conta
let offline = false
globalThis.fetch = async (url, opts = {}) => {
  if (offline) throw new TypeError('sem rede')
  const u = new URL(url)
  nuvem.pedidos.push(`${opts.method || 'GET'} ${u.pathname}`)
  const resp = (status, corpo) => ({ ok: status < 300, status, text: async () => (corpo === undefined ? '' : JSON.stringify(corpo)) })
  if (u.pathname === '/auth/v1/token' && u.searchParams.get('grant_type') === 'password') {
    const { email, password } = JSON.parse(opts.body)
    if (password !== 'certa123') return resp(400, { error_code: 'invalid_credentials', msg: 'Invalid login credentials' })
    return resp(200, { access_token: 'tok-' + email, refresh_token: 'ref-' + email, expires_in: 3600, user: { id: 'id-' + email, email } })
  }
  if (u.pathname === '/auth/v1/token') return resp(200, { access_token: 'novo', refresh_token: 'ref2', expires_in: 3600, user: { id: 'id-a@x.com', email: 'a@x.com' } })
  if (u.pathname === '/auth/v1/logout') return resp(204)
  if (u.pathname === '/rest/v1/progresso' && (opts.method || 'GET') === 'GET') return resp(200, nuvem.linha ? [{ dados: nuvem.linha, atualizado_em: 'x' }] : [])
  if (u.pathname === '/rest/v1/progresso' && opts.method === 'POST') {
    nuvem.linha = JSON.parse(opts.body)[0].dados
    return resp(201)
  }
  return resp(404, { msg: 'nada aqui' })
}

const Arm = await import(RAIZ + 'armazenamento.js')
const N = await import(RAIZ + 'nuvem.js')
const S = await import(RAIZ + 'sincronia.js')

await (async () => {
  // aparelho 1: estuda sem conta
  Arm.registrarResposta('q1', false)
  Arm.registrarResposta('q2', true)
  Arm.registrarCartao('c1', true)
  try {
    await N.entrar('a@x.com', 'errada')
    falhas++
    console.log('FALHA senha errada deveria dar erro')
  } catch (e) {
    console.log('ok    senha errada: "' + e.message + '"')
  }
  await N.entrar('a@x.com', 'certa123')
  assert.ok(N.temSessao())
  let r = await S.sincronizar()
  assert.equal(r.ok, true)
  assert.ok(nuvem.linha.progresso.respostas.q1 && nuvem.linha.progresso.respostas.q2, 'nuvem recebeu as respostas')
  assert.ok(nuvem.linha.cartoes.c1, 'nuvem recebeu o cartão')
  console.log('ok    1º aparelho envia o progresso para a nuvem')

  // aparelho 2: abre limpo, entra, e recebe tudo
  const guardadaNuvem = JSON.stringify(nuvem.linha)
  mem.clear()
  await N.entrar('a@x.com', 'certa123')
  r = await S.sincronizar()
  assert.equal(r.ok, true)
  assert.equal(r.mudouLocal, true)
  assert.ok(Arm.progresso().respostas.q1 && Arm.progresso().respostas.q2, 'aparelho 2 recebeu as respostas')
  assert.ok(Arm.estadoCartoes().c1)
  console.log('ok    2º aparelho recebe o progresso ao entrar')

  // aparelho 2 estuda mais; aparelho 1 (estado antigo) sincroniza e junta
  Arm.registrarResposta('q3', true)
  await S.sincronizar()
  assert.ok(nuvem.linha.progresso.respostas.q3)
  console.log('ok    novo estudo vai para a nuvem')

  // sem internet: continua estudando; ao voltar, envia
  offline = true
  Arm.registrarResposta('q4', false)
  r = await S.sincronizar()
  assert.equal(r.ok, false)
  assert.equal(r.motivo, 'offline')
  assert.ok(!nuvem.linha.progresso.respostas.q4)
  offline = false
  r = await S.sincronizar()
  assert.equal(r.ok, true)
  assert.ok(nuvem.linha.progresso.respostas.q4)
  console.log('ok    offline: guarda no aparelho e envia quando a internet volta')

  // zerar com a conta ligada: a nuvem também zera e os dados antigos não voltam
  S.iniciarSincronia // (só confere que existe)
  Arm.zerarProgresso()
  localStorage.setItem('pxlt:sync:zerou', String(Date.now())) // o gatilho real faz isso ao ouvir o aviso "zerou"
  r = await S.sincronizar()
  assert.equal(r.ok, true)
  assert.deepEqual(Object.keys(nuvem.linha.progresso.respostas), [])
  assert.deepEqual(nuvem.linha.cartoes, {})
  r = await S.sincronizar()
  assert.deepEqual(Object.keys(Arm.progresso().respostas), [], 'dados antigos não ressuscitam')
  console.log('ok    zerar apaga também na nuvem, sem dados antigos voltando')

  // sair: apaga o local, e o que está na nuvem fica
  Arm.registrarResposta('q9', true)
  await S.sincronizar()
  await N.sair()
  S.apagarDadosLocais()
  assert.ok(!N.temSessao())
  assert.deepEqual(Object.keys(Arm.progresso().respostas), [])
  assert.ok(nuvem.linha.progresso.respostas.q9)
  console.log('ok    sair apaga o aparelho e mantém a nuvem')
})().catch((e) => {
  falhas++
  console.log('FALHA motor:', e.stack.split('\n').slice(0, 4).join('\n'))
})

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTODOS OS TESTES PASSARAM')
process.exit(falhas ? 1 : 0)
