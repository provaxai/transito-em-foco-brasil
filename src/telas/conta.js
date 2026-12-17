import { temSessao, emailLogado, entrar, criarConta, reenviarConfirmacao, recuperarSenha, trocarSenha, sair, excluirConta } from '../nucleo/nuvem.js'
import { sincronizar, ultimaSincronizacao, prepararSaida, apagarDadosLocais, temAlteracaoPendente } from '../nucleo/sincronia.js'
import { esc, largura } from '../nucleo/ui.js'
import { COBRANCA } from '../nucleo/config.js'
import { temAcesso, dadosAssinatura, dadosTeste, situacaoTeste } from '../nucleo/acesso.js'

const svg = (d, t = 24) => `<svg viewBox="0 0 24 24" width="${t}" height="${t}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`
const ICONE_OK = svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 30)
const ICONE_PESSOA = svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>', 28)
const ICONE_CADEADO = svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', 18)

const ICONE_CHAVE = svg('<circle cx="8" cy="15" r="4"/><path d="M11 12l8-8M16 7l3 3"/>', 28)

const passos = (itens) => `<ol class="conta-passos">${itens.map((i) => `<li><span>${i}</span></li>`).join('')}</ol>`

/** Moldura das telas de senha: a mesma da tela de entrar (capa azul de um lado, formulário do outro). */
function painel(raiz, { titulo, chamada, extra = '', lado }) {
  largura(raiz, true)
  raiz.innerHTML = `
    <div class="conta-tela">
      <a class="voltar" href="#/">‹ Início</a>
      <div class="conta-painel">
        <section class="conta-capa">
          <span class="conta-selo" aria-hidden="true">${ICONE_CHAVE}</span>
          <p class="conta-olho">Prova X</p>
          <h2>${titulo}</h2>
          <p class="conta-chamada">${chamada}</p>
          <div class="conta-extra">${extra}</div>
        </section>
        <div class="conta-lado">${lado}</div>
      </div>
    </div>`
}

/** Campo de senha com o botão de mostrar o que foi digitado. */
const campoSenha = (id, rotulo, completar) => `<div class="campo"><label for="${id}">${rotulo}</label>
  <div class="senha-caixa">
    <input id="${id}" class="busca" type="password" autocomplete="${completar}" minlength="8" required />
    <button type="button" class="ver-senha" data-senha="${id}" aria-pressed="false" aria-label="Mostrar a senha">Mostrar</button>
  </div>
</div>`

function ligarVerSenha(raiz) {
  raiz.querySelectorAll('.ver-senha').forEach((b) =>
    b.addEventListener('click', () => {
      const campo = raiz.querySelector(`#${b.dataset.senha}`)
      const mostrar = campo.type === 'password'
      campo.type = mostrar ? 'text' : 'password'
      b.textContent = mostrar ? 'Ocultar' : 'Mostrar'
      b.setAttribute('aria-pressed', String(mostrar))
      b.setAttribute('aria-label', mostrar ? 'Ocultar a senha' : 'Mostrar a senha')
    }),
  )
}

const EMAIL_OK = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function quandoSync(ts) {
  if (!ts) return 'ainda não sincronizou'
  const d = new Date(ts)
  const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  const hoje = new Date()
  if (d.toDateString() === hoje.toDateString()) return `hoje às ${hora}`
  const ontem = new Date(hoje)
  ontem.setDate(hoje.getDate() - 1)
  if (d.toDateString() === ontem.toDateString()) return `ontem às ${hora}`
  return `${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} às ${hora}`
}

/** Tela da conta (#/conta): entrar ou criar conta, e, logado, estado da sincronização. */
export function telaConta(raiz, parametros) {
  const params = new URLSearchParams(parametros || '')
  if (temSessao() && params.get('nova-senha')) return formNovaSenha(raiz)
  const compra = (params.get('compra') || '').startsWith('1') // vem da página de obrigado da Hotmart, logo depois do pagamento
  if (temSessao()) {
    const aviso = params.get('link') === 'confirmado' ? 'E-mail confirmado. Sua conta está pronta.' : compra ? 'Obrigado pela compra! Se as aulas ainda não abriram, abra o menu Assinar e toque em "Já paguei: atualizar meu acesso".' : ''
    return telaLogado(raiz, aviso)
  }
  return formEntrada(raiz, params.get('link'), compra)
}

function mensagem(raiz, texto, tipo = 'info') {
  const m = raiz.querySelector('#msg')
  if (!m) return
  m.textContent = texto
  m.className = `msg-conta ${tipo}`
  m.hidden = !texto
}

