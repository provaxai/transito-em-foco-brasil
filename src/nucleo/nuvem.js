// Conta e nuvem (Supabase), sem biblioteca: só os pedidos HTTP de que o app precisa.
// A chave abaixo é a chave PÚBLICA do projeto (publishable): ela pode ficar no código. O que protege os dados de cada
// aluno são as regras de acesso do banco (RLS: cada pessoa só lê e grava a própria linha).

const URL_BASE = 'https://lcojdyrlvsmyehtqrpqp.supabase.co'
const CHAVE_PUBLICA = 'sb_publishable_wm5Y8eFatqwfssYKtiLuBw_xzQtRCz0'
const CH_SESSAO = 'pxlt:sessao:v1'

export class ErroNuvem extends Error {
  constructor(tipo, mensagem, status = 0) {
    super(mensagem)
    this.tipo = tipo // 'offline' | 'sessao' | 'negado' | 'outro'
    this.status = status
  }
}

// ---- mensagens em português para os erros mais comuns
const MENSAGENS = {
  invalid_credentials: 'E-mail ou senha incorretos.',
  user_already_exists: 'Este e-mail já tem conta. Toque em "Entrar".',
  email_exists: 'Este e-mail já tem conta. Toque em "Entrar".',
  weak_password: 'A senha é fraca demais. Use pelo menos 8 caracteres, com letras e números.',
  email_not_confirmed: 'Falta confirmar o e-mail. Abra a mensagem que enviamos e toque no link.',
  over_email_send_rate_limit: 'Muitos e-mails enviados em pouco tempo. Espere alguns minutos e tente de novo.',
  over_request_rate_limit: 'Muitas tentativas seguidas. Espere um pouco e tente de novo.',
  signup_disabled: 'O cadastro está desligado no momento.',
  same_password: 'A nova senha precisa ser diferente da atual.',
  validation_failed: 'Confira o e-mail digitado.',
  user_banned: 'Esta conta está bloqueada.',
}

function erroDe(status, json) {
  const codigo = json?.error_code || json?.code || ''
  const texto = String(json?.msg || json?.message || json?.error_description || json?.error || '')
  let msg = MENSAGENS[codigo]
  if (!msg) {
    if (/invalid login|invalid credentials/i.test(texto)) msg = MENSAGENS.invalid_credentials
    else if (/already (been )?registered|already exists/i.test(texto)) msg = MENSAGENS.user_already_exists
    else if (/password should be at least|weak/i.test(texto)) msg = MENSAGENS.weak_password
    else if (/not confirmed/i.test(texto)) msg = MENSAGENS.email_not_confirmed
    else if (/rate limit|too many/i.test(texto)) msg = MENSAGENS.over_request_rate_limit
    else if (/different from the old password|same password/i.test(texto)) msg = MENSAGENS.same_password
    else if (/unable to validate email|invalid format/i.test(texto)) msg = MENSAGENS.validation_failed
  }
  const tipo = status === 401 || /jwt|refresh_token|session/i.test(`${codigo} ${texto}`) ? 'sessao' : status === 403 ? 'negado' : 'outro'
  return new ErroNuvem(tipo, msg || 'Algo deu errado do lado do servidor. Tente de novo daqui a pouco.', status)
}

async function pedir(caminho, { metodo = 'GET', corpo, token, cabecalhos } = {}) {
  const h = { apikey: CHAVE_PUBLICA, 'Content-Type': 'application/json', ...cabecalhos }
  if (token) h.Authorization = `Bearer ${token}`
  let r
  try {
    r = await fetch(URL_BASE + caminho, { method: metodo, headers: h, body: corpo === undefined ? undefined : JSON.stringify(corpo) })
  } catch {
    throw new ErroNuvem('offline', 'Sem conexão com a internet.')
  }
  const texto = await r.text()
  let json = null
  try {
    json = texto ? JSON.parse(texto) : null
  } catch {
    /* resposta sem JSON */
  }
  if (!r.ok) throw erroDe(r.status, json)
  return json
}

// ---- sessão (guardada só neste aparelho)
function lerSessao() {
  try {
    const bruto = localStorage.getItem(CH_SESSAO)
    return bruto ? JSON.parse(bruto) : null
  } catch {
    return null
  }
}

function avisarSessao() {
  try {
    window.dispatchEvent(new CustomEvent('pxlt:sessao'))
  } catch {
    /* sem janela (testes) */
  }
}

function guardarSessao(s, avisar = true) {
  try {
    if (s) localStorage.setItem(CH_SESSAO, JSON.stringify(s))
    else localStorage.removeItem(CH_SESSAO)
  } catch {
    /* sem armazenamento: a sessão vale só até fechar o app */
  }
  if (avisar) avisarSessao()
}

