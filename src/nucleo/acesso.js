// Acesso pago: guarda se este aluno tem assinatura ativa. A resposta de verdade vem do servidor (função acesso_ativo do banco);
// aqui só fica uma cópia para o app funcionar sem internet e não perguntar toda hora.
import { COBRANCA, AULAS_GRATIS } from './config.js'
import { temSessao, chamarFuncao, iniciarTeste } from './nuvem.js'

const CH = 'pxlt:acesso:v1'
const CACHE_PAGO = 'pxlt-pago' // cópia das aulas pagas para uso sem internet (some ao sair da conta ou se a assinatura acabar)
const ENTRE_CONSULTAS_MS = 10 * 60 * 1000
const CH_QUER_TESTE = 'pxlt:quer-teste' // a pessoa pediu o teste grátis e ainda precisa confirmar o e-mail

export class ErroSemAcesso extends Error {
  constructor() {
    super('Este conteúdo faz parte da assinatura.')
    this.tipo = 'sem-acesso'
  }
}

function ler() {
  try {
    return JSON.parse(localStorage.getItem(CH) || 'null')
  } catch {
    return null
  }
}
function gravar(v) {
  try {
    if (v) localStorage.setItem(CH, JSON.stringify(v))
    else localStorage.removeItem(CH)
  } catch {
    /* sem armazenamento: vale só até fechar o app */
  }
}
const avisar = () => {
  try {
    window.dispatchEvent(new CustomEvent('pxlt:acesso'))
  } catch {
    /* sem janela (testes) */
  }
}

export async function limparCopiaPaga() {
  try {
    if ('caches' in self) await caches.delete(CACHE_PAGO)
  } catch {
    /* ignora */
  }
}

/** O aluno pode ver o conteúdo pago agora? Sem cobrança ligada, todo mundo pode. */
export function temAcesso() {
  if (!COBRANCA) return true
  const r = ler()
  return Boolean(r?.ativo && r.valida_ate && new Date(r.valida_ate).getTime() > Date.now())
}

/** Dados da assinatura PAGA para mostrar na tela da conta (ou null). Quem está no teste grátis não conta aqui. */
export function dadosAssinatura() {
  const r = ler()
  return r?.ativo && !r.teste && temAcesso() ? r : null
}

/** Está dentro dos 7 dias do teste grátis? Devolve { valida_ate, diasRestantes, dia } ou null. */
export function dadosTeste() {
  const r = ler()
  if (!COBRANCA || !r?.ativo || !r.teste || !temAcesso()) return null
  const resta = new Date(r.valida_ate).getTime() - Date.now()
  const diasRestantes = Math.max(1, Math.ceil(resta / 86400000))
  return { valida_ate: r.valida_ate, diasRestantes, dia: Math.min(7, Math.max(1, 8 - diasRestantes)) }
}

/** Assinante de verdade (não é o teste): é quem pode guardar as aulas para estudar sem internet. */
export const ehAssinante = () => temAcesso() && !dadosTeste()

/** O servidor diz que esta conta ainda pode começar o teste? 'encerrado' = já usou os 7 dias. */
export function situacaoTeste() {
  const r = ler()
  if (!COBRANCA || !temSessao() || temAcesso()) return null
  if (r?.teste_encerrado) return 'encerrado'
  return r?.teste_disponivel ? 'disponivel' : null
}

export const pediuTeste = () => {
  try {
    return localStorage.getItem(CH_QUER_TESTE) === '1'
  } catch {
    return false
  }
}
export function marcarPedidoDeTeste(sim) {
  try {
    if (sim) localStorage.setItem(CH_QUER_TESTE, '1')
    else localStorage.removeItem(CH_QUER_TESTE)
  } catch {
    /* sem armazenamento: a pessoa começa o teste pelo botão da conta */
  }
}

/** Começa os 7 dias (a conta precisa ter o e-mail confirmado). Devolve o novo estado. */
export async function comecarTeste() {
  const r = await iniciarTeste()
  marcarPedidoDeTeste(false)
  gravar({ ativo: Boolean(r?.ativo), status: r?.status || null, plano: r?.plano || null, valida_ate: r?.valida_ate || null, teste: Boolean(r?.teste), verificadoEm: Date.now() })
  ultima = Date.now()
  avisar()
  return ler()
}

export const aulaGratis = (aulaId) => AULAS_GRATIS.includes(String(aulaId).replace(/\.json$/, ''))

let ultima = 0
/** Pergunta ao servidor se há assinatura ativa. Sem internet, mantém o que já se sabia. */
export async function atualizarAcesso({ forcar = false } = {}) {
  if (!COBRANCA) return null
  if (!forcar && Date.now() - ultima < ENTRE_CONSULTAS_MS) return ler()
  const antes = temAcesso()
  const situacaoAntes = situacaoTeste()
  if (!temSessao()) {
    gravar(null)
    if (antes) {
      await limparCopiaPaga()
      avisar()
    }
    return null
  }
  try {
    let r = await chamarFuncao('acesso_ativo')
    // quem pediu o teste no cadastro e acabou de confirmar o e-mail: os 7 dias começam sozinhos
    if (!r?.ativo && r?.teste_disponivel && pediuTeste()) {
      try {
        r = await iniciarTeste()
        marcarPedidoDeTeste(false)
      } catch {
        /* tenta de novo na próxima conferência */
      }
    }
    ultima = Date.now()
    gravar({
      ativo: Boolean(r?.ativo), status: r?.status || null, plano: r?.plano || null, valida_ate: r?.valida_ate || null,
      teste: Boolean(r?.teste), teste_disponivel: Boolean(r?.teste_disponivel), teste_encerrado: Boolean(r?.teste_encerrado), verificadoEm: Date.now(),
    })
    const agora = temAcesso()
    if (!agora) await limparCopiaPaga()
    if (agora !== antes || situacaoAntes !== situacaoTeste()) avisar()
    return ler()
  } catch {
    return ler() // offline ou erro do servidor: continua com o que sabia
  }
}

/** Liga os gatilhos: ao abrir, ao entrar/sair da conta, ao voltar para o app e quando a internet volta. */
export function iniciarAcesso() {
  if (!COBRANCA) return
  atualizarAcesso({ forcar: true })
  window.addEventListener('pxlt:sessao', () => atualizarAcesso({ forcar: true }))
  window.addEventListener('online', () => atualizarAcesso({ forcar: true }))
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') atualizarAcesso()
  })
}

/** Ao sair da conta: esquece a assinatura e apaga as aulas pagas guardadas neste aparelho. */
export async function limparAcesso() {
  gravar(null)
  marcarPedidoDeTeste(false)
  ultima = 0
  await limparCopiaPaga()
  avisar()
}

export { CACHE_PAGO }
