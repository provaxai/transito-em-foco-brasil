// Sincronização do progresso com a conta do aluno.
// O app continua funcionando 100% offline: tudo é gravado primeiro neste aparelho. Com conta, o progresso é
// enviado para a nuvem em segundo plano (alguns segundos depois de cada mudança) e reunido ao que já estava lá.
import { lerParaNuvem, gravarDaNuvem, aoMudarProgresso, limparLocal } from './armazenamento.js'
import { limparAcesso } from './acesso.js'
import { sessaoValida, buscarProgresso, enviarProgresso, temSessao, ErroNuvem } from './nuvem.js'
import { mesclarDocumentos, canonico, documentoVazio } from './mesclar.js'

const CH_ULTIMA = 'pxlt:sync:ultima' // quando a última sincronização deu certo
const CH_ZEROU = 'pxlt:sync:zerou' // zerou o progresso e a nuvem ainda não soube (por exemplo, sem internet)
const ESPERA_MS = 4000

let rodando = null
let repetir = false
let timer = null

const ler = (k) => {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
const gravar = (k, v) => {
  try {
    if (v === null) localStorage.removeItem(k)
    else localStorage.setItem(k, v)
  } catch {
    /* segue sem salvar */
  }
}

export const ultimaSincronizacao = () => Number(ler(CH_ULTIMA)) || 0
export const temAlteracaoPendente = () => ler(CH_ZEROU) !== null

function anunciar(detalhe) {
  try {
    window.dispatchEvent(new CustomEvent('pxlt:sync', { detail: detalhe }))
  } catch {
    /* sem janela (testes) */
  }
}

async function umaRodada() {
  const sessao = await sessaoValida()
  if (!sessao) return { ok: false, motivo: 'sem-sessao' }

  // zerou o progresso: a nuvem também deve ser zerada ANTES de qualquer mesclagem (senão os dados antigos voltariam)
  if (ler(CH_ZEROU) !== null) {
    await enviarProgresso({ ...documentoVazio(), caderno: lerParaNuvem().caderno }) // zerar o progresso não apaga favoritas e anotações
    gravar(CH_ZEROU, null)
    gravar(CH_ULTIMA, String(Date.now()))
    return { ok: true, mudouLocal: false, zerou: true }
  }

  const nuvem = await buscarProgresso()
  const local = lerParaNuvem()
  const mesclado = mesclarDocumentos(local, nuvem?.dados)
  const doLocal = mesclarDocumentos(local, null)
  let mudouLocal = false
  if (canonico(mesclado) !== canonico(doLocal)) {
    gravarDaNuvem(mesclado)
    mudouLocal = true
  }
  if (!nuvem || canonico(mesclado) !== canonico(mesclarDocumentos(nuvem.dados, null))) await enviarProgresso(mesclado)
  gravar(CH_ULTIMA, String(Date.now()))
  return { ok: true, mudouLocal }
}

/** Sincroniza agora. Nunca lança erro: devolve { ok, motivo?, mudouLocal? }. */
export async function sincronizar() {
  if (rodando) {
    repetir = true // chegou mudança no meio da rodada: faz outra logo depois
    return rodando
  }
  rodando = (async () => {
    let resultado
    try {
      anunciar({ estado: 'enviando' })
      resultado = await umaRodada()
    } catch (e) {
      resultado = { ok: false, motivo: e instanceof ErroNuvem ? e.tipo : 'outro', mensagem: e?.message }
    }
    anunciar({ estado: resultado.ok ? 'ok' : 'falhou', ...resultado })
    return resultado
  })()
  const r = await rodando
  rodando = null
  if (repetir) {
    repetir = false
    if (r.ok) return sincronizar()
  }
  return r
}

function agendar() {
  if (!temSessao()) return
  clearTimeout(timer)
  timer = setTimeout(sincronizar, ESPERA_MS)
}

/** Termina a conta neste aparelho: tenta enviar o que falta e depois apaga o progresso local. */
export async function prepararSaida() {
  clearTimeout(timer)
  if (!temSessao()) return { ok: true }
  return sincronizar()
}

export const apagarDadosLocais = () => {
  limparAcesso()
  limparLocal()
  gravar(CH_ULTIMA, null)
  gravar(CH_ZEROU, null)
}

/** Liga os gatilhos: mudança de progresso, volta da internet e volta para o app. Chamar uma vez ao abrir o app. */
export function iniciarSincronia() {
  aoMudarProgresso((tipo) => {
    if (!temSessao()) return
    if (tipo === 'zerou') {
      gravar(CH_ZEROU, String(Date.now()))
      clearTimeout(timer)
      sincronizar()
    } else {
      agendar()
    }
  })
  window.addEventListener('online', () => temSessao() && sincronizar())
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && temSessao() && Date.now() - ultimaSincronizacao() > 60000) sincronizar()
  })
  window.addEventListener('pxlt:sessao', () => {
    if (temSessao()) sincronizar()
  })
  if (temSessao()) sincronizar()
}
