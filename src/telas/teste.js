// Teste grátis de 7 dias: libera tudo, sem cartão. Cadastro (nome + e-mail + senha, WhatsApp opcional), desafio dos 7 dias e avisos.
// O servidor decide tudo (funções acesso_ativo e iniciar_teste, migração 0007); aqui ficam só as telas.
import { COBRANCA } from '../nucleo/config.js'
import { temSessao, emailLogado, criarConta, registrarLead, reenviarConfirmacao } from '../nucleo/nuvem.js'
import { temAcesso, atualizarAcesso, dadosAssinatura, dadosTeste, situacaoTeste, comecarTeste, marcarPedidoDeTeste } from '../nucleo/acesso.js'
import { medir } from '../nucleo/medir.js'
import { pixelEvento } from '../nucleo/pixel.js'
import { esc } from '../nucleo/ui.js'

const EMAIL_OK = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MATERIA = 'legislacao-transito'

// A missão de cada dia usa só telas que o app já tem.
const DESAFIO = [
  { dia: 1, titulo: 'Conheça o app e estude uma aula', href: `#/materia/${MATERIA}`, botao: 'Abrir as aulas' },
  { dia: 2, titulo: 'Resolva as questões do dia', href: '#/hoje', botao: 'Ver o plano de hoje' },
  { dia: 3, titulo: 'Revise com os flashcards', href: '#/cartoes', botao: 'Abrir os flashcards' },
  { dia: 4, titulo: 'Treine as pegadinhas: leia uma aula e responda o bloco', href: `#/materia/${MATERIA}`, botao: 'Escolher uma aula' },
  { dia: 5, titulo: 'Faça um simulado', href: '#/simulado', botao: 'Fazer um simulado' },
  { dia: 6, titulo: 'Revise os seus erros', href: '#/revisao', botao: 'Abrir a revisão' },
  { dia: 7, titulo: 'Veja a sua evolução e decida como continuar', href: '#/estatisticas', botao: 'Ver a minha evolução' },
]

const dataBr = (iso) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
const origem = () => {
  try {
    const u = new URLSearchParams(location.search).get('utm_source') || sessionStorage.getItem('pxlt:origem') || ''
    return u.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 30) || 'app'
  } catch {
    return 'app'
  }
}
try {
  const u = new URLSearchParams(location.search).get('utm_source')
  if (u) sessionStorage.setItem('pxlt:origem', u)
} catch {
  /* sem armazenamento: segue */
}

/** Oferta dentro da aula (fim de bloco da Aula 1) e no aviso de "só para assinantes". '' se não se aplica. */
export function ofertaTeste({ onde = 'aula', titulo = 'Gostou? Libere 7 dias de tudo, grátis.' } = {}) {
  if (!COBRANCA || temAcesso() || situacaoTeste() === 'encerrado') return ''
  medir('teste_oferta', { detalhe: onde })
  const texto = '<p class="mini">Todas as aulas, as questões, os flashcards, os simulados e o treino do TAF completo. Sem cartão e sem cobrança automática: no dia 8 você volta para o plano grátis.</p>'
  return `<div class="oferta-teste"><span class="oferta-selo">Grátis · 7 dias</span><strong>${titulo}</strong>${texto}<a class="botao botao-largo" href="#/teste">Quero meus 7 dias grátis</a></div>`
}

/** Faixa da página inicial: durante o teste, o desafio do dia; fora dele, o convite (ou o aviso de que o teste acabou). */
export function faixaTeste() {
  if (!COBRANCA) return ''
  const t = dadosTeste()
  if (t) return cartaoDesafio(t)
  if (temAcesso()) return ''
  if (situacaoTeste() === 'encerrado') return '<a class="aviso-faixa" href="#/assinar"><span>Seu teste de 7 dias terminou. A Aula 1 continua grátis.</span><strong>Ver planos <span aria-hidden="true">›</span></strong></a>'
  medir('teste_oferta', { detalhe: 'inicio' })
  return '<a class="aviso-faixa" href="#/teste"><span>Amostra grátis: só a Aula 1.</span><strong>Liberar 7 dias grátis <span aria-hidden="true">›</span></strong></a>'
}

