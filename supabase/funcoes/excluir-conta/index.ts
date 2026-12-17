// Exclui a conta de quem chama (e, pelo vínculo do banco, o progresso e o teste grátis dessa conta) e o contato guardado em "leads".
// Só apaga a PRÓPRIA conta: o usuário é descoberto pelo token que veio na chamada.
import { createClient } from 'jsr:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ erro: 'método não permitido' }, 405)

  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  if (!token) return json({ erro: 'sem sessão' }, 401)

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const { data, error } = await admin.auth.getUser(token)
  if (error || !data?.user) return json({ erro: 'sessão inválida' }, 401)

  // o contato do teste grátis (nome, WhatsApp e consentimento) também sai; o próprio teste sai junto com a conta, pelo vínculo do banco
  if (data.user.email) await admin.from('leads').delete().eq('email', data.user.email.toLowerCase())

  const { error: erroExcluir } = await admin.auth.admin.deleteUser(data.user.id)
  if (erroExcluir) return json({ erro: 'não foi possível excluir a conta' }, 500)

  return json({ ok: true })
})
