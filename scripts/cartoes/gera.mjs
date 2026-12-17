// Gera public/conteudo/legislacao-transito/flashcards.json e confere os números de cada cartão no bloco de origem.
// Uso: node scripts/cartoes/gera.mjs   (edite scripts/cartoes/cartoes.mjs para acrescentar ou corrigir cartões)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { TEMAS, CARTOES } from './cartoes.mjs'

const PASTA = path.join(fileURLToPath(new URL('../..', import.meta.url)), 'public', 'conteudo', 'legislacao-transito')
const aulas = {}
for (const f of fs.readdirSync(PASTA).filter((n) => /^aula-\d+\.json$/.test(n))) {
  const a = JSON.parse(fs.readFileSync(path.join(PASTA, f), 'utf8'))
  aulas[a.numero] = { id: a.id, aula: a, arquivo: f }
}

const textoDoBloco = (b) =>
  [b.titulo, b.lei?.artigo, b.lei?.texto, b.explicacao, ...(b.resumo || []), b.macete, ...(b.pegadinhas || [])].join(' \n ')

const tokens = (s) => (s.match(/\d+(?:[.,]\d+)*/g) || []).map((t) => t.replace(/\.(?=\d{3}\b)/g, ''))
const normaliza = (s) => s.replace(/(\d)\.(?=\d{3}\b)/g, '$1')

let erros = 0
const vistas = new Set()
const saida = []
let n = 0
for (const [ref, tema, p, r] of CARTOES) {
  const m = ref.match(/^A(\d+)\.(\d+)$/)
  const info = m && aulas[Number(m[1])]
  const bloco = info?.aula.blocos[Number(m[2]) - 1]
  if (!bloco) { console.log('SEM BLOCO:', ref, p); erros++; continue }
  if (!TEMAS.some(([id]) => id === tema)) { console.log('TEMA INVÁLIDO:', tema, p); erros++; continue }
  if (vistas.has(p)) { console.log('PERGUNTA REPETIDA:', p); erros++; continue }
  vistas.add(p)
  const base = normaliza(textoDoBloco(bloco))
  const faltam = [...new Set(tokens(`${p} ${r}`))].filter((t) => {
    // o número precisa aparecer inteiro (não como pedaço de outro número)
    const re = new RegExp(`(?<![\\d,.])${t.replace(/[.,]/g, (c) => '\\' + c)}(?![\\d]|[.,]\\d)`)
    return !re.test(base)
  })
  if (faltam.length) { console.log(`NÚMERO NÃO ACHADO [${ref} ${bloco.titulo.slice(0, 40)}]: ${faltam.join(' | ')}  <- ${p.slice(0, 70)}`); erros++ }
  n++
  saida.push({ id: `c${String(n).padStart(3, '0')}`, tema, p, r, aula: info.id, bloco: Number(m[2]), fonte: `Aula ${info.aula.numero} · ${bloco.titulo}` })
}
console.log(`${saida.length} cartões, ${erros} problema(s)`)
if (erros) process.exit(1)
fs.writeFileSync(path.join(PASTA, 'flashcards.json'), JSON.stringify({ versao: 1, temas: TEMAS.map(([id, nome]) => ({ id, nome })), cartoes: saida }, null, 1), 'utf8')
console.log('gravado')
