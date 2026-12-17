// Junta o progresso de dois lugares (este aparelho e a nuvem) sem perder nada de nenhum dos dois.
// Funções puras, sem acesso ao navegador: por isso dá para testá-las com um simples script do Node.
//
// Regras:
//  - respostas: vale o registro da resposta MAIS RECENTE (ele já traz a caixa da revisão espaçada); os contadores
//    (tentativas, acertos, erros) ficam com o maior valor visto, para não encolher o histórico;
//  - lidos: junta os blocos lidos (vale a data mais recente);
//  - dias: para cada dia, vale o maior número de questões respondidas;
//  - diasCartoes: para cada dia, vale o maior número de flashcards respondidos; metaCartoes: vale a mais recente;
//  - ultimo (onde parou): vale o mais recente;
//  - plano de estudos: vale o mais recente (a remoção também é um registro com data);
//  - treino do TAF: vale o mais recente, somando as sessões já feitas;
//  - histórico do TAF: junta os dois lados, sem repetir;
//  - simulados: junta os dois históricos, sem repetir, e guarda os 30 mais recentes;
//  - cartões: vale o registro mais recente de cada cartão (contadores com o maior valor);
//  - caderno (favoritas e anotações): vale o registro mais recente de cada questão; a anotação é copiada como texto simples (até 600 letras).

const num = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : 0)

function maisRecente(a, b, chave) {
  if (!a) return b
  if (!b) return a
  const ka = chave(a)
  const kb = chave(b)
  for (let i = 0; i < ka.length; i++) {
    if (ka[i] > kb[i]) return a
    if (ka[i] < kb[i]) return b
  }
  return a
}

function mesclarMapa(a = {}, b = {}, chave, contadores) {
  const saida = {}
  for (const id of new Set([...Object.keys(a || {}), ...Object.keys(b || {})])) {
    const x = a?.[id]
    const y = b?.[id]
    const escolhido = { ...maisRecente(x, y, chave) }
    for (const c of contadores) {
      const v = Math.max(num(x?.[c]), num(y?.[c]))
      if (v || c in escolhido) escolhido[c] = v
    }
    saida[id] = escolhido
  }
  return saida
}

const chaveResposta = (r) => [num(r.ultima), num(r.tentativas)]
const chaveCartao = (c) => [num(c.ultima), num(c.vistas), num(c.acertos)]

const TESTES_TAF = ['barra', 'shuttle', 'impulsao', 'abdominal', 'corrida']
// histórico do TAF: junta os dois lados sem repetir (mesmo instante e teste) e guarda os 300 mais recentes
function mesclarHistoricoTaf(a, b) {
  const mapa = new Map()
  for (const x of [...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])]) {
    if (!x || typeof x !== 'object' || !TESTES_TAF.includes(x.t)) continue
    const q = num(x.q)
    if (!q || !Number.isFinite(x.v)) continue
    mapa.set(`${q}-${x.t}`, { q, t: x.t, v: x.v, s: x.s === 'F' ? 'F' : 'M' })
  }
  return [...mapa.values()].sort((m, n) => m.q - n.q).slice(-300)
}

// treino do TAF: vale a configuração mais recente; as sessões já feitas (feitos) de qualquer lado são somadas
function mesclarTaf(a, b) {
  const novo = maisRecente(a || null, b || null, (t) => [num(t.atualizado)])
  if (!novo || novo.removido) return novo || null
  const feitos = {}
  for (const id of new Set([...Object.keys(a?.feitos || {}), ...Object.keys(b?.feitos || {})])) feitos[id] = Math.max(num(a?.feitos?.[id]), num(b?.feitos?.[id]))
  return { ...novo, feitos }
}