const daResposta = (r) => ({
  access_token: r.access_token,
  refresh_token: r.refresh_token,
  expires_at: r.expires_at || Math.floor(Date.now() / 1000) + (r.expires_in || 3600),
  user: { id: r.user?.id, email: r.user?.email },
})

export const temSessao = () => Boolean(lerSessao()?.refresh_token)
export const emailLogado = () => lerSessao()?.user?.email || ''
export const idLogado = () => lerSessao()?.user?.id || ''

let renovando = null

/** Devolve a sessão com token ainda válido (renova se faltar menos de 1 minuto). null se não há sessão. */
export async function sessaoValida() {
  const s = lerSessao()
  if (!s?.refresh_token) return null
  if (s.expires_at - Math.floor(Date.now() / 1000) > 60) return s
  if (!renovando) {
    renovando = (async () => {
      try {
        const r = await pedir('/auth/v1/token?grant_type=refresh_token', { metodo: 'POST', corpo: { refresh_token: s.refresh_token } })
        const nova = daResposta(r)
        guardarSessao(nova, false) // renovar o token não muda quem está logado
        return nova
      } catch (e) {
        if (e.tipo === 'sessao' || e.tipo === 'negado') {
          guardarSessao(null) // o servidor recusou de propósito (token inválido ou revogado): a sessão acabou
          return null
        }
        // sem internet, servidor fora do ar ou muitos pedidos: a sessão continua valendo. Se o token antigo
        // ainda não venceu de vez, segue com ele; senão avisa o erro, sem derrubar o login nem apagar nada.
        if (s.expires_at > Math.floor(Date.now() / 1000)) return s
        throw e
      } finally {
        renovando = null
      }
    })()
  }
  return renovando
}

// ---- conta
export async function entrar(email, senha) {
  const r = await pedir('/auth/v1/token?grant_type=password', { metodo: 'POST', corpo: { email, password: senha } })
  guardarSessao(daResposta(r))
}

/** Cria a conta. Devolve 'logado' (confirmação de e-mail desligada) ou 'confirmar' (o aluno precisa abrir o e-mail). */
export async function criarConta(email, senha) {
  const r = await pedir('/auth/v1/signup', { metodo: 'POST', corpo: { email, password: senha } })
  // E-mail que já tem conta: o Supabase responde "sucesso" (para não revelar quem tem conta), com a lista de identidades vazia,
  // e NÃO manda e-mail nenhum. Avisamos o aluno do que de fato aconteceu, em vez de dizer que o e-mail foi enviado.
  if (Array.isArray(r?.identities) && r.identities.length === 0) {
    throw new ErroNuvem('outro', 'Este e-mail já tem conta, por isso não enviamos outro e-mail de confirmação. Toque em "Já tenho conta" para entrar. Se esqueceu a senha, toque em "Esqueci minha senha".')
  }
  if (r?.access_token) {
    guardarSessao(daResposta(r))
    return 'logado'
  }
  return 'confirmar'
}

/** Reenvia o e-mail de confirmação de cadastro. Cada novo e-mail invalida o anterior: só o mais recente funciona. */
export async function reenviarConfirmacao(email) {
  await pedir('/auth/v1/resend', { metodo: 'POST', corpo: { type: 'signup', email } })
}

export async function recuperarSenha(email) {
  const volta = encodeURIComponent(location.origin + '/')
  await pedir(`/auth/v1/recover?redirect_to=${volta}`, { metodo: 'POST', corpo: { email } })
}

export async function trocarSenha(novaSenha) {
  const s = await sessaoValida()
  if (!s) throw new ErroNuvem('sessao', 'Sua sessão acabou. Entre de novo.')
  await pedir('/auth/v1/user', { metodo: 'PUT', corpo: { password: novaSenha }, token: s.access_token })
}

export async function sair() {
  const s = lerSessao()
  guardarSessao(null)
  if (s?.access_token) {
    try {
      await pedir('/auth/v1/logout', { metodo: 'POST', token: s.access_token })
    } catch {
      /* sair do aparelho já foi feito; o aviso ao servidor é só cortesia */
    }
  }
}

/** Excluir a conta e tudo o que está na nuvem (função segura no servidor). */
export async function excluirConta() {
  const s = await sessaoValida()
  if (!s) throw new ErroNuvem('sessao', 'Sua sessão acabou. Entre de novo.')
  await pedir('/functions/v1/excluir-conta', { metodo: 'POST', token: s.access_token, corpo: {} })
  guardarSessao(null)
}

