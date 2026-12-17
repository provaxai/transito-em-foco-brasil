// Limita as questões que aparecem na página de cada bloco (treino) e guarda as demais como "só simulado".
// As questões "só simulado" continuam valendo no simulado, na revisão e nas estatísticas; só saem da página do bloco.
// Regra: no máximo LIMITE por bloco; as de prova (banca e ano) têm preferência, depois as inéditas, sempre na ordem do arquivo.
// Uso: node scripts/equilibrar-treino.mjs [--limite 15] [--ver]
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')
const pasta = join(raiz, 'public/conteudo/legislacao-transito')
const i = process.argv.indexOf('--limite')
const LIMITE = i > -1 ? Number(process.argv[i + 1]) : 15
const soVer = process.argv.includes('--ver')

let blocosCortados = 0
let guardadas = 0
for (const f of readdirSync(pasta).filter((x) => /^aula-\d+\.json$/.test(x))) {
  const caminho = join(pasta, f)
  const bruto = readFileSync(caminho, 'utf8')
  const aula = JSON.parse(bruto)
  let mudou = false
  for (const b of aula.blocos) {
    const ordem = [...b.questoes].sort((x, y) => (y.fonte?.origem === 'prova') - (x.fonte?.origem === 'prova'))
    const treino = new Set(ordem.slice(0, LIMITE).map((q) => q.id))
    if (b.questoes.length > LIMITE) blocosCortados++
    for (const q of b.questoes) {
      const deveSer = !treino.has(q.id)
      if (deveSer && !q.soSimulado) { q.soSimulado = true; mudou = true }
      if (!deveSer && q.soSimulado) { delete q.soSimulado; mudou = true }
      if (deveSer) guardadas++
    }
  }
  if (mudou && !soVer) writeFileSync(caminho, JSON.stringify(aula, null, 2) + (bruto.endsWith('\n') ? '\n' : ''))
}
console.log(`limite ${LIMITE}: ${blocosCortados} blocos passavam do limite; ${guardadas} questões ficam só para simulado/revisão${soVer ? ' (simulação, nada gravado)' : ''}`)