function formEntrada(raiz, aviso, compra = false) {
  largura(raiz, true)
  raiz.innerHTML = `
    <div class="conta-tela${compra ? ' conta-compra' : ''}">
    <a class="voltar" href="#/">‹ Início</a>
    <div class="conta-painel">
    <section class="conta-capa">
      <span class="conta-selo" aria-hidden="true">${compra ? ICONE_OK : ICONE_PESSOA}</span>
      <p class="conta-olho">${compra ? 'Compra confirmada' : 'Prova X'}</p>
      <h2>${compra ? 'Obrigado pela sua compra!' : 'Sua conta'}</h2>
      <p class="conta-chamada">${
        compra ? 'Falta só liberar o seu acesso. São três passos, e leva um minuto.' : 'Com uma conta grátis, o seu estudo vai com você.'
      }</p>
      <div class="conta-extra">
      ${
        compra
          ? `<ol class="conta-passos">
        <li><span>Toque em <strong>Criar conta</strong> e use <strong>o mesmo e-mail da compra</strong>.</span></li>
        <li><span>Abra o e-mail que enviamos e toque no link para <strong>confirmar</strong>.</span></li>
        <li><span>Volte, entre na conta, e as aulas abrem sozinhas.</span></li>
      </ol>
      <p class="conta-nota"><strong>Já tem conta com esse e-mail?</strong> Toque em <strong>Já tenho conta</strong> e entre: as aulas abrem sozinhas. Se o e-mail de confirmação não chegar em alguns minutos, olhe a caixa de spam.</p>`
          : `<ul class="conta-vantagens">
        <li>${ICONE_OK}<span>Respostas, blocos lidos, flashcards e simulados salvos na nuvem.</span></li>
        <li>${ICONE_OK}<span>Continue de onde parou, em qualquer aparelho.</span></li>
        <li>${ICONE_OK}<span>O app continua funcionando sem internet.</span></li>
      </ul>
      <p class="conta-nota">Sem conta, o seu progresso fica só neste aparelho.</p>`
      }
      </div>
    </section>
    <div class="conta-lado">
    <form id="form" class="conta-form" novalidate>
      <div class="seg" role="radiogroup" aria-label="O que você quer fazer">
        <label><input type="radio" name="modo" value="entrar" checked /><span>Já tenho conta</span></label>
        <label><input type="radio" name="modo" value="criar" /><span>Criar conta</span></label>
      </div>
      <label class="campo">E-mail
        <input id="email" class="busca" type="email" inputmode="email" autocomplete="email" autocapitalize="none" spellcheck="false" required />
      </label>
      ${campoSenha('senha', 'Senha', 'current-password')}
      <p class="mini" id="dica" hidden>Use pelo menos 8 caracteres, com letras e números.</p>
      <label class="linha-check" id="aceite-linha" hidden><input type="checkbox" id="aceite" /> <span>Li e aceito os <a href="#/termos" target="_blank" rel="noopener">Termos de uso</a> e a <a href="#/privacidade" target="_blank" rel="noopener">Política de privacidade</a>. Tenho 18 anos ou mais, ou estou acompanhado de um responsável legal.</span></label>
      <p id="msg" class="msg-conta" role="status" aria-live="polite" hidden></p>
      <button id="enviar" class="botao botao-largo" type="submit">Entrar</button>
      <p class="centro"><button id="esqueci" class="link-botao" type="button">Esqueci minha senha</button></p>
      <p class="centro" id="reenviar-linha" hidden><button id="reenviar" class="link-botao" type="button">Não recebi, ou o link deu erro: reenviar o e-mail de confirmação</button></p>
    </form>
    <p class="conta-seguro">${ICONE_CADEADO}<span>Guardamos só o seu e-mail e o seu progresso de estudo. Você pode excluir a conta quando quiser.</span></p>
    </div>
    </div>
    </div>`

  ligarVerSenha(raiz)
  const form = raiz.querySelector('#form')
  const email = raiz.querySelector('#email')
  const senha = raiz.querySelector('#senha')
  const botao = raiz.querySelector('#enviar')
  const modo = () => form.querySelector('input[name=modo]:checked').value

  const linhaReenviar = raiz.querySelector('#reenviar-linha')
  if (aviso === 'erro') {
    mensagem(raiz, 'Esse link não vale mais. Isso acontece quando você pediu mais de um e-mail (só o mais novo funciona) ou quando o link já foi usado. Se a sua conta já está confirmada, toque em "Já tenho conta" e entre. Se não, digite o seu e-mail abaixo e toque em "reenviar o e-mail de confirmação". Depois use só o e-mail mais recente.', 'erro')
    linhaReenviar.hidden = false
  }

  raiz.querySelector('#reenviar').addEventListener('click', async (ev) => {
    const e = email.value.trim()
    if (!EMAIL_OK.test(e)) return mensagem(raiz, 'Digite o seu e-mail no campo acima para reenviar.', 'erro')
    const b = ev.currentTarget
    b.disabled = true
    mensagem(raiz, 'Reenviando…')
    try {
      await reenviarConfirmacao(e)
      mensagem(raiz, `Reenviamos o e-mail de confirmação para ${e}. Pode levar alguns minutos: espere e abra só a mensagem MAIS NOVA (as anteriores deixam de funcionar). Olhe também o spam.`, 'ok')
    } catch (err) {
      mensagem(raiz, err.message, 'erro')
    }
    setTimeout(() => (b.disabled = false), ESPERA_REENVIO_S * 1000)
  })

  form.querySelectorAll('input[name=modo]').forEach((r) =>
    r.addEventListener('change', () => {
      const criando = modo() === 'criar'
      botao.textContent = criando ? 'Criar conta' : 'Entrar'
      senha.autocomplete = criando ? 'new-password' : 'current-password'
      raiz.querySelector('#dica').hidden = !criando
      raiz.querySelector('#aceite-linha').hidden = !criando
      mensagem(raiz, '')
    }),
  )

  raiz.querySelector('#esqueci').addEventListener('click', () => formRecuperar(raiz, email.value.trim()))

  // vindo da compra, já deixa marcado "Criar conta"
  if (compra) {
    const criar = form.querySelector('input[name=modo][value=criar]')
    criar.checked = true
    criar.dispatchEvent(new Event('change'))
  }

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault()
    const e = email.value.trim()
    const s = senha.value
    if (!EMAIL_OK.test(e)) return mensagem(raiz, 'Confira o e-mail digitado.', 'erro')
    if (modo() === 'criar') {
      if (s.length < 8) return mensagem(raiz, 'A senha precisa de pelo menos 8 caracteres.', 'erro')
      if (!/[a-zA-Z]/.test(s) || !/\d/.test(s)) return mensagem(raiz, 'Misture letras e números na senha.', 'erro')
      if (!raiz.querySelector('#aceite').checked) return mensagem(raiz, 'Para criar a conta, marque que você leu e aceita os termos.', 'erro')
    } else if (!s) {
      return mensagem(raiz, 'Digite a sua senha.', 'erro')
    }
    botao.disabled = true
    mensagem(raiz, modo() === 'criar' ? 'Criando a conta…' : 'Entrando…')
    try {
      if (modo() === 'criar') {
        const r = await criarConta(e, s)
        if (r === 'confirmar') {
          mensagem(raiz, `Enviamos um e-mail de confirmação para ${e}. Pode levar alguns minutos. Abra a mensagem, toque no link e depois volte aqui e toque em "Já tenho conta" para entrar. Não peça outro e-mail enquanto espera: cada e-mail novo cancela o anterior.`, 'ok')
          linhaReenviar.hidden = false
          return
        }
      } else {
        await entrar(e, s)
      }
      mensagem(raiz, 'Sincronizando o seu progresso…')
      const r = await sincronizar()
      telaLogado(raiz, r.ok ? 'Pronto! Seu progresso está salvo na conta.' : 'Você entrou. A sincronização vai ser tentada de novo assim que houver internet.')
    } catch (err) {
      mensagem(raiz, err.message, 'erro')
      if (/confirmar o e-mail/i.test(err.message)) linhaReenviar.hidden = false
    } finally {
      botao.disabled = false
    }
  })
}

