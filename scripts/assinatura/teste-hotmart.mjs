// Testa a lógica dos avisos da Hotmart sem rede e sem banco: node scripts/assinatura/teste-hotmart.mjs
import assert from 'node:assert/strict'
import { interpretarAviso, emailDoAviso, tokensIguais, diasDoPlano } from '../../supabase/funcoes/hotmart-webhook/logica.mjs'

let falhas = 0
const t = (nome, fn) => {
  try {
    fn()
    console.log('ok   ', nome)
  } catch (e) {
    falhas++
    console.log('FALHA', nome, '\n     ', e.message.split('\n')[0])
  }
}

const DIA = 86400000
const agora = Date.UTC(2026, 10, 10, 12, 0, 0)
const aprovado = (extra = {}) => ({ event: 'PURCHASE_APPROVED', data: { buyer: { email: '  Ana@Exemplo.com ' }, purchase: { transaction: 'HP1', ...extra.purchase }, subscription: { status: 'ACTIVE', plan: { name: extra.plano || 'Mensal' }, subscriber: { code: 'AB12' } }, product: { id: 99 } } })

t('e-mail vem em minúsculas e sem espaços', () => assert.equal(emailDoAviso(aprovado()), 'ana@exemplo.com'))
t('e-mail inválido é ignorado', () => assert.equal(emailDoAviso({ data: { buyer: { email: 'sem-arroba' } } }), ''))
t('token certo e errado', () => { assert.ok(tokensIguais('abc', 'abc')); assert.ok(!tokensIguais('abc', 'abd')); assert.ok(!tokensIguais('abc', '')); assert.ok(!tokensIguais('', 'abc')); assert.ok(!tokensIguais('abc', 'abcd')) })
t('plano pelo nome', () => { assert.equal(diasDoPlano('Plano Semestral'), 185); assert.equal(diasDoPlano('trimestral'), 95); assert.equal(diasDoPlano('Anual'), 370); assert.equal(diasDoPlano('Mensal'), 33); assert.equal(diasDoPlano('Acesso 1 ano'), 370); assert.equal(diasDoPlano('REC_Acesso 1 ano'), 370); assert.equal(diasDoPlano(null), 370) })

