// Gera o kit de marca do Prova X: logos e símbolo (com fundo transparente), ícones e imagens para redes sociais.
// Saída: kit-de-marca/ (na raiz do projeto, fora do Git). Usa o Chrome instalado para desenhar o texto com a fonte da landing.
// Uso: node scripts/gerar-kit-marca.mjs
import sharp from 'sharp'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, copyFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import os from 'node:os'
import path from 'node:path'

const aqui = (rel) => fileURLToPath(new URL(rel, import.meta.url))
const RAIZ = aqui('../kit-de-marca')
const AZUL = '#0e2a55'
const AZUL_ESCURO = '#0a1f44'
const AMARELO = '#f5b800'
const BRANCO = '#ffffff'

const CHROME = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync)
if (!CHROME) throw new Error('Chrome ou Edge não encontrado')

const b64 = (arq) => readFileSync(aqui(`./marca/fontes/${arq}`)).toString('base64')
const FONTES = `
@font-face{font-family:'Fraunces';font-weight:800;src:url(data:font/woff2;base64,${b64('fraunces-800.woff2')}) format('woff2')}
@font-face{font-family:'Hanken Grotesk';font-weight:100 900;src:url(data:font/woff2;base64,${b64('hanken-500.woff2')}) format('woff2')}`

for (const p of ['1-logos', '2-icones-do-app', '3-redes-sociais', '3-redes-sociais/fundo-transparente']) mkdirSync(`${RAIZ}/${p}`, { recursive: true })
const tmp = path.join(os.tmpdir(), 'provax-kit')
mkdirSync(tmp, { recursive: true })

// ---------- o X (risca + visto) ----------
const xInterno = (risca, visto) => `
  <g transform="translate(-5 -2)" fill="none" stroke-width="58" stroke-linecap="round" stroke-linejoin="round">
    <line x1="140" y1="140" x2="372" y2="372" stroke="${risca}"/>
    <path d="M140 296 L214 376 L382 134" stroke="${visto}"/>
  </g>`
const xSvgSolto = (risca, visto) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="96 96 320 320" width="320" height="320">${xInterno(risca, visto)}</svg>`
const xInline = (risca, visto) => `<svg viewBox="96 96 320 320" xmlns="http://www.w3.org/2000/svg">${xInterno(risca, visto)}</svg>`
const tileSvg = (raio, fator = 1) => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="${raio}" fill="${AZUL}"/>
  <g transform="translate(256 256) scale(${fator}) translate(-256 -256)">${xInterno(BRANCO, AMARELO)}</g></svg>`

const salvarPng = async (svg, arq, tam) => sharp(Buffer.from(svg), { density: 600 }).resize(tam, tam).png().toFile(`${RAIZ}/${arq}`)

// ---------- Chrome: desenha uma página HTML em PNG (com ou sem fundo) ----------
let n = 0
function renderizar(corpo, w, h, saida, { fundo = null } = {}) {
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>${FONTES}
    html,body{margin:0;padding:0;width:${w}px;height:${h}px;overflow:hidden;background:${fundo || 'transparent'}}
    *{box-sizing:border-box}</style></head><body>${corpo}</body></html>`
  const arq = path.join(tmp, `p${n++}.html`)
  writeFileSync(arq, html)
  execFileSync(CHROME, [
    '--headless', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
    '--default-background-color=00000000', `--window-size=${w},${h}`, '--virtual-time-budget=2500',
    `--screenshot=${saida}`, `file:///${arq.replace(/\\/g, '/')}`,
  ], { stdio: 'ignore' })
}

// ---------- peças de layout ----------
const tema = (escuro) => ({ txt: escuro ? BRANCO : AZUL, risca: escuro ? BRANCO : AZUL, visto: AMARELO, sub: escuro ? AMARELO : AZUL, tag: escuro ? '#d9e0ee' : '#3b4a68' })
const lockup = (f, t) => `<div style="display:inline-flex;align-items:center;gap:.07em;font:800 ${f}px/1 'Fraunces',Georgia,serif;letter-spacing:-.02em;color:${t.txt}">
  <span>Prova</span><span style="display:block;width:.95em;height:.95em;margin-top:.07em">${xInline(t.risca, t.visto)}</span></div>`
