// Telas do podcast: o cartão do player (usado na aula e na lista), a tela "Podcast" e o mini-player que fica sobre a barra de baixo.
// O áudio e as regras (grátis, pago, guardado no aparelho) ficam em src/nucleo/podcast.js.
import { carregarEpisodios, episodiosDaAula, estado, tocar, alternar, pular, irPara, mudarVelocidade, encerrar, liberado, amostra, posicaoGuardada } from '../nucleo/podcast.js'
import { listarMaterias, carregarMateria } from '../nucleo/conteudo.js'
import { esc } from '../nucleo/ui.js'

const ICONES = {
  play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z"/></svg>',
  pausa: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4.5" height="14" rx="1.2"/><rect x="13.5" y="5" width="4.5" height="14" rx="1.2"/></svg>',
  espera: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true" class="pc-gira"><path d="M12 3.5a8.5 8.5 0 1 0 8.5 8.5" /></svg>',
  volta: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4v4.5h4.5"/><text x="12" y="15.2" text-anchor="middle" font-size="7.5" font-weight="700" fill="currentColor" stroke="none" font-family="system-ui,sans-serif">15</text></svg>',
  avanca: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v4.5h-4.5"/><text x="12" y="15.2" text-anchor="middle" font-size="7.5" font-weight="700" fill="currentColor" stroke="none" font-family="system-ui,sans-serif">30</text></svg>',
  cadeado: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  fechar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
}

