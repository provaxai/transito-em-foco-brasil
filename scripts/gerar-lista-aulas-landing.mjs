// Monta a lista "O que você vai estudar" da página de vendas (public/prf/index.html) a partir do conteúdo real:
// módulos, grupos e títulos de materia.json + número de questões de indice.json.
// Uso: node scripts/gerar-lista-aulas-landing.mjs   (rode de novo sempre que entrarem aulas ou questões novas)
// A página precisa ter os marcadores <!-- AULAS:INICIO --> e <!-- AULAS:FIM -->.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')
const pasta = join(raiz, 'public', 'conteudo', 'legislacao-transito')
const pagina = join(raiz, 'public', 'prf', 'index.html')
const GRATIS = ['aula-01'] // as mesmas aulas de AULAS_GRATIS em src/nucleo/config.js

const materia = JSON.parse(readFileSync(join(pasta, 'materia.json'), 'utf8'))
const indice = JSON.parse(readFileSync(join(pasta, 'indice.json'), 'utf8'))
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const milhar = (n) => n.toLocaleString('pt-BR')
const questoesDa = (id) => (indice.aulas[id]?.blocos || []).reduce((t, b) => t + (b.qs?.length || 0), 0)

const prontas = (m) => (m.aulas || []).filter((a) => a.status !== 'breve')
const linha = (a) => {
  const q = questoesDa(a.id)
  const tag = GRATIS.includes(a.id) ? '<span class="tag-gratis">grátis</span>' : ''
  return `<li><b>${a.numero}</b><span class="t">${esc(a.titulo)}${tag}</span><span class="q">${milhar(q)} questões</span></li>`
}

let totalAulas = 0
let totalQuestoes = 0
const modulos = materia.modulos
  .map((m, i) => {
    const aulas = prontas(m)
    if (!aulas.length) return ''
    const porId = new Map(aulas.map((a) => [a.id, a]))
    const q = aulas.reduce((t, a) => t + questoesDa(a.id), 0)
    totalAulas += aulas.length
    totalQuestoes += q
    let corpo
    if (m.grupos?.length) {
      corpo = m.grupos
        .map((g) => {
          const itens = g.aulas.map((id) => porId.get(id)).filter(Boolean)
          return itens.length ? `<p class="grupo-nome">${esc(g.titulo)}</p><ol>${itens.map(linha).join('')}</ol>` : ''
        })
        .join('')
    } else {
      corpo = `<ol>${aulas.map(linha).join('')}</ol>`
    }
    return `<details class="mod"><summary><span>${esc(m.titulo)}</span><span class="qtd">${aulas.length} ${aulas.length === 1 ? 'aula' : 'aulas'} · ${milhar(q)} questões</span></summary>${corpo}</details>`
  })
  .join('\n      ')

const html = `<!-- AULAS:INICIO (gerado por scripts/gerar-lista-aulas-landing.mjs) -->
    <div class="aulas-lista" id="aulas">
      <h3 class="rv">O que você vai estudar</h3>
      <p class="rv">${totalAulas} aulas em ${materia.modulos.length} módulos, com ${milhar(totalQuestoes)} questões. A <strong>Aula 1 é grátis</strong> para você testar; as demais fazem parte da assinatura.</p>
      ${modulos}
    </div>
    <!-- AULAS:FIM -->`

const atual = readFileSync(pagina, 'utf8')
const re = /<!-- AULAS:INICIO[\s\S]*?<!-- AULAS:FIM -->/
if (!re.test(atual)) {
  console.error('Marcadores <!-- AULAS:INICIO --> e <!-- AULAS:FIM --> não encontrados na página.')
  process.exit(1)
}
writeFileSync(pagina, atual.replace(re, () => html))
console.log(`Lista atualizada: ${totalAulas} aulas, ${milhar(totalQuestoes)} questões, ${materia.modulos.length} módulos.`)
