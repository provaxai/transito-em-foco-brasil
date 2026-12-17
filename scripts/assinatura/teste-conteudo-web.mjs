// Testa a função que entrega o conteúdo pago na Cloudflare (api/_conteudo-web.js), com um Supabase de mentira:
// node scripts/assinatura/teste-conteudo-web.mjs
import assert from 'node:assert/strict'
import { criarHandlerWeb } from '../../api/_conteudo-web.js'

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

// arquivos "guardados" em /conteudo-pago/; qualquer outro caminho devolve a página inicial (como a Cloudflare faz quando falta o arquivo)
const guardados = { '/conteudo-pago/materia-x/aula-02.json': JSON.stringify({ id: 'aula-02', segredo: 'texto pago' }) }
const lerPago = async (caminho) => {
  if (guardados[caminho]) return new Response(guardados[caminho], { status: 200, headers: { 'Content-Type': 'application/json' } })
  return new Response('<!doctype html><title>app</title>', { status: 200, headers: { 'Content-Type': 'text/html' } })
}

let tempo = 1_000_000
let chamadas = 0
const tokens = { 'tok.assinante.abc': { status: 200, corpo: { ativo: true } }, 'tok.livre.abc': { status: 200, corpo: { ativo: false } }, 'tok.vencido.abc': { status: 401, corpo: {} }, 'tok.erro.abc': { status: 500, corpo: {} } }
const buscar = async (url, opts) => {
  chamadas++
  assert.match(url, /\/rest\/v1\/rpc\/acesso_ativo$/)
  const token = opts.headers.Authorization.replace('Bearer ', '')
  const r = tokens[token] || { status: 401, corpo: {} }
  return { status: r.status, ok: r.status < 300, json: async () => r.corpo }
}
const handler = criarHandlerWeb({ buscar, agora: () => tempo })

const chamar = async (query, token, metodo = 'GET') => {
  const req = new Request('https://app.exemplo.com/api/conteudo?' + query, { method: metodo, headers: token ? { authorization: 'Bearer ' + token } : {} })
  const r = await handler(req, lerPago)
  return { status: r.status, corpo: await r.text(), cache: r.headers.get('cache-control') }
}

await t('assinante recebe a aula paga', async () => {
  const r = await chamar('m=materia-x&a=aula-02.json', 'tok.assinante.abc')
  assert.equal(r.status, 200)
  assert.equal(JSON.parse(r.corpo).segredo, 'texto pago')
  assert.equal(r.cache, 'private, no-store')
})
await t('token que não parece uma sessão: 401 sem consultar o Supabase', async () => {
  chamadas = 0
  for (const tk of ['lixo', 'a.b', 'a b.c.d', 'x'.repeat(5000) + '.b.c']) assert.equal((await chamar('m=materia-x&a=aula-02.json', tk)).status, 401, tk.slice(0, 10))
  assert.equal(chamadas, 0)
})
await t('sem sessão: 401', async () => assert.equal((await chamar('m=materia-x&a=aula-02.json', '')).status, 401))
await t('sessão vencida: 401', async () => assert.equal((await chamar('m=materia-x&a=aula-02.json', 'tok.vencido.abc')).status, 401))
await t('sem assinatura: 403 e o texto pago não vaza', async () => {
  const r = await chamar('m=materia-x&a=aula-02.json', 'tok.livre.abc')
  assert.equal(r.status, 403)
  assert.ok(!r.corpo.includes('texto pago'))
})
await t('erro do Supabase: 503 (não libera por engano)', async () => assert.equal((await chamar('m=materia-x&a=aula-02.json', 'tok.erro.abc')).status, 503))
await t('aula grátis não passa por aqui', async () => assert.equal((await chamar('m=materia-x&a=aula-01.json', 'tok.assinante.abc')).status, 400))
await t('nome de arquivo fora da lista: 400', async () => {
  for (const a of ['materia.json', 'indice.json', '../segredo.txt', '..%2Fsegredo.txt', 'aula-02.json%00', 'aula-2.json', 'aula-02.json/../../x', 'package.json'])
    assert.equal((await chamar('m=materia-x&a=' + a, 'tok.assinante.abc')).status, 400, a)
})
await t('pasta fora do padrão: 400 (sem subir de pasta)', async () => {
  for (const m of ['..', '../..', 'materia-x/..', 'MATERIA', 'a b', ''])
    assert.equal((await chamar('m=' + encodeURIComponent(m) + '&a=aula-02.json', 'tok.assinante.abc')).status, 400, m)
})
await t('arquivo que não existe: 404 (e não entrega a página inicial como se fosse a aula)', async () => {
  const r = await chamar('m=materia-x&a=aula-77.json', 'tok.assinante.abc')
  assert.equal(r.status, 404)
  assert.ok(!r.corpo.includes('<!doctype'))
})
await t('falha ao ler o arquivo: 404', async () => {
  const h = criarHandlerWeb({ buscar, agora: () => tempo })
  const r = await h(new Request('https://app.exemplo.com/api/conteudo?m=materia-x&a=aula-02.json', { headers: { authorization: 'Bearer tok.assinante.abc' } }), async () => { throw new Error('x') })
  assert.equal(r.status, 404)
})
await t('só aceita GET', async () => assert.equal((await chamar('m=materia-x&a=aula-02.json', 'tok.assinante.abc', 'POST')).status, 405))
await t('lembra a resposta por 1 minuto e depois pergunta de novo', async () => {
  chamadas = 0
  await chamar('m=materia-x&a=aula-02.json', 'tok.assinante.abc')
  await chamar('m=materia-x&a=aula-02.json', 'tok.assinante.abc')
  assert.equal(chamadas, 0) // já estava lembrado dos testes acima
  tempo += 61_000
  await chamar('m=materia-x&a=aula-02.json', 'tok.assinante.abc')
  assert.equal(chamadas, 1)
})