function cartaoDesafio(t) {
  const m = DESAFIO[t.dia - 1]
  const pontos = DESAFIO.map((d) => `<span class="dia-ponto${d.dia < t.dia ? ' feito' : d.dia === t.dia ? ' hoje' : ''}" aria-hidden="true"></span>`).join('')
  const aviso =
    t.diasRestantes <= 1
      ? '<p class="mini aviso-teste">Hoje é o último dia do teste. Amanhã você volta para o plano grátis; o seu progresso fica guardado.</p>'
      : t.diasRestantes <= 3
        ? `<p class="mini aviso-teste">Faltam ${t.diasRestantes} dias de teste. Quem assina antes do fim continua com tudo, sem interrupção.</p>`
        : ''
  return `<section class="card desafio-teste" aria-label="Desafio de 7 dias">
    <p class="selo">Teste grátis · dia ${t.dia} de 7</p>
    <div class="dias-pontos" role="img" aria-label="Dia ${t.dia} de 7">${pontos}</div>
    <h3>${esc(m.titulo)}</h3>
    <a class="botao botao-largo" href="${m.href}">${esc(m.botao)} ›</a>
    ${aviso}
    ${t.diasRestantes <= 3 ? '<a class="mini" href="#/assinar">Ver os planos ›</a>' : ''}
  </section>`
}

function sucesso(raiz) {
  const t = dadosTeste()
  raiz.innerHTML = `
    <a class="voltar" href="#/">‹ Início</a>
    <h2>Seu teste grátis está ativo</h2>
    <div class="card card-obrigado">
      <p><strong>Você tem acesso a tudo até ${t ? dataBr(t.valida_ate) : 'o fim dos 7 dias'}.</strong></p>
      <p class="mini">Sem cartão e sem cobrança automática. No fim, você volta para o plano grátis e o seu progresso fica guardado.</p>
    </div>
    ${t ? cartaoDesafio(t) : ''}
    <a class="botao botao-sec botao-largo" href="#/">Ir para o início</a>`
}

function mensagem(raiz, texto, tipo = 'info') {
  const m = raiz.querySelector('#msg')
  if (!m) return
  m.textContent = texto
  m.className = `msg-conta ${tipo}`
  m.hidden = !texto
}

/** Tela #/teste. */
export async function telaTeste(raiz) {
  if (!COBRANCA) {
    location.hash = '#/'
    return
  }
  if (temSessao()) await atualizarAcesso({ forcar: true })
  if (dadosAssinatura()) {
    raiz.innerHTML = '<a class="voltar" href="#/">‹ Início</a><h2>Você já é assinante</h2><p class="suave">Você já tem acesso a tudo. Bom estudo!</p><a class="botao botao-largo" href="#/">Ir para o início</a>'
    return
  }
  if (dadosTeste()) return sucesso(raiz)
  if (temSessao()) return telaLogada(raiz)
  return formCadastro(raiz)
}

function telaLogada(raiz) {
  const sit = situacaoTeste()
  if (sit === 'encerrado') {
    raiz.innerHTML = `<a class="voltar" href="#/">‹ Início</a><h2>Seu teste grátis terminou</h2>
      <p class="suave">Os 7 dias de acesso completo já foram usados nesta conta. A Aula 1, a questão do dia e a tabela de infrações continuam grátis, e o seu progresso está guardado. Para voltar a ter tudo, assine.</p>
      <a class="botao botao-largo" href="#/assinar">Ver os planos</a>`
    return
  }
  if (sit === 'disponivel') {
    raiz.innerHTML = `<a class="voltar" href="#/">‹ Início</a><h2>7 dias grátis, com tudo liberado</h2>
      <p class="suave">Conta: <strong>${esc(emailLogado())}</strong>. Todas as aulas, questões, flashcards, simulados e o treino do TAF completo. Sem cartão e sem cobrança automática.</p>
      <p id="msg" class="msg-conta" role="status" aria-live="polite" hidden></p>
      <button id="comecar" class="botao botao-largo" type="button">Começar meus 7 dias agora</button>
      <p class="mini centro">No dia 8 você volta para o plano grátis. Um teste por pessoa.</p>`
    raiz.querySelector('#comecar').addEventListener('click', async (ev) => {
      const b = ev.currentTarget
      b.disabled = true
      mensagem(raiz, 'Liberando o seu acesso…')
      try {
        await comecarTeste()
        medir('teste_iniciado', { detalhe: 'conta' })
        pixelEvento('StartTrial')
        sucesso(raiz)
      } catch (e) {
        mensagem(raiz, e.message || 'Não consegui começar agora. Tente de novo.', 'erro')
        b.disabled = false
      }
    })
    return
  }
  // logado, mas o servidor ainda não liberou: e-mail sem confirmar (ou sem internet para conferir)
  raiz.innerHTML = `<a class="voltar" href="#/">‹ Início</a><h2>Falta confirmar o e-mail</h2>
    <p class="suave">Abra o e-mail que enviamos para <strong>${esc(emailLogado())}</strong> e toque no link de confirmação. Depois volte aqui: os 7 dias começam em seguida. Olhe também a caixa de spam.</p>
    <p id="msg" class="msg-conta" role="status" aria-live="polite" hidden></p>
    <button id="conferir" class="botao botao-largo" type="button">Já confirmei: continuar</button>
    <p class="centro"><button id="reenviar" class="link-botao" type="button">Não chegou: reenviar o e-mail</button></p>`
  raiz.querySelector('#conferir').addEventListener('click', async () => {
    mensagem(raiz, 'Conferindo…')
    await atualizarAcesso({ forcar: true })
    if (situacaoTeste() === 'disponivel' || dadosTeste()) return telaTeste(raiz)
    mensagem(raiz, 'Ainda não consegui confirmar. Abra o link do e-mail e tente de novo.', 'erro')
  })
  raiz.querySelector('#reenviar').addEventListener('click', async (ev) => {
    const b = ev.currentTarget
    b.disabled = true
    try {
      await reenviarConfirmacao(emailLogado())
      mensagem(raiz, 'Enviamos de novo. Abra só a mensagem mais nova.', 'ok')
    } catch (e) {
      mensagem(raiz, e.message, 'erro')
    }
    setTimeout(() => (b.disabled = false), 60000)
  })
}

