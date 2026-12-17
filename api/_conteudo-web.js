// Entrega o conteúdo pago só para quem tem assinatura ativa, versão de produção (Cloudflare Workers, que usam Request/Response).
// É a mesma regra de api/_conteudo.js (versão do servidor local). A diferença é só de onde sai o arquivo pago: aqui ele fica na pasta
// /conteudo-pago/ do próprio site, que NÃO pode ser aberta direto (worker/index.js recusa) e só é lida por esta função.
// Dois tipos de pedido, com a mesma conferência de assinatura:
//   /api/conteudo?m=<matéria>&a=aula-NN.json     -> aulas, busca e cartões completos (JSON)
//   /api/podcast?m=<matéria>&a=aula-NN[a-z].mp3  -> episódio do podcast da aula (áudio)
// Como funciona: o app manda a sessão do aluno (Authorization: Bearer ...); perguntamos ao Supabase, COM essa sessão, se há assinatura
// ativa (função acesso_ativo, que só olha a conta de quem pergunta). Se sim, entrega o arquivo; se não, recusa.
// Nenhum segredo é usado: só a chave pública do Supabase e a sessão do próprio aluno.
const SUPABASE_URL = 'https://lcojdyrlvsmyehtqrpqp.supabase.co'
const CHAVE_PUBLICA = 'sb_publishable_wm5Y8eFatqwfssYKtiLuBw_xzQtRCz0'
const GRATIS = ['aula-01'] // mesmo valor de src/nucleo/config.js: essas aulas são públicas e não passam por aqui
const TIPOS = {
  '/api/conteudo': { arquivo: /^(aula-\d{2,3}|busca|flashcards)\.json$/, pasta: '/conteudo-pago', aula: (a) => a.replace(/\.json$/, ''), mime: 'json', tipoResposta: 'application/json; charset=utf-8' },
  '/api/podcast': { arquivo: /^aula-\d{2,3}[a-z]?\.mp3$/, pasta: '/conteudo-pago/podcast', aula: (a) => a.replace(/[a-z]?\.mp3$/, ''), mime: 'audio', tipoResposta: 'audio/mpeg' },
}
const PASTA_OK = /^[a-z0-9-]+$/
const LEMBRA_MS = 60 * 1000 // não pergunta ao Supabase de novo para a mesma sessão durante 1 minuto

const lembrados = new Map()

const CABECALHOS = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "frame-ancestors 'none'" }

function responder(status, corpo) {
  return new Response(typeof corpo === 'string' ? corpo : JSON.stringify(corpo), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...CABECALHOS },
  })
}

/** `lerPago(caminho)` devolve a Response do arquivo guardado em /conteudo-pago/ (na Cloudflare: env.ASSETS.fetch). */
export function criarHandlerWeb({ buscar = (...a) => fetch(...a), agora = () => Date.now() } = {}) {
  async function temAssinatura(token) {
    const l = lembrados.get(token)
    if (l && l.ate > agora()) return l.ok
    const resp = await buscar(`${SUPABASE_URL}/rest/v1/rpc/acesso_ativo`, {
      method: 'POST',
      headers: { apikey: CHAVE_PUBLICA, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: '{}',
    })
    if (resp.status === 401 || resp.status === 403) return null // sessão inválida ou vencida
    if (!resp.ok) throw new Error(`Supabase respondeu ${resp.status}`)
    const dados = await resp.json()
    const ok = dados?.ativo === true
    lembrados.set(token, { ok, ate: agora() + LEMBRA_MS })
    if (lembrados.size > 500) for (const [k, v] of lembrados) if (v.ate < agora()) lembrados.delete(k)
    return ok
  }

  return async function handler(request, lerPago) {
    if (request.method !== 'GET') return responder(405, { erro: 'método não permitido' })
    const url = new URL(request.url)
    const tipo = TIPOS[url.pathname] || TIPOS['/api/conteudo'] // rota desconhecida cai na regra mais rígida (JSON)
    const pasta = url.searchParams.get('m') || ''
    const arquivo = url.searchParams.get('a') || ''
    if (!PASTA_OK.test(pasta) || !tipo.arquivo.test(arquivo)) return responder(400, { erro: 'pedido inválido' })
    if (GRATIS.includes(tipo.aula(arquivo))) return responder(400, { erro: 'esta aula é pública' })

    const token = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim()
    if (!token) return responder(401, { erro: 'entre na sua conta' })
    // token que nem tem o formato de uma sessão (três partes): recusa sem gastar uma consulta ao Supabase
    if (!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token) || token.length > 4096) return responder(401, { erro: 'sessão inválida' })

    let liberado
    try {
      liberado = await temAssinatura(token)
    } catch {
      return responder(503, { erro: 'não consegui confirmar a assinatura agora' })
    }
    if (liberado === null) return responder(401, { erro: 'sessão vencida' })
    if (!liberado) return responder(403, { erro: 'sem assinatura ativa' })

    let arq
    try {
      arq = await lerPago(`${tipo.pasta}/${pasta}/${arquivo}`)
    } catch {
      return responder(404, { erro: 'arquivo não encontrado' })
    }
    // a Cloudflare devolve a página inicial quando o arquivo não existe: só vale se for do tipo certo (JSON ou áudio) de verdade
    if (!arq || !arq.ok || !String(arq.headers.get('content-type') || '').includes(tipo.mime)) return responder(404, { erro: 'arquivo não encontrado' })
    if (tipo.mime === 'json') return responder(200, await arq.text())
    // áudio: entrega os bytes como estão (não carrega o arquivo inteiro na memória do Worker)
    return new Response(arq.body, { status: 200, headers: { 'Content-Type': tipo.tipoResposta, ...CABECALHOS } })
  }
}
