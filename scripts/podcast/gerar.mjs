// Gera um episódio de podcast (conversa de 2 vozes) a partir de um roteiro JSON, com a ElevenLabs, e junta tudo num MP3.
//
//   node scripts/podcast/gerar.mjs podcast/roteiros/aula-01.json                 -> podcast/saida/aula-01.mp3
//   node scripts/podcast/gerar.mjs podcast/roteiros/aula-01.json --estimar       -> só conta caracteres/créditos, não gasta nada
//
// Roteiro: { "titulo": "...", "modelo": "eleven_v4", "vozes": { "ana": "<voice_id>", "pedro": "<voice_id>" },
//            "falas": [ { "voz": "ana", "texto": "..." }, ... ] }
// O texto das falas já vai escrito como se fala ("artigo primeiro", "sessenta quilômetros por hora").
// Cada fala fica em podcast/cache/ (por voz + texto + modelo): rodar de novo não gasta crédito com o que já foi gerado.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join, dirname, basename } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { eleven } from './chave.mjs'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const CACHE = join(RAIZ, 'podcast', 'cache')
const SAIDA = join(RAIZ, 'podcast', 'saida')
const PAUSA_MS = 380 // respiro entre uma fala e outra

const args = process.argv.slice(2)
const arquivo = args.find((a) => !a.startsWith('--'))
const soEstimar = args.includes('--estimar')
if (!arquivo) {
  console.log('Uso: node scripts/podcast/gerar.mjs <roteiro.json> [--estimar]')
  process.exit(1)
}

const roteiro = JSON.parse(readFileSync(join(RAIZ, arquivo), 'utf8'))
const modelo = roteiro.modelo || 'eleven_v4'
const falas = roteiro.falas || []
for (const f of falas) {
  if (!roteiro.vozes?.[f.voz]) throw new Error(`Voz "${f.voz}" não está em "vozes" do roteiro.`)
  if (!f.texto?.trim()) throw new Error('Há uma fala vazia no roteiro.')
}

const chaveCache = (voz, texto) => createHash('sha256').update(`${modelo}|${voz}|${texto}`).digest('hex').slice(0, 24)
const caminhoFala = (f) => join(CACHE, `${chaveCache(roteiro.vozes[f.voz], f.texto)}.mp3`)

const total = falas.reduce((n, f) => n + f.texto.length, 0)
const novas = falas.filter((f) => !existsSync(caminhoFala(f)))
const caracteresNovos = novas.reduce((n, f) => n + f.texto.length, 0)
const minutos = (total / 770).toFixed(1) // ~770 caracteres por minuto, com as pausas (medido na amostra: 651 caracteres = 51 s)
console.log(`${roteiro.titulo || basename(arquivo)}: ${falas.length} falas, ${total} caracteres (~${minutos} min). Já em cache: ${falas.length - novas.length}. A gerar agora: ${novas.length} falas = ~${caracteresNovos} créditos.`)
if (soEstimar) process.exit(0)

mkdirSync(CACHE, { recursive: true })
mkdirSync(SAIDA, { recursive: true })

for (const [i, f] of novas.entries()) {
  const r = await eleven(`/v1/text-to-speech/${encodeURIComponent(roteiro.vozes[f.voz])}?output_format=mp3_44100_64`, {
    metodo: 'POST',
    corpo: { text: f.texto, model_id: modelo, language_code: 'pt' },
    aceita: 'audio/mpeg',
  })
  if (!r.ok) {
    const t = await r.text()
    let msg = t.slice(0, 200)
    try {
      const j = JSON.parse(t)
      msg = j.detail?.message || j.detail?.status || msg
    } catch {
      /* resposta sem JSON */
    }
    throw new Error(`A ElevenLabs recusou a fala ${i + 1} de ${novas.length} (HTTP ${r.status}): ${msg}`)
  }
  writeFileSync(caminhoFala(f), Buffer.from(await r.arrayBuffer()))
  process.stdout.write(`\r  gerando ${i + 1}/${novas.length}`)
}
if (novas.length) process.stdout.write('\n')

// junta: fala + pausa + fala..., em mono 48 kbps (voz; arquivo pequeno)
const silencio = join(CACHE, `_silencio_${PAUSA_MS}.mp3`)
if (!existsSync(silencio)) {
  const s = spawnSync('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono', '-t', String(PAUSA_MS / 1000), '-c:a', 'libmp3lame', '-b:a', '64k', silencio], { stdio: 'pipe' })
  if (s.status !== 0) throw new Error('ffmpeg não conseguiu criar a pausa.')
}
const lista = falas.flatMap((f, i) => (i < falas.length - 1 ? [caminhoFala(f), silencio] : [caminhoFala(f)]))
const arquivoLista = join(CACHE, `_lista_${basename(arquivo, '.json')}.txt`)
writeFileSync(arquivoLista, lista.map((p) => `file '${p.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n'))
const saida = join(SAIDA, basename(arquivo, '.json') + '.mp3')
const j = spawnSync('ffmpeg', ['-y', '-f', 'concat', '-safe', '0', '-i', arquivoLista, '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '48k', '-metadata', `title=${roteiro.titulo || basename(arquivo, '.json')}`, saida], { stdio: 'pipe' })
if (j.status !== 0) throw new Error('ffmpeg não conseguiu juntar o episódio.')
console.log(`Pronto: ${saida}`)
