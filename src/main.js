import './estilos.css'
import './estilos-podcast.css'
import { telaInicio, telaMateria } from './telas/inicio.js'
import { telaAula, telaBloco, telaRevisaoAula } from './telas/aula.js'
import { telaRevisao } from './telas/revisao.js'
import { telaEstatisticas } from './telas/estatisticas.js'
import { telaRadar } from './telas/radar.js'
import { telaSimulado } from './telas/simulado.js'
import { telaCartoes } from './telas/cartoes.js'
import { telaBusca } from './telas/busca.js'
import { telaInfracoes } from './telas/infracoes.js'
import { telaHoje } from './telas/hoje.js'
import { telaCaderno } from './telas/caderno.js'
import { medir, medirAula1DoTeste } from './nucleo/medir.js'
import { iniciarPixel, pixelEvento } from './nucleo/pixel.js'
import { telaConta } from './telas/conta.js'
import { tratarRetornoDeLink, temSessao } from './nucleo/nuvem.js'
import { iniciarSincronia } from './nucleo/sincronia.js'
import { urlsParaOffline, baixarAulasPagas } from './nucleo/conteudo.js'
import { IMAGENS_TAF } from './nucleo/taf-exercicios.js'
import { iniciarAcesso, ErroSemAcesso, ehAssinante } from './nucleo/acesso.js'
import { COBRANCA } from './nucleo/config.js'
import { telaAssinar } from './telas/assinar.js'
import { telaTeste } from './telas/teste.js'
import { telaLegal, RODAPE_LEGAL } from './telas/legal.js'
import { telaPlano } from './telas/plano.js'
import { telaTaf } from './telas/taf.js'
import { telaCronometro } from './telas/taf-cronometro.js'
import { telaPodcast, iniciarMiniPlayer } from './telas/podcast.js'
import { idsParaRevisarLiberadas } from './nucleo/revisao-acesso.js'
import { esc } from './nucleo/ui.js'
import { iniciarSeletorDeTema } from './nucleo/tema.js'
import { iniciarSeletorDeFonte } from './nucleo/fonte.js'

const app = document.getElementById('app')

const ICONES_NAVEGACAO = {
  inicio: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v10h13V10M9 20v-6h6v6"/>',
  materia: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5M9 7h6"/>',
  simulado: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',
  revisao: '<path d="M3 12a9 9 0 0 1 15.5-6.2L21 8M21 3v5h-5M21 12a9 9 0 0 1-15.5 6.2L3 16M3 21v-5h5"/>',
  stats: '<path d="M4 20V10M10 20V4M16 20v-8M2 20h20"/>',
}
const iconeNavegacao = (nome) => `<svg class="aba-icone" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES_NAVEGACAO[nome]}</svg>`

app.innerHTML = `
  <header class="topo">
    <a class="marca" href="#/" aria-label="Início"><span class="marca-nome">Prova</span><img class="marca-img" src="/icons/emblema.png" width="28" height="28" alt="" /><span class="marca-ai">AI</span><span class="marca-contexto">Legislação de Trânsito</span></a>
    <div class="topo-acoes">
      <span id="estado-rede" class="rede" hidden>offline</span>
      <a id="conta-topo" class="tema" href="#/conta" aria-label="Sua conta" title="Sua conta"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/></svg></a>
      <a id="busca-topo" class="tema tema-busca" href="#/busca" aria-label="Buscar no texto da lei e nas explicações" title="Buscar no texto da lei"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><span class="topo-busca-texto">Buscar</span></a>
      <button id="fonte-botao" class="tema tema-letra" type="button" aria-haspopup="true"><span aria-hidden="true">A<small>A</small></span></button>
      <button id="tema" class="tema" type="button"></button>
    </div>
    <div id="fonte-painel" class="fonte-painel" hidden></div>
    <span id="tema-aviso" class="tema-aviso" role="status" aria-live="polite"></span>
  </header>
  <main id="tela" tabindex="-1"></main>
  <button id="ao-topo" class="ao-topo" type="button" aria-label="Voltar ao topo" hidden>↑</button>
  <nav class="abas" aria-label="Navegação principal">
    <a href="#/" data-aba="inicio">${iconeNavegacao('inicio')}<span class="aba-texto">Início</span></a>
    <a href="#/materia/legislacao-transito" data-aba="materia">${iconeNavegacao('materia')}<span class="aba-texto">Aulas</span></a>
    <a href="#/simulado" data-aba="simulado">${iconeNavegacao('simulado')}<span class="aba-texto">Simulado</span></a>
    <a href="#/revisao" data-aba="revisao">${iconeNavegacao('revisao')}<span class="aba-texto">Revisão</span><i id="selo-revisao" hidden></i></a>
    <a href="#/estatisticas" data-aba="stats">${iconeNavegacao('stats')}<span class="aba-texto">Estatísticas</span></a>
  </nav>`

