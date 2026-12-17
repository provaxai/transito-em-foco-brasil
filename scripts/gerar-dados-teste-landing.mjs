// Gera os dados dos 10 itens do teste "Você passaria?" do celular do herói da página de vendas (public/prf/index.html).
// Usa o mesmo código do app (src/nucleo/apoio-questao.js) para marcar o enunciado, achar a pegadinha do bloco e o artigo da lei.
// Uso: node scripts/gerar-dados-teste-landing.mjs   (imprime o JSON; cole no "var ITENS=" do script "Teste Você passaria?" da página)
import fs from 'node:fs'
import { realcarAlertas, trechoDaLei, htmlDoTrecho, pegadinhaRelacionada } from '../src/nucleo/apoio-questao.js'

const aula = JSON.parse(fs.readFileSync(new URL('../public/conteudo/legislacao-transito/aula-01.json', import.meta.url), 'utf8'))
// só itens da Aula 1 (grátis), 5 certos e 5 errados, com marcas, pegadinha e artigo
const ordem = ['a1-q07', 'a1-q01', 'a1-q23', 'a1-q22', 'a1-q19', 'a1-q02', 'a1-q18', 'a1-q09', 'a1-q27', 'a1-q32']
const saida = ordem.map((id) => {
  let q, bloco
  for (const b of aula.blocos) {
    const x = b.questoes.find((y) => y.id === id)
    if (x) { q = x; bloco = b }
  }
  const al = realcarAlertas(q.enunciado)
  const t = trechoDaLei(bloco.lei?.texto, q.dispositivo, bloco.lei?.artigo)
  const p = pegadinhaRelacionada(bloco.pegadinhas, q)
  return { id, e: q.enunciado, h: al.html, n: al.quantos, g: q.gabarito, c: q.comentario, d: q.dispositivo, p: p || null, l: t ? htmlDoTrecho(t.texto) : null, corte: t ? t.cortado : false }
})
console.log(JSON.stringify(saida))