function formCadastro(raiz) {
  raiz.innerHTML = `
    <a class="voltar" href="#/">‹ Início</a>
    <h2>7 dias grátis, com tudo liberado</h2>
    <p class="suave">Todas as aulas, questões, flashcards, simulados e o treino do TAF completo. <strong>Sem cartão e sem cobrança automática.</strong> No dia 8 você volta para o plano grátis, com o seu progresso guardado.</p>
    <form id="form" class="card conta-form" novalidate>
      <label class="campo">Seu nome
        <input id="nome" class="busca" type="text" autocomplete="given-name" maxlength="80" required />
      </label>
      <label class="campo">E-mail
        <input id="email" class="busca" type="email" inputmode="email" autocomplete="email" autocapitalize="none" spellcheck="false" required />
      </label>
      <label class="campo">Crie uma senha
        <input id="senha" class="busca" type="password" autocomplete="new-password" minlength="8" required />
      </label>
      <p class="mini">Pelo menos 8 caracteres, com letras e números.</p>
      <label class="linha-check"><input type="checkbox" id="marketing" /> <span>Quero receber avisos e novidades do Prova X (como o edital da PRF) por e-mail. Posso cancelar quando quiser.</span></label>
      <label class="linha-check"><input type="checkbox" id="aceite" /> <span>Li e aceito os <a href="#/termos" target="_blank" rel="noopener">Termos de uso</a> e a <a href="#/privacidade" target="_blank" rel="noopener">Política de privacidade</a>.</span></label>
      <p id="msg" class="msg-conta" role="status" aria-live="polite" hidden></p>
      <button id="enviar" class="botao botao-largo" type="submit">Começar meus 7 dias grátis</button>
    </form>
    <p class="centro mini">Já tem conta? <a href="#/conta">Entrar</a></p>
    <p class="mini">Você pode usar o teste uma vez por e-mail. Guardamos o seu nome, e-mail e, se informar, o WhatsApp, só para o app funcionar e para os avisos que você aceitar.</p>`

  const form = raiz.querySelector('#form')
  const botao = raiz.querySelector('#enviar')
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault()
    const nome = raiz.querySelector('#nome').value.trim()
    const email = raiz.querySelector('#email').value.trim().toLowerCase()
    const senha = raiz.querySelector('#senha').value
    if (nome.length < 2) return mensagem(raiz, 'Digite o seu nome.', 'erro')
    if (!EMAIL_OK.test(email)) return mensagem(raiz, 'Confira o e-mail digitado.', 'erro')
    if (senha.length < 8 || !/[a-zA-Z]/.test(senha) || !/\d/.test(senha)) return mensagem(raiz, 'A senha precisa de pelo menos 8 caracteres, com letras e números.', 'erro')
    if (!raiz.querySelector('#aceite').checked) return mensagem(raiz, 'Para continuar, marque que você leu e aceita os termos.', 'erro')
    botao.disabled = true
    mensagem(raiz, 'Criando a sua conta…')
    try {
      const r = await criarConta(email, senha)
      marcarPedidoDeTeste(true)
      // o contato é guardado só depois de a conta existir; se falhar, o teste segue normalmente
      const marketing = raiz.querySelector('#marketing').checked
      const lead = registrarLead({ email, nome, marketing, origem: origem() }).catch(() => {})
      medir('teste_cadastro', { detalhe: origem() })
      pixelEvento('Lead')
      pixelEvento('CompleteRegistration')
      if (r === 'logado') {
        await comecarTeste()
        medir('teste_iniciado', { detalhe: 'cadastro' })
        pixelEvento('StartTrial')
        return telaWhatsapp(raiz, { email, nome, marketing, lead, depois: () => sucesso(raiz) })
      }
      telaWhatsapp(raiz, { email, nome, marketing, lead, depois: () => faltaConfirmar(raiz, email) })
    } catch (e) {
      mensagem(raiz, e.message || 'Não consegui criar a conta agora. Tente de novo.', 'erro')
      botao.disabled = false
    }
  })
}

