// Recebe os avisos da Hotmart (compra aprovada, cancelamento, reembolso...) e liga ou desliga o acesso do aluno.
// Publicar SEM verificação de login (verify_jwt: false): quem chama é a Hotmart, que não tem login nosso.
// A segurança é o token da Hotmart (cabeçalho X-HOTMART-HOTTOK), guardado no segredo HOTMART_HOTTOK da função.
// Segredos que o dono configura no painel do Supabase (Edge Functions > Secrets): HOTMART_HOTTOK e, se quiser, HOTMART_PRODUTO_ID.
import { createClient } from 'jsr:@supabase/supabase-js@2'
import { interpretarAviso, emailDoAviso, tokensIguais } from './logica.mjs'

const json = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } })

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return json({ erro: 'método não permitido' }, 405)

  const esperado = Deno.env.get('HOTMART_HOTTOK')
  if (!esperado) return json({ erro: 'função ainda sem o token da Hotmart configurado' }, 500)

  let payload: any
  try {
    payload = await req.json()
  } catch {
    return json({ erro: 'corpo inválido' }, 400)
  }

  const recebido = req.headers.get('x-hotmart-hottok') || payload?.hottok || ''
  if (!tokensIguais(recebido, esperado)) return json({ erro: 'token inválido' }, 401)

  // se o dono informar o id do produto, avisos de outros produtos são ignorados
  const produtoEsperado = Deno.env.get('HOTMART_PRODUTO_ID')
  const produto = String(payload?.data?.product?.id ?? payload?.data?.subscription?.product?.id ?? '')
  if (produtoEsperado && produto && produto !== produtoEsperado) return json({ ok: true, ignorado: 'outro produto' })

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const email = emailDoAviso(payload)
  let atual = null
  if (email) {
    const { data } = await admin.from('assinaturas').select('*').eq('email', email).maybeSingle()
    atual = data
  }

  const decisao = interpretarAviso(payload, atual)
  let resultado = decisao.motivo

  if (decisao.acao === 'gravar') {
    const { error } = await admin.from('assinaturas').upsert({ ...decisao.linha, atualizado_em: new Date().toISOString() }, { onConflict: 'email' })
    if (error) {
      resultado = `ERRO ao gravar: ${error.message}`
      await admin.from('hotmart_eventos').insert({ evento: decisao.evento || String(payload?.event || ''), email: email || null, transacao: decisao.linha?.transacao || null, resultado })
      return json({ erro: 'não consegui gravar' }, 500) // a Hotmart tenta de novo (até 5 vezes)
    }
  }

  await admin.from('hotmart_eventos').insert({ evento: decisao.evento || String(payload?.event || ''), email: email || null, transacao: decisao.transacao || decisao.linha?.transacao || null, resultado })
  return json({ ok: true, resultado })
})
