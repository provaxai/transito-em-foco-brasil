// Tamanho da letra: o aluno escolhe um dos níveis abaixo e o app inteiro (menos o topo e a barra de baixo) cresce ou diminui.
// A escolha fica guardada só neste aparelho. Todos os textos do app usam "rem", então basta mudar o tamanho-base da página.
const CHAVE = 'pxlt-fonte'
export const NIVEIS = [90, 100, 115, 130, 150]
export const PADRAO = 100

export function fonteSalva() {
  try {
    const v = Number(localStorage.getItem(CHAVE))
    return NIVEIS.includes(v) ? v : PADRAO
  } catch {
    return PADRAO
  }
}

export function aplicarFonte(pct) {
  document.documentElement.style.fontSize = pct === PADRAO ? '' : `${pct}%`
}

export function salvarFonte(pct) {
  try {
    if (pct === PADRAO) localStorage.removeItem(CHAVE)
    else localStorage.setItem(CHAVE, String(pct))
  } catch {
    /* sem armazenamento (janela privada): a escolha vale só até fechar o app */
  }
}

const NOMES = { 90: 'Pequena', 100: 'Normal', 115: 'Grande', 130: 'Maior', 150: 'Máxima' }

// botao: o "Aa" do topo. painel: a caixinha que abre embaixo dele.
export function iniciarSeletorDeFonte(botao, painel) {
  let atual = fonteSalva()
  aplicarFonte(atual)

  painel.innerHTML = `
    <p class="fonte-titulo" id="fonte-titulo">Tamanho da letra</p>
    <div class="fonte-linha" role="group" aria-labelledby="fonte-titulo">
      <button type="button" class="fonte-passo" data-passo="-1" aria-label="Diminuir a letra"><span aria-hidden="true">A</span></button>
      <output class="fonte-valor" id="fonte-valor" aria-live="polite"></output>
      <button type="button" class="fonte-passo fonte-mais" data-passo="1" aria-label="Aumentar a letra"><span aria-hidden="true">A</span></button>
    </div>
    <p class="fonte-exemplo" id="fonte-exemplo">Todo veículo deve ser conduzido com atenção e cuidados indispensáveis à segurança do trânsito.</p>
    <button type="button" class="fonte-padrao" id="fonte-padrao">Voltar ao tamanho normal</button>`

  const valor = painel.querySelector('#fonte-valor')
  const menos = painel.querySelector('[data-passo="-1"]')
  const mais = painel.querySelector('[data-passo="1"]')
  const padrao = painel.querySelector('#fonte-padrao')

  const pintar = () => {
    valor.textContent = `${NOMES[atual]} · ${atual}%`
    menos.disabled = atual === NIVEIS[0]
    mais.disabled = atual === NIVEIS[NIVEIS.length - 1]
    padrao.disabled = atual === PADRAO
    botao.title = `Tamanho da letra: ${NOMES[atual].toLowerCase()} (${atual}%)`
    botao.setAttribute('aria-label', `Tamanho da letra: ${NOMES[atual].toLowerCase()}, ${atual} por cento. Tocar para ajustar.`)
  }
  const escolher = (pct) => {
    atual = pct
    aplicarFonte(atual)
    salvarFonte(atual)
    pintar()
  }

  const abrir = (sim) => {
    painel.hidden = !sim
    botao.setAttribute('aria-expanded', String(sim))
    if (sim) (atual === NIVEIS[NIVEIS.length - 1] ? menos : mais).focus({ preventScroll: true })
  }

  botao.addEventListener('click', () => abrir(painel.hidden))
  painel.addEventListener('click', (ev) => {
    const b = ev.target.closest('button')
    if (!b || b.disabled) return
    if (b === padrao) return escolher(PADRAO)
    const i = NIVEIS.indexOf(atual) + Number(b.dataset.passo)
    if (i >= 0 && i < NIVEIS.length) escolher(NIVEIS[i])
  })
  document.addEventListener('click', (ev) => {
    if (!painel.hidden && !painel.contains(ev.target) && !botao.contains(ev.target)) abrir(false)
  })
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && !painel.hidden) {
      abrir(false)
      botao.focus()
    }
  })

  botao.setAttribute('aria-expanded', 'false')
  botao.setAttribute('aria-controls', painel.id)
  pintar()
}
