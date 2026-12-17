// Janela "como fazer" de um exercício do TAF: desenho que alterna começo e fim, dicas, regra da prova e vídeo oficial.
import { EXERCICIOS, VIDEOS, caminhoImagem } from '../nucleo/taf-exercicios.js'
import { esc } from '../nucleo/ui.js'

const lista = (itens) => `<ul>${itens.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`

function figura(e) {
  const [a, b] = e.imagens
  if (!a) return ''
  if (!b) {
    return `<figure class="ex-figura"><div class="ex-anim"><img src="${caminhoImagem(a)}" width="512" height="512" alt="Desenho do exercício: ${esc(e.nome)}" /></div></figure>`
  }
  return `<figure class="ex-figura">
    <button type="button" class="ex-anim alterna" aria-pressed="false" aria-label="Pausar ou continuar o desenho">
      <img src="${caminhoImagem(a)}" width="512" height="512" alt="Começo do movimento: ${esc(e.nome)}" />
      <img class="fim" src="${caminhoImagem(b)}" width="512" height="512" alt="Fim do movimento: ${esc(e.nome)}" />
    </button>
    <figcaption class="mini">O desenho alterna entre o começo e o fim do movimento. Toque para pausar.</figcaption>
  </figure>`
}

/** Botão "como fazer" para uma lista de exercícios (usado nos cartões de treino). */
export function botoesComoFazer(chaves) {
  const validas = (chaves || []).filter((k) => EXERCICIOS[k])
  if (!validas.length) return ''
  return `<div class="ver-como"><p class="mini">Ver como fazer:</p>${validas.map((k) => `<button type="button" class="chip-ex" data-ex="${k}">${esc(EXERCICIOS[k].nome)}</button>`).join('')}</div>`
}

export function abrirExercicio(chave) {
  const e = EXERCICIOS[chave]
  if (!e) return
  document.querySelector('dialog.ex-dialogo')?.remove()
  const video = e.video ? VIDEOS[e.video] : null
  const d = document.createElement('dialog')
  d.className = 'ex-dialogo'
  d.setAttribute('aria-labelledby', 'ex-titulo')
  d.innerHTML = `
    <div class="ex-topo"><h3 id="ex-titulo">${esc(e.nome)}</h3><button type="button" class="ex-fechar" aria-label="Fechar">✕</button></div>
    <p class="ex-tipo ${e.video ? 'teste' : 'apoio'}">${e.video ? 'Teste do TAF' : 'Treino de apoio: não é um dos 5 testes da prova'}</p>
    ${figura(e)}
    ${e.atencao ? `<p class="ex-atencao"><strong>Atenção:</strong> ${esc(e.atencao)}</p>` : ''}
    ${
      video
        ? `<a class="botao-video" href="${video.url}" target="_blank" rel="noopener noreferrer"><span class="play" aria-hidden="true"></span>Ver o vídeo oficial do teste</a>
    <p class="mini ex-nota-video">Vídeo ilustrativo do concurso PRF 2021, cerca de ${video.mb} MB. Precisa de internet e usa os seus dados. Confira sempre o edital do seu concurso.</p>`
        : ''
    }
    <h4>Como fazer</h4>
    ${lista(e.comoFazer)}
    ${e.naProva ? `<h4>Na prova (edital de 2021)</h4>${lista(e.naProva)}` : ''}`
  document.body.appendChild(d)
  const fechar = () => d.close()
  d.querySelector('.ex-fechar').addEventListener('click', fechar)
  d.addEventListener('click', (ev) => {
    if (ev.target === d) fechar() // toque fora do cartão
  })
  d.querySelector('.ex-anim.alterna')?.addEventListener('click', (ev) => {
    const parado = ev.currentTarget.classList.toggle('parado')
    ev.currentTarget.setAttribute('aria-pressed', String(parado))
  })
  addEventListener('hashchange', fechar, { once: true })
  d.addEventListener('close', () => {
    removeEventListener('hashchange', fechar)
    d.remove()
  })
  d.showModal()
}
