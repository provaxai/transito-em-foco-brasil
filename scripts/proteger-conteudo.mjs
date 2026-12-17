// Roda depois do vite build. Com a cobrança ligada (VITE_COBRANCA=1), tira da pasta que vai ao ar (dist/conteudo) tudo o que é pago
// e deixa só a amostra: as aulas pagas, a busca completa e os cartões completos saem; entram busca-gratis.json e flashcards-gratis.json.
// O mesmo vale para o podcast: dist/podcast/<matéria>/aula-NN.mp3 de aula paga sai do site (só o episódio das aulas grátis fica público).
// O conteúdo pago continua no repositório (public/conteudo e public/podcast) e é entregue pelo Worker (worker/index.js, regra em api/_conteudo-web.js) só a quem assina.
// Na Cloudflare (WORKERS_CI=1, CF_PAGES=1, ou PROTEGER_DESTINO=cloudflare), não há acesso ao repositório em tempo de execução:
// os arquivos pagos são MOVIDOS para dist/conteudo-pago/ (e dist/conteudo-pago/podcast/), pasta que ninguém abre direto (o Worker recusa) e que só ele lê,
// depois de conferir a assinatura.
// Com a cobrança desligada, não faz nada. Uso: node scripts/proteger-conteudo.mjs
import { readFileSync, writeFileSync, readdirSync, rmSync, renameSync, mkdirSync, existsSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { GRATIS, QTD_CARTOES_GRATIS, buscaGratis, cartoesGratis } from './amostra.mjs'

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.join(raiz, 'dist', 'conteudo')
const distPodcast = path.join(raiz, 'dist', 'podcast')
const destinoCloudflare = process.env.WORKERS_CI === '1' || process.env.CF_PAGES === '1' || process.env.PROTEGER_DESTINO === 'cloudflare'
const guarda = path.join(raiz, 'dist', 'conteudo-pago')
const guardaPodcast = path.join(guarda, 'podcast')

if (process.env.VITE_COBRANCA !== '1') {
  // Trava de segurança: na Cloudflare, build sem VITE_COBRANCA=1 publicaria todas as aulas pagas de graça, sem aviso.
  // Se for de propósito (cobrança desligada), crie a variável COBRANCA_DESLIGADA_DE_PROPOSITO=1 no build.
  if (destinoCloudflare && process.env.COBRANCA_DESLIGADA_DE_PROPOSITO !== '1') {
    console.error('ERRO: build na Cloudflare sem VITE_COBRANCA=1. Todo o conteúdo pago ficaria aberto.\nCrie VITE_COBRANCA=1 nas variáveis do build (ou COBRANCA_DESLIGADA_DE_PROPOSITO=1 se for intencional).')
    process.exit(1)
  }
  console.log('Cobrança desligada (VITE_COBRANCA diferente de 1): conteúdo fica aberto, nada a proteger.')
  process.exit(0)
}
if (!existsSync(dist)) {
  console.error('dist/conteudo não existe: rode o vite build antes.')
  process.exit(1)
}

let removidos = 0
for (const pasta of readdirSync(dist)) {
  const dir = path.join(dist, pasta)
  if (!statSync(dir).isDirectory() || !existsSync(path.join(dir, 'materia.json'))) continue

  writeFileSync(path.join(dir, 'busca-gratis.json'), JSON.stringify(buscaGratis(JSON.parse(readFileSync(path.join(dir, 'busca.json'), 'utf8')))))
  writeFileSync(path.join(dir, 'flashcards-gratis.json'), JSON.stringify(cartoesGratis(JSON.parse(readFileSync(path.join(dir, 'flashcards.json'), 'utf8')))))

  for (const arq of readdirSync(dir)) {
    const aula = arq.match(/^(aula-\d+)\.json$/)
    const pago = (aula && !GRATIS.includes(aula[1])) || arq === 'busca.json' || arq === 'flashcards.json'
    if (pago) {
      if (destinoCloudflare) {
        mkdirSync(path.join(guarda, pasta), { recursive: true })
        renameSync(path.join(dir, arq), path.join(guarda, pasta, arq))
      } else rmSync(path.join(dir, arq))
      removidos++
    }
  }
}

// podcast: episódio de aula paga sai do site e vai para a pasta que só o Worker lê
const aulaDoEpisodio = (arq) => arq.match(/^(aula-\d+)[a-z]?\.mp3$/)?.[1]
let episodiosPagos = 0
if (existsSync(distPodcast)) {
  for (const pasta of readdirSync(distPodcast)) {
    const dir = path.join(distPodcast, pasta)
    if (!statSync(dir).isDirectory()) continue
    for (const arq of readdirSync(dir)) {
      const aula = aulaDoEpisodio(arq)
      if (!aula || GRATIS.includes(aula)) continue
      if (destinoCloudflare) {
        mkdirSync(path.join(guardaPodcast, pasta), { recursive: true })
        renameSync(path.join(dir, arq), path.join(guardaPodcast, pasta, arq))
      } else rmSync(path.join(dir, arq))
      episodiosPagos++
    }
  }
}

// conferência final: nada pago pode ter sobrado em dist
const sobras = []
for (const pasta of readdirSync(dist)) {
  const dir = path.join(dist, pasta)
  if (!statSync(dir).isDirectory()) continue
  for (const arq of readdirSync(dir)) {
    if ((/^aula-\d+\.json$/.test(arq) && !GRATIS.includes(arq.replace('.json', ''))) || arq === 'busca.json' || arq === 'flashcards.json') sobras.push(`${pasta}/${arq}`)
  }
}
if (existsSync(distPodcast)) {
  for (const pasta of readdirSync(distPodcast)) {
    const dir = path.join(distPodcast, pasta)
    if (!statSync(dir).isDirectory()) continue
    for (const arq of readdirSync(dir)) {
      const aula = aulaDoEpisodio(arq)
      if (aula && !GRATIS.includes(aula)) sobras.push(`podcast/${pasta}/${arq}`)
    }
  }
}
if (sobras.length) {
  console.error('ERRO: sobrou conteúdo pago no site:', sobras.join(', '))
  process.exit(1)
}
if (destinoCloudflare && !existsSync(guarda)) {
  console.error('ERRO: dist/conteudo-pago não foi criado.')
  process.exit(1)
}
console.log(
  `Conteúdo protegido${destinoCloudflare ? ' (Cloudflare: pagos em dist/conteudo-pago, só pela função)' : ''}: ${removidos} arquivos pagos tirados do site, mais ${episodiosPagos} episódios do podcast; ficaram só a amostra (${GRATIS.join(', ')}), a busca e ${QTD_CARTOES_GRATIS} flashcards de números de amostra (mais os de resumo da Aula 1).`,
)
