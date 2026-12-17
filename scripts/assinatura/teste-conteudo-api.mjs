// Testa a função que entrega o conteúdo pago, com um Supabase de mentira: node scripts/assinatura/teste-conteudo-api.mjs
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { criarHandler } from '../../api/_conteudo.js'

let falhas = 0
const t = async (nome, fn) => {
  try {
    await fn()
    console.log('ok   ', nome)
  } catch (e) {
    falhas++
    console.log('FALHA', nome, '\n     ', e.message.split('\n')[0])
  }
}

const raiz = await mkdtemp(path.join(os.tmpdir(), 'pxlt-api-'))
await mkdir(path.join(raiz, 'public', 'conteudo', 'materia-x'), { recursive: true })
await writeFile(path.join(raiz, 'public', 'conteudo', 'materia-x', 'aula-02.json'), JSON.stringify({ id: 'aula-02', segredo: 'texto pago' }))
await writeFile(path.join(raiz, 'segredo.txt'), 'fora da pasta de conteúdo')

let tempo = 1_000_000
let chamadas = 0
const tokens = { 'tok-assinante': { status: 200, corpo: { ativo: true } }, 'tok-livre': { status: 200, corpo: { ativo: false } }, 'tok-vencido': { status: 401, corpo: {} }, 'tok-erro': { status: 500, corpo: {} } }
const buscar = async (url, opts) => {
  chamadas++
  assert.match(url, /\/rest\/v1\/rpc\/acesso_ativo$/)
  const token = opts.headers.Authorization.replace('Bearer ', '')
  const r = tokens[token] || { status: 401, corpo: {} }
  return { status: r.status, ok: r.status < 300, json: async () => r.corpo }
}
const handler = criarHandler({ buscar, raiz, agora: () => tempo })

const chamar = async (query, token, metodo = 'GET') => {
  const res = { cabecalhos: {}, setHeader(k, v) { this.cabecalhos[k] = v }, end(c) { this.corpo = c } }
  await handler({ method: metodo, url: '/api/conteudo?' + query, headers: token ? { authorization: 'Bearer ' + token } : {} }, res)
  return res
}

await t('assinante recebe a aula paga', async () => {
  const r = await chamar('m=materia-x&a=aula-02.json', 'tok-assinante')
  assert.equal(r.statusCode, 200)
  assert.equal(JSON.parse(r.corpo).segredo, 'texto pago')
  assert.equal(r.cabecalhos['Cache-Control'], 'private, no-store')
})
await t('sem sessão: 401', async () => assert.equal((await chamar('m=materia-x&a=aula-02.json', '')).statusCode, 401))
await t('sessão vencida: 401', async () => assert.equal((await chamar('m=materia-x&a=aula-02.json', 'tok-vencido')).statusCode, 401))
await t('sem assinatura: 403 e o texto pago não vaza', async () => {
  const r = await chamar('m=materia-x&a=aula-02.json', 'tok-livre')
  assert.equal(r.statusCode, 403)
  assert.ok(!String(r.corpo).includes('texto pago'))
})
await t('erro do Supabase: 503 (não libera por engano)', async () => assert.equal((await chamar('m=materia-x&a=aula-02.json', 'tok-erro')).statusCode, 503))
await t('aula grátis não passa por aqui', async () => assert.equal((await chamar('m=materia-x&a=aula-01.json', 'tok-assinante')).statusCode, 400))
await t('nome de arquivo fora da lista: 400', async () => {
  for (const a of ['materia.json', 'indice.json', '../segredo.txt', '..%2Fsegredo.txt', 'aula-02.json%00', 'aula-2.json', 'aula-02.json/../../x', 'package.json'])
    assert.equal((await chamar('m=materia-x&a=' + a, 'tok-assinante')).statusCode, 400, a)
})
await t('pasta fora do padrão: 400 (sem subir de pasta)', async () => {
  for (const m of ['..', '../..', 'materia-x/..', 'MATERIA', 'a b', ''])
    assert.equal((await chamar('m=' + encodeURIComponent(m) + '&a=aula-02.json', 'tok-assinante')).statusCode, 400, m)
})
await t('arquivo que não existe: 404', async () => assert.equal((await chamar('m=materia-x&a=aula-77.json', 'tok-assinante')).statusCode, 404))
await t('só aceita GET', async () => assert.equal((await chamar('m=materia-x&a=aula-02.json', 'tok-assinante', 'POST')).statusCode, 405))
await t('lembra a resposta por 1 minuto e depois pergunta de novo', async () => {
  chamadas = 0
  await chamar('m=materia-x&a=aula-02.json', 'tok-assinante')
  await chamar('m=materia-x&a=aula-02.json', 'tok-assinante')
  assert.equal(chamadas, 0) // já estava lembrado dos testes acima
  tempo += 61_000
  await chamar('m=materia-x&a=aula-02.json', 'tok-assinante')
  assert.equal(chamadas, 1)
})

await rm(raiz, { recursive: true, force: true })
console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTODOS OS TESTES PASSARAM')
process.exit(falhas ? 1 : 0)
