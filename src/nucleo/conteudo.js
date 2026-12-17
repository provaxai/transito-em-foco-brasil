// Carrega o conteúdo (JSON) da pasta /conteudo. Nada de aula fica dentro do código:
// para criar uma aula ou matéria nova, basta adicionar arquivos JSON e registrá-los
// em materias.json / materia.json.

import { COBRANCA, AULAS_GRATIS } from './config.js'
import { temAcesso, ehAssinante, ErroSemAcesso, limparCopiaPaga, atualizarAcesso, CACHE_PAGO } from './acesso.js'
import { tokenAtual } from './nuvem.js'

const BASE = '/conteudo'
const cache = new Map()

// Com a cobrança ligada, as aulas (menos as grátis), a busca e os cartões completos NÃO ficam no site: só o servidor entrega,
// para quem tem assinatura ativa (api/conteudo.js). Para quem não assina, a busca e os cartões têm uma versão de amostra pública.
const PAGO = /^([\w-]+)\/(aula-\d+|busca|flashcards)\.json$/
function arquivoPago(caminho) {
  const m = COBRANCA && caminho.match(PAGO)
  if (!m || AULAS_GRATIS.includes(m[2])) return null
  return { pasta: m[1], tipo: m[2], arquivo: `${m[2]}.json` }
}

async function buscarPublico(caminho) {
  const resp = await fetch(`${BASE}/${caminho}`)
  if (!resp.ok) throw new Error(`Não consegui abrir ${caminho} (${resp.status})`)
  return resp.json()
}

async function buscarPago({ pasta, arquivo }) {
  const chave = `/__pago/${pasta}/${arquivo}`
  const guardas = 'caches' in self ? await caches.open(CACHE_PAGO) : null
  const copia = async () => (guardas ? (await guardas.match(chave))?.json() : null)
  const token = await tokenAtual()
  if (!token) {
    const g = await copia() // sem sessão utilizável (por exemplo, sem internet com o token vencido)
    if (g) return g
    throw new ErroSemAcesso()
  }
  try {
    const resp = await fetch(`/api/conteudo?m=${encodeURIComponent(pasta)}&a=${encodeURIComponent(arquivo)}`, { headers: { Authorization: `Bearer ${token}` } })
    if (resp.status === 401 || resp.status === 403) {
      await limparCopiaPaga()
      atualizarAcesso({ forcar: true })
      throw new ErroSemAcesso()
    }
    if (!resp.ok) throw new Error(`Não consegui abrir ${arquivo} (${resp.status})`)
    if (guardas && ehAssinante()) guardas.put(chave, resp.clone()) // o teste grátis não guarda cópia para estudar sem internet
    return await resp.json()
  } catch (e) {
    if (e instanceof ErroSemAcesso) throw e
    const g = await copia() // falha de rede ou do servidor: usa a cópia guardada
    if (g) return g
    throw e
  }
}

async function json(caminho) {
  if (cache.has(caminho)) return cache.get(caminho)
  let dados
  const pago = arquivoPago(caminho)
  if (!pago) dados = await buscarPublico(caminho)
  else if (temAcesso()) dados = await buscarPago(pago)
  else if (pago.tipo === 'busca' || pago.tipo === 'flashcards') dados = await buscarPublico(`${pago.pasta}/${pago.tipo}-gratis.json`)
  else throw new ErroSemAcesso()
  cache.set(caminho, dados)
  return dados
}

// quando o acesso muda (assinou, venceu, saiu da conta), o que estava na memória pode ser a versão errada
if (typeof window !== 'undefined') window.addEventListener('pxlt:acesso', () => cache.clear())

export const listarMaterias = async () => (await json('materias.json')).materias.filter((m) => m.ativa)

export async function carregarMateria(id) {
  const lista = await listarMaterias()
  const m = lista.find((x) => x.id === id)
  if (!m) throw new Error('Matéria não encontrada')
  return { ...m, ...(await json(`${m.pasta}/materia.json`)) }
}

export async function carregarAula(materiaId, aulaId) {
  const materia = await carregarMateria(materiaId)
  const ref = materia.aulas.find((a) => a.id === aulaId)
  if (!ref) throw new Error('Aula não encontrada')
  return { materia, aula: await json(`${materia.pasta}/${ref.arquivo}`) }
}

/** Tabela de infrações do CTB (gerada do texto da lei por scripts/gerar-infracoes.mjs). */
export const carregarInfracoes = async (materiaId) => {
  const materia = await carregarMateria(materiaId)
  return json(`${materia.pasta}/infracoes.json`)
}

export const carregarRadar = async (materiaId) => {
  const materia = await carregarMateria(materiaId)
  return json(`${materia.pasta}/radar-dados.json`)
}

/**
 * Índice leve da matéria: ids das questões de cada bloco, sem baixar as aulas.
 * Serve para contar progresso (início, trilha, estatísticas) em uma só requisição.
 * Se o arquivo indice.json não existir (conteúdo antigo), monta o índice lendo as aulas.
 */
