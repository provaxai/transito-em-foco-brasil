// Acrescenta ao flashcards.json os flashcards de "Resumo das aulas": perguntas e respostas (scripts/cartoes/resumo.mjs) e lacunas (scripts/cartoes/lacunas.mjs),
// e confere cada um no bloco de origem.
// Não mexe nos cartões de números e prazos (esses vêm de gera.mjs ou foram acrescentados à mão): só troca os do tipo "resumo".
// Uso: node scripts/cartoes/gera-resumo.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { RESUMO } from './resumo.mjs'
import { LACUNAS } from './lacunas.mjs'

const PASTA = path.join(fileURLToPath(new URL('../..', import.meta.url)), 'public', 'conteudo', 'legislacao-transito')
const ARQ = path.join(PASTA, 'flashcards.json')
const aulas = {}
for (const f of fs.readdirSync(PASTA).filter((n) => /^aula-\d+\.json$/.test(n))) {
  const a = JSON.parse(fs.readFileSync(path.join(PASTA, f), 'utf8'))
  aulas[a.numero] = { id: a.id, aula: a }
}

const textoDoBloco = (b) =>
  [b.titulo, b.lei?.artigo, b.lei?.texto, b.explicacao, ...(b.resumo || []), b.macete, ...(b.pegadinhas || [])].join(' \n ')
const normaliza = (s) => s.replace(/(\d)\.(?=\d{3}\b)/g, '$1')
const tokens = (s) => (s.match(/\d+(?:[.,]\d+)*/g) || []).map((t) => t.replace(/\.(?=\d{3}\b)/g, ''))

/** Todo número da pergunta ou da resposta precisa aparecer inteiro no texto do bloco de origem. Devolve os que faltam. */
function numerosQueFaltam(bloco, p, r) {
  const base = normaliza(textoDoBloco(bloco))
  return [...new Set(tokens(`${p} ${r}`))].filter((t) => {
    const re = new RegExp(`(?<![\\d,.])${t.replace(/[.,]/g, (c) => '\\' + c)}(?![\\d]|[.,]\\d)`)
    return !re.test(base)
  })
}

const dados = JSON.parse(fs.readFileSync(ARQ, 'utf8'))
const manter = dados.cartoes.filter((c) => c.tipo !== 'resumo')
const vistas = new Set(manter.map((c) => c.p))
let erros = 0
const novos = []
for (const [ref, p, r] of RESUMO) {
  const m = ref.match(/^A(\d+)\.(\d+)$/)
  const info = m && aulas[Number(m[1])]
  const bloco = info?.aula.blocos[Number(m[2]) - 1]
  if (!bloco) { console.log('SEM BLOCO:', ref, p); erros++; continue }
  if (vistas.has(p)) { console.log('PERGUNTA REPETIDA:', p); erros++; continue }
  vistas.add(p)
  const faltam = numerosQueFaltam(bloco, p, r)
  if (faltam.length) { console.log(`NÚMERO NÃO ACHADO [${ref} ${bloco.titulo.slice(0, 40)}]: ${faltam.join(' | ')}  <- ${p.slice(0, 70)}`); erros++ }
  if (p.length > 140 || r.length > 320) { console.log('LONGO DEMAIS:', ref, p.slice(0, 60)); erros++ }
  novos.push({ id: `f${String(novos.length + 1).padStart(3, '0')}`, tema: 'resumo', tipo: 'resumo', p, r, aula: info.id, bloco: Number(m[2]), fonte: `Aula ${info.aula.numero} · ${bloco.titulo}` })
}
const nResumo = novos.length

// lacunas: "texto com {{palavra}}". Guardamos o texto original em `l` (a tela esconde o que está entre chaves);
// `p` (com [...]) e `r` (preenchido) ficam para busca e para quem não entende o formato.
let nl = 0
for (const [ref, texto] of LACUNAS) {
  const m = ref.match(/^A(\d+)\.(\d+)$/)
  const info = m && aulas[Number(m[1])]
  const bloco = info?.aula.blocos[Number(m[2]) - 1]
  if (!bloco) { console.log('SEM BLOCO (lacuna):', ref, texto); erros++; continue }
  const respostas = [...texto.matchAll(/\{\{(.+?)\}\}/g)].map((x) => x[1])
  const semChaves = texto.replace(/\{\{|\}\}/g, '')
  if (!respostas.length || respostas.length > 4 || /\{\{|\}\}/.test(texto.replace(/\{\{(.+?)\}\}/g, ''))) { console.log('LACUNAS INVÁLIDAS:', texto); erros++; continue }
  if (respostas.some((x) => x.length > 60) || texto.length > 240) { console.log('LONGA DEMAIS (lacuna):', texto.slice(0, 60)); erros++; continue }
  const p = texto.replace(/\{\{(.+?)\}\}/g, '[...]')
  if (vistas.has(p)) { console.log('LACUNA REPETIDA:', texto); erros++; continue }
  vistas.add(p)
  const faltam = numerosQueFaltam(bloco, p, semChaves)
  if (faltam.length) { console.log(`NÚMERO NÃO ACHADO (lacuna) [${ref} ${bloco.titulo.slice(0, 40)}]: ${faltam.join(' | ')}  <- ${texto.slice(0, 70)}`); erros++ }
  nl++
  novos.push({ id: `l${String(nl).padStart(3, '0')}`, tema: 'resumo', tipo: 'resumo', fmt: 'lacuna', l: texto, p, r: semChaves, aula: info.id, bloco: Number(m[2]), fonte: `Aula ${info.aula.numero} · ${bloco.titulo}` })
}
console.log(`${manter.length} cartões que ficam + ${nResumo} de resumo + ${nl} de lacuna, ${erros} problema(s)`)
if (erros) process.exit(1)
const temas = [...dados.temas.filter((t) => t.id !== 'resumo'), { id: 'resumo', nome: 'Resumo das aulas' }]
fs.writeFileSync(ARQ, JSON.stringify({ ...dados, temas, cartoes: [...manter, ...novos] }, null, 1), 'utf8')
console.log('gravado')
