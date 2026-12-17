// Progresso do aluno. Hoje fica no aparelho (localStorage).
// Para ligar o Supabase depois, basta trocar o corpo de `ler` e `gravar`
// (e chamar a sincronização); o resto do app só usa as funções exportadas daqui.
import { ritmo as ritmoCartoes, normalizarMeta } from './metas-cartoes.js'
import { normalizar as normalizarCartao, proximo as proximoCartao, intervaloPrevisto as intervaloPrevistoCartao, venceu as venceuCartao, ehFirme, diasAte } from './agenda-cartoes.js'

const CHAVE = 'pxlt:progresso:v1'

// A sincronização (sincronia.js) pede para ser avisada quando o progresso muda neste aparelho.
let ouvinte = null
export const aoMudarProgresso = (fn) => {
  ouvinte = fn
}
const avisar = (tipo) => {
  try {
    ouvinte?.(tipo)
  } catch {
    /* o aviso nunca pode quebrar o estudo */
  }
}

const vazio = () => ({
  respostas: {}, // idQuestao -> { ok, tentativas, acertos, erros, ultima }
  lidos: {}, // idBloco -> timestamp
  dias: {}, // 'AAAA-MM-DD' -> quantidade de questões respondidas
  diasCartoes: {}, // 'AAAA-MM-DD' -> quantidade de flashcards respondidos (meta diária e sequência dos flashcards)
  metaCartoes: null, // meta diária de flashcards: { valor, atualizado }
  ultimo: null, // { materia, aula, bloco (1, 2, 3…), quando }: onde o aluno parou
  simulados: [], // histórico dos simulados concluídos (os 30 mais recentes)
  plano: null, // plano de estudos: { prova: 'AAAA-MM-DD' ou null, diasSemana, metaDia, atualizado } (ou { removido: true, atualizado })
  taf: null, // treino do TAF: { sexo, prova, dias, nivel, inicio, feitos, atualizado } (ou { removido: true, atualizado })
  tafHist: [], // histórico dos testes do TAF: [{ q: quando, t: teste, v: valor, s: sexo }] (os 300 mais recentes)
  versao: 1,
})

function ler() {
  try {
    const bruto = localStorage.getItem(CHAVE)
    if (!bruto) return vazio()
    return { ...vazio(), ...JSON.parse(bruto) }
  } catch {
    return vazio()
  }
}

function gravar(estado) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(estado))
  } catch {
    /* sem espaço ou modo privado: segue sem salvar */
  }
  avisar('mudou')
}

const DIA = 86400000
/** Data local como "AAAA-MM-DD" (e não a data em UTC, que vira o dia às 21h no Brasil). */
export const chaveDia = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const hoje = () => chaveDia()
/** Meia-noite (horário local) de daqui a `n` dias: a revisão fica disponível desde o começo do dia marcado. */
const inicioDoDiaEm = (n) => {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() + n)
  return d.getTime()
}

// Revisão espaçada: o erro entra na caixa 0 e fica disponível na hora. Cada acerto no dia marcado sobe uma
// caixa: a questão volta em 1, 3, 7, 15, 30, 60 e 120 dias; o 8º acerto seguido a torna "dominada". Errar de novo volta
// para a caixa 0 e a questão só reaparece amanhã. Com a data da prova no plano, nenhuma volta passa de 2 dias antes dela.
export const INTERVALOS_DIAS = [1, 3, 7, 15, 30, 60, 120]
const FOLGA_ANTES_DA_PROVA_DIAS = 2

/** Dia (meia-noite) em que a questão da caixa `caixa` volta: o intervalo da caixa, sem passar da véspera da prova. */
function venceDaCaixa(caixa, prova) {
  let dias = INTERVALOS_DIAS[caixa - 1]
  const faltam = diasAte(prova)
  if (faltam !== null && faltam > 0) dias = Math.min(dias, Math.max(1, faltam - FOLGA_ANTES_DA_PROVA_DIAS))
  return inicioDoDiaEm(dias)
}

