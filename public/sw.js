// Service worker do Prova X · Legislação de Trânsito.
// - Casca do app (HTML, JS, CSS, ícones): cache primeiro, atualizando em segundo plano.
// - Conteúdo (/conteudo/*.json): rede primeiro, para o aluno receber aulas novas; se estiver
//   sem internet, usa a última cópia guardada.
// Mude VERSAO ao alterar este arquivo.

const VERSAO = 'pxlt-v132'
const CASCA = `${VERSAO}-casca`
const CONTEUDO = `${VERSAO}-conteudo`
const INICIAIS = ['/', '/manifest.webmanifest', '/favicon-v2.ico', '/icons/icone-192-v2.png', '/icons/icone-512-v2.png', '/icons/emblema.png', '/icons/marca-x.png']

self.addEventListener('install', (evento) => {
  evento.waitUntil(caches.open(CASCA).then((c) => c.addAll(INICIAIS)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((chaves) => Promise.all(chaves.filter((k) => !k.startsWith(VERSAO) && k !== 'pxlt-pago').map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

// A página pede para guardar a lista de arquivos de conteúdo (uso offline).
self.addEventListener('message', (evento) => {
  if (evento.data?.tipo !== 'guardar') return
  // Só baixa o que ainda não está guardado (as aulas já guardadas são atualizadas quando o aluno as abre
  // com internet). Arquivos pequenos de controle (materia, indice, radar) sempre são renovados.
  const ehAula = (u) => /\/aula-\d+\.json$/.test(u)
  const guardar = (nome, urls) =>
    caches.open(nome).then((c) =>
      Promise.all(
        urls.map(async (u) => {
          try {
            if (ehAula(u) && (await c.match(u))) return null // aula já guardada: não baixa de novo
            const r = await fetch(u)
            return r.ok ? c.put(u, r) : null
          } catch {
            return null
          }
        }),
      ),
    )
  evento.waitUntil(Promise.all([guardar(CONTEUDO, evento.data.urls || []), guardar(CASCA, evento.data.casca || [])]))
})

self.addEventListener('fetch', (evento) => {
  const req = evento.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== location.origin) return
  if (url.pathname.startsWith('/api/')) return // conteúdo pago: vai direto ao servidor (a cópia para uso offline é guardada pelo próprio app)
  if (url.pathname.startsWith('/podcast/')) return // áudio grátis: o navegador pede em pedaços (Range) e toca direto, sem passar pelo cache do app
  if (url.pathname.startsWith('/prf') || url.pathname.startsWith('/vendas')) return // página de vendas: sempre da rede, nunca no lugar da tela inicial do app

  if (url.pathname.startsWith('/conteudo/')) {
    evento.respondWith(redePrimeiro(req))
    return
  }
  if (req.mode === 'navigate') {
    evento.respondWith(
      fetch(req)
        .then((r) => {
          // só guarda a tela inicial quando veio certa (nunca uma página de erro ou de outro endereço)
          if (r.ok && url.pathname === '/') {
            const copia = r.clone()
            caches.open(CASCA).then((c) => c.put('/', copia))
          }
          return r
        })
        .catch(() => caches.match('/', { ignoreVary: true })),
    )
    return
  }
  evento.respondWith(cachePrimeiro(req))
})

async function redePrimeiro(req) {
  const cache = await caches.open(CONTEUDO)
  try {
    const resp = await fetch(req)
    if (resp.ok) cache.put(req, resp.clone())
    return resp
  } catch {
    const guardado = await cache.match(req, { ignoreVary: true })
    if (guardado) return guardado
    return new Response(JSON.stringify({ erro: 'sem conexão e sem cópia guardada' }), { status: 503, headers: { 'Content-Type': 'application/json' } })
  }
}

async function cachePrimeiro(req) {
  const cache = await caches.open(CASCA)
  const guardado = await cache.match(req, { ignoreVary: true })
  const buscar = fetch(req)
    .then((resp) => {
      if (resp.ok) cache.put(req, resp.clone())
      return resp
    })
    .catch(() => null)
  return guardado || (await buscar) || new Response('', { status: 504 })
}
