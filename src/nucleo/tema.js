// Aparência do app: claro (padrão) ou escuro. A escolha fica guardada só neste aparelho.
const CHAVE = 'pxlt-tema'

// sem escolha guardada, segue o modo do celular/computador (muita gente estuda à noite)
function temaDoSistema() {
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

export function temaSalvo() {
  try {
    const v = localStorage.getItem(CHAVE)
    if (v === 'dark' || v === 'light') return v
  } catch {
    /* sem armazenamento: usa o modo do sistema */
  }
  return temaDoSistema()
}

export function aplicarTema(t) {
  document.documentElement.dataset.tema = t === 'dark' ? 'dark' : 'light'
}

export function salvarTema(t) {
  try {
    localStorage.setItem(CHAVE, t === 'dark' ? 'dark' : 'light')
  } catch {
    /* sem armazenamento (janela privada): a escolha vale só até fechar o app */
  }
}

// o ícone mostra para onde o toque leva: lua no modo claro, sol no modo escuro
const ICONES = {
  light: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z"/></svg>',
  dark: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
}

export function iniciarSeletorDeTema(botao, aviso) {
  let atual = temaSalvo()
  aplicarTema(atual)
  let timer
  const pintar = (falar) => {
    const escuro = atual === 'dark'
    botao.innerHTML = ICONES[atual]
    botao.setAttribute('aria-pressed', String(escuro))
    botao.setAttribute('aria-label', escuro ? 'Modo escuro ligado. Tocar para voltar ao modo claro.' : 'Modo claro ligado. Tocar para usar o modo escuro.')
    botao.title = escuro ? 'Mudar para o modo claro' : 'Mudar para o modo escuro'
    if (falar) {
      aviso.textContent = escuro ? 'Modo escuro' : 'Modo claro'
      aviso.classList.add('visivel')
      clearTimeout(timer)
      timer = setTimeout(() => aviso.classList.remove('visivel'), 1600)
    }
  }
  botao.addEventListener('click', () => {
    atual = atual === 'dark' ? 'light' : 'dark'
    aplicarTema(atual)
    salvarTema(atual)
    pintar(true)
  })
  pintar(false)
}