function faltaConfirmar(raiz, email) {
  raiz.innerHTML = `<a class="voltar" href="#/">‹ Início</a><h2>Falta só confirmar o e-mail</h2>
        <div class="card card-obrigado">
          <p>Enviamos uma mensagem para <strong>${esc(email)}</strong>. Abra e toque no link de confirmação: <strong>os seus 7 dias começam em seguida</strong>.</p>
          <p class="mini">Pode levar alguns minutos. Olhe também a caixa de spam e não peça outro e-mail enquanto espera: só o mais novo funciona. Se abrir o link em outro aparelho, volte aqui, toque em "Entrar" e depois em "Começar meus 7 dias".</p>
        </div>
        <a class="botao botao-sec botao-largo" href="#/">Voltar ao início</a>`
}

// (11) 90000-0000 enquanto digita
function mascaraZap(v) {
  const d = v.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '').slice(0, 11)
  if (d.length <= 2) return d.length ? `(${d}` : ''
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  const meio = d.length === 11 ? 7 : 6
  return `(${d.slice(0, 2)}) ${d.slice(2, meio)}-${d.slice(meio)}`
}

/** Passo opcional depois do cadastro: WhatsApp com consentimento próprio. Sem a caixinha marcada, o número não é guardado. */
function telaWhatsapp(raiz, { email, nome, marketing, lead, depois }) {
  raiz.innerHTML = `
    <h2>Conta criada! Quer receber avisos no WhatsApp?</h2>
    <p class="suave">É opcional. Você pode pular e continuar agora.</p>
    <form id="form-zap" class="card conta-form" novalidate>
      <label class="campo">Seu WhatsApp, com DDD
        <input id="zap" class="busca" type="tel" inputmode="tel" autocomplete="tel" placeholder="(11) 90000-0000" maxlength="16" />
      </label>
      <label class="linha-check"><input type="checkbox" id="aceite-zap" /> <span>Autorizo o ProvaX a me enviar mensagens de estudo e avisos pelo WhatsApp. Posso sair quando quiser.</span></label>
      <p id="msg" class="msg-conta" role="status" aria-live="polite" hidden></p>
      <button id="salvar-zap" class="botao botao-largo" type="submit">Salvar e continuar</button>
      <button id="pular-zap" class="botao botao-sec botao-largo" type="button">Pular</button>
    </form>`
  const campo = raiz.querySelector('#zap')
  campo.addEventListener('input', () => (campo.value = mascaraZap(campo.value)))
  raiz.querySelector('#pular-zap').addEventListener('click', () => {
    depois()
  })
  raiz.querySelector('#form-zap').addEventListener('submit', async (ev) => {
    ev.preventDefault()
    const zap = campo.value.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '')
    if (!/^\d{10,11}$/.test(zap)) return mensagem(raiz, 'Confira o número, com o DDD. Ou toque em "Pular".', 'erro')
    if (!raiz.querySelector('#aceite-zap').checked) return mensagem(raiz, 'Para guardar o número, marque a autorização. Ou toque em "Pular".', 'erro')
    raiz.querySelector('#salvar-zap').disabled = true
    await lead // o primeiro registro termina antes, para um não apagar o outro
    // a caixinha de e-mail continua como a pessoa marcou no cadastro
    await registrarLead({ email, nome, whatsapp: `55${zap}`, marketing, origem: origem() }).catch(() => {})
    depois()
  })
}
