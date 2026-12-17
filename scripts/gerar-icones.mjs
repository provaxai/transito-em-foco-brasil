// Gera ícones, favicon e imagens da marca do Prova X a partir do desenho do "X com visto" (vetorial).
// A marca é só o X: uma risca branca e um visto amarelo. Sem escudo, sem ave, sem sigla de órgão.
// Uso: npm run icones
import sharp from 'sharp'
import { writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const caminho = (rel) => fileURLToPath(new URL(rel, import.meta.url))
const saida = (nome) => caminho(`../public/icons/${nome}`)
const AZUL = '#0e2a55'
const AMARELO = '#f5b800'

// O X (traços centralizados em 512 x 512)
const X = `
  <g transform="translate(-5 -2)" fill="none" stroke-width="58" stroke-linecap="round" stroke-linejoin="round">
    <line x1="140" y1="140" x2="372" y2="372" stroke="#ffffff"/>
    <path d="M140 296 L214 376 L382 134" stroke="${AMARELO}"/>
  </g>`
// miolo reduzido (para quando o Android recorta o ícone: fica dentro da área segura)
const reduzir = (f) => `<g transform="translate(256 256) scale(${f}) translate(-256 -256)">${X}</g>`

const svg = (corpo, raio = 0) => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="${raio}" fill="${AZUL}"/>${corpo}</svg>`
const redondo = svg(X, 112)
const cheio = svg(X, 0)
const cheioReduzido = svg(reduzir(0.72), 0)
const solto = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="96 96 320 320" width="320" height="320">${X}</svg>`

mkdirSync(caminho('./marca'), { recursive: true })
writeFileSync(caminho('./marca/marca-x.svg'), redondo)
writeFileSync(caminho('./marca/marca-x-solta.svg'), solto)

const png = (fonte, tam) => sharp(Buffer.from(fonte), { density: 384 }).resize(tam, tam).png().toBuffer()

// ícones do app
for (const [nome, tam] of [['icone-192.png', 192], ['icone-512.png', 512]]) {
  writeFileSync(saida(nome), await png(redondo, tam))
  console.log('ok', nome)
}
writeFileSync(saida('apple-touch-icon.png'), await png(cheio, 180)) // o iPhone arredonda sozinho
writeFileSync(saida('icone-maskable-512.png'), await png(cheioReduzido, 512))
console.log('ok apple-touch-icon.png, icone-maskable-512.png')

// favicon (o X ocupa mais espaço, para ler bem em 32 px)
const favSvg = svg(reduzir(1.22), 96)
const fav32 = await png(favSvg, 32)
const fav48 = await png(favSvg, 48)
writeFileSync(saida('favicon-32.png'), fav32)
writeFileSync(saida('favicon-48.png'), fav48)
const ico = Buffer.alloc(22)
ico.writeUInt16LE(0, 0); ico.writeUInt16LE(1, 2); ico.writeUInt16LE(1, 4)
ico.writeUInt8(48, 6); ico.writeUInt8(48, 7); ico.writeUInt8(0, 8); ico.writeUInt8(0, 9)
ico.writeUInt16LE(1, 10); ico.writeUInt16LE(32, 12); ico.writeUInt32LE(fav48.length, 14); ico.writeUInt32LE(22, 18)
writeFileSync(caminho('../public/favicon.ico'), Buffer.concat([ico, fav48]))
console.log('ok favicon-32.png, favicon-48.png, favicon.ico')

// ícone para a tela inicial do app e imagem de compartilhamento
writeFileSync(saida('marca-x.png'), await png(redondo, 256))
writeFileSync(saida('marca-x.svg'), redondo)
const OG = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="${AZUL}"/>
  <rect y="618" width="1200" height="12" fill="${AMARELO}"/>
  <g transform="translate(110 150) scale(0.66)">${X}</g>
  <text x="520" y="285" font-family="Georgia, 'Times New Roman', serif" font-weight="700" font-size="120" fill="#ffffff">Prova X</text>
  <text x="522" y="360" font-family="Arial, Helvetica, sans-serif" font-size="40" fill="#d9e0ee">Legislação de Trânsito</text>
  <text x="522" y="415" font-family="Arial, Helvetica, sans-serif" font-size="27" fill="${AMARELO}">Estude o texto da lei do jeito que a banca cobra</text>
</svg>`
writeFileSync(saida('og-imagem.png'), await sharp(Buffer.from(OG), { density: 144 }).resize(1200, 630).png().toBuffer())
console.log('ok marca-x.png, marca-x.svg, og-imagem.png')

// emblema solto (sem fundo), usado ao lado do nome no app
writeFileSync(saida('emblema.png'), await sharp(Buffer.from(solto), { density: 384 }).resize(128, 128).png().toBuffer())
console.log('ok emblema.png')

// Cópias com número de versão no nome. O celular guarda o ícone na hora de instalar e só baixa de novo
// quando o endereço muda; por isso o manifesto e o index.html apontam para estas cópias.
// Ao mudar a marca de novo, aumente VERSAO_ICONES (aqui, no manifesto, no index.html, no sw.js e na landing).
import { copyFileSync } from 'node:fs'
const VERSAO_ICONES = 'v2'
for (const nome of ['icone-192', 'icone-512', 'icone-maskable-512', 'apple-touch-icon', 'favicon-32', 'favicon-48']) {
  copyFileSync(saida(`${nome}.png`), saida(`${nome}-${VERSAO_ICONES}.png`))
}
copyFileSync(caminho('../public/favicon.ico'), caminho(`../public/favicon-${VERSAO_ICONES}.ico`))
console.log('ok cópias', VERSAO_ICONES)