const hms = (s) => {
  s = Math.max(0, Math.round(s || 0))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
const minutos = (s) => `${Math.max(1, Math.round((s || 0) / 60))} min`
const velTexto = (v) => `${String(v).replace('.', ',')}×`
const tituloDe = (ep) => `Aula ${ep.numero}${ep.parte ? `, parte ${ep.parte}` : ''} · ${ep.titulo}`
// aula em partes: "Parte 2 · urgência, manobras, ultrapassagens..." (o assunto vem do índice do podcast)
const nomeDe = (ep) => (ep.parte ? `Parte ${ep.parte} · ${ep.subtitulo || ep.titulo}` : ep.titulo)

/** Cartão do player de um episódio (HTML). Depois de colocar na tela, chame ligarCartao. */
export function cartaoEpisodio(ep, contexto = 'lista') {
  const livre = liberado(ep)
  // dentro da própria aula o título dela já está logo acima: o cartão fala em "Ouça esta aula"
  const titulo = contexto === 'aula' ? (ep.parte ? `Parte ${ep.parte} · ${ep.subtitulo || 'Ouça esta aula'}` : 'Ouça esta aula') : nomeDe(ep)
  const selo = amostra(ep.aula) ? 'Podcast da aula · grátis' : 'Podcast da aula'
  return `
    <section class="podcast ${livre ? '' : 'trancado'}" data-pod="${esc(ep.arquivo)}" aria-label="Podcast: ${esc(tituloDe(ep))}">
      <div class="podcast-topo">
        <div class="podcast-capa" aria-hidden="true"><img src="/icons/emblema.png" alt="" width="40" height="40" /></div>
        <div class="podcast-textos">
          <p class="podcast-selo">${selo}</p>
          <h3 class="podcast-titulo">${esc(titulo)}</h3>
          <p class="podcast-meta">Conversa de ${minutos(ep.duracao)} · Ana e Pedro</p>
        </div>
        <span class="podcast-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
      </div>
      ${
        livre
          ? `<div class="podcast-barra">
        <input class="podcast-pos" type="range" min="0" max="1000" value="0" step="1" aria-label="Posição no episódio" disabled />
        <div class="podcast-tempos"><span data-t="pos">0:00</span><button type="button" class="pc-vel" data-a="vel" aria-label="Velocidade de reprodução">1×</button><span data-t="resta">-${hms(ep.duracao)}</span></div>
      </div>
      <div class="podcast-controles">
        <button type="button" class="pc-sec" data-a="volta" aria-label="Voltar 15 segundos">${ICONES.volta}</button>
        <button type="button" class="pc-play" data-a="play" aria-label="Ouvir o episódio">${ICONES.play}</button>
        <button type="button" class="pc-sec" data-a="avanca" aria-label="Avançar 30 segundos">${ICONES.avanca}</button>
      </div>
      <p class="podcast-aviso" role="status" aria-live="polite"></p>`
          : `<p class="podcast-trava">${ICONES.cadeado}<span>Este episódio faz parte da assinatura. Assine e ouça todas as aulas em conversa, no ônibus, na academia ou antes de dormir.</span></p>
      <a class="botao botao-ouro" href="#/assinar">Ver planos</a>`
      }
    </section>`
}

/** Liga os botões de um cartão ao áudio. `meta`: { titulo, href } (para o mini-player). */
export function ligarCartao(cartao, ep, meta) {
  if (!cartao || cartao.classList.contains('trancado')) return
  const q = (s) => cartao.querySelector(s)
  const pos = q('.podcast-pos')
  const btnPlay = q('[data-a=play]')
  const aviso = q('.podcast-aviso')
  let arrastando = false

  const meu = () => estado().ep?.arquivo === ep.arquivo
  const pintar = () => {
    if (!cartao.isConnected) return window.removeEventListener('pxlt:podcast', pintar)
    const e = estado()
    const eu = e.ep?.arquivo === ep.arquivo
    const tocando = eu && e.tocando
    const carregando = eu && e.carregando
    const dur = eu ? e.dur : ep.duracao
    const p = eu ? e.pos : 0
    cartao.classList.toggle('tocando', tocando)
    cartao.classList.toggle('carregando', carregando)
    btnPlay.innerHTML = carregando ? ICONES.espera : tocando ? ICONES.pausa : ICONES.play
    btnPlay.setAttribute('aria-label', carregando ? 'Preparando o episódio' : tocando ? 'Pausar' : eu && p > 1 ? 'Continuar' : 'Ouvir o episódio')
    pos.disabled = !(eu && e.pronto)
    if (!arrastando) {
      const frac = dur ? Math.min(1, p / dur) : 0
      pos.value = String(Math.round(frac * 1000))
      pos.style.setProperty('--p', `${(frac * 100).toFixed(2)}%`)
      q('[data-t=pos]').textContent = hms(p)
      q('[data-t=resta]').textContent = `-${hms(dur - p)}`
    }
    q('.pc-vel').textContent = velTexto(e.vel)
    const guardado = !eu ? posicaoGuardada(ep) : 0
    aviso.textContent = eu && e.erro ? e.erro : carregando ? 'Preparando o episódio…' : guardado ? `Você parou em ${hms(guardado)}. Toque em ▶ para continuar.` : ''
    aviso.classList.toggle('erro', Boolean(eu && e.erro))
  }

  btnPlay.addEventListener('click', () => (meu() ? alternar() : tocar(ep, meta)))
  q('[data-a=volta]').addEventListener('click', () => meu() && pular(-15))
  q('[data-a=avanca]').addEventListener('click', () => meu() && pular(30))
  q('.pc-vel').addEventListener('click', () => mudarVelocidade())
  pos.addEventListener('input', () => {
    arrastando = true
    const frac = Number(pos.value) / 1000
    const dur = estado().dur || ep.duracao
    pos.style.setProperty('--p', `${(frac * 100).toFixed(2)}%`)
    q('[data-t=pos]').textContent = hms(frac * dur)
    q('[data-t=resta]').textContent = `-${hms(dur - frac * dur)}`
  })
  pos.addEventListener('change', () => {
    arrastando = false
    if (meu()) irPara((Number(pos.value) / 1000) * (estado().dur || ep.duracao))
  })
  window.addEventListener('pxlt:podcast', pintar)
  pintar()
}

/** Metadados de um episódio para o mini-player. */
const metaDe = (ep, materiaId) => ({ titulo: tituloDe(ep), href: `#/aula/${materiaId}/${ep.aula}` })

/** Cartões do podcast de uma aula, para a tela da aula (vazio se a aula ainda não tem episódio). */
export async function podcastDaAula(raiz, materia, aulaId) {
  if (!raiz.querySelector('#podcast-aula')) return
  const eps = episodiosDaAula(await carregarEpisodios(materia.pasta), aulaId)
  if (!eps.length) return
  // a tela pode ter sido redesenhada enquanto o índice chegava: procura o lugar do podcast de novo, na tela que está aberta agora
  const alvo = document.querySelector('#podcast-aula')
  if (!alvo || !location.hash.includes(`/${aulaId}`)) return
  alvo.innerHTML = eps.map((e) => cartaoEpisodio(e, 'aula')).join('')
  alvo.closest('.passo')?.removeAttribute('hidden') // o passo do podcast só aparece nas aulas que têm episódio
  alvo.querySelectorAll('.podcast').forEach((c) => {
    const ep = eps.find((e) => e.arquivo === c.dataset.pod)
    ligarCartao(c, ep, metaDe(ep, materia.id))
  })
}

/** Quantos episódios existem (para o cartão da tela inicial). */
export async function contarEpisodios() {
  let n = 0
  try {
    for (const m of await listarMaterias()) n += (await carregarEpisodios(m.pasta)).length
  } catch {
    /* sem conteúdo: zero */
  }
  return n
}

/** Há episódios? (para mostrar o atalho na tela inicial) */
export async function haEpisodios() {
  try {
    for (const m of await listarMaterias()) if ((await carregarEpisodios(m.pasta)).length) return true
  } catch {
    /* sem conteúdo: sem atalho */
  }
  return false
}

/** Tela "Podcast": o episódio escolhido em destaque e a lista de todos. */
export async function telaPodcast(raiz) {
  const todos = []
  for (const m of await listarMaterias()) for (const ep of await carregarEpisodios(m.pasta)) todos.push({ ep, materiaId: m.id })
  todos.sort((a, b) => a.ep.numero - b.ep.numero || (a.ep.parte || 0) - (b.ep.parte || 0))
  if (!todos.length) {
    raiz.innerHTML = `<a class="voltar" href="#/">‹ Início</a><h2>Podcast</h2><p class="suave">Os episódios estão sendo gravados. Volte em breve.</p>`
    return
  }
  const atual = estado().ep
  let escolhido = todos.find((x) => x.ep.arquivo === atual?.arquivo) || todos.find((x) => liberado(x.ep)) || todos[0]
  const min = todos.reduce((n, x) => n + x.ep.duracao, 0) / 60

  // lista por módulo (a numeração das aulas em partes vira 12a, 12b, 12c)
  const linha = ({ ep }) => `<button type="button" class="pod-ep" data-arquivo="${esc(ep.arquivo)}">
        <span class="num">${ep.numero}${ep.parte ? String.fromCharCode(96 + ep.parte) : ''}</span>
        <span class="pod-ep-txt"><strong>${esc(nomeDe(ep))}</strong><small>Aula ${ep.numero} · ${minutos(ep.duracao)}${amostra(ep.aula) ? ' · grátis' : ''}</small></span>
        <span class="pod-ep-ico" aria-hidden="true">${liberado(ep) ? ICONES.play : ICONES.cadeado}</span>
      </button>`
  let listaHtml = ''
  const usados = new Set()
  try {
    for (const m of await listarMaterias()) {
      const mat = await carregarMateria(m.id)
      for (const mod of mat.modulos || []) {
        const ids = new Set((mod.aulas || []).map((a) => a.id))
        const itens = todos.filter((x) => x.materiaId === m.id && ids.has(x.ep.aula))
        itens.forEach((x) => usados.add(x))
        if (itens.length) listaHtml += `<h3 class="pod-modulo">${esc(mod.titulo)}</h3>${itens.map(linha).join('')}`
      }
    }
  } catch {
    /* sem a lista de módulos: segue com a lista simples */
  }
  const soltos = todos.filter((x) => !usados.has(x))
  if (soltos.length) listaHtml += (listaHtml ? '<h3 class="pod-modulo">Outros episódios</h3>' : '') + soltos.map(linha).join('')

  raiz.innerHTML = `
    <a class="voltar" href="#/">‹ Início</a>
    <h2>Podcast</h2>
    <p class="suave">Uma conversa por aula, com os macetes, as pegadinhas e os números que mais caem. Ouça no ônibus, na academia ou antes de dormir.</p>
    <div class="pod-grade">
      <div class="pod-lado"><div id="pod-topo"></div></div>
      <div class="pod-col">
        <h2 class="secao">Episódios · ${todos.length} (${Math.round(min)} min)</h2>
        <div class="pod-lista">${listaHtml}</div>
      </div>
    </div>`

  const topo = raiz.querySelector('#pod-topo')
  const mostrar = () => {
    topo.innerHTML = cartaoEpisodio(escolhido.ep)
    ligarCartao(topo.firstElementChild, escolhido.ep, metaDe(escolhido.ep, escolhido.materiaId))
    raiz.querySelectorAll('.pod-ep').forEach((b) => b.classList.toggle('escolhido', b.dataset.arquivo === escolhido.ep.arquivo))
  }
  raiz.querySelectorAll('.pod-ep').forEach((b) =>
    b.addEventListener('click', () => {
      escolhido = todos.find((x) => x.ep.arquivo === b.dataset.arquivo)
      mostrar()
      window.scrollTo({ top: 0, behavior: 'smooth' })
      if (liberado(escolhido.ep)) tocar(escolhido.ep, metaDe(escolhido.ep, escolhido.materiaId))
    }),
  )
  mostrar()
}

/** Mini-player fixo, acima da barra de baixo: aparece quando há episódio carregado e o cartão dele não está na tela. */
export function iniciarMiniPlayer() {
  const el = document.createElement('div')
  el.className = 'mini-pod'
  el.hidden = true
  el.innerHTML = `
    <button type="button" class="mp-play" aria-label="Ouvir"></button>
    <a class="mp-texto" href="#/podcast"><strong></strong><small></small></a>
    <button type="button" class="mp-fechar" aria-label="Fechar o player">${ICONES.fechar}</button>
    <span class="mp-barra" aria-hidden="true"><span></span></span>`
  document.body.appendChild(el)
  const btn = el.querySelector('.mp-play')
  const titulo = el.querySelector('strong')
  const sub = el.querySelector('small')
  const link = el.querySelector('.mp-texto')
  const barra = el.querySelector('.mp-barra span')

  const pintar = () => {
    const e = estado()
    const cartaoVisivel = e.ep && document.querySelector(`.podcast[data-pod="${CSS.escape(e.ep.arquivo)}"]:not(.trancado)`)
    const mostrar = Boolean(e.ep) && !cartaoVisivel && (e.tocando || e.carregando || e.pronto)
    el.hidden = !mostrar
    document.body.classList.toggle('com-mini', mostrar)
    if (!mostrar) return
    titulo.textContent = e.meta?.titulo || tituloDe(e.ep)
    sub.textContent = e.carregando ? 'Preparando…' : `${e.tocando ? 'Tocando' : 'Em pausa'} · restam ${hms(e.dur - e.pos)}`
    link.setAttribute('href', e.meta?.href || '#/podcast')
    btn.innerHTML = e.carregando ? ICONES.espera : e.tocando ? ICONES.pausa : ICONES.play
    btn.setAttribute('aria-label', e.tocando ? 'Pausar' : 'Continuar')
    barra.style.width = `${e.dur ? Math.min(100, (e.pos / e.dur) * 100) : 0}%`
  }
  btn.addEventListener('click', () => alternar())
  el.querySelector('.mp-fechar').addEventListener('click', () => encerrar())
  window.addEventListener('pxlt:podcast', pintar)
  window.addEventListener('hashchange', () => {
    // depois de a tela nova aparecer (o cartão do episódio é desenhado com um pequeno atraso)
    setTimeout(pintar, 150)
    setTimeout(pintar, 700)
  })
  pintar()
}