const tela = document.getElementById('tela')
iniciarMiniPlayer() // o podcast continua tocando quando o aluno troca de tela: o mini-player fica sobre a barra de baixo
iniciarSeletorDeTema(document.getElementById('tema'), document.getElementById('tema-aviso'))
iniciarSeletorDeFonte(document.getElementById('fonte-botao'), document.getElementById('fonte-painel'))

// a faixa fixa das telas (chips da aula, cronômetro) gruda logo abaixo do topo: mede a altura real do topo em vez de usar um número fixo
const topoFixo = document.querySelector('.topo')
const medirTopo = () => document.documentElement.style.setProperty('--altura-topo', `${topoFixo.offsetHeight}px`)
medirTopo()
if ('ResizeObserver' in window) new ResizeObserver(medirTopo).observe(topoFixo)
window.addEventListener('resize', medirTopo)

const rotas = [
  [/^#\/?$/, (m, t) => telaInicio(t), 'inicio'],
  [/^#\/materia\/([\w-]+)$/, (m, t) => telaMateria(t, m[1]), 'materia'],
  [/^#\/aula\/([\w-]+)\/([\w-]+)$/, (m, t) => telaAula(t, m[1], m[2]), 'materia'],
  [/^#\/aula\/([\w-]+)\/([\w-]+)\/(\d+)$/, (m, t) => telaBloco(t, m[1], m[2], m[3]), 'materia'],
  [/^#\/aula\/([\w-]+)\/([\w-]+)\/revisao$/, (m, t) => telaRevisaoAula(t, m[1], m[2]), 'materia'],
  [/^#\/revisao$/, (m, t) => telaRevisao(t), 'revisao'],
  [/^#\/cartoes(?:\/([\w-]+))?(\?livre=1)?$/, (m, t) => telaCartoes(t, m[1] || null, Boolean(m[2])), 'revisao'],
  [/^#\/busca(?:\?(.*))?$/, (m, t) => telaBusca(t, m[1]), 'busca'],
  [/^#\/infracoes$/, (m, t) => telaInfracoes(t), 'inicio'],
  [/^#\/hoje$/, (m, t) => telaHoje(t), 'inicio'],
  [/^#\/caderno$/, (m, t) => telaCaderno(t), 'revisao'],
  [/^#\/conta(?:\?(.*))?$/, (m, t) => telaConta(t, m[1]), 'conta'],
  [/^#\/assinar$/, (m, t) => telaAssinar(t), 'conta'],
  [/^#\/teste$/, (m, t) => telaTeste(t), 'conta'],
  [/^#\/(sobre|termos|privacidade|reembolso|instalar)$/, (m, t) => telaLegal(t, m[1]), 'conta'],
  [/^#\/plano$/, (m, t) => telaPlano(t), 'inicio'],
  [/^#\/taf\/cronometro$/, (m, t) => telaCronometro(t), 'inicio'],
  [/^#\/taf$/, (m, t) => telaTaf(t), 'inicio'],
  [/^#\/podcast$/, (m, t) => telaPodcast(t), 'inicio'],
  [/^#\/estatisticas$/, (m, t) => telaEstatisticas(t), 'stats'],
  [/^#\/radar\/([\w-]+)$/, (m, t) => telaRadar(t, m[1]), 'materia'],
  [/^#\/simulado(?:\?aula=([\w-]+))?$/, (m, t) => telaSimulado(t, m[1] || null), 'simulado'],
]

// Cada navegação recebe a "tela" por um intermediário: se o aluno já foi para outra tela enquanto esta ainda carregava
// (celular lento), tudo o que ela tentar escrever depois é ignorado, e ela não cobre a tela atual.
let idNavegacao = 0
function telaDaNavegacao(id) {
  const vale = () => id === idNavegacao
  return new Proxy(tela, {
    get(alvo, prop) {
      const v = alvo[prop]
      if (typeof v === 'function') {
        return (...a) => {
          if (!vale()) return prop === 'querySelectorAll' ? [] : null
          return v.apply(alvo, a)
        }
      }
      if (!vale() && prop === 'innerHTML') return ''
      return v
    },
    set(alvo, prop, valor) {
      if (vale()) alvo[prop] = valor
      return true
    },
  })
}

async function navegar() {
  const id = ++idNavegacao
  const raiz = telaDaNavegacao(id)
  const hash = location.hash || '#/'
  const rota = rotas.find(([re]) => re.test(hash))
  tela.removeAttribute('data-largo') // cada tela pede a sua largura
  // telas de painel usam a largura toda do computador; as de leitura e formulário ficam em coluna estreita
  document.documentElement.dataset.tela = /^#\/?$|^#\/materia\/[\w-]+$|^#\/estatisticas$|^#\/podcast$/.test(hash) ? 'larga' : 'leitura'
  document.querySelectorAll('.abas a').forEach((a) => a.classList.toggle('ativa', rota && a.dataset.aba === rota[2]))
  atualizarSeloRevisao()
  try {
    if (!rota) {
      raiz.innerHTML = '<p>Página não encontrada.</p><a class="botao" href="#/">Voltar ao início</a>'
    } else {
      await rota[1](hash.match(rota[0]), raiz)
    }
  } catch (e) {
    if (id !== idNavegacao) return // era uma tela que já ficou para trás: o erro dela não interessa
    if (e instanceof ErroSemAcesso) {
      medir('paywall', { detalhe: (hash.match(/aula-\d+/) || ['geral'])[0] })
      await telaAssinar(raiz, { bloqueado: true })
      window.scrollTo({ top: 0 })
      return
    }
    console.error(e)
    raiz.innerHTML = `<div class="card erro-tela"><p><strong>Não consegui carregar esta tela.</strong></p><p class="suave">${esc(e.message)}</p><p class="suave">Se estiver sem internet, abra o app uma vez com conexão para guardar o conteúdo.</p></div>`
  }
  if (id !== idNavegacao) return
  registrarTela(hash)
  // links de termos, privacidade etc. no pé das telas principais
  if (/^#\/?$|^#\/(?:conta|assinar|sobre|termos|privacidade|reembolso|instalar)(?:\?.*)?$/.test(hash)) tela.insertAdjacentHTML('beforeend', RODAPE_LEGAL)
  window.scrollTo({ top: 0 })
  // o título da tela vira o título principal da página para o leitor de tela (a marca do topo não é título)
  tela.querySelector('h2, h1')?.setAttribute('role', 'heading')
  tela.querySelector('h2, h1')?.setAttribute('aria-level', '1')
  tela.focus({ preventScroll: true })
}

// A Aula 1 abriu: avisa o Pixel uma vez por visita (só se a pessoa aceitou) e o funil do teste, se ela veio de lá.
function aula1Aberta() {
  medirAula1DoTeste()
  try {
    if (!sessionStorage.getItem('pxlt_px_aula1') && pixelEvento('Aula1Iniciada')) sessionStorage.setItem('pxlt_px_aula1', '1')
  } catch {
    /* sem armazenamento: segue */
  }
}

// Medição anônima (src/nucleo/medir.js): qual tela ou aula foi aberta
function registrarTela(hash) {
  const aula = hash.match(/^#\/aula\/[\w-]+\/(aula-\d+)/)
  if (aula) {
    pixelEvento('ViewContent', { content_name: aula[1] })
    if (aula[1] === 'aula-01') aula1Aberta()
    return medir('aula', { detalhe: aula[1] })
  }
  const m = hash.match(/^#\/([a-z]+)/)
  medir('tela', { detalhe: m ? m[1] : 'inicio' })
}
// quem toca num plano na tela de assinatura (a compra em si acontece na Hotmart)
document.addEventListener('click', (e) => {
  const a = e.target.closest?.('a.plano-link')
  if (a) {
    medir('assinar_clicou', { detalhe: a.dataset.plano || 'plano' })
    pixelEvento('InitiateCheckout', { content_name: a.dataset.plano || 'plano' })
  }
})
window.addEventListener('appinstalled', () => medir('app_instalado'))
window.addEventListener('pxlt:sessao', () => temSessao() && medir('login'))
medir('app_aberto')
iniciarPixel() // só faz algo se o ID do Pixel estiver em config.js; e só liga depois do "Aceitar"

function atualizarSeloRevisao() {
  const n = idsParaRevisarLiberadas().length
  const selo = document.getElementById('selo-revisao')
  selo.hidden = n === 0
  selo.textContent = n > 99 ? '99+' : String(n)
}

const aoTopo = document.getElementById('ao-topo')
aoTopo.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }))
window.addEventListener('scroll', () => { aoTopo.hidden = window.scrollY < 800 }, { passive: true })
window.addEventListener('hashchange', navegar)

// o ícone da conta ganha uma bolinha quando há alguém conectado
const botaoConta = document.getElementById('conta-topo')
const pintarConta = () => {
  const on = temSessao()
  botaoConta.classList.toggle('logado', on)
  botaoConta.title = on ? 'Sua conta (conectado)' : 'Entrar ou criar conta'
  botaoConta.setAttribute('aria-label', on ? 'Sua conta. Você está conectado.' : 'Entrar ou criar conta')
}
pintarConta()
window.addEventListener('pxlt:sessao', pintarConta)

// Página de obrigado da Hotmart: leva o comprador para https://app.provaxai.com.br/?compra=1 (a Hotmart pode somar outros
// parâmetros no fim). Daqui ele segue para a tela de criar conta, com o passo a passo da compra.
try {
  const vindoDaCompra = (new URLSearchParams(location.search).get('compra') || '').startsWith('1')
  if (vindoDaCompra && !/^#(access_token|error)=/.test(location.hash)) history.replaceState(null, '', '/#/conta?compra=1')
} catch {
  /* sem endereço legível: segue normal */
}

// o e-mail de confirmação ou de recuperar a senha volta com a sessão no endereço: trata antes de mostrar a tela
tratarRetornoDeLink().finally(() => {
  pintarConta()
  navegar()
  iniciarSincronia()
  iniciarAcesso()
})

// quando a assinatura muda (assinou, venceu ou saiu da conta), refaz a tela atual
window.addEventListener('pxlt:acesso', () => navegar())

// Aviso de conexão
const rede = document.getElementById('estado-rede')
const mostrarRede = () => (rede.hidden = navigator.onLine)
window.addEventListener('online', mostrarRede)
window.addEventListener('offline', mostrarRede)
mostrarRede()

// Aviso ÚNICO de "visual novo" (dezembro de 2026): o app mudou muito de cara e quem já usava merece saber.
// Aparece uma vez só, para quem já tinha o app antes. Quem abre pela primeira vez não vê, e atualizações
// pequenas futuras NÃO avisam ninguém (a chave abaixo já fica marcada para todos).
const CH_AVISO_VISUAL = 'pxlt:aviso-visual-novo:v1'
function lerAviso() {
  try {
    return localStorage.getItem(CH_AVISO_VISUAL)
  } catch {
    return '1'
  }
}
function marcarAviso() {
  try {
    localStorage.setItem(CH_AVISO_VISUAL, '1')
  } catch {
    /* sem armazenamento: sem aviso, melhor do que repetir sempre */
  }
}
function mostrarAvisoVisual() {
  if (document.getElementById('aviso-atualizacao')) return
  const caixa = document.createElement('div')
  caixa.id = 'aviso-atualizacao'
  caixa.className = 'aviso-atualizacao'
  caixa.setAttribute('role', 'status')
  caixa.innerHTML =
    '<p><strong>O Prova X ganhou um visual novo!</strong> A tela inicial ficou mais organizada, com o seu preparo e a próxima atividade à mostra.</p>' +
    '<div class="aviso-atualizacao-acoes"><button type="button" class="botao">Entendi</button></div>'
  caixa.querySelector('button').addEventListener('click', () => caixa.remove())
  document.body.appendChild(caixa)
}
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  const tinhaVersao = !!navigator.serviceWorker.controller
  if (!tinhaVersao) marcarAviso() // primeira vez no app: nunca verá o aviso de "visual novo"
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!tinhaVersao || lerAviso()) return
    marcarAviso()
    mostrarAvisoVisual()
  })
}

// Service worker: guarda o app e o conteúdo para uso sem internet
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('/sw.js')
      const pronto = await navigator.serviceWorker.ready
      // espera a primeira tela aparecer antes de baixar o conteúdo para uso offline
      await new Promise((r) => setTimeout(r, 4000))
      const urls = await urlsParaOffline()
      // arquivos do próprio app já baixados nesta visita (JS, CSS, ícones), para valer offline desde a 1ª vez
      const casca = performance
        .getEntriesByType('resource')
        .map((r) => new URL(r.name))
        .filter((u) => u.origin === location.origin && !u.pathname.startsWith('/conteudo/') && !u.pathname.startsWith('/api/'))
        .map((u) => u.pathname)
      ;(reg.active || pronto.active)?.postMessage({ tipo: 'guardar', urls, casca: [...casca, ...IMAGENS_TAF] })
      // quem assina também guarda as aulas pagas neste aparelho (devagar, uma por vez), para estudar sem internet
      if (COBRANCA && ehAssinante()) baixarAulasPagas()
    } catch (e) {
      console.warn('Service worker indisponível:', e)
    }
  })
}
