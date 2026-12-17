// Envia a sequência de e-mails para os contatos (ver migração 0010). Publicada SEM verificação de JWT:
//  - POST com o cabeçalho x-chave = email_config.chave  -> envia o que está pendente (nada, enquanto email_config.ligado = false)
//  - mesmo cabeçalho e corpo {"teste":"email@..."}      -> manda os 4 e-mails só para esse endereço, mesmo desligado
//  - POST ?sair=<codigo do contato>                     -> descadastro em um clique, pedido pelo próprio provedor de e-mail
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { email, montar } from './textos.ts'

const REMETENTE = 'Prova X <nao-responder@provaxai.com.br>'
const SUPORTE = 'contato@provaxai.com.br'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const resposta = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })

Deno.serve(async (req) => {
  if (req.method !== 'POST') return resposta({ erro: 'método não aceito' }, 405)
  const url = new URL(req.url)
  const banco = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })

  const sair = url.searchParams.get('sair')
  if (sair !== null) {
    if (!UUID.test(sair)) return resposta({ erro: 'código inválido' }, 400)
    const { error } = await banco.rpc('sair_da_lista', { p_codigo: sair })
    return error ? resposta({ erro: 'falhou' }, 500) : resposta({ ok: true })
  }

  const { data: cfg } = await banco.from('email_config').select('ligado, chave').single()
  if (!cfg || req.headers.get('x-chave') !== cfg.chave) return resposta({ erro: 'não autorizado' }, 401)
  const chaveResend = Deno.env.get('RESEND_API_KEY')
  if (!chaveResend) return resposta({ erro: 'falta o segredo RESEND_API_KEY' }, 503)

  async function enviar(para: string, passo: number, codigo: string, fezTeste: boolean, prefixo = '') {
    const e = email(passo, fezTeste)
    const { html, text } = montar(e, `https://app.provaxai.com.br/sair/?c=${codigo}`)
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${chaveResend}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: REMETENTE,
        to: [para],
        reply_to: SUPORTE,
        subject: prefixo + e.assunto,
        html,
        text,
        headers: {
          'List-Unsubscribe': `<${Deno.env.get('SUPABASE_URL')}/functions/v1/emails-leads?sair=${codigo}>`,
          'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
        },
      }),
    })
    if (!r.ok) console.error('resend', r.status, (await r.text()).slice(0, 200))
    return r.status
  }

  const corpo = await req.json().catch(() => ({}))
  if (typeof corpo.teste === 'string') {
    const status: number[] = []
    for (const passo of [1, 2, 3, 4]) {
      status.push(await enviar(corpo.teste, passo, '00000000-0000-0000-0000-000000000000', false, '[TESTE] '))
      await new Promise((ok) => setTimeout(ok, 700)) // o Resend aceita poucos pedidos por segundo
    }
    return resposta({ teste: status })
  }

  const { data: pendentes, error } = await banco.rpc('emails_pendentes', { p_limite: 30 })
  if (error) return resposta({ erro: 'falha ao ler os pendentes' }, 500)
  if (!cfg.ligado) return resposta({ desligado: true, pendentes: pendentes.length })

  let enviados = 0
  for (const p of pendentes) {
    // marca antes de enviar: se rodar duas vezes ao mesmo tempo, ninguém recebe repetido
    const marcado = await banco.from('email_envios').insert({ lead_id: p.lead_id, passo: p.passo })
    if (marcado.error) continue
    const status = await enviar(p.email, p.passo, p.codigo, p.fez_teste).catch(() => 0)
    if (status >= 200 && status < 300) enviados++
    else {
      await banco.from('email_envios').delete().match({ lead_id: p.lead_id, passo: p.passo })
      if (status === 429) break // limite do dia: tenta na próxima rodada
    }
    await new Promise((ok) => setTimeout(ok, 700))
  }
  return resposta({ enviados, pendentes: pendentes.length })
})
