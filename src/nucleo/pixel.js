// Pixel da Meta (anúncios no Facebook e no Instagram), só com a autorização da pessoa (LGPD).
// - Enquanto META_PIXEL_ID (em config.js) estiver vazio, nada é carregado e o aviso de cookies não aparece.
// - Com o ID preenchido, o aviso aparece uma vez. Só depois do "Aceitar" o script da Meta é baixado. "Recusar" não carrega nada.
// - O sinal "Não rastrear" do navegador conta como recusa, sem mostrar o aviso.
// - A escolha fica no aparelho (localStorage) e pode ser mudada no link "Cookies" do rodapé.
// A página de vendas (public/prf/pixel.js) tem a própria cópia: ela e o app ficam em endereços diferentes e não dividem a escolha.
import { META_PIXEL_ID } from './config.js'

const CHAVE = 'pxlt:cookies:v1'
let carregado = false

function lerEscolha() {
  try {
    return localStorage.getItem(CHAVE)
  } catch {
    return null
  }
}
function guardarEscolha(v) {
  try {
    localStorage.setItem(CHAVE, v)
  } catch {
    /* sem armazenamento: vale só nesta visita */
  }
}
const naoRastrear = () => navigator.doNotTrack === '1' || window.doNotTrack === '1'

function carregarMeta() {
  if (carregado || !META_PIXEL_ID) return
  carregado = true
  /* eslint-disable */
  !(function (f, b, e, v, n, t, s) {
    if (f.fbq) return
    n = f.fbq = function () {
      n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments)
    }
    if (!f._fbq) f._fbq = n
    n.push = n
    n.loaded = !0
    n.version = '2.0'
    n.queue = []
    t = b.createElement(e)
    t.async = !0
    t.src = v
    s = b.getElementsByTagName(e)[0]
    s.parentNode.insertBefore(t, s)
  })(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js')
  /* eslint-enable */
  window.fbq('init', META_PIXEL_ID)
  window.fbq('track', 'PageView')
}

// eventos padrão da Meta usam 'track'; os nossos (ex.: Aula1Iniciada) usam 'trackCustom'
const PADRAO = ['PageView', 'ViewContent', 'Lead', 'CompleteRegistration', 'StartTrial', 'InitiateCheckout']

/** Envia um evento ao Pixel, se a pessoa aceitou. Devolve true se enviou. Nunca atrapalha o app. */
export function pixelEvento(nome, dados) {
  try {
    if (!carregado || !window.fbq) return false
    window.fbq(PADRAO.includes(nome) ? 'track' : 'trackCustom', nome, dados || {})
    return true
  } catch {
    return false /* o Pixel nunca pode atrapalhar o estudo */
  }
}

function fecharAviso() {
  document.getElementById('aviso-cookies')?.remove()
}

function mostrarAviso() {
  if (document.getElementById('aviso-cookies')) return
  const el = document.createElement('div')
  el.id = 'aviso-cookies'
  el.className = 'aviso-cookies'
  el.setAttribute('role', 'dialog')
  el.setAttribute('aria-label', 'Aviso de cookies')
  el.innerHTML = `
    <p>Usamos o <strong>Pixel da Meta</strong> (Facebook e Instagram) para medir se os nossos anúncios funcionam. Ele só liga se você aceitar. O app funciona igual se você recusar. <a href="#/privacidade">Saiba mais</a></p>
    <div class="aviso-cookies-acoes">
      <button type="button" class="botao" data-cookies="sim">Aceitar</button>
      <button type="button" class="botao botao-sec" data-cookies="nao">Recusar</button>
    </div>`
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-cookies]')
    if (!b) return
    const sim = b.dataset.cookies === 'sim'
    guardarEscolha(sim ? 'sim' : 'nao')
    fecharAviso()
    if (sim) carregarMeta()
  })
  document.body.appendChild(el)
}

export function iniciarPixel() {
  if (!META_PIXEL_ID) return
  // o link "Cookies" do rodapé reabre a escolha
  document.addEventListener('click', (e) => {
    if (e.target.closest?.('#abrir-cookies')) mostrarAviso()
  })
  if (naoRastrear()) return
  const escolha = lerEscolha()
  if (escolha === 'sim') carregarMeta()
  else if (escolha !== 'nao') mostrarAviso()
}