t('compra aprovada mensal sem data de cobrança: 33 dias', () => {
  const r = interpretarAviso(aprovado(), null, agora)
  assert.equal(r.acao, 'gravar')
  assert.equal(r.linha.status, 'ativa')
  assert.equal(r.linha.email, 'ana@exemplo.com')
  assert.equal(new Date(r.linha.valida_ate).getTime(), agora + 33 * DIA)
})
t('compra aprovada com data da próxima cobrança: usa a data + folga', () => {
  const prox = agora + 30 * DIA
  const r = interpretarAviso(aprovado({ purchase: { date_next_charge: prox } }), null, agora)
  assert.equal(new Date(r.linha.valida_ate).getTime(), prox + 3 * DIA)
})
t('semestral sem data: 185 dias', () => {
  const r = interpretarAviso(aprovado({ plano: 'Semestral' }), null, agora)
  assert.equal(new Date(r.linha.valida_ate).getTime(), agora + 185 * DIA)
})
t('renovação soma ao acesso e nunca encurta', () => {
  const atual = { email: 'ana@exemplo.com', plano: 'Mensal', status: 'ativa', valida_ate: new Date(agora + 60 * DIA).toISOString() }
  const r = interpretarAviso(aprovado(), atual, agora)
  assert.equal(new Date(r.linha.valida_ate).getTime(), agora + 60 * DIA)
})
t('reembolso encerra na hora', () => {
  const atual = { email: 'ana@exemplo.com', status: 'ativa', valida_ate: new Date(agora + 20 * DIA).toISOString() }
  const r = interpretarAviso({ event: 'PURCHASE_REFUNDED', data: { buyer: { email: 'ana@exemplo.com' }, purchase: { transaction: 'HP1' } } }, atual, agora)
  assert.equal(r.linha.status, 'encerrada')
  assert.equal(new Date(r.linha.valida_ate).getTime(), agora)
})
t('chargeback encerra na hora', () => {
  const r = interpretarAviso({ event: 'PURCHASE_CHARGEBACK', data: { buyer: { email: 'ana@exemplo.com' }, purchase: { transaction: 'HP1' } } }, null, agora)
  assert.equal(r.linha.status, 'encerrada')
})
t('cancelamento mantém a data já paga', () => {
  const venc = new Date(agora + 12 * DIA).toISOString()
  const atual = { email: 'ana@exemplo.com', status: 'ativa', valida_ate: venc }
  const r = interpretarAviso({ event: 'SUBSCRIPTION_CANCELLATION', data: { subscriber: { email: 'ana@exemplo.com', code: 'AB12' } } }, atual, agora)
  assert.equal(r.linha.status, 'cancelada')
  assert.equal(r.linha.valida_ate, venc)
})
t('cancelamento de quem não existe é ignorado', () => assert.equal(interpretarAviso({ event: 'SUBSCRIPTION_CANCELLATION', data: { subscriber: { email: 'x@y.com' } } }, null, agora).acao, 'ignorar'))
t('pagamento atrasado não mexe no acesso', () => assert.equal(interpretarAviso({ event: 'PURCHASE_DELAYED', data: { buyer: { email: 'ana@exemplo.com' } } }, null, agora).acao, 'ignorar'))
t('troca de plano com nova data atualiza o vencimento', () => {
  const atual = { email: 'ana@exemplo.com', status: 'ativa', plano: 'Mensal', valida_ate: new Date(agora + 5 * DIA).toISOString() }
  const prox = agora + 90 * DIA
  const r = interpretarAviso({ event: 'SWITCH_PLAN', data: { subscription: { subscriber_code: 'AB12', date_next_charge: prox, user: { email: 'ana@exemplo.com' } }, plans: [{ name: 'Trimestral', current: true }] } }, atual, agora)
  assert.equal(r.acao, 'gravar')
  assert.equal(new Date(r.linha.valida_ate).getTime(), prox + 3 * DIA)
})
t('aviso sem e-mail ou sem evento é ignorado', () => { assert.equal(interpretarAviso({ event: 'PURCHASE_APPROVED', data: {} }, null, agora).acao, 'ignorar'); assert.equal(interpretarAviso({}, null, agora).acao, 'ignorar') })
t('compra depois de reembolso reativa', () => {
  const atual = { email: 'ana@exemplo.com', status: 'encerrada', valida_ate: new Date(agora - DIA).toISOString() }
  const r = interpretarAviso(aprovado(), atual, agora)
  assert.equal(r.linha.status, 'ativa')
  assert.equal(new Date(r.linha.valida_ate).getTime(), agora + 33 * DIA)
})

t('aviso de compra repetido depois do reembolso da MESMA compra: ignora', () => {
  const atual = { email: 'ana@exemplo.com', status: 'encerrada', transacao: 'HP1', valida_ate: new Date(agora).toISOString() }
  const r = interpretarAviso(aprovado(), atual, agora + 60_000)
  assert.equal(r.acao, 'ignorar')
})
t('compra NOVA (outra transação) depois do reembolso: reativa', () => {
  const atual = { email: 'ana@exemplo.com', status: 'encerrada', transacao: 'HP0', valida_ate: new Date(agora).toISOString() }
  const r = interpretarAviso(aprovado(), atual, agora + 60_000)
  assert.equal(r.linha.status, 'ativa')
})
t('lista de planos com item vazio não derruba o aviso', () => {
  const r = interpretarAviso({ event: 'SWITCH_PLAN', data: { buyer: { email: 'ana@exemplo.com' }, plans: [null, { current: true, name: 'Mensal' }] } }, null, agora)
  assert.equal(r.acao, 'ignorar')
})
console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTODOS OS TESTES PASSARAM')
process.exit(falhas ? 1 : 0)
