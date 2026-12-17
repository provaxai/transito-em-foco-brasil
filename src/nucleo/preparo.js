// "Seu preparo" e "Próxima meta" da tela inicial. Só contas sobre o que o aluno fez: não é previsão de aprovação.

export const MIN_RESPOSTAS = 20 // antes disso o número não diz nada
export const POR_BLOCO = 10 // questões feitas para o bloco contar como treinado (ou todas, se ele tiver menos)
export const ITENS_MINIMOS_SIMULADO = 20 // simulado curtinho não vale para as metas
const CORTE = 70 // % dos pontos (já descontados os erros) para o simulado contar

/** Um bloco está treinado com `POR_BLOCO` questões feitas: ninguém precisa fazer o banco inteiro. */
export const blocoTreinado = (ids, respostas) => ids.length > 0 && ids.filter((id) => respostas[id]).length >= Math.min(POR_BLOCO, ids.length)

/** Preparo em dois números: o acerto no que o aluno já fez e quantos blocos ele já treinou. `blocos`: lista de listas de ids. */
export function calcularPreparo(blocos, respostas) {
  const ids = blocos.flat()
  const respondidas = ids.filter((id) => respostas[id]).length
  const acertadas = ids.filter((id) => respostas[id]?.ok).length
  const treinados = blocos.filter((b) => blocoTreinado(b, respostas)).length
  return { respondidas, acertadas, acerto: respondidas ? Math.round((acertadas / respondidas) * 100) : 0, treinados, total: blocos.length }
}

/** Quantos dos simulados mais recentes, em sequência, chegaram ao corte. */
function seguidos(simulados) {
  let n = 0
  for (const s of simulados) {
    if (!s.maximo || (s.pontos / s.maximo) * 100 < CORTE) break
    n += 1
  }
  return n
}

/** A primeira meta ainda não cumprida. `aulas`: [{ id, numero, blocos: [ids] }] na ordem do curso. */
export function proximaMeta({ aulas, lidos, respondidas, simulados, preparo, hrefContinuar }) {
  const validos = [...(simulados || [])].filter((s) => s.total >= ITENS_MINIMOS_SIMULADO).sort((a, b) => b.quando - a.quando)
  const totalLidos = aulas.reduce((n, a) => n + a.blocos.filter((id) => lidos[id]).length, 0)
  if (!totalLidos) return { titulo: 'Leia o seu primeiro bloco', feito: 0, total: 1, href: hrefContinuar }
  if (respondidas < MIN_RESPOSTAS) return { titulo: `Responda ${MIN_RESPOSTAS} questões`, feito: respondidas, total: MIN_RESPOSTAS, href: hrefContinuar }
  const contagem = aulas.filter((a) => a.blocos.length).map((a) => ({ ...a, feito: a.blocos.filter((id) => lidos[id]).length }))
  if (!contagem.some((a) => a.feito === a.blocos.length)) {
    // a aula que está mais perto de terminar
    const a = contagem.reduce((m, x) => (x.feito / x.blocos.length > m.feito / m.blocos.length ? x : m))
    return { titulo: `Termine a Aula ${a.numero} inteira`, feito: a.feito, total: a.blocos.length, href: a.href }
  }
  if (!validos.length) return { titulo: `Faça um simulado de ${ITENS_MINIMOS_SIMULADO} questões ou mais`, feito: 0, total: 1, href: '#/simulado' }
  const n = seguidos(validos)
  const jaCumpriu = validos.some((_, i) => seguidos(validos.slice(i)) >= 3)
  if (!jaCumpriu) return { titulo: `Faça ${CORTE}% dos pontos em 3 simulados seguidos`, feito: n, total: 3, href: '#/simulado' }
  const alvo = [25, 50, 75, 100].map((x) => Math.ceil((preparo.total * x) / 100)).find((n) => preparo.treinados < n)
  if (alvo) return { titulo: `Chegue a ${alvo} blocos treinados`, feito: preparo.treinados, total: alvo, href: hrefContinuar }
  return null
}