// ---- podcast: mesmo guarda, outro tipo de arquivo (áudio em /conteudo-pago/podcast/)
const bytesAudio = Uint8Array.from([0x49, 0x44, 0x33, 4, 0, 0, 0, 0, 0, 0xff, 0xfb, 0x90, 0x64, 1, 2, 3, 4, 5]) // "ID3" + quadro MP3 de mentira
guardados['/conteudo-pago/podcast/materia-x/aula-02.mp3'] = bytesAudio
guardados['/conteudo-pago/podcast/materia-x/aula-12b.mp3'] = bytesAudio
const lerPagoComAudio = async (caminho) => {
  const v = guardados[caminho]
  if (v instanceof Uint8Array) return new Response(v, { status: 200, headers: { 'Content-Type': 'audio/mpeg' } })
  return lerPago(caminho)
}
const chamarPod = async (query, token, metodo = 'GET') => {
  const req = new Request('https://app.exemplo.com/api/podcast?' + query, { method: metodo, headers: token ? { authorization: 'Bearer ' + token } : {} })
  const r = await handler(req, lerPagoComAudio)
  return { status: r.status, bytes: new Uint8Array(await r.arrayBuffer()), tipo: r.headers.get('content-type'), cache: r.headers.get('cache-control') }
}
await t('podcast: assinante recebe o episódio pago, como áudio e sem guardar em cache', async () => {
  const r = await chamarPod('m=materia-x&a=aula-02.mp3', 'tok.assinante.abc')
  assert.equal(r.status, 200)
  assert.equal(r.tipo, 'audio/mpeg')
  assert.equal(r.cache, 'private, no-store')
  assert.deepEqual([...r.bytes], [...bytesAudio])
})
await t('podcast: aula grande com partes (aula-12b.mp3) funciona', async () => assert.equal((await chamarPod('m=materia-x&a=aula-12b.mp3', 'tok.assinante.abc')).status, 200))
await t('podcast: sem sessão 401, vencida 401, sem assinatura 403 (e nenhum byte do áudio vaza)', async () => {
  assert.equal((await chamarPod('m=materia-x&a=aula-02.mp3', '')).status, 401)
  assert.equal((await chamarPod('m=materia-x&a=aula-02.mp3', 'tok.vencido.abc')).status, 401)
  const r = await chamarPod('m=materia-x&a=aula-02.mp3', 'tok.livre.abc')
  assert.equal(r.status, 403)
  assert.ok(!r.bytes.includes(0xff))
})
await t('podcast: erro do Supabase dá 503 (não libera por engano)', async () => assert.equal((await chamarPod('m=materia-x&a=aula-02.mp3', 'tok.erro.abc')).status, 503))
await t('podcast: o episódio da aula grátis não passa por aqui (é público)', async () => assert.equal((await chamarPod('m=materia-x&a=aula-01.mp3', 'tok.assinante.abc')).status, 400))
await t('podcast: nome de arquivo fora do padrão: 400 (nada de JSON, subir de pasta ou outro formato)', async () => {
  for (const a of ['aula-02.json', 'aula-02.wav', '../aula-02.mp3', '..%2Faula-02.mp3', 'aula-2.mp3', 'aula-02.mp3%00', 'aula-02ab.mp3', 'aula-02.MP3', 'busca.mp3', 'package.json'])
    assert.equal((await chamarPod('m=materia-x&a=' + a, 'tok.assinante.abc')).status, 400, a)
})
await t('podcast: o nome de áudio não vale para o endereço das aulas (e o de aulas não vale para o áudio)', async () => {
  assert.equal((await chamar('m=materia-x&a=aula-02.mp3', 'tok.assinante.abc')).status, 400)
  assert.equal((await chamarPod('m=materia-x&a=busca.json', 'tok.assinante.abc')).status, 400)
})
await t('podcast: pasta fora do padrão: 400', async () => {
  for (const m of ['..', '../..', 'MATERIA', 'a b', '']) assert.equal((await chamarPod('m=' + encodeURIComponent(m) + '&a=aula-02.mp3', 'tok.assinante.abc')).status, 400, m)
})
await t('podcast: episódio que não existe dá 404 (não entrega a página inicial como se fosse áudio)', async () => {
  const r = await chamarPod('m=materia-x&a=aula-77.mp3', 'tok.assinante.abc')
  assert.equal(r.status, 404)
  assert.ok(!new TextDecoder().decode(r.bytes).includes('<!doctype'))
})
await t('podcast: só aceita GET', async () => assert.equal((await chamarPod('m=materia-x&a=aula-02.mp3', 'tok.assinante.abc', 'POST')).status, 405))

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTODOS OS TESTES PASSARAM')
process.exit(falhas ? 1 : 0)
