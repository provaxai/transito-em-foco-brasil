// Agenda dos flashcards: quando cada um volta. Funções puras (sem tela e sem armazenamento), para poder testar.
//
// Regras:
//  - Quatro respostas: Errei, Difícil, Bom e Fácil. Cada uma muda o intervalo (em dias) até o flashcard voltar.
//  - Os primeiros acertos seguem uma escada curta (1, 3 e 7 dias); depois o intervalo cresce multiplicando pela "facilidade" do cartão,
//    que sobe quando a pessoa acha fácil e desce quando erra ou acha difícil.
//  - Não existe mais "dominado e nunca mais volta": o intervalo continua crescendo até um teto de 180 dias. "Firme" é só um rótulo
//    para o flashcard com intervalo de 21 dias ou mais.
//  - Se a pessoa tem a data da prova no plano de estudos, nenhum flashcard fica agendado para depois de 2 dias antes da prova:
//    todos passam por uma última revisão a tempo.
//  - Acertar antes do dia marcado (treino fora de hora) não adianta o calendário.

export const NOTAS = ['errei', 'dificil', 'bom', 'facil']
const DIA = 86400000
export const FIRME_A_PARTIR_DE_DIAS = 21
export const TETO_DIAS = 180
const ESCADA_BOM = [1, 3, 7]
const ESCADA_FACIL = [3, 7, 15]
const FACILIDADE_INICIAL = 2.5
const FACILIDADE_MIN = 1.3
const FACILIDADE_MAX = 3.2
const FOLGA_ANTES_DA_PROVA_DIAS = 2

/** Meia-noite (horário local) de `n` dias depois de `base`. */
export function inicioDoDia(base, n = 0) {
  const d = new Date(base)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() + n)
  return d.getTime()
}

/** Quantos dias faltam (inteiro, contando o dia de hoje como 0) até uma data "AAAA-MM-DD". null se a data não vale. */
export function diasAte(provaISO, agora = Date.now()) {
  const m = typeof provaISO === 'string' && provaISO.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m) return null
  const alvo = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime()
  if (!Number.isFinite(alvo)) return null
  return Math.round((alvo - inicioDoDia(agora, 0)) / DIA)
}

/** Entende também o formato antigo (caixa 1 a 4, "dominado" com vence nulo) e devolve sempre o formato novo. */
export function normalizar(c, agora = Date.now()) {
  const x = { caixa: 0, vence: 0, vistas: 0, acertos: 0, ...(c || {}) }
  if (typeof x.facilidade !== 'number') x.facilidade = FACILIDADE_INICIAL
  if (typeof x.lapsos !== 'number') x.lapsos = 0
  if (typeof x.intervalo !== 'number') {
    if (x.dominado || x.vence === null) {
      // dominado no sistema antigo: volta daqui a 30 dias da última vez que foi visto
      x.intervalo = 30
      x.vence = Math.max(inicioDoDia(agora, 1), inicioDoDia(x.ultima || agora, 30))
    } else {
      x.intervalo = [0, 1, 3, 7, 15][Math.min(x.caixa, 4)] || (x.vistas ? 1 : 0)
    }
  }
  if (x.vence === null || x.vence === undefined) x.vence = 0
  x.dominado = x.intervalo >= FIRME_A_PARTIR_DE_DIAS
  return x
}

/** O flashcard já foi visto alguma vez? */
export const jaVisto = (c) => Boolean(c && c.vistas > 0)

/** Está no ponto de ser revisto (venceu)? Flashcards nunca vistos não contam: são "novos". */
export const venceu = (c, agora = Date.now()) => jaVisto(c) && c.vence <= agora

/** "Firme": intervalo de 21 dias ou mais e ainda não venceu. */
export const ehFirme = (c, agora = Date.now()) => jaVisto(c) && c.intervalo >= FIRME_A_PARTIR_DE_DIAS && c.vence > agora

function limitar(dias, prova, agora) {
  let d = Math.max(1, Math.min(TETO_DIAS, Math.round(dias)))
  const faltam = diasAte(prova, agora)
  if (faltam !== null && faltam > 0) d = Math.min(d, Math.max(1, faltam - FOLGA_ANTES_DA_PROVA_DIAS))
  return d
}

/**
 * Novo estado do flashcard depois de uma resposta. `nota`: 'errei' | 'dificil' | 'bom' | 'facil'.
 * `prova`: data da prova ("AAAA-MM-DD") ou null. Não altera o objeto recebido.
 */
export function proximo(estadoAtual, nota, { agora = Date.now(), prova = null } = {}) {
  const c = normalizar(estadoAtual, agora)
  const antesDaHora = jaVisto(c) && c.vence > agora
  c.vistas += 1
  c.ultima = agora
  if (nota === 'errei') {
    c.caixa = 0
    c.lapsos += 1
    c.facilidade = Math.max(FACILIDADE_MIN, c.facilidade - 0.2)
    c.intervalo = limitar(1, prova, agora)
    c.vence = inicioDoDia(agora, c.intervalo)
    c.dominado = false
    return c
  }
  c.acertos += 1
  if (antesDaHora) return c // acerto antes do dia marcado não adianta o calendário
  const base = c.intervalo || 0
  let dias
  if (nota === 'dificil') {
    c.facilidade = Math.max(FACILIDADE_MIN, c.facilidade - 0.15)
    dias = base <= 1 ? 1 : Math.max(base + 1, base * 1.2)
  } else if (nota === 'facil') {
    c.facilidade = Math.min(FACILIDADE_MAX, c.facilidade + 0.15)
    c.caixa += 1
    dias = c.caixa <= ESCADA_FACIL.length ? ESCADA_FACIL[c.caixa - 1] : Math.max(base * c.facilidade * 1.3, base + 1)
  } else {
    c.caixa += 1
    dias = c.caixa <= ESCADA_BOM.length ? ESCADA_BOM[c.caixa - 1] : Math.max(base * c.facilidade, base + 1)
  }
  c.intervalo = limitar(dias, prova, agora)
  c.vence = inicioDoDia(agora, c.intervalo)
  c.dominado = c.intervalo >= FIRME_A_PARTIR_DE_DIAS
  return c
}

/** Em quantos dias o flashcard volta se a pessoa responder `nota` agora (para mostrar nos botões). */
export const intervaloPrevisto = (estadoAtual, nota, opcoes) => proximo(estadoAtual, nota, opcoes).intervalo

/** "amanhã", "3 dias", "2 semanas", "1 mês", "3 meses". */
export function descreverIntervalo(dias) {
  if (dias <= 1) return 'amanhã'
  if (dias < 14) return `${dias} dias`
  if (dias < 45) {
    const s = Math.round(dias / 7)
    return dias < 30 ? `${s} semanas` : '1 mês'
  }
  const m = Math.round(dias / 30)
  return `${m} meses`
}