/** Estado da revisão de uma questão (entende também os registros antigos, sem os campos novos). */
function estadoRev(r) {
  if (r.emRevisao !== undefined) return { em: r.emRevisao, caixa: r.caixa || 0, vence: r.vence ?? 0 }
  if (r.ok === false) return { em: true, caixa: 0, vence: r.ultima || 0 }
  return { em: false, caixa: 0, vence: 0 }
}

export function progresso() {
  return ler()
}

export function registrarResposta(idQuestao, acertou, escolha) {
  const e = ler()
  const r = e.respostas[idQuestao] || { tentativas: 0, acertos: 0, erros: 0 }
  const antes = estadoRev(r)
  const agora = Date.now()
  r.tentativas += 1
  if (acertou) r.acertos += 1
  else r.erros += 1
  r.ok = acertou
  r.ultima = agora
  // a alternativa marcada, para a tela do bloco mostrar a questão como o aluno a deixou
  if (escolha) r.escolha = escolha
  else delete r.escolha
  if (!acertou) {
    // primeiro erro: já pode ser revisado agora; errou de novo (já estava na revisão): só amanhã
    r.emRevisao = true
    r.caixa = 0
    r.vence = antes.em ? inicioDoDiaEm(1) : agora
    delete r.dominada
  } else if (antes.em) {
    if (antes.vence <= agora) {
      const caixa = antes.caixa + 1
      if (caixa > INTERVALOS_DIAS.length) {
        r.emRevisao = false
        r.caixa = caixa
        r.vence = null
        r.dominada = true
      } else {
        r.emRevisao = true
        r.caixa = caixa
        r.vence = venceDaCaixa(caixa, e.plano && !e.plano.removido ? e.plano.prova : null)
      }
    } else {
      // acertou antes do dia marcado (por exemplo, num simulado): o calendário não anda
      r.emRevisao = true
      r.caixa = antes.caixa
      r.vence = antes.vence
    }
  }
  e.respostas[idQuestao] = r
  const d = hoje()
  e.dias[d] = (e.dias[d] || 0) + 1
  gravar(e)
  return r
}

export function marcarLido(idBloco, lido = true) {
  const e = ler()
  if (lido) e.lidos[idBloco] = Date.now()
  else delete e.lidos[idBloco]
  gravar(e)
}

/** Plano de estudos do aluno (ou null se não tem). */
export function lerPlano() {
  const p = ler().plano
  return p && !p.removido ? p : null
}

/** Salva o plano (ou apaga, com null). Apagar deixa uma marca com data para a remoção também valer em outros aparelhos. */
export function salvarPlano(plano) {
  const e = ler()
  e.plano = plano ? { ...plano, atualizado: Date.now() } : { removido: true, atualizado: Date.now() }
  gravar(e)
}

/** Treino do TAF do aluno (ou null se não tem). */
export function lerTaf() {
  const t = ler().taf
  return t && !t.removido ? t : null
}

/** Salva o treino do TAF (ou apaga, com null). */
export function salvarTaf(taf) {
  const e = ler()
  e.taf = taf ? { ...taf, atualizado: Date.now() } : { removido: true, atualizado: Date.now() }
  gravar(e)
}

/** Histórico dos testes do TAF (do mais antigo ao mais novo). */
export function lerHistoricoTaf() {
  const h = ler().tafHist
  return Array.isArray(h) ? h : []
}

/** Guarda um resultado de teste no histórico (vale mesmo sem treino montado). */
export function registrarTaf(teste, valor, sexo) {
  const v = Number(valor)
  if (!Number.isFinite(v)) return
  const e = ler()
  const h = Array.isArray(e.tafHist) ? e.tafHist : []
  h.push({ q: Date.now(), t: teste, v, s: sexo === 'F' ? 'F' : 'M' })
  e.tafHist = h.slice(-300)
  gravar(e)
}

/** Último resultado guardado de cada teste (para preencher o nível de quem ainda não montou o treino). */
export function ultimoNivelTaf() {
  const n = {}
  for (const x of lerHistoricoTaf()) n[x.t] = x.v
  return Object.keys(n).length ? n : null
}

/** Guarda o bloco que o aluno abriu por último (para o botão "continuar de onde parei"). */
export function registrarPosicao(materia, aula, bloco) {
  const e = ler()
  e.ultimo = { materia, aula, bloco: Number(bloco), quando: Date.now() }
  gravar(e)
}

