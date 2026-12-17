// Podcast das aulas: um episódio (conversa de uns 7 minutos) por aula. Este arquivo cuida do áudio; as telas ficam em src/telas/podcast.js.
// Um único elemento de áudio vive fora da tela: o episódio continua tocando quando o aluno troca de tela (como em um aplicativo de podcast)
// e as telas só mostram o estado. Tudo o que muda é avisado pelo evento "pxlt:podcast".
//  - Episódio grátis (aula de amostra, ou cobrança desligada): toca direto de /podcast/<matéria>/<arquivo>.
//  - Episódio pago: o app baixa pelo servidor (/api/podcast), que só entrega a quem tem assinatura ativa. O arquivo fica guardado neste aparelho
//    (mesmo cache das aulas pagas: some ao sair da conta ou se a assinatura acabar), então o episódio já ouvido toca sem internet.
import { COBRANCA, AULAS_GRATIS } from './config.js'
import { temAcesso, ehAssinante, ErroSemAcesso, limparCopiaPaga, atualizarAcesso, CACHE_PAGO } from './acesso.js'
import { medir } from './medir.js'
import { tokenAtual } from './nuvem.js'

export const VELOCIDADES = [1, 1.25, 1.5, 1.75, 2]
const CH_VEL = 'pxlt:pod:vel'
const CH_POS = 'pxlt:pod:pos:'

let audio = null
let urlObjeto = ''
let ultimoAviso = 0
let ultimoSalvo = 0
const est = { ep: null, meta: null, carregando: false, pronto: false, erro: '', semAcesso: false }

export const gratis = (aulaId) => !COBRANCA || AULAS_GRATIS.includes(aulaId)
/** Episódio de amostra (grátis para quem não assina): só faz sentido destacar quando a cobrança está ligada. */
export const amostra = (aulaId) => COBRANCA && AULAS_GRATIS.includes(aulaId)
export const liberado = (ep) => gratis(ep.aula) || temAcesso()

const avisar = () => {
  try {
    window.dispatchEvent(new CustomEvent('pxlt:podcast'))
  } catch {
    /* sem janela (testes) */
  }
}
const ler = (ch) => {
  try {
    return localStorage.getItem(ch)
  } catch {
    return null
  }
}
const gravar = (ch, v) => {
  try {
    if (v === null) localStorage.removeItem(ch)
    else localStorage.setItem(ch, String(v))
  } catch {
    /* sem armazenamento: vale só nesta tela */
  }
}

export function velocidade() {
  const v = Number(ler(CH_VEL))
  return VELOCIDADES.includes(v) ? v : 1
}

// ---- lista de episódios (índice público: public/conteudo/<matéria>/podcast.json)
const indices = new Map() // só guarda resposta certa: falha de rede nunca fica gravada como "sem episódios"
const emVoo = new Map()
const espera = (ms) => new Promise((r) => setTimeout(r, ms))

async function buscarIndice(pasta) {
  // tenta até 3 vezes (rede instável, app acabando de abrir, atualização do service worker)
  for (const atraso of [0, 700, 2000]) {
    if (atraso) await espera(atraso)
    try {
      const r = await fetch(`/conteudo/${pasta}/podcast.json`)
      if (r.status === 404) return [] // a matéria não tem podcast: resposta certa
      if (!r.ok) continue
      return ((await r.json()).episodios || []).map((e) => ({ ...e, pasta }))
    } catch {
      /* tenta de novo */
    }
  }
  return null // não conseguiu: não grava, para tentar de novo na próxima vez
}

export async function carregarEpisodios(pasta) {
  if (indices.has(pasta)) return indices.get(pasta)
  if (!emVoo.has(pasta)) {
    emVoo.set(
      pasta,
      buscarIndice(pasta).then((lista) => {
        emVoo.delete(pasta)
        if (lista) indices.set(pasta, lista)
        return lista || []
      }),
    )
  }
  return emVoo.get(pasta)
}
export const episodiosDaAula = (lista, aulaId) => lista.filter((e) => e.aula === aulaId)

