// Medição de uso do app, sem identificar ninguém. Cada evento guarda só: o tipo, o nome da tela ou da aula, um número (por exemplo,
// os acertos) e se a pessoa está sem conta, com conta grátis ou assinante. Sem nome, e-mail, id de usuário nem IP.
// Cada tipo de evento conta uma vez por visita (aba aberta). Respeita o sinal "Não rastrear" do navegador.
// Para o dono do app não contar nos próprios usos: abrir uma vez  https://app.provaxai.com.br/?nao-medir=1  em cada aparelho (e ?nao-medir=0 desfaz).
// Cada visita leva um código aleatório que some ao fechar a aba (coluna visita, migração 0013).
// Tabela: public.eventos_app (supabase/migracoes/0004). Para ler os números: docs/medicao-do-app.md.
import { temSessao } from './nuvem.js'
import { temAcesso, dadosTeste } from './acesso.js'

const ENDERECO = 'https://lcojdyrlvsmyehtqrpqp.supabase.co/rest/v1/eventos_app'
const CHAVE_PUBLICA = 'sb_publishable_wm5Y8eFatqwfssYKtiLuBw_xzQtRCz0'
const vistos = new Set()

// o dono do app abre uma vez  https://app.provaxai.com.br/?nao-medir=1  em cada aparelho dele (e ?nao-medir=0 para voltar a contar)
try {
  const q = new URLSearchParams(location.search).get('nao-medir')
  if (q === '1') localStorage.setItem('pxlt:nao-medir', '1')
  if (q === '0') localStorage.removeItem('pxlt:nao-medir')
} catch {
  /* sem armazenamento: segue */
}

const so = (t) => String(t ?? '').toLowerCase().normalize('NFD').replace(/[^a-z0-9-]/g, '').slice(0, 30)

function permitido() {
  try {
    if (navigator.doNotTrack === '1' || window.doNotTrack === '1') return false
    if (localStorage.getItem('pxlt:nao-medir') === '1') return false
  } catch {
    /* sem acesso ao armazenamento: segue */
  }
  // só no app de verdade: testes locais e pré-visualizações não entram na contagem
  return /(^|\.)provaxai\.com\.br$/.test(location.hostname)
}

/** Quem chega do resultado do teste da página de vendas (?de=teste): conta "Aula 1 iniciada" no mesmo funil do teste.
 *  Tabela public.eventos_landing (migração 0009). Uma vez por visita, sem identificar ninguém. */
export function medirAula1DoTeste() {
  try {
    if (!permitido()) return
    const q = new URLSearchParams(location.search)
    if (q.get('de') !== 'teste' || sessionStorage.getItem('pxlt_l_aula1_iniciada')) return
    sessionStorage.setItem('pxlt_l_aula1_iniciada', '1')
    const corpo = { evento: 'aula1_iniciada' }
    const origem = so(q.get('utm_source'))
    if (origem) corpo.origem = origem
    fetch(ENDERECO.replace('eventos_app', 'eventos_landing'), {
      method: 'POST',
      keepalive: true,
      headers: { apikey: CHAVE_PUBLICA, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify(corpo),
    }).catch(() => {})
  } catch {
    /* medir nunca pode atrapalhar o estudo */
  }
}

/** Código aleatório da visita: vive só na aba aberta (sessionStorage) e some quando ela fecha. Não liga a visita a pessoa, conta, e-mail ou IP. */
function codigoDaVisita() {
  try {
    let v = sessionStorage.getItem('pxlt_visita')
    if (!v) {
      v = Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => (b % 36).toString(36)).join('')
      sessionStorage.setItem('pxlt_visita', v)
    }
    return v
  } catch {
    return null
  }
}

export function medir(evento, { detalhe = null, valor = null } = {}) {
  try {
    if (!permitido()) return
    const d = detalhe === null ? null : so(detalhe)
    const chave = `${evento}|${d || ''}`
    try {
      if (sessionStorage.getItem(`pxlt_m_${chave}`)) return
      sessionStorage.setItem(`pxlt_m_${chave}`, '1')
    } catch {
      if (vistos.has(chave)) return
      vistos.add(chave)
    }
    const corpo = { evento, acesso: !temSessao() ? 'sem_conta' : dadosTeste() ? 'teste' : temAcesso() ? 'assinante' : 'gratis' }
    if (d) corpo.detalhe = d
    const visita = codigoDaVisita()
    if (visita) corpo.visita = visita
    if (Number.isFinite(valor)) corpo.valor = Math.max(0, Math.min(1000, Math.round(valor)))
    fetch(ENDERECO, {
      method: 'POST',
      keepalive: true,
      headers: { apikey: CHAVE_PUBLICA, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify(corpo),
    }).catch(() => {})
  } catch {
    /* medir nunca pode atrapalhar o estudo */
  }
}
