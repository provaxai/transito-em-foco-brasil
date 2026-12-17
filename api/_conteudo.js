// Entrega o conteúdo pago (aulas, busca e cartões completos) só para quem tem assinatura ativa.
// Versão para o servidor de desenvolvimento local (vite.config.js) e para os testes. Em produção, quem entrega é o Worker da Cloudflare (api/_conteudo-web.js).
// Como funciona: o app manda a sessão do aluno (Authorization: Bearer ...); aqui perguntamos ao Supabase, COM essa sessão, se há
// assinatura ativa (função acesso_ativo, que só olha a conta de quem pergunta). Se sim, entrega o arquivo; se não, recusa.
// Nenhum segredo é usado: só a chave pública do Supabase e a sessão do próprio aluno.
import { readFile } from 'node:fs/promises'
import path from 'node:path'

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://lcojdyrlvsmyehtqrpqp.supabase.co'
const CHAVE_PUBLICA = process.env.SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_wm5Y8eFatqwfssYKtiLuBw_xzQtRCz0'
const GRATIS = ['aula-01'] // mesmo valor de src/nucleo/config.js: essas aulas são públicas e não passam por aqui
const TIPOS = {
  conteudo: { arquivo: /^(aula-\d{2,3}|busca|flashcards)\.json$/, pasta: ['public', 'conteudo'], aula: (a) => a.replace(/\.json$/, ''), binario: false },
  podcast: { arquivo: /^aula-\d{2,3}[a-z]?\.mp3$/, pasta: ['public', 'podcast'], aula: (a) => a.replace(/[a-z]?\.mp3$/, ''), binario: true },
}
const PASTA_OK = /^[a-z0-9-]+$/
const LEMBRA_MS = 60 * 1000 // não pergunta ao Supabase de novo para a mesma sessão durante 1 minuto

const lembrados = new Map()

function responder(res, status, corpo, extra = {}) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'private, no-store')
  for (const [k, v] of Object.entries(extra)) res.setHeader(k, v)
  res.end(typeof corpo === 'string' ? corpo : JSON.stringify(corpo))
}

/** tipo: 'conteudo' (aulas, busca e cartões em JSON) ou 'podcast' (episódios em MP3). */
export function criarHandler({ tipo = 'conteudo', buscar = (...a) => fetch(...a), raiz = process.cwd(), agora = () => Date.now() } = {}) {
  const regra = TIPOS[tipo]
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

  return async function handler(req, res) {
    if (req.method !== 'GET') return responder(res, 405, { erro: 'método não permitido' })
    const url = new URL(req.url, 'http://localhost')
    const pasta = url.searchParams.get('m') || ''
    const arquivo = url.searchParams.get('a') || ''
    if (!PASTA_OK.test(pasta) || !regra.arquivo.test(arquivo)) return responder(res, 400, { erro: 'pedido inválido' })
    if (GRATIS.includes(regra.aula(arquivo))) return responder(res, 400, { erro: 'esta aula é pública' })

    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim()
    if (!token) return responder(res, 401, { erro: 'entre na sua conta' })

    let liberado
    try {
      liberado = await temAssinatura(token)
    } catch {
      return responder(res, 503, { erro: 'não consegui confirmar a assinatura agora' })
    }
    if (liberado === null) return responder(res, 401, { erro: 'sessão vencida' })
    if (!liberado) return responder(res, 403, { erro: 'sem assinatura ativa' })

    const base = path.resolve(raiz, ...regra.pasta, pasta)
    const alvo = path.resolve(base, arquivo)
    if (!alvo.startsWith(base + path.sep)) return responder(res, 400, { erro: 'pedido inválido' })
    try {
      if (!regra.binario) return responder(res, 200, await readFile(alvo, 'utf8'))
      const bytes = await readFile(alvo)
      res.statusCode = 200
      res.setHeader('Content-Type', 'audio/mpeg')
      res.setHeader('Cache-Control', 'private, no-store')
      res.setHeader('Content-Length', String(bytes.length))
      return res.end(bytes)
    } catch {
      return responder(res, 404, { erro: 'arquivo não encontrado' })
    }
  }
}