const sub = (f, t) => `<div style="font:700 ${f}px/1 'Hanken Grotesk',Arial,sans-serif;letter-spacing:.24em;text-transform:uppercase;color:${t.sub}">Legislação de Trânsito</div>`
const tag = (f, t) => `<div style="font:500 ${f}px/1.3 'Hanken Grotesk',Arial,sans-serif;color:${t.tag};text-align:center">Estude o texto da lei do jeito que a banca cobra</div>`

const fundoMarca = `radial-gradient(circle at 50% 28%, #17407f 0%, ${AZUL} 52%, ${AZUL_ESCURO} 100%)`
const barra = (h) => `<div style="position:absolute;left:0;right:0;bottom:0;height:${h}px;background:${AMARELO}"></div>`
const centrar = (w, h, miolo, extra = '') => `<div style="position:relative;width:${w}px;height:${h}px;display:flex;flex-direction:column;align-items:center;justify-content:center;${extra}">${miolo}</div>`

// formatos de rede social: [arquivo, largura, altura, fator do logo, fator da linha, fator do texto, deslocamento vertical]
const FORMATOS = [
  ['post-quadrado-1080x1080', 1080, 1080, 0.17, 0.030, 0.030, 0],
  ['post-retrato-1080x1350', 1080, 1350, 0.17, 0.030, 0.030, 0],
  ['story-reels-1080x1920', 1080, 1920, 0.18, 0.032, 0.032, -60],
  ['capa-facebook-1640x624', 1640, 624, 0.12, 0.020, 0.020, 0],
  ['capa-twitter-linkedin-1500x500', 1500, 500, 0.12, 0.018, 0.018, 0],
  ['capa-youtube-2560x1440', 2560, 1440, 0.082, 0.014, 0.014, 0],
  ['miniatura-youtube-hotmart-1280x720', 1280, 720, 0.15, 0.024, 0.024, 0],
  ['compartilhamento-link-1200x630', 1200, 630, 0.15, 0.025, 0.025, 0],
]
function layoutCentro(w, h, [, , , fl, fs, ft, dy], escuro, comFundo) {
  const t = tema(escuro)
  const larg = w
  const miolo = `<div style="display:flex;flex-direction:column;align-items:center;gap:${w * 0.028}px;transform:translateY(${dy}px)">
    ${lockup(w * fl, t)}${sub(w * fs, t)}<div style="margin-top:${w * 0.012}px;max-width:${larg * 0.8}px">${tag(w * ft, t)}</div></div>`
  return centrar(w, h, miolo + (comFundo ? barra(Math.max(10, Math.round(h * 0.012))) : ''))
}