const ESPERA_REENVIO_S = 60 // o servidor só aceita um pedido de link por minuto

function formRecuperar(raiz, emailInicial = '') {
  painel(raiz, {
    titulo: 'Esqueci minha senha',
    chamada: 'Digite o e-mail da sua conta. Vamos enviar um link para você criar uma senha nova.',
    extra: passos(['Informe o e-mail da conta.', 'Abra a mensagem e toque no botão.', 'Crie a senha nova e entre.']),
    lado: `
    <form id="form" class="conta-form" novalidate>
      <label class="campo">E-mail
        <input id="email" class="busca" type="email" inputmode="email" autocomplete="email" autocapitalize="none" spellcheck="false" value="${esc(emailInicial)}" required />
      </label>
      <p id="msg" class="msg-conta" role="status" aria-live="polite" hidden></p>
      <button id="enviar" class="botao botao-largo" type="submit">Enviar link</button>
      <p class="centro"><button id="voltar-entrar" class="link-botao" type="button">‹ Voltar para entrar</button></p>
    </form>`,
  })

  const email = raiz.querySelector('#email')
  const botao = raiz.querySelector('#enviar')
  raiz.querySelector('#voltar-entrar').addEventListener('click', () => formEntrada(raiz, null))
  if (!emailInicial) email.focus({ preventScroll: true })

  raiz.querySelector('#form').addEventListener('submit', async (ev) => {
    ev.preventDefault()
    const e = email.value.trim()
    if (!EMAIL_OK.test(e)) return mensagem(raiz, 'Confira o e-mail digitado.', 'erro')
    botao.disabled = true
    mensagem(raiz, 'Enviando…')
    try {
      await recuperarSenha(e)
      mensagem(raiz, `Se ${e} tiver conta, enviamos o link. Abra o e-mail e toque no botão. Olhe também a caixa de spam.`, 'ok')
      let resta = ESPERA_REENVIO_S
      const relogio = setInterval(() => {
        if (!raiz.isConnected || !raiz.contains(botao)) return clearInterval(relogio)
        resta -= 1
        if (resta <= 0) {
          clearInterval(relogio)
          botao.disabled = false
          botao.textContent = 'Enviar de novo'
        } else {
          botao.textContent = `Enviar de novo em ${resta} s`
        }
      }, 1000)
      botao.textContent = `Enviar de novo em ${resta} s`
    } catch (err) {
      mensagem(raiz, err.message, 'erro')
      botao.disabled = false
    }
  })
}