export function mesclarProgresso(a, b) {
  a = a || {}
  b = b || {}
  const lidos = {}
  for (const id of new Set([...Object.keys(a.lidos || {}), ...Object.keys(b.lidos || {})])) lidos[id] = Math.max(num(a.lidos?.[id]), num(b.lidos?.[id]))
  const dias = {}
  for (const d of new Set([...Object.keys(a.dias || {}), ...Object.keys(b.dias || {})])) dias[d] = Math.max(num(a.dias?.[d]), num(b.dias?.[d]))
  const diasCartoes = {}
  for (const d of new Set([...Object.keys(a.diasCartoes || {}), ...Object.keys(b.diasCartoes || {})])) diasCartoes[d] = Math.max(num(a.diasCartoes?.[d]), num(b.diasCartoes?.[d]))
  const ultimo = maisRecente(a.ultimo || null, b.ultimo || null, (u) => [num(u.quando)])
  const porQuando = new Map()
  // cada simulado é copiado campo a campo, só com números: dado vindo da nuvem nunca entra como veio
  for (const s of [...(a.simulados || []), ...(b.simulados || [])]) {
    if (!s || typeof s !== 'object') continue
    const quando = num(s.quando)
    if (!quando || porQuando.has(quando)) continue
    porQuando.set(quando, { quando, total: num(s.total), pontos: Number.isFinite(s.pontos) ? s.pontos : 0, maximo: num(s.maximo), acerto: num(s.acerto), tempoMs: num(s.tempoMs), limiteMs: num(s.limiteMs) })
  }
  const simulados = [...porQuando.values()].sort((x, y) => num(y.quando) - num(x.quando)).slice(0, 30)
  return {
    respostas: mesclarMapa(a.respostas, b.respostas, chaveResposta, ['tentativas', 'acertos', 'erros']),
    lidos,
    dias,
    diasCartoes,
    metaCartoes: maisRecente(a.metaCartoes || null, b.metaCartoes || null, (m) => [num(m.atualizado)]) || null,
    ultimo: ultimo || null,
    plano: maisRecente(a.plano || null, b.plano || null, (p) => [num(p.atualizado)]) || null,
    taf: mesclarTaf(a.taf, b.taf),
    tafHist: mesclarHistoricoTaf(a.tafHist, b.tafHist),
    simulados,
    versao: 1,
  }
}

export const mesclarCartoes = (a, b) => mesclarMapa(a, b, chaveCartao, ['vistas', 'acertos'])

const ID_QUESTAO = /^[\w-]{1,40}$/
const itemCaderno = (i) => (i && typeof i === 'object' ? { fav: i.fav === true, ...(i.dif === true ? { dif: true } : {}), nota: typeof i.nota === 'string' ? i.nota.slice(0, 600) : '', atualizado: num(i.atualizado) } : null)
export function mesclarCaderno(a, b) {
  const mapa = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {})
  const A = mapa(a)
  const B = mapa(b)
  const itens = []
  for (const id of new Set([...Object.keys(A), ...Object.keys(B)])) {
    if (!ID_QUESTAO.test(id)) continue
    const e = maisRecente(itemCaderno(A[id]), itemCaderno(B[id]), (i) => [i.atualizado])
    if (e) itens.push([id, e])
  }
  // no máximo 1000 questões: ficam as mexidas mais recentemente
  itens.sort((x, y) => y[1].atualizado - x[1].atualizado)
  return Object.fromEntries(itens.slice(0, 1000))
}

/** Documento da nuvem: { v: 1, progresso, cartoes, caderno }. Qualquer lado pode ser nulo (ainda sem dados). */
export function mesclarDocumentos(local, nuvem) {
  return {
    v: 1,
    progresso: mesclarProgresso(local?.progresso, nuvem?.progresso),
    cartoes: mesclarCartoes(local?.cartoes, nuvem?.cartoes),
    caderno: mesclarCaderno(local?.caderno, nuvem?.caderno),
  }
}

/** Texto canônico (chaves em ordem) para comparar dois documentos. */
export function canonico(x) {
  if (Array.isArray(x)) return '[' + x.map(canonico).join(',') + ']'
  if (x && typeof x === 'object') {
    return (
      '{' +
      Object.keys(x)
        .sort()
        .map((k) => JSON.stringify(k) + ':' + canonico(x[k]))
        .join(',') +
      '}'
    )
  }
  return JSON.stringify(x)
}

export const documentoVazio = () => ({ v: 1, progresso: mesclarProgresso({}, {}), cartoes: {}, caderno: {} })