// ---- elemento de áudio
function garantirAudio() {
  if (audio) return audio
  audio = new Audio()
  audio.preload = 'auto'
  audio.addEventListener('timeupdate', () => {
    const t = Date.now()
    if (t - ultimoAviso > 250) {
      ultimoAviso = t
      avisar()
    }
    if (est.ep && t - ultimoSalvo > 5000) {
      ultimoSalvo = t
      gravar(CH_POS + est.ep.arquivo, Math.floor(audio.currentTime))
    }
  })
  for (const e of ['play', 'pause', 'playing', 'waiting', 'seeked', 'durationchange']) audio.addEventListener(e, avisar)
  audio.addEventListener('play', () => medir('podcast_tocou'))
  audio.addEventListener('ended', () => {
    if (est.ep) gravar(CH_POS + est.ep.arquivo, null)
    avisar()
  })
  audio.addEventListener('error', () => {
    if (!audio.getAttribute('src')) return // limpar o áudio (encerrar) também dispara "error": ignora
    est.carregando = false
    est.erro = 'Não consegui tocar este episódio. Tente de novo.'
    avisar()
  })
  return audio
}

function soltarUrl() {
  if (urlObjeto) URL.revokeObjectURL(urlObjeto)
  urlObjeto = ''
}

// O arquivo inteiro é baixado e toca a partir da memória do aparelho (blob): assim o avanço e o retorno funcionam em qualquer navegador,
// inclusive o Safari do iPhone, que não toca áudio de um endereço que não responda a pedidos de pedaços (Range).
async function resolverUrl(ep) {
  const livre = gratis(ep.aula)
  const chave = `/__pago-podcast/${ep.pasta}/${ep.arquivo}?v=${ep.versao || 0}`
  const guardas = 'caches' in self ? await caches.open(CACHE_PAGO) : null
  const daCopia = async () => {
    const r = guardas ? await guardas.match(chave) : null
    return r ? URL.createObjectURL(await r.blob()) : ''
  }
  if (!livre && !temAcesso()) {
    const c = await daCopia() // assinatura vencida e sem internet para confirmar: usa a cópia guardada até a próxima conferência
    if (c) return (urlObjeto = c)
    throw new ErroSemAcesso()
  }
  const guardado = await daCopia()
  if (guardado) return (urlObjeto = guardado) // já baixado neste aparelho: não gasta internet de novo
  let pedido
  if (livre) pedido = [`/podcast/${ep.pasta}/${ep.arquivo}?v=${ep.versao || 0}`, {}]
  else {
    const token = await tokenAtual()
    if (!token) throw new ErroSemAcesso()
    pedido = [`/api/podcast?m=${encodeURIComponent(ep.pasta)}&a=${encodeURIComponent(ep.arquivo)}`, { headers: { Authorization: `Bearer ${token}` } }]
  }
  let resp
  try {
    resp = await fetch(...pedido)
  } catch {
    throw new Error('Sem internet, e este episódio ainda não foi guardado neste aparelho.')
  }
  if (!livre && (resp.status === 401 || resp.status === 403)) {
    await limparCopiaPaga()
    atualizarAcesso({ forcar: true })
    throw new ErroSemAcesso()
  }
  if (!resp.ok || !String(resp.headers.get('content-type') || '').includes('audio')) throw new Error(`Não consegui baixar o episódio agora (${resp.status}). Tente de novo.`)
  if (guardas && (livre || ehAssinante())) { // o teste grátis não guarda episódios pagos para ouvir sem internet
    try {
      await guardas.put(chave, resp.clone())
    } catch {
      /* sem espaço para guardar: toca mesmo assim, só não fica salvo */
    }
  }
  return (urlObjeto = URL.createObjectURL(await resp.blob()))
}

function mediaSession(ep, meta) {
  if (!('mediaSession' in navigator)) return
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: meta?.titulo || ep.titulo,
      artist: 'Prova X · Podcast',
      album: 'Legislação de Trânsito',
      artwork: [{ src: '/icons/icone-512-v2.png', sizes: '512x512', type: 'image/png' }],
    })
    navigator.mediaSession.setActionHandler('play', () => alternar())
    navigator.mediaSession.setActionHandler('pause', () => alternar())
    navigator.mediaSession.setActionHandler('seekbackward', () => pular(-15))
    navigator.mediaSession.setActionHandler('seekforward', () => pular(30))
  } catch {
    /* navegador sem suporte completo: segue sem os controles da tela de bloqueio */
  }
}

