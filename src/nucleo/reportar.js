// "Achou um erro nesta questão (ou neste flashcard)?": o aluno conta o que está errado e a mensagem vai para a tabela public.erros_reportados
// (supabase/migracoes/0006). Guardamos só: o código da questão, a mensagem, o e-mail (se a pessoa quiser resposta) e se ela
// está sem conta, com conta grátis ou assinante. Sem IP e sem id de usuário. Quem lê é só o dono, pelo painel do Supabase.
import { temSessao } from './nuvem.js'
import { temAcesso, dadosTeste } from './acesso.js'

const ENDERECO = 'https://lcojdyrlvsmyehtqrpqp.supabase.co/rest/v1/erros_reportados'
const CHAVE_PUBLICA = 'sb_publishable_wm5Y8eFatqwfssYKtiLuBw_xzQtRCz0'

export const MAX_MENSAGEM = 600
export const MAX_CONTATO = 120

/** Devolve true se a mensagem foi gravada. */
export async function enviarErro({ questaoId, mensagem, contato }) {
  const msg = String(mensagem || '').trim().slice(0, MAX_MENSAGEM)
  if (msg.length < 5 || !/^(a\d{1,3}-[a-z]\d{1,4}|[cfl]\d{3,4})$/.test(String(questaoId))) return false
  const corpo = { questao_id: questaoId, mensagem: msg, acesso: !temSessao() ? 'sem_conta' : dadosTeste() ? 'teste' : temAcesso() ? 'assinante' : 'gratis' }
  const c = String(contato || '').trim().slice(0, MAX_CONTATO)
  if (c) corpo.contato = c
  try {
    const r = await fetch(ENDERECO, {
      method: 'POST',
      keepalive: true,
      headers: { apikey: CHAVE_PUBLICA, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify(corpo),
    })
    return r.ok
  } catch {
    return false
  }
}
