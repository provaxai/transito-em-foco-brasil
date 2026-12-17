// "Compartilhar meu resultado": desenha uma imagem 1080x1350 com a nota (sem nome, sem dado pessoal) e abre o menu de
// compartilhar do celular. Onde o aparelho não sabe compartilhar arquivo, baixa a imagem. Nada é enviado aos nossos servidores:
// a imagem nasce e fica no aparelho. O link leva à página de vendas com origem "app-resultado", para saber se o recurso traz gente.
import { esc } from './ui.js'
import { medir } from './medir.js'

const LINK = 'https://www.provaxai.com.br/transito/?utm_source=app-resultado&utm_medium=compartilhar'
const AZUL_1 = '#0a1f44'
const AZUL_2 = '#071329'
const AMARELO = '#ffc400'

function carregarImagem(src) {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

/** Quebra o texto em linhas que cabem em `largura`. */
function quebrar(ctx, texto, largura) {
  const linhas = []
  let atual = ''
  for (const palavra of String(texto).split(/\s+/)) {
    const teste = atual ? `${atual} ${palavra}` : palavra
    if (ctx.measureText(teste).width > largura && atual) {
      linhas.push(atual)
      atual = palavra
    } else atual = teste
  }
  if (atual) linhas.push(atual)
  return linhas
}

async function desenhar({ rotulo, nota, sub, linhas }) {
  const W = 1080
  const H = 1350
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d')
  const fundo = ctx.createLinearGradient(0, 0, 0, H)
  fundo.addColorStop(0, AZUL_1)
  fundo.addColorStop(1, AZUL_2)
  ctx.fillStyle = fundo
  ctx.fillRect(0, 0, W, H)

  // estrada discreta embaixo, como nas artes do Instagram
  ctx.strokeStyle = 'rgba(255,196,0,0.22)'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(540, 960)
  ctx.lineTo(-10, 1090)
  ctx.moveTo(540, 960)
  ctx.lineTo(1090, 1090)
  ctx.stroke()

  const marca = await carregarImagem('/icons/marca-x.png')
  if (marca) ctx.drawImage(marca, 100, 100, 110, 110)
  ctx.fillStyle = '#fff'
  ctx.font = '800 64px Georgia, "Times New Roman", serif'
  ctx.textBaseline = 'middle'
  ctx.fillText('Prova X', 232, 156)

  // etiqueta amarela
  ctx.font = '800 34px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
  const textoRotulo = String(rotulo).toUpperCase()
  const larg = ctx.measureText(textoRotulo).width + 56
  ctx.fillStyle = AMARELO
  ctx.beginPath()
  if (ctx.roundRect) ctx.roundRect(100, 290, larg, 66, 16)
  else ctx.rect(100, 290, larg, 66)
  ctx.fill()
  ctx.fillStyle = AZUL_1
  ctx.fillText(textoRotulo, 128, 324)

  // nota grande
  ctx.fillStyle = AMARELO
  ctx.textBaseline = 'alphabetic'
  let tamanho = 300
  ctx.font = `900 ${tamanho}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`
  while (ctx.measureText(String(nota)).width > 880 && tamanho > 90) {
    tamanho -= 10
    ctx.font = `900 ${tamanho}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`
  }
  ctx.fillText(String(nota), 92, 660)
  ctx.fillStyle = '#c5d1ee'
  ctx.font = '700 44px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
  ctx.fillText(String(sub), 100, 740)

  // linhas de apoio
  ctx.fillStyle = '#fff'
  ctx.font = '700 46px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
  let y = 850
  for (const l of linhas.slice(0, 3)) {
    for (const parte of quebrar(ctx, l, 880).slice(0, 2)) {
      ctx.fillText(parte, 100, y)
      y += 62
    }
    y += 10
  }

  // rodapé
  ctx.fillStyle = '#8ea0c8'
  ctx.font = '800 36px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
  ctx.fillText('Legislação de Trânsito para a PRF', 100, 1196)
  ctx.fillStyle = AMARELO
  ctx.font = '900 44px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
  ctx.fillText('provaxai.com.br', 100, 1262)

  return new Promise((resolve) => c.toBlob(resolve, 'image/png'))
}

/**
 * Cria e compartilha a imagem. Devolve 'compartilhado', 'baixado', 'texto' ou 'cancelado'.
 * dados: { rotulo, nota, sub, linhas: [..], texto }
 */
export async function compartilharResultado(dados) {
  const blob = await desenhar(dados)
  const texto = `${dados.texto} Teste você também: ${LINK}`
  if (blob) {
    const arquivo = new File([blob], 'prova-x-resultado.png', { type: 'image/png' })
    try {
      if (navigator.canShare?.({ files: [arquivo] })) {
        await navigator.share({ files: [arquivo], text: texto })
        return 'compartilhado'
      }
    } catch (e) {
      if (e?.name === 'AbortError') return 'cancelado'
    }
  }
  try {
    if (navigator.share) {
      await navigator.share({ text: texto })
      return 'compartilhado'
    }
  } catch (e) {
    if (e?.name === 'AbortError') return 'cancelado'
  }
  if (blob) {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'prova-x-resultado.png'
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 4000)
    try {
      await navigator.clipboard?.writeText(texto)
    } catch {
      /* sem permissão para copiar: a imagem baixada já resolve */
    }
    return 'baixado'
  }
  return 'texto'
}

const AVISOS = {
  compartilhado: '',
  cancelado: '',
  baixado: 'Imagem salva no aparelho. O texto com o link foi copiado, é só colar na conversa.',
  texto: 'Não consegui criar a imagem neste aparelho.',
}

/** HTML do botão (coloque onde quiser) e a ligação dele ao clique. `dadosFn` é chamada só na hora do clique. */
export const botaoCompartilhar = (id = 'compartilhar') =>
  `<button class="botao botao-sec botao-compartilhar" type="button" id="${esc(id)}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.5 6.8-4M8.6 13.5l6.8 4"/></svg> Compartilhar meu resultado</button><p class="mini aviso-compartilhar" id="${esc(id)}-aviso" role="status" aria-live="polite"></p>`

export function ligarCompartilhar(raiz, dadosFn, id = 'compartilhar') {
  const botao = raiz.querySelector(`#${id}`)
  const aviso = raiz.querySelector(`#${id}-aviso`)
  if (!botao) return
  botao.addEventListener('click', async () => {
    botao.disabled = true
    if (aviso) aviso.textContent = ''
    try {
      const r = await compartilharResultado(dadosFn())
      if (r === 'compartilhado' || r === 'baixado') medir('compartilhou', { detalhe: r })
      if (aviso) aviso.textContent = AVISOS[r] || ''
    } catch {
      if (aviso) aviso.textContent = 'Não consegui compartilhar agora. Tente de novo.'
    }
    botao.disabled = false
  })
}