// ---- comandos
/** Estado atual, para as telas desenharem. */
export function estado() {
  const a = audio
  const tem = Boolean(a && est.ep)
  return {
    ep: est.ep,
    meta: est.meta,
    carregando: est.carregando,
    pronto: est.pronto,
    erro: est.erro,
    semAcesso: est.semAcesso,
    tocando: tem && !a.paused && !a.ended,
    terminou: tem && a.ended,
    pos: tem ? a.currentTime || 0 : 0,
    dur: (tem && Number.isFinite(a.duration) && a.duration) || est.ep?.duracao || 0,
    vel: velocidade(),
  }
}

/** Posição guardada de um episódio (segundos), para mostrar "continuar de 3:20". */
export function posicaoGuardada(ep) {
  const n = Number(ler(CH_POS + ep.arquivo))
  return Number.isFinite(n) && n > 5 && n < ep.duracao - 5 ? n : 0
}

/** Toca um episódio (ou continua o que já está carregado). `meta`: { titulo, href } só para mostrar no mini-player. */
export async function tocar(ep, meta = {}) {
  const a = garantirAudio()
  if (est.ep?.arquivo === ep.arquivo && est.pronto) {
    if (a.ended) a.currentTime = 0
    try {
      await a.play()
    } catch {
      /* o navegador pode exigir outro toque */
    }
    return
  }
  a.pause()
  soltarUrl()
  est.ep = ep
  est.meta = meta
  est.carregando = true
  est.pronto = false
  est.erro = ''
  est.semAcesso = false
  avisar()
  try {
    const url = await resolverUrl(ep)
    if (est.ep?.arquivo !== ep.arquivo) return // o aluno escolheu outro episódio enquanto este baixava
    await new Promise((ok, falha) => {
      a.addEventListener('loadedmetadata', ok, { once: true })
      a.addEventListener('error', () => falha(new Error('Não consegui abrir o áudio.')), { once: true })
      a.src = url
      a.playbackRate = velocidade()
    })
    const salvo = posicaoGuardada(ep)
    if (salvo && salvo < a.duration - 5) a.currentTime = salvo
    est.pronto = true
    est.carregando = false
    mediaSession(ep, meta)
    avisar()
    await a.play()
  } catch (e) {
    est.carregando = false
    if (e instanceof ErroSemAcesso) {
      est.semAcesso = true
      est.erro = 'Este episódio faz parte da assinatura.'
    } else if (e?.name === 'NotAllowedError') {
      est.erro = '' // o navegador pediu um novo toque: o áudio já está pronto, é só tocar em ▶
    } else {
      est.erro = e?.message || 'Não consegui tocar este episódio.'
    }
  }
  avisar()
}

/** Pausa ou continua o episódio atual. */
export async function alternar() {
  if (!est.ep) return
  if (est.pronto && audio && !audio.paused && !audio.ended) audio.pause()
  else await tocar(est.ep, est.meta)
}

export function pular(segundos) {
  if (!audio || !est.pronto) return
  audio.currentTime = Math.max(0, Math.min((audio.duration || 0) - 0.5, audio.currentTime + segundos))
}

export function irPara(segundos) {
  if (!audio || !est.pronto) return
  audio.currentTime = Math.max(0, Math.min(audio.duration || 0, segundos))
}

/** Passa para a próxima velocidade (1×, 1,25×, 1,5×, 1,75×, 2×) e volta ao 1×. */
export function mudarVelocidade() {
  const i = VELOCIDADES.indexOf(velocidade())
  const nova = VELOCIDADES[(i + 1) % VELOCIDADES.length]
  gravar(CH_VEL, nova)
  if (audio) audio.playbackRate = nova
  avisar()
  return nova
}

/** Fecha o episódio atual (botão do mini-player). */
export function encerrar() {
  if (audio) {
    audio.pause()
    audio.removeAttribute('src')
    audio.load()
  }
  soltarUrl()
  est.ep = null
  est.meta = null
  est.pronto = false
  est.carregando = false
  est.erro = ''
  if ('mediaSession' in navigator) {
    try {
      navigator.mediaSession.metadata = null
    } catch {
      /* ignora */
    }
  }
  avisar()
}

// se a assinatura acabar ou o aluno sair da conta, o episódio pago que estava tocando para
if (typeof window !== 'undefined') window.addEventListener('pxlt:acesso', () => est.ep && !liberado(est.ep) && encerrar())