export const blocoLido = (idBloco) => Boolean(ler().lidos[idBloco])

/** Questões na revisão espaçada cujo dia já chegou (as mais atrasadas primeiro): alimentam a aba Revisão. */
export function idsParaRevisar() {
  const { respostas } = ler()
  const agora = Date.now()
  return Object.entries(respostas)
    .map(([id, r]) => [id, estadoRev(r)])
    .filter(([, x]) => x.em && x.vence <= agora)
    .sort((a, b) => a[1].vence - b[1].vence)
    .map(([id]) => id)
}

/** Resumo da revisão espaçada: o que vence hoje, o que está agendado, a próxima data e o que já foi dominado. */
export function resumoRevisao() {
  const { respostas } = ler()
  const agora = Date.now()
  let hojeN = 0
  let agendadas = 0
  let proxima = null
  let dominadas = 0
  for (const r of Object.values(respostas)) {
    if (r.dominada) dominadas += 1
    const x = estadoRev(r)
    if (!x.em) continue
    if (x.vence <= agora) hojeN += 1
    else {
      agendadas += 1
      if (proxima === null || x.vence < proxima) proxima = x.vence
    }
  }
  return { hoje: hojeN, agendadas, proxima, dominadas }
}

/** Caixa (0 a 7) em que a questão está na revisão espaçada. */
export const caixaDaQuestao = (id) => estadoRev(ler().respostas[id] || {}).caixa

export function sequenciaDeDias() {
  const { dias } = ler()
  let dia = new Date()
  // se ainda não estudou hoje, a sequência conta a partir de ontem
  if (!dias[chaveDia(dia)]) dia.setDate(dia.getDate() - 1)
  let n = 0
  while (dias[chaveDia(dia)]) {
    n += 1
    dia.setDate(dia.getDate() - 1)
  }
  return n
}

export function zerarProgresso() {
  limparLocal({ manterCaderno: true }) // favoritas e anotações são do aluno, não são "progresso": ficam
  avisar('zerou')
}

/** Apaga o progresso deste aparelho sem avisar a nuvem (usado ao sair da conta). */
export function limparLocal({ manterCaderno = false } = {}) {
  if (!manterCaderno) {
    try {
      localStorage.removeItem(CHAVE_CADERNO)
    } catch {
      /* nada a apagar */
    }
  }
  try {
    localStorage.setItem(CHAVE, JSON.stringify(vazio()))
  } catch {
    /* sem espaço: segue */
  }
  apagarRascunhoSimulado()
  try {
    localStorage.removeItem(CHAVE_CARTOES)
  } catch {
    /* nada a apagar */
  }
}

// ---- Acesso cru para a sincronização: o que vale levar para a nuvem (rascunho de simulado e tema ficam só no aparelho)
export function lerParaNuvem() {
  return { progresso: ler(), cartoes: lerCartoes(), caderno: lerCaderno() }
}

/** Grava neste aparelho o resultado de uma mesclagem, sem disparar nova sincronização. */
export function gravarDaNuvem({ progresso: p, cartoes: c, caderno: d }) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify({ ...vazio(), ...p }))
    localStorage.setItem(CHAVE_CARTOES, JSON.stringify(c || {}))
    localStorage.setItem(CHAVE_CADERNO, JSON.stringify(d || {}))
  } catch {
    /* sem espaço: segue */
  }
}

// ---- Flashcards: quatro respostas e intervalo que cresce até a prova (regras em agenda-cartoes.js)
const CHAVE_CARTOES = 'pxlt:cartoes:v1'

function lerCartoes() {
  try {
    const bruto = localStorage.getItem(CHAVE_CARTOES)
    return bruto ? JSON.parse(bruto) : {}
  } catch {
    return {}
  }
}

function gravarCartoes(c) {
  try {
    localStorage.setItem(CHAVE_CARTOES, JSON.stringify(c))
  } catch {
    /* sem espaço: segue sem salvar */
  }
  avisar('mudou')
}