/**
 * O e-mail de confirmação ou de recuperação de senha volta ao app com a sessão no endereço (#access_token=...).
 * Guarda a sessão e limpa o endereço. Devolve 'recuperacao', 'confirmado', 'erro' ou null (nada a tratar).
 */
export async function tratarRetornoDeLink() {
  const hash = location.hash
  if (!/^#(access_token|error)=/.test(hash)) return null
  const p = new URLSearchParams(hash.slice(1))
  if (p.get('error')) {
    history.replaceState(null, '', '#/conta?link=erro')
    return 'erro'
  }
  const token = p.get('access_token')
  const refresh = p.get('refresh_token')
  if (!token || !refresh) {
    history.replaceState(null, '', '#/conta?link=erro')
    return 'erro'
  }
  try {
    const u = await pedir('/auth/v1/user', { token })
    // já há outra conta neste aparelho: não troca de conta sem o aluno confirmar (evita link de terceiros trocar a conta sem perceber)
    const atual = lerSessao()?.user
    if (atual?.id && u.id && atual.id !== u.id) {
      const ok = typeof confirm === 'function' && confirm(`Este link é da conta ${u.email}, mas este aparelho está conectado como ${atual.email}. Trocar para ${u.email}?`)
      if (!ok) {
        history.replaceState(null, '', '#/')
        return null
      }
    }
    guardarSessao({
      access_token: token,
      refresh_token: refresh,
      expires_at: Number(p.get('expires_at')) || Math.floor(Date.now() / 1000) + Number(p.get('expires_in') || 3600),
      user: { id: u.id, email: u.email },
    })
  } catch {
    history.replaceState(null, '', '#/conta?link=erro')
    return 'erro'
  }
  const tipo = p.get('type') === 'recovery' ? 'recuperacao' : 'confirmado'
  history.replaceState(null, '', tipo === 'recuperacao' ? '#/conta?nova-senha=1' : '#/conta?link=confirmado')
  return tipo
}

// ---- dados do aluno (uma linha por conta, na tabela "progresso")
async function comSessao(fn) {
  const s = await sessaoValida()
  if (!s) throw new ErroNuvem('sessao', 'Sua sessão acabou. Entre de novo.')
  try {
    return await fn(s)
  } catch (e) {
    if (e.tipo !== 'sessao') throw e
    // o servidor recusou o token: tenta renovar uma vez
    const velha = lerSessao()
    if (velha) guardarSessao({ ...velha, expires_at: 0 }, false)
    const nova = await sessaoValida()
    if (!nova) throw new ErroNuvem('sessao', 'Sua sessão acabou. Entre de novo.')
    return fn(nova)
  }
}

/** Lê o progresso da nuvem: { dados, atualizado_em } ou null se ainda não há nada guardado. */
export const buscarProgresso = () =>
  comSessao(async (s) => {
    const linhas = await pedir('/rest/v1/progresso?select=dados,atualizado_em&limit=1', { token: s.access_token })
    return linhas?.[0] || null
  })

/** Grava (cria ou substitui) o progresso da conta. */
export const enviarProgresso = (dados) =>
  comSessao(async (s) => {
    await pedir('/rest/v1/progresso?on_conflict=user_id', {
      metodo: 'POST',
      token: s.access_token,
      cabecalhos: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      corpo: [{ user_id: s.user.id, dados }],
    })
  })

/** Chama uma função do banco (RPC) com a sessão do aluno. Devolve o JSON da resposta. */
export async function chamarFuncao(nome, corpo = {}) {
  const sessao = await sessaoValida()
  if (!sessao) throw new ErroNuvem('sessao', 'Entre na sua conta primeiro.', 401)
  return pedir(`/rest/v1/rpc/${nome}`, { metodo: 'POST', corpo, token: sessao.access_token })
}

/** Guarda o contato de quem pediu o teste grátis (não precisa de login). A caixinha de novidades só vale se a pessoa marcou. */
export async function registrarLead({ email, nome, whatsapp, marketing, origem }) {
  await pedir('/rest/v1/rpc/registrar_lead', {
    metodo: 'POST',
    corpo: { p_email: email, p_nome: nome || null, p_whatsapp: whatsapp || null, p_marketing: Boolean(marketing), p_origem: origem || null },
  })
}

/** Começa os 7 dias grátis desta conta (o e-mail precisa estar confirmado). */
export const iniciarTeste = () => chamarFuncao('iniciar_teste')

/** Token da sessão atual, ou '' se não há sessão (ou se não deu para renovar, por exemplo sem internet). */
export async function tokenAtual() {
  try {
    return (await sessaoValida())?.access_token || ''
  } catch {
    return ''
  }
}
