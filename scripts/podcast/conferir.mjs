// Confere os NÚMEROS de um roteiro de podcast contra o material da aula. Quem escreve por extenso ("cento e dez") pode errar o
// valor sem perceber; aqui todo número falado é convertido em algarismos e procurado no texto da aula (explicação, lei, resumo,
// macete, pegadinhas). Número que não aparece na aula é listado com o trecho, para revisão.
//
//   node scripts/podcast/conferir.mjs podcast/roteiros/aula-01.json [outros.json ...]
//
// Os roteiros de aula grande têm sufixo (aula-12a.json, aula-12b.json) e são conferidos contra aula-12.json.
import { readFileSync } from 'node:fs'
import { join, dirname, basename } from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const PASTA_AULAS = join(RAIZ, 'public', 'conteudo', 'legislacao-transito')

const UNIDADES = { zero: 0, um: 1, uma: 1, dois: 2, duas: 2, três: 3, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, catorze: 14, quatorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19 }
const DEZENAS = { vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90 }
const CENTENAS = { cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300, quatrocentos: 400, quatrocentas: 400, quinhentos: 500, quinhentas: 500, seiscentos: 600, seiscentas: 600, setecentos: 700, setecentas: 700, oitocentos: 800, oitocentas: 800, novecentos: 900, novecentas: 900 }
const ehNumero = (t) => t in UNIDADES || t in DEZENAS || t in CENTENAS || t === 'mil' || t === 'milhão' || t === 'milhões'

// uma palavra-número pode ser somada ao que já foi lido? (centena só no começo; dezena só depois de centena cheia; unidade 1-9 só depois de dezena cheia)
function cabe(atual, t) {
  const v = UNIDADES[t] ?? DEZENAS[t] ?? CENTENAS[t]
  const r = atual % 100
  if (t in CENTENAS) return atual === 0
  if (t in DEZENAS || v >= 10) return r === 0
  if (v === 0) return atual === 0
  return r === 0 || (r >= 20 && r % 10 === 0)
}

const palavras = (s) => s.toLowerCase().match(/[\p{L}]+|[\d.,]+/gu) || []

/** Números escritos por extenso em um texto: [{ valor, trecho }] (decimais com "vírgula"). */
export function numerosPorExtenso(texto) {
  const toks = palavras(texto)
  const achados = []
  for (let i = 0; i < toks.length; i++) {
    if (!ehNumero(toks[i])) continue
    let total = 0
    let atual = 0
    const ini = i
    let j = i
    while (j < toks.length) {
      const t = toks[j]
      if (t in UNIDADES || t in DEZENAS || t in CENTENAS) {
        if (!cabe(atual, t)) break // "quarenta e trinta" numa lista são dois números, não 70
        atual += UNIDADES[t] ?? DEZENAS[t] ?? CENTENAS[t]
      } else if (t === 'mil') {
        total += (atual || 1) * 1000
        atual = 0
      } else if (t === 'milhão' || t === 'milhões') {
        total += (atual || 1) * 1_000_000
        atual = 0
      } else if (t === 'e' && j + 1 < toks.length && ehNumero(toks[j + 1]) && j > ini) {
        /* "e" entre números continua */
      } else break
      j++
    }
    let valor = total + atual
    // "zero vírgula seis", "zero vírgula vinte e cinco"
    if (toks[j] === 'vírgula' && j + 1 < toks.length && ehNumero(toks[j + 1])) {
      let k = j + 1
      let dec = 0
      let zeros = '' // "zero vírgula zero cinco" = 0,05: os zeros logo depois da vírgula contam como casas
      while (k < toks.length - 1 && toks[k] === 'zero' && ehNumero(toks[k + 1])) {
        zeros += '0'
        k++
      }
      while (k < toks.length && (toks[k] in UNIDADES || toks[k] in DEZENAS || (toks[k] === 'e' && k + 1 < toks.length && ehNumero(toks[k + 1])))) {
        if (toks[k] !== 'e') dec += UNIDADES[toks[k]] ?? DEZENAS[toks[k]]
        k++
      }
      valor = Number(`${valor}.${zeros}${dec}`)
      j = k
    }
    achados.push({ valor, trecho: toks.slice(Math.max(0, ini - 3), Math.min(toks.length, j + 3)).join(' ') })
    i = j - 1
  }
  return achados
}

