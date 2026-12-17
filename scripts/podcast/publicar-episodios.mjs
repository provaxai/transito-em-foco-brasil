// Coloca no projeto os episódios gerados (podcast/saida/aula-NN.mp3) e cria o índice que o app lê:
//   public/podcast/<matéria>/aula-NN.mp3          (os áudios; no build, os pagos saem do site e só o Worker os entrega)
//   public/conteudo/<matéria>/podcast.json         (lista pública: aula, título, duração e versão de cada episódio)
//
//   node scripts/podcast/publicar-episodios.mjs                 (matéria legislacao-transito)
//   node scripts/podcast/publicar-episodios.mjs outra-materia
//
// Aula grande pode ter várias partes: aula-12a.mp3, aula-12b.mp3... (a letra vira "Parte 1", "Parte 2"...).
import { readFileSync, writeFileSync, readdirSync, mkdirSync, copyFileSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const materia = process.argv[2] || 'legislacao-transito'
const SAIDA = join(RAIZ, 'podcast', 'saida')
const DESTINO_AUDIO = join(RAIZ, 'public', 'podcast', materia)
const PASTA_CONTEUDO = join(RAIZ, 'public', 'conteudo', materia)

const duracao = (arq) => {
  const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', arq], { encoding: 'utf8' })
  const d = Number.parseFloat(r.stdout)
  if (!Number.isFinite(d)) throw new Error(`ffprobe não leu a duração de ${arq}`)
  return Math.round(d)
}

mkdirSync(DESTINO_AUDIO, { recursive: true })
const arquivos = readdirSync(SAIDA)
  .map((n) => n.match(/^(aula-(\d+))([a-z]?)\.mp3$/))
  .filter(Boolean)
  .sort((a, b) => Number(a[2]) - Number(b[2]) || a[3].localeCompare(b[3]))

const episodios = []
for (const [nome, base, num, letra] of arquivos) {
  const origem = join(SAIDA, nome)
  const arqAula = join(PASTA_CONTEUDO, `aula-${num}.json`)
  if (!existsSync(arqAula)) {
    console.log(`PULEI ${nome}: não existe aula-${num}.json`)
    continue
  }
  const aula = JSON.parse(readFileSync(arqAula, 'utf8'))
  copyFileSync(origem, join(DESTINO_AUDIO, nome))
  const versao = createHash('md5').update(readFileSync(origem)).digest('hex').slice(0, 8)
  // aula em partes: o assunto da parte vem do título do roteiro ("Prova X · Aula 12, parte 2 · Infrações: urgência, manobras...")
  let subtitulo = null
  if (letra) {
    const arqRoteiro = join(RAIZ, 'podcast', 'roteiros', nome.replace(/\.mp3$/, '.json'))
    if (existsSync(arqRoteiro)) subtitulo = (JSON.parse(readFileSync(arqRoteiro, 'utf8')).titulo || '').split(' · ').slice(2).join(' · ') || null
  }
  episodios.push({
    aula: `aula-${num}`,
    numero: Number(num),
    arquivo: nome,
    parte: letra ? letra.charCodeAt(0) - 96 : null,
    subtitulo,
    titulo: aula.titulo,
    duracao: duracao(origem),
    versao,
  })
}

writeFileSync(join(PASTA_CONTEUDO, 'podcast.json'), JSON.stringify({ versao: 1, episodios }, null, 1))
const min = episodios.reduce((n, e) => n + e.duracao, 0) / 60
console.log(`${episodios.length} episódios publicados no projeto (${min.toFixed(0)} min no total). Índice: public/conteudo/${materia}/podcast.json`)
