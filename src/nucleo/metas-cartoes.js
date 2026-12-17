// Meta diária, sequência de dias e estatísticas dos flashcards. Funções puras (sem navegador), testadas em scripts/teste-cartoes.mjs.
// O que o aluno estudou fica em `diasCartoes`: { 'AAAA-MM-DD': quantos flashcards ele respondeu naquele dia }.

export const META_PADRAO = 20
export const META_MIN = 5
export const META_MAX = 200
/** Opções rápidas de meta mostradas na tela. */
export const METAS_RAPIDAS = [10, 20, 30, 50]

const num = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : 0)

/** Data local como "AAAA-MM-DD". */
export const chaveDia = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** A chave do dia anterior (ou de `n` dias antes) a uma chave "AAAA-MM-DD". */
export function diaAntes(chave, n = 1) {
  const [a, m, d] = String(chave).split('-').map(Number)
  return chaveDia(new Date(a, (m || 1) - 1, (d || 1) - n))
}

/** Meta válida: inteiro entre 5 e 200 (qualquer outra coisa volta ao padrão de 20). */
export function normalizarMeta(v) {
  const n = Math.round(Number(v))
  if (!Number.isFinite(n)) return META_PADRAO
  return Math.min(META_MAX, Math.max(META_MIN, n))
}

/** Quantos dias seguidos o aluno estudou flashcards. Se ainda não estudou hoje, a conta segue de ontem (a sequência só quebra se ele pular um dia inteiro). */
export function sequenciaAtual(dias, hoje = chaveDia()) {
  const d = dias || {}
  let dia = num(d[hoje]) > 0 ? hoje : diaAntes(hoje)
  let n = 0
  while (num(d[dia]) > 0) {
    n += 1
    dia = diaAntes(dia)
  }
  return n
}

/** A maior sequência de dias seguidos já feita. */
export function melhorSequencia(dias) {
  const chaves = Object.keys(dias || {})
    .filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k) && num(dias[k]) > 0)
    .sort()
  let melhor = 0
  let atual = 0
  let anterior = null
  for (const k of chaves) {
    atual = anterior && diaAntes(k) === anterior ? atual + 1 : 1
    if (atual > melhor) melhor = atual
    anterior = k
  }
  return melhor
}

/** Os últimos `n` dias (do mais antigo ao de hoje): [{ dia, n }]. */
export function ultimosDias(dias, hoje = chaveDia(), n = 7) {
  const saida = []
  for (let i = n - 1; i >= 0; i--) {
    const dia = diaAntes(hoje, i)
    saida.push({ dia, n: num((dias || {})[dia]) })
  }
  return saida
}

/** Resumo para a tela: hoje, meta, sequências, últimos 7 dias e total de dias estudados. */
export function ritmo(dias, meta, hoje = chaveDia()) {
  const d = dias || {}
  const semana = ultimosDias(d, hoje, 7)
  return {
    hoje: num(d[hoje]),
    meta: normalizarMeta(meta),
    sequencia: sequenciaAtual(d, hoje),
    melhor: melhorSequencia(d),
    semana,
    naSemana: semana.reduce((s, x) => s + x.n, 0),
    diasEstudados: Object.keys(d).filter((k) => num(d[k]) > 0).length,
  }
}

/** Frase curta de incentivo para o fim da sessão, conforme a meta e a sequência. */
export function mensagemDeMeta({ hoje, meta, sequencia }) {
  const falta = Math.max(0, meta - hoje)
  const seq = sequencia >= 2 ? ` Sequência: ${sequencia} dias seguidos.` : sequencia === 1 ? ' Sequência: 1 dia.' : ''
  if (hoje >= meta) return `Meta de hoje batida: ${hoje} de ${meta}.${seq}`
  return `Meta de hoje: ${hoje} de ${meta} (faltam ${falta}).${seq}`
}
