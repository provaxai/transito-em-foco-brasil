// Cloudflare Workers (com arquivos estáticos): este arquivo só roda para alguns tipos de endereço (ver "run_worker_first" em wrangler.jsonc).
// Todo o resto (app, página de vendas, imagens, aulas grátis) é entregue direto pela Cloudflare, sem passar por aqui.
//  /api/conteudo     -> entrega a aula paga só para quem tem assinatura ativa (regra em api/_conteudo-web.js)
//  /api/podcast      -> entrega o episódio pago do podcast só para quem tem assinatura ativa (mesma regra)
//  /conteudo-pago/*  -> a pasta onde ficam as aulas e os episódios pagos: ninguém abre direto, sempre 404
//  /prf/, /vendas, /ig -> vão para a página de vendas em www.provaxai.com.br/transito/
import { criarHandlerWeb } from '../api/_conteudo-web.js'

const handler = criarHandlerWeb()
const naoEncontrado = () =>
  new Response(JSON.stringify({ erro: 'não encontrado' }), { status: 404, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } })

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (url.pathname.startsWith('/conteudo-pago')) return naoEncontrado()
    if (url.pathname === '/api/conteudo' || url.pathname === '/api/podcast') return handler(request, (caminho) => env.ASSETS.fetch(new URL(caminho, request.url)))
    // A página de vendas passou para www.provaxai.com.br/transito/ (14/12/2026). Os endereços antigos levam para lá, mantendo a origem do link.
    if (['/prf', '/prf/', '/vendas', '/vendas/'].includes(url.pathname)) return Response.redirect(`https://www.provaxai.com.br/transito/${url.search}`, 302)
    if (url.pathname === '/ig' || url.pathname === '/ig/') return Response.redirect('https://www.provaxai.com.br/transito/?utm_source=instagram&utm_medium=bio&utm_campaign=link-na-bio', 302)
    return env.ASSETS.fetch(request)
  },
}