function telaLogado(raiz, aviso) {
  largura(raiz, false)
  const dataBr = (d) => new Date(d).toLocaleDateString('pt-BR')
  const plano = () => {
    if (!COBRANCA) return ''
    const teste = dadosTeste()
    const caixa = (estado, frase, acao, ativo = false) =>
      `<section class="card mc-plano"><p class="mc-estado${ativo ? ' ativo' : ''}">${estado}</p><p class="mc-frase">${frase}</p>${acao}</section>`
    if (teste)
      return caixa('Teste grátis ativo', `Tudo liberado até <strong>${dataBr(teste.valida_ate)}</strong> (${teste.diasRestantes === 1 ? 'último dia' : teste.diasRestantes + ' dias'}). Depois volta ao plano grátis, sem cobrança.`, '<a class="botao" href="#/assinar">Ver os planos</a>', true)
    if (temAcesso())
      return caixa('Acesso ativo', `Todas as aulas liberadas até <strong>${dataBr(dadosAssinatura().valida_ate)}</strong>.`, '<a class="mc-link" href="#/assinar">Ver meu acesso ›</a>', true)
    if (situacaoTeste() === 'disponivel')
      return caixa('Plano grátis', 'Libere <strong>7 dias de acesso completo</strong>. Sem cartão e sem cobrança automática.', '<a class="botao" href="#/teste">Começar meus 7 dias grátis</a>')
    return caixa('Plano grátis', `${situacaoTeste() === 'encerrado' ? 'Seu teste grátis terminou. ' : ''}Você tem a Aula 1 grátis. Libere todas as aulas por R$ 67,00, pagamento único.`, '<a class="botao" href="#/assinar">Liberar acesso</a>')
  }
  raiz.innerHTML = `
    <a class="voltar" href="#/">‹ Início</a>
    <div class="minha-conta">
      <header class="mc-quem">
        <span class="mc-avatar" aria-hidden="true">${esc(emailLogado().slice(0, 1))}</span>
        <div><h2>Sua conta</h2><p class="mc-email">${esc(emailLogado())}</p></div>
      </header>
      ${aviso ? `<p class="msg-conta ok" role="status">${esc(aviso)}</p>` : ''}
      ${plano()}
      <section class="card mc-lista">
        <div class="mc-linha">
          <div><h3>Progresso salvo na conta</h3><p id="sync-info" role="status" aria-live="polite"></p></div>
          <button id="sincronizar" class="mc-botao" type="button">Sincronizar</button>
        </div>
        <div class="mc-linha">
          <div><h3>Sair deste aparelho</h3><p>O progresso continua guardado na sua conta.</p></div>
          <button id="sair" class="mc-botao" type="button">Sair</button>
        </div>
      </section>
      <details class="card mc-dados">
        <summary>Seus dados e exclusão da conta</summary>
        <p>Guardamos o seu e-mail e o seu progresso de estudo (respostas, blocos lidos, flashcards, simulados e a data dos estudos). Não usamos esses dados para outra coisa. Ao excluir a conta, o login e o progresso são apagados da nuvem. <strong>Isso não cancela a assinatura na Hotmart:</strong> cancele lá antes, para não ser cobrado de novo.</p>
        <button id="excluir" class="mc-excluir" type="button">Excluir minha conta</button>
      </details>
    </div>`

  const info = raiz.querySelector('#sync-info')
  const pintar = (d) => {
    if (!raiz.isConnected || !raiz.querySelector('#sync-info')) return window.removeEventListener('pxlt:sync', pintar)
    const e = d?.detail
    if (e?.estado === 'enviando') info.textContent = 'Sincronizando…'
    else if (e?.estado === 'falhou') {
      info.textContent =
        e.motivo === 'offline' ? 'Sem internet agora: o que você fizer fica salvo neste aparelho e será enviado depois.' : `Não consegui sincronizar: ${e.mensagem || 'tente de novo.'}`
    } else {
      const quando = ultimaSincronizacao()
      info.textContent = `${quando ? `Sincronizado ${quandoSync(quando)}` : 'Ainda não sincronizou'}. O app salva sozinho.${temAlteracaoPendente() ? ' (apagamento pendente)' : ''}`
    }
  }
  pintar()
  window.addEventListener('pxlt:sync', pintar)

  raiz.querySelector('#sincronizar').addEventListener('click', async () => {
    const b = raiz.querySelector('#sincronizar')
    b.disabled = true
    await sincronizar()
    b.disabled = false
  })

  raiz.querySelector('#sair').addEventListener('click', async () => {
    if (!confirm('Sair desta conta? O progresso deste aparelho será apagado (ele continua salvo na sua conta).')) return
    const r = await prepararSaida()
    if (!r.ok && r.motivo !== 'sem-sessao') {
      if (!confirm('Não consegui enviar as últimas mudanças para a nuvem. Se sair agora, o que você fez desde a última sincronização será perdido. Sair mesmo assim?')) return
    }
    await sair()
    apagarDadosLocais()
    formEntrada(raiz, null)
  })

  raiz.querySelector('#excluir').addEventListener('click', async () => {
    if (!confirm('Excluir a sua conta apaga o seu login e todo o progresso salvo na nuvem. Isso não pode ser desfeito e não devolve o pagamento. Continuar?')) return
    if (!confirm('Última confirmação: excluir a conta e apagar também o progresso deste aparelho?')) return
    const b = raiz.querySelector('#excluir')
    b.disabled = true
    try {
      await excluirConta()
      apagarDadosLocais()
      formEntrada(raiz, null)
      mensagem(raiz, 'Conta excluída. O login e o progresso da nuvem foram apagados.', 'ok')
    } catch (err) {
      b.disabled = false
      alert(`Não consegui excluir a conta: ${err.message}`)
    }
  })
}