/** Números em algarismos: "1.031/2026" -> 1031 e 2026; "0,3" -> 0.3; "9.503" -> 9503. */
export function numerosEmAlgarismos(texto) {
  const saida = new Set()
  for (const m of texto.matchAll(/\d+(?:[.,]\d+)*/g)) {
    const bruto = m[0]
    if (/^\d{1,3}(\.\d{3})+$/.test(bruto)) saida.add(Number(bruto.replace(/\./g, '')))
    else if (/^\d{1,3}(\.\d{3})*,\d+$/.test(bruto)) {
      // "1.627,00" -> 1627 e 1627.0; "81,35" -> 81,35 e também 81 e 35 (falado "oitenta e um reais e trinta e cinco centavos")
      const [inteiro, frac] = bruto.split(',')
      saida.add(Number(inteiro.replace(/\./g, '') + '.' + frac))
      saida.add(Number(inteiro.replace(/\./g, '')))
      saida.add(Number(frac))
    } else for (const p of bruto.split(/[.,]/)) if (p) saida.add(Number(p))
  }
  return saida
}

function textoDaAula(aula) {
  const partes = [aula.titulo || '']
  for (const b of aula.blocos || []) {
    partes.push(b.titulo, b.explicacao, b.lei?.artigo, b.lei?.texto, ...(b.resumo || []), b.macete, ...(b.pegadinhas || []))
  }
  return partes.filter(Boolean).join('\n')
}

export function conferir(roteiro, aula) {
  const fonte = textoDaAula(aula)
  const permitidos = numerosEmAlgarismos(fonte)
  for (const n of numerosPorExtenso(fonte)) permitidos.add(n.valor)
  // numerais romanos do texto da lei (incisos): "XXIII" vale 23
  const ROMANO = /^M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/
  const VAL = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 }
  for (const m of fonte.matchAll(/\b[IVXLCDM]{1,8}\b/g)) {
    if (!ROMANO.test(m[0])) continue
    let v = 0
    for (let i = 0; i < m[0].length; i++) v += VAL[m[0][i]] < (VAL[m[0][i + 1]] || 0) ? -VAL[m[0][i]] : VAL[m[0][i]]
    permitidos.add(v)
  }
  // contagens que a fala usa sem o número estar escrito ("o primeiro", "um terço")
  const problemas = []
  for (const [i, f] of (roteiro.falas || []).entries()) {
    for (const n of numerosPorExtenso(f.texto)) {
      if (n.valor === 1) continue // "um/uma" quase sempre é artigo
      if (!permitidos.has(n.valor)) problemas.push({ fala: i + 1, valor: n.valor, trecho: n.trecho })
    }
    // algarismos digitados no roteiro também precisam estar na aula (o "Aula 15" do título da fala não conta)
    for (const v of numerosEmAlgarismos(f.texto.replace(/aula\s+\d+/gi, ''))) if (!permitidos.has(v)) problemas.push({ fala: i + 1, valor: v, trecho: '(algarismo no roteiro)' })
  }
  return problemas
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const arquivos = process.argv.slice(2)
  if (!arquivos.length) {
    console.log('Uso: node scripts/podcast/conferir.mjs podcast/roteiros/aula-01.json [...]')
    process.exit(1)
  }
  let falhou = false
  for (const a of arquivos) {
    const roteiro = JSON.parse(readFileSync(join(RAIZ, a), 'utf8'))
    const num = basename(a).match(/aula-(\d+)/)?.[1]
    if (!num) {
      console.log(`${a}: nome fora do padrão aula-NN.json, não conferido.`)
      continue
    }
    const aula = JSON.parse(readFileSync(join(PASTA_AULAS, `aula-${num}.json`), 'utf8'))
    const p = conferir(roteiro, aula)
    if (!p.length) console.log(`ok     ${a}: todos os números estão na aula`)
    else {
      falhou = true
      console.log(`REVISAR ${a}: ${p.length} número(s) que não aparecem na aula`)
      for (const x of p) console.log(`   fala ${x.fala}: ${x.valor}  ("${x.trecho}")`)
    }
  }
  process.exit(falhou ? 1 : 0)
}