export async function carregarIndice(materiaId) {
  const materia = await carregarMateria(materiaId)
  const chave = `${materia.pasta}/indice.json`
  if (cache.has('idx:' + chave)) return cache.get('idx:' + chave)
  let indice
  try {
    indice = await json(chave)
  } catch {
    indice = { versao: 1, aulas: {} }
    for (const ref of materia.aulas) {
      const aula = await json(`${materia.pasta}/${ref.arquivo}`)
      indice.aulas[ref.id] = { numero: aula.numero, blocos: aula.blocos.map((b) => ({ id: b.id, titulo: b.titulo, qs: b.questoes.map((q) => q.id), qt: b.questoes.filter((q) => !q.soSimulado).map((q) => q.id) })) }
    }
  }
  cache.set('idx:' + chave, indice)
  return indice
}

/** Ids de questões de uma aula (do índice). */
export const idsDaAula = (indice, aulaId) => (indice.aulas[aulaId]?.blocos || []).flatMap((b) => b.qs)

/** Só as questões que aparecem dentro dos blocos (sem as que só caem nos simulados). É o que conta no progresso da aula. */
export const idsDeTreino = (indice, aulaId) => (indice.aulas[aulaId]?.blocos || []).flatMap((b) => b.qt || b.qs)

/** Cartões de números e prazos da matéria (flashcards.json): { temas: [{id, nome}], cartoes: [{id, tema, p, r, aula, bloco, fonte}] }. */
export async function carregarCartoes(materiaId) {
  const materia = await carregarMateria(materiaId)
  return json(`${materia.pasta}/flashcards.json`)
}

/** Texto de lei e de estudo de todos os blocos (busca.json, ~2 MB: só é baixado quando o aluno abre a busca). */
export async function carregarBusca(materiaId) {
  const materia = await carregarMateria(materiaId)
  return json(`${materia.pasta}/busca.json`)
}

/** Questões (com aula e bloco de origem) só das aulas pedidas: baixa apenas esses arquivos. */
export async function questoesDasAulas(materiaId, aulaIds) {
  const materia = await carregarMateria(materiaId)
  const saida = []
  for (const ref of materia.aulas) {
    if (aulaIds && !aulaIds.includes(ref.id)) continue
    if (COBRANCA && !temAcesso() && !AULAS_GRATIS.includes(ref.id)) continue
    const aula = await json(`${materia.pasta}/${ref.arquivo}`)
    aula.blocos.forEach((bloco, i) => {
      bloco.questoes.forEach((q) => saida.push({ ...q, aulaId: aula.id, aulaNumero: aula.numero, blocoId: bloco.id, blocoIdx: i, blocoTitulo: bloco.titulo, _bloco: { lei: bloco.lei, pegadinhas: bloco.pegadinhas } }))
    })
  }
  return saida
}

/** Todas as questões de uma matéria (baixa todas as aulas: use só quando precisar mesmo). */
export const todasQuestoes = (materiaId) => questoesDasAulas(materiaId, null)

/** Lista de arquivos para o service worker guardar (uso offline). */
export async function urlsParaOffline() {
  const urls = [`${BASE}/materias.json`]
  for (const m of await listarMaterias()) {
    urls.push(`${BASE}/${m.pasta}/materia.json`, `${BASE}/${m.pasta}/radar-dados.json`, `${BASE}/${m.pasta}/indice.json`, `${BASE}/${m.pasta}/podcast.json`, `${BASE}/${m.pasta}/infracoes.json`)
    if (COBRANCA) urls.push(`${BASE}/${m.pasta}/flashcards-gratis.json`, `${BASE}/${m.pasta}/busca-gratis.json`)
    else urls.push(`${BASE}/${m.pasta}/flashcards.json`, `${BASE}/${m.pasta}/busca.json`)
    const materia = await carregarMateria(m.id)
    for (const a of materia.aulas) {
      if (!COBRANCA || AULAS_GRATIS.includes(a.id)) urls.push(`${BASE}/${m.pasta}/${a.arquivo}`)
    }
  }
  return urls
}

/** Para quem assina: baixa em segundo plano as aulas pagas que ainda não estão neste aparelho, para estudar sem internet. */
export async function baixarAulasPagas(aoProgredir) {
  if (!COBRANCA || !ehAssinante() || !navigator.onLine) return 0
  const guardas = 'caches' in self ? await caches.open(CACHE_PAGO) : null
  let baixadas = 0
  for (const m of await listarMaterias()) {
    const materia = await carregarMateria(m.id)
    const alvos = materia.aulas.filter((a) => !AULAS_GRATIS.includes(a.id)).map((a) => `${m.pasta}/${a.arquivo}`)
    alvos.push(`${m.pasta}/busca.json`, `${m.pasta}/flashcards.json`)
    for (const caminho of alvos) {
      const pago = arquivoPago(caminho)
      if (!pago || !ehAssinante()) continue
      if (guardas && (await guardas.match(`/__pago/${pago.pasta}/${pago.arquivo}`))) continue // já está guardado
      try {
        await json(caminho)
        baixadas += 1
        aoProgredir?.(baixadas)
      } catch {
        return baixadas // sem internet ou sem acesso: tenta de novo outro dia
      }
    }
  }
  return baixadas
}
