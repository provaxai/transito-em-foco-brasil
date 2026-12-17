import { defineConfig } from 'vite'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { criarHandler } from './api/_conteudo.js'
import { buscaGratis, cartoesGratis } from './scripts/amostra.mjs'

// Em desenvolvimento não existe o Worker da Cloudflare: este plugin atende /api/conteudo com a versão local da mesma regra (api/_conteudo.js).
const apiLocal = () => ({
  name: 'api-conteudo-local',
  configureServer(servidor) {
    const atender = criarHandler()
    const atenderPodcast = criarHandler({ tipo: 'podcast' })
    servidor.middlewares.use('/api/conteudo', (req, res) => atender(req, res))
    servidor.middlewares.use('/api/podcast', (req, res) => atenderPodcast(req, res))
    // no build, as amostras da busca e dos cartões são gravadas em arquivos; em desenvolvimento são montadas na hora
    servidor.middlewares.use('/conteudo', async (req, res, proximo) => {
      const m = (req.url || '').match(/^\/([a-z0-9-]+)\/(busca|flashcards)-gratis\.json/)
      if (!m) return proximo()
      try {
        const dados = JSON.parse(await readFile(path.resolve('public', 'conteudo', m[1], `${m[2] === 'busca' ? 'busca' : 'flashcards'}.json`), 'utf8'))
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.end(JSON.stringify(m[2] === 'busca' ? buscaGratis(dados) : cartoesGratis(dados)))
      } catch {
        proximo()
      }
    })
  },
})

export default defineConfig({
  plugins: [apiLocal()],
  build: { target: 'es2020', sourcemap: false },
})
