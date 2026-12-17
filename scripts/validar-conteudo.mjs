// Confere os arquivos de conteúdo antes do deploy. Uso: npm run validar
import { readFileSync, existsSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const raiz = join(fileURLToPath(new URL('..', import.meta.url)), 'public', 'conteudo')
const erros = []
const avisos = []
const ler = (caminho) => JSON.parse(readFileSync(join(raiz, caminho), 'utf8'))
const erro = (m) => erros.push(m)

const materias = ler('materias.json').materias
const ids = new Set()
let totalQuestoes = 0
let totalBlocos = 0
let totalCartoes = 0
const buscas = {} // pasta -> texto de lei e de estudo de cada bloco, para a busca
const indices = {} // pasta -> índice leve (ids das questões por bloco), para o app não baixar todas as aulas só para contar

for (const m of materias) {
  if (!existsSync(join(raiz, m.pasta, 'materia.json'))) { erro(`${m.id}: falta ${m.pasta}/materia.json`); continue }
  const materia = ler(`${m.pasta}/materia.json`)
  const indice = { versao: 1, aulas: {} }
  indices[m.pasta] = indice
  const busca = { versao: 1, itens: [] }
  buscas[m.pasta] = busca
  const prontasTrilha = new Set((materia.modulos || []).flatMap((x) => x.aulas).filter((a) => a.status === 'pronta').map((a) => a.id))
  for (const a of materia.aulas || []) if (!prontasTrilha.has(a.id)) erro(`${m.id}: aula "${a.id}" não está marcada como "pronta" na trilha`)
  for (const id of prontasTrilha) if (!(materia.aulas || []).some((a) => a.id === id)) erro(`${m.id}: trilha marca "${id}" como pronta, mas não há arquivo registrado em "aulas"`)
  for (const mod of materia.modulos || []) {
    if (!mod.grupos) continue
    const dosGrupos = mod.grupos.flatMap((g) => g.aulas)
    for (const a of mod.aulas) if (dosGrupos.filter((x) => x === a.id).length !== 1) erro(`${m.id}: aula "${a.id}" do módulo ${mod.id} precisa estar em exatamente um grupo`)
    for (const id of dosGrupos) if (!mod.aulas.some((a) => a.id === id)) erro(`${m.id}: grupo cita "${id}", que não é do módulo ${mod.id}`)
  }
  for (const ref of materia.aulas || []) {
    const arq = `${m.pasta}/${ref.arquivo}`
    if (!existsSync(join(raiz, arq))) { erro(`${arq}: arquivo não existe`); continue }
    const aula = ler(arq)
    if (aula.id !== ref.id) erro(`${arq}: id "${aula.id}" diferente do índice "${ref.id}"`)
    for (const campo of ['titulo', 'resumoAula', 'edital', 'radar', 'blocos']) if (!aula[campo]) erro(`${arq}: falta "${campo}"`)
    indice.aulas[ref.id] = { numero: aula.numero, busca: [aula.titulo, aula.resumoAula, ...(aula.blocos || []).map((b) => b.titulo)].join(' '), blocos: (aula.blocos || []).map((b) => ({ id: b.id, titulo: b.titulo, qs: (b.questoes || []).map((q) => q.id), qt: (b.questoes || []).filter((q) => !q.soSimulado).map((q) => q.id) })) }
    ;(aula.blocos || []).forEach((bloco, bi) => {
      totalBlocos += 1
      busca.itens.push({
        a: ref.id,
        n: aula.numero,
        b: bi + 1,
        t: bloco.titulo,
        l: [bloco.lei?.artigo, bloco.lei?.texto].filter(Boolean).join('\n'),
        e: [bloco.explicacao, ...(bloco.resumo || []), bloco.macete, ...(bloco.pegadinhas || [])].filter(Boolean).join('\n').replace(/\*\*/g, ''),
      })
      const onde = `${arq} › ${bloco.id}`
      for (const campo of ['id', 'titulo', 'incidencia', 'lei', 'explicacao', 'resumo', 'macete', 'pegadinhas', 'questoes'])
        if (bloco[campo] === undefined) erro(`${onde}: falta "${campo}"`)
      if (!bloco.lei?.texto || !bloco.lei?.artigo) erro(`${onde}: "lei" precisa de artigo e texto`)
      if (!['alta', 'media', 'baixa'].includes(bloco.incidencia)) erro(`${onde}: incidencia inválida`)
      if (!bloco.questoes?.length) avisos.push(`${onde}: bloco sem questões`)
      for (const f of bloco.figuras || []) {
        if (!f.src || !f.legenda) erro(`${onde}: figura precisa de src e legenda`)
        else if (!existsSync(join(raiz, '..', f.src.replace(/^\//, '')))) erro(`${onde}: figura não existe: ${f.src}`)
      }
      for (const q of bloco.questoes || []) {
        totalQuestoes += 1
        if (ids.has(q.id)) erro(`${q.id}: id de questão repetido`)
        ids.add(q.id)
        for (const campo of ['enunciado', 'gabarito', 'comentario', 'dispositivo']) if (!q[campo]) erro(`${q.id}: falta "${campo}"`)
        if (!q.fonte || !['prova', 'inedita'].includes(q.fonte.origem) || !q.fonte.texto) erro(`${q.id}: "fonte" precisa de origem ("prova" ou "inedita") e texto`)
        else if (q.fonte.origem === 'prova' && !/[^0-9](19|20)[0-9]{2}[^0-9]|^(19|20)[0-9]{2}[^0-9]|[^0-9](19|20)[0-9]{2}$/.test(q.fonte.texto)) erro(`${q.id}: questão de prova precisa de banca/órgão e ano na fonte`)
        if (q.tipo === 'ce') {
          if (!['C', 'E'].includes(q.gabarito)) erro(`${q.id}: gabarito de certo/errado deve ser C ou E`)
          if (q.opcoes) erro(`${q.id}: certo/errado não tem opções`)
        } else if (q.tipo === 'me') {
          if (!Array.isArray(q.opcoes) || q.opcoes.length < 4 || q.opcoes.length > 5) erro(`${q.id}: múltipla escolha precisa de 4 ou 5 opções`)
          else if (!'ABCDE'.slice(0, q.opcoes.length).includes(q.gabarito)) erro(`${q.id}: gabarito "${q.gabarito}" fora das opções`)
        } else erro(`${q.id}: tipo deve ser "ce" ou "me"`)
        if (/\[CONFERIR/i.test(JSON.stringify(q))) avisos.push(`${q.id}: tem marca [CONFERIR NA LEGISLAÇÃO ATUALIZADA]`)
      }
    })
  }
  // cartões de números e prazos (opcional): cada um precisa apontar para um bloco que existe
  const arqCartoes = `${m.pasta}/flashcards.json`
  if (existsSync(join(raiz, arqCartoes))) {
    const fc = ler(arqCartoes)
    const temas = new Set((fc.temas || []).map((t) => t.id))
    const vistos = new Set()
    for (const c of fc.cartoes || []) {
      if (vistos.has(c.id)) erro(`${arqCartoes}: cartão ${c.id} repetido`)
      vistos.add(c.id)
      if (!c.p || !c.r || !c.fonte) erro(`${arqCartoes}: cartão ${c.id} precisa de pergunta, resposta e fonte`)
      if (!temas.has(c.tema)) erro(`${arqCartoes}: cartão ${c.id} com tema inválido "${c.tema}"`)
      const ia = indice.aulas[c.aula]
      if (!ia || !ia.blocos[c.bloco - 1]) erro(`${arqCartoes}: cartão ${c.id} aponta para bloco inexistente (${c.aula}, ${c.bloco})`)
    }
    totalCartoes += (fc.cartoes || []).length
  }
}

for (const a of avisos) console.warn('aviso:', a)
if (erros.length) {
  for (const e of erros) console.error('ERRO:', e)
  process.exit(1)
}
for (const [pasta, indice] of Object.entries(indices)) writeFileSync(join(raiz, pasta, 'indice.json'), JSON.stringify(indice))
for (const [pasta, busca] of Object.entries(buscas)) writeFileSync(join(raiz, pasta, 'busca.json'), JSON.stringify(busca))
console.log(`Conteúdo ok: ${materias.length} matéria(s), ${totalBlocos} blocos, ${totalQuestoes} questões, ${totalCartoes} cartões.`)