/** Estado de todos os flashcards já vistos: { idCartao: { caixa, intervalo, facilidade, vence, vistas, acertos, lapsos, dominado } }. */
export const estadoCartoes = () => {
  const todos = lerCartoes()
  const agora = Date.now()
  return Object.fromEntries(Object.entries(todos).map(([id, c]) => [id, normalizarCartao(c, agora)]))
}

const provaDoPlano = () => lerPlano()?.prova || null

/**
 * Registra a resposta do aluno a um flashcard e devolve o novo estado.
 * `nota`: 'errei' | 'dificil' | 'bom' | 'facil' (true vale "bom" e false vale "errei", como era antes dos quatro botões).
 */
export function registrarCartao(id, nota) {
  const resposta = nota === true ? 'bom' : nota === false ? 'errei' : nota
  const todos = lerCartoes()
  const c = proximoCartao(todos[id], resposta, { prova: provaDoPlano() })
  todos[id] = c
  gravarCartoes(todos)
  return c
}

/** Em quantos dias o flashcard volta se o aluno responder `nota` agora (para mostrar nos botões). */
export function diasParaVoltar(id, nota) {
  return intervaloPrevistoCartao(lerCartoes()[id], nota, { prova: provaDoPlano() })
}

/**
 * Situação de um grupo de flashcards: novos (nunca vistos), para hoje (venceram) e firmes (intervalo de 21 dias ou mais, ainda não vencidos).
 * `ids` é a lista de ids do grupo.
 */
export function resumoCartoes(ids) {
  const todos = lerCartoes()
  const agora = Date.now()
  let novos = 0
  let hojeN = 0
  let dominados = 0
  let proxima = null
  for (const id of ids) {
    const bruto = todos[id]
    if (!bruto) {
      novos += 1
      continue
    }
    const c = normalizarCartao(bruto, agora)
    if (venceuCartao(c, agora)) hojeN += 1
    else {
      if (ehFirme(c, agora)) dominados += 1
      if (proxima === null || c.vence < proxima) proxima = c.vence
    }
  }
  return { novos, hoje: hojeN, dominados, proxima }
}

// ---- Meta diária, sequência de dias e estatísticas dos flashcards (regras em metas-cartoes.js)

/** Conta um flashcard respondido hoje (na primeira vez que aparece na sessão, em qualquer modo de estudo). */
export function contarCartaoHoje() {
  const e = ler()
  const dias = { ...(e.diasCartoes || {}) }
  dias[hoje()] = (Number(dias[hoje()]) || 0) + 1
  e.diasCartoes = dias
  gravar(e)
}

/** Meta diária de flashcards (20 se o aluno nunca mudou). */
export const metaCartoes = () => normalizarMeta(ler().metaCartoes?.valor)

export function definirMetaCartoes(valor) {
  const e = ler()
  e.metaCartoes = { valor: normalizarMeta(valor), atualizado: Date.now() }
  gravar(e)
}

/** Ritmo e números do aluno nos flashcards: hoje, meta, sequências, semana, vistos, firmes e taxa de acerto. */
export function estatisticasCartoes() {
  const e = ler()
  const r = ritmoCartoes(e.diasCartoes, e.metaCartoes?.valor, hoje())
  const todos = estadoCartoes()
  const agora = Date.now()
  let vistos = 0
  let firmes = 0
  let respostas = 0
  let acertos = 0
  for (const c of Object.values(todos)) {
    if (!(c.vistas > 0)) continue
    vistos += 1
    if (ehFirme(c, agora)) firmes += 1
    respostas += c.vistas
    acertos += Math.min(c.acertos || 0, c.vistas)
  }
  return { ...r, vistos, firmes, taxa: respostas ? Math.round((acertos / respostas) * 100) : null }
}

// ---- Simulado em andamento (rascunho): guarda as respostas e a hora de início, para retomar se o app fechar
const CHAVE_RASCUNHO = 'pxlt:simulado:rascunho:v1'

export function salvarRascunhoSimulado(dados) {
  try {
    localStorage.setItem(CHAVE_RASCUNHO, JSON.stringify(dados))
  } catch {
    /* sem espaço: segue sem rascunho */
  }
}

