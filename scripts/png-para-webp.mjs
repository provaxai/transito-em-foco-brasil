// Converte os PNG de public/prf/telas para webp (qualidade 82) e apaga os PNG. Uso: node scripts/png-para-webp.mjs
import sharp from 'sharp'
import { readdirSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
const dir = new URL('../public/prf/telas/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
for (const f of readdirSync(dir).filter((x) => x.endsWith('.png'))) {
  await sharp(join(dir, f)).webp({ quality: 82 }).toFile(join(dir, f.replace(/\.png$/, '.webp')))
  unlinkSync(join(dir, f))
  console.log('ok', f)
}
