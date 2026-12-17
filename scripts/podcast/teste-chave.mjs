// Confere se a chave funciona e mostra só o que não é segredo: plano e créditos.
// Rodar: node scripts/podcast/teste-chave.mjs
import { eleven } from './chave.mjs'

const r = await eleven('/v1/user/subscription')
const txt = await r.text()
let j = null
try {
  j = JSON.parse(txt)
} catch {
  /* resposta sem JSON */
}
if (!r.ok) {
  const status = j?.detail?.status || j?.detail?.message || j?.detail || `HTTP ${r.status}`
  const faltaPermissao = r.status === 401 && /missing_permissions/.test(JSON.stringify(j))
  if (!faltaPermissao) {
    console.log(`A chave NÃO passou: HTTP ${r.status} (${typeof status === 'string' ? status : JSON.stringify(status)})`)
    process.exit(1)
  }
  // chave restrita (sem permissão de ler o plano): confere com uma fala curtíssima, que gasta ~10 créditos
  console.log('A chave não tem permissão para ler o plano (normal em chave restrita). Testando a geração de voz...')
  const v = await eleven('/v1/text-to-speech/3ULAAai0IVN00DTWA6vF?output_format=mp3_44100_32', {
    metodo: 'POST',
    corpo: { text: 'Teste de voz do Prova X.', model_id: 'eleven_v4' },
    aceita: 'audio/mpeg',
  })
  const bytes = (await v.arrayBuffer()).byteLength
  if (!v.ok) {
    console.log(`A geração de voz NÃO passou: HTTP ${v.status} (${bytes} bytes de resposta)`)
    process.exit(1)
  }
  console.log(`A chave gera voz: ${bytes} bytes de áudio recebidos.`)
  process.exit(0)
}
console.log('A chave funciona.')
console.log({
  plano: j.tier,
  situacao: j.status,
  creditosUsados: j.character_count,
  limiteDeCreditos: j.character_limit,
  renovaEm: j.next_character_count_reset_unix ? new Date(j.next_character_count_reset_unix * 1000).toISOString().slice(0, 10) : null,
  podeComprarExtra: j.can_extend_character_limit,
})