function formNovaSenha(raiz) {
  painel(raiz, {
    titulo: 'Criar nova senha',
    chamada: 'Use pelo menos 8 caracteres, com letras e números.',
    lado: `
    <form id="form" class="conta-form" novalidate>
      ${campoSenha('senha', 'Nova senha', 'new-password')}
      ${campoSenha('senha2', 'Repita a nova senha', 'new-password')}
      <p id="msg" class="msg-conta" role="status" aria-live="polite" hidden></p>
      <button id="enviar" class="botao botao-largo" type="submit">Salvar nova senha</button>
    </form>`,
  })
  ligarVerSenha(raiz)
  raiz.querySelector('#form').addEventListener('submit', async (ev) => {
    ev.preventDefault()
    const s = raiz.querySelector('#senha').value
    if (s.length < 8 || !/[a-zA-Z]/.test(s) || !/\d/.test(s)) return mensagem(raiz, 'Use pelo menos 8 caracteres, com letras e números.', 'erro')
    if (s !== raiz.querySelector('#senha2').value) return mensagem(raiz, 'As duas senhas precisam ser iguais.', 'erro')
    try {
      await trocarSenha(s)
      history.replaceState(null, '', '#/conta')
      telaLogado(raiz, 'Senha trocada com sucesso.')
    } catch (err) {
      mensagem(raiz, err.message, 'erro')
    }
  })
}
