// Lógica pura do aviso da Hotmart (webhook v2): dado o aviso e o registro atual do aluno, diz o que gravar.
// Não toca em rede nem em banco, por isso dá para testar no Node (scripts/assinatura/teste-hotmart.mjs).
// Usada pela função hotmart-webhook do Supabase (index.ts).

const DIA = 24 * 60 * 60 * 1000
export const FOLGA_DIAS = 3 // tolerância depois da data da próxima cobrança (cartão que atrasa um dia, etc.)

// Quanto tempo vale um pagamento quando o aviso não traz a data da próxima cobrança. Pelo nome do plano na Hotmart.
export function diasDoPlano(nome) {
  const n = String(nome || '').toLowerCase()
  if (n.includes('semestral')) return 185
  if (n.includes('trimestral')) return 95
  if (n.includes('mensal')) return 33 // plano antigo (só quem já assinou)
  // "Acesso 1 ano" (R$ 47, pagamento único), "Anual" e qualquer produto sem nome de plano: 1 ano de acesso
  return 370
}

const EVENTOS_ATIVAM = new Set(['PURCHASE_APPROVED', 'PURCHASE_COMPLETE'])
const EVENTOS_ENCERRAM = new Set(['PURCHASE_REFUNDED', 'PURCHASE_CHARGEBACK'])
const EVENTOS_ATUALIZAM_DATA = new Set(['SWITCH_PLAN', 'UPDATE_SUBSCRIPTION_CHARGE_DATE'])

export function emailDoAviso(p) {
  const d = p?.data || {}
  const bruto = d.buyer?.email ?? d.subscriber?.email ?? d.subscription?.user?.email ?? d.user?.email ?? ''
  const email = String(bruto).trim().toLowerCase()
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : ''
}

function proximaCobranca(d) {
  const ms = Number(d?.purchase?.date_next_charge ?? d?.subscription?.date_next_charge ?? d?.date_next_charge)
  return Number.isFinite(ms) && ms > 0 ? ms : 0
}

/**
 * @param payload  o JSON enviado pela Hotmart
 * @param atual    registro atual em `assinaturas` para esse e-mail (ou null)
 * @param agora    Date.now() (parâmetro para o teste)
 * @returns { acao: 'ignorar' | 'gravar', motivo, linha? }
 */
export function interpretarAviso(payload, atual, agora = Date.now()) {
  const evento = String(payload?.event || '')
  const d = payload?.data || {}
  const email = emailDoAviso(payload)
  const transacao = String(d?.purchase?.transaction || '')
  const plano = d?.subscription?.plan?.name || d?.plans?.find?.((x) => x?.current)?.name || atual?.plano || null
  const assinante = d?.subscription?.subscriber?.code || d?.subscriber?.code || d?.subscription?.subscriber_code || atual?.assinante_hotmart || null

  if (!evento) return { acao: 'ignorar', motivo: 'aviso sem evento' }
  if (!email) return { acao: 'ignorar', motivo: `sem e-mail do comprador (${evento})`, evento, transacao }

  const base = { email, plano, transacao: transacao || atual?.transacao || null, assinante_hotmart: assinante }
  const validaAtual = atual?.valida_ate ? new Date(atual.valida_ate).getTime() : 0

  if (EVENTOS_ATIVAM.has(evento)) {
    // a Hotmart pode reenviar um aviso de compra atrasado: se essa MESMA compra já foi reembolsada ou contestada, não reativa.
    // (Uma compra nova, com outro código de transação, reativa normalmente.)
    if (atual?.status === 'encerrada' && transacao && transacao === atual.transacao) {
      return { acao: 'ignorar', motivo: 'compra já reembolsada (aviso repetido)', evento, transacao }
    }
    const prox = proximaCobranca(d)
    const novo = prox ? prox + FOLGA_DIAS * DIA : agora + diasDoPlano(plano) * DIA
    // nunca encurta um acesso já pago (o PURCHASE_COMPLETE chega depois do PURCHASE_APPROVED)
    const valida = Math.max(novo, validaAtual)
    return { acao: 'gravar', motivo: 'compra aprovada', evento, linha: { ...base, status: 'ativa', valida_ate: new Date(valida).toISOString() } }
  }

  if (EVENTOS_ENCERRAM.has(evento)) {
    return { acao: 'gravar', motivo: 'reembolso ou contestação', evento, linha: { ...base, status: 'encerrada', valida_ate: new Date(agora).toISOString() } }
  }

  if (evento === 'SUBSCRIPTION_CANCELLATION') {
    // o aluno já pagou o período atual: mantém até a data em que o acesso venceria
    if (!atual) return { acao: 'ignorar', motivo: 'cancelamento de quem não tem registro', evento, transacao }
    return { acao: 'gravar', motivo: 'assinatura cancelada (vale até o fim do período pago)', evento, linha: { ...base, status: 'cancelada', valida_ate: atual.valida_ate } }
  }

  if (EVENTOS_ATUALIZAM_DATA.has(evento)) {
    const prox = proximaCobranca({ ...d, ...(d.subscription || {}) })
    if (!atual || !prox) return { acao: 'ignorar', motivo: `${evento} sem data ou sem registro`, evento, transacao }
    return { acao: 'gravar', motivo: 'data da próxima cobrança atualizada', evento, linha: { ...base, status: atual.status === 'encerrada' ? 'encerrada' : 'ativa', valida_ate: new Date(prox + FOLGA_DIAS * DIA).toISOString() } }
  }

  // PURCHASE_DELAYED, PURCHASE_CANCELED, PURCHASE_EXPIRED etc.: não mudam o acesso. Se o pagamento não vier, o acesso vence sozinho.
  return { acao: 'ignorar', motivo: `evento sem efeito no acesso (${evento})`, evento, transacao }
}

// Compara textos sem vazar o tamanho do acerto (para o token da Hotmart).
export function tokensIguais(a, b) {
  const x = String(a || ''), y = String(b || '')
  let r = x.length ^ y.length
  const n = Math.max(x.length, y.length)
  for (let i = 0; i < n; i++) r |= (x.charCodeAt(i) || 0) ^ (y.charCodeAt(i) || 0)
  return r === 0
}