async function main() {
  // ===== 1-logos: símbolo X (transparente) em 4 cores, PNG e SVG =====
  const simbolos = [
    ['simbolo-X_para-fundo-escuro', BRANCO, AMARELO],
    ['simbolo-X_para-fundo-claro', AZUL, AMARELO],
    ['simbolo-X_so-branco', BRANCO, BRANCO],
    ['simbolo-X_so-azul', AZUL, AZUL],
  ]
  for (const [nome, risca, visto] of simbolos) {
    const svg = xSvgSolto(risca, visto)
    writeFileSync(`${RAIZ}/1-logos/${nome}.svg`, svg)
    await salvarPng(svg, `1-logos/${nome}-2048.png`, 2048)
    await salvarPng(svg, `1-logos/${nome}-512.png`, 512)
  }

  // ===== 1-logos: nome + X (transparente), horizontal, sem e com a linha "Legislação de Trânsito" =====
  const aparar = async (bruto, saida, margem) => {
    const buf = await sharp(bruto).trim().toBuffer()
    await sharp(buf).extend({ top: margem, bottom: margem, left: margem, right: margem, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toFile(saida)
  }
  for (const [nome, escuro] of [['para-fundo-escuro', true], ['para-fundo-claro', false]]) {
    const t = tema(escuro)
    const bruto = path.join(tmp, `logo-${nome}.png`)
    renderizar(centrar(3200, 1200, lockup(520, t)), 3200, 1200, bruto)
    await aparar(bruto, `${RAIZ}/1-logos/logo-horizontal_${nome}.png`, 80)
    const bruto2 = path.join(tmp, `logo-completo-${nome}.png`)
    renderizar(centrar(3200, 1400, `<div style="display:flex;flex-direction:column;align-items:center;gap:60px">${lockup(520, t)}${sub(96, t)}</div>`), 3200, 1400, bruto2)
    await aparar(bruto2, `${RAIZ}/1-logos/logo-com-subtitulo_${nome}.png`, 80)
  }

  // ===== 2-icones-do-app =====
  const arred = tileSvg(112)
  const cheio = tileSvg(0, 0.72) // quadrado cheio, com folga para o Instagram/WhatsApp cortarem em círculo
  writeFileSync(`${RAIZ}/2-icones-do-app/icone-arredondado.svg`, arred)
  for (const tam of [1024, 512, 192]) await salvarPng(arred, `2-icones-do-app/icone-arredondado-${tam}.png`, tam)
  for (const tam of [1024, 512]) await salvarPng(cheio, `2-icones-do-app/icone-quadrado-${tam}.png`, tam)
  await salvarPng(tileSvg(0, 1), '2-icones-do-app/icone-quadrado-sem-folga-1024.png', 1024)
  await salvarPng(cheio, '2-icones-do-app/foto-de-perfil-instagram-whatsapp-1080.png', 1080)
  // foto de perfil com X escuro sobre fundo branco (para quem prefere fundo claro)
  const perfilClaro = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" fill="#ffffff"/><g transform="translate(256 256) scale(0.72) translate(-256 -256)">${xInterno(AZUL, AMARELO)}</g></svg>`
  await salvarPng(perfilClaro, '2-icones-do-app/foto-de-perfil-fundo-branco-1080.png', 1080)

  // ===== 3-redes-sociais =====
  for (const f of FORMATOS) {
    const [nome, w, h] = f
    renderizar(layoutCentro(w, h, f, true, true), w, h, `${RAIZ}/3-redes-sociais/${nome}.png`, { fundo: fundoMarca })
    renderizar(layoutCentro(w, h, f, true, false), w, h, `${RAIZ}/3-redes-sociais/fundo-transparente/${nome}_texto-branco.png`)
    renderizar(layoutCentro(w, h, f, false, false), w, h, `${RAIZ}/3-redes-sociais/fundo-transparente/${nome}_texto-azul.png`)
    console.log('ok', nome)
  }
  // capa dos destaques do Instagram (o símbolo no meio)
  const dest = (escuro, comFundo) => centrar(1080, 1920, `<div style="width:520px;height:520px">${xInline(escuro ? BRANCO : AZUL, AMARELO)}</div>`)
  renderizar(dest(true, true), 1080, 1920, `${RAIZ}/3-redes-sociais/capa-destaques-1080x1920.png`, { fundo: fundoMarca })
  renderizar(dest(true, false), 1080, 1920, `${RAIZ}/3-redes-sociais/fundo-transparente/capa-destaques-1080x1920_simbolo-branco.png`)
  renderizar(dest(false, false), 1080, 1920, `${RAIZ}/3-redes-sociais/fundo-transparente/capa-destaques-1080x1920_simbolo-azul.png`)

  // a imagem que aparece quando o link é compartilhado também vai para o site
  copyFileSync(`${RAIZ}/3-redes-sociais/compartilhamento-link-1200x630.png`, aqui('../public/icons/og-imagem.png'))

  rmSync(tmp, { recursive: true, force: true })
  console.log('Kit pronto em', RAIZ)
}
await main()
