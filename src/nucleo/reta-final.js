// Modo reta final dos flashcards: perto da prova, mostra quanto falta para ver tudo e monta um treino com os flashcards mais fracos.
// Funções puras (sem navegador), testadas em scripts/teste-cartoes.mjs.
import { jaVisto } from './agenda-cartoes.js'

/** A reta final começa quando faltam 30 dias ou menos. */
export const RETA_FINAL_DIAS = 30
/** Tamanho do treino de reta final. */
export const TAMANHO_TREINO = 30
const FOLGA_DIAS = 2 // os flashcards novos precisam estar vistos 2 dias antes da prova (mesma folga da agenda)

/** Fase em que o aluno está, pelos dias que faltam para a prova: 'sem' (sem data), 'passou', 'longe', 'reta' (30 dias ou menos) ou 'ultima' (7 dias ou menos). */
export function faseDaProva(dias) {
  if (dias === null || dias === undefined || !Number.isFinite(dias)) return 'sem'
  if (dias < 0) return 'passou'
  if (dias <= 7) return 'ultima'
  if (dias <= RETA_FINAL_DIAS) return 'reta'
  return 'longe'
}

/**
 * Quanto um flashcard precisa de reforço (0 = não precisa, ou nunca visto).
 * `c` é o estado já normalizado; `dificil` diz se o aluno marcou como difícil.
 * Pesam: erros anteriores (lapsos), marca de difícil, falta de firmeza (intervalo menor que 21 dias), estar vencido e facilidade baixa.
 */
export function pesoDeFraqueza(c, dificil = false, agora = Date.now()) {
  if (!jaVisto(c)) return dificil ? 5 : 0
  let p = 0
  p += Math.min(4, c.lapsos || 0) * 3
  if (dificil) p += 5
  if (c.intervalo < 21) p += 2
  if (c.vence <= agora) p += 1
  if (c.facilidade < 2) p += 1
  return p
}

/**
 * Os flashcards mais fracos, do que mais precisa de reforço para o que menos precisa (no máximo `limite`).
 * `estados`: { id: estado normalizado }; `dificeis`: conjunto de ids marcados como difíceis.
 */
export function escolherFoco(cartoes, estados, dificeis = new Set(), { limite = TAMANHO_TREINO, agora = Date.now() } = {}) {
  return cartoes
    .map((c) => ({ c, p: pesoDeFraqueza(estados[c.id], dificeis.has(c.id), agora) }))
    .filter((x) => x.p > 0)
    .sort((a, b) => b.p - a.p)
    .slice(0, limite)
    .map((x) => x.c)
}

/** Quantos flashcards novos por dia o aluno precisa ver para ter visto todos até 2 dias antes da prova. null se não vale a conta. */
export function ritmoParaVerTudo(novos, dias) {
  if (!(novos > 0) || dias === null || dias === undefined || !Number.isFinite(dias)) return null
  const uteis = dias - FOLGA_DIAS
  if (uteis < 1) return novos // sem folga: só resta fazer tudo agora
  return Math.ceil(novos / uteis)
}

/** "faltam 12 dias", "falta 1 dia", "é amanhã", "é hoje". */
export function textoDiasParaProva(dias) {
  if (dias === 0) return 'a prova é hoje'
  if (dias === 1) return 'a prova é amanhã'
  return `faltam ${dias} dias para a prova`
}