export function lerRascunhoSimulado() {
  try {
    const bruto = localStorage.getItem(CHAVE_RASCUNHO)
    return bruto ? JSON.parse(bruto) : null
  } catch {
    return null
  }
}

export function apagarRascunhoSimulado() {
  try {
    localStorage.removeItem(CHAVE_RASCUNHO)
  } catch {
    /* nada a apagar */
  }
}

/** Guarda o resultado de um simulado concluído: { quando, total, pontos, maximo, acerto, tempoMs, limiteMs }. */
export function registrarSimulado(resumo) {
  const e = ler()
  e.simulados = [resumo, ...(e.simulados || [])].slice(0, 30)
  gravar(e)
}

// ---- Caderno: questões guardadas (favoritas) e anotações pessoais, por questão. Sincroniza com a conta.
// { idQuestao: { fav: true/false, nota: 'texto', atualizado: quando } }. Quem apaga também deixa registro (fav falso, nota vazia),
// para a remoção valer nos outros aparelhos.
const CHAVE_CADERNO = 'pxlt:caderno:v1'
export const MAX_NOTA = 600

function lerCaderno() {
  try {
    const bruto = JSON.parse(localStorage.getItem(CHAVE_CADERNO) || '{}')
    return bruto && typeof bruto === 'object' && !Array.isArray(bruto) ? bruto : {}
  } catch {
    return {}
  }
}

function gravarCaderno(c) {
  try {
    localStorage.setItem(CHAVE_CADERNO, JSON.stringify(c))
  } catch {
    /* sem espaço ou modo privado: segue sem salvar */
  }
  avisar('mudou')
}

/** Estado de uma questão no caderno: { fav, nota }. */
export function estadoCaderno(id) {
  const x = lerCaderno()[id]
  return { fav: x?.fav === true, nota: typeof x?.nota === 'string' ? x.nota : '' }
}

export function definirFavorita(id, fav) {
  const c = lerCaderno()
  c[id] = { ...(c[id] || {}), fav: Boolean(fav), nota: estadoCaderno(id).nota, atualizado: Date.now() }
  gravarCaderno(c)
}

export function salvarNota(id, nota) {
  const c = lerCaderno()
  c[id] = { ...(c[id] || {}), fav: estadoCaderno(id).fav, nota: String(nota || '').slice(0, MAX_NOTA), atualizado: Date.now() }
  gravarCaderno(c)
}

// ---- Marcas e anotações dos flashcards (mesmo caderno das questões, que sincroniza com a conta): { dif: true } marca o flashcard como difícil.
/** Marca e anotação de um flashcard: { dificil, nota }. */
export function marcaDoCartao(id) {
  const x = lerCaderno()[id]
  return { dificil: x?.dif === true, nota: typeof x?.nota === 'string' ? x.nota : '' }
}

export function definirDificil(id, dificil) {
  const c = lerCaderno()
  const { dif: _antigo, ...resto } = c[id] || {}
  c[id] = { ...resto, ...(dificil ? { dif: true } : {}), fav: c[id]?.fav === true, nota: marcaDoCartao(id).nota, atualizado: Date.now() }
  gravarCaderno(c)
}

export function salvarNotaCartao(id, nota) {
  const c = lerCaderno()
  c[id] = { ...(c[id] || {}), fav: c[id]?.fav === true, nota: String(nota || '').slice(0, MAX_NOTA), atualizado: Date.now() }
  gravarCaderno(c)
}

/** Ids dos flashcards marcados como difíceis. */
export const idsDificeis = () =>
  Object.entries(lerCaderno())
    .filter(([id, v]) => /^[cfl]\d/.test(id) && v && v.dif === true)
    .map(([id]) => id)

/** Itens que o aluno guardou ou anotou, do mais recente para o mais antigo. */
export function itensDoCaderno() {
  return Object.entries(lerCaderno())
    .filter(([id, v]) => /^a\d/.test(id) && v && (v.fav === true || (typeof v.nota === 'string' && v.nota.trim())))
    .map(([id, v]) => ({ id, fav: v.fav === true, nota: typeof v.nota === 'string' ? v.nota : '', atualizado: Number(v.atualizado) || 0 }))
    .sort((a, b) => b.atualizado - a.atualizado)
}
