// Lê a chave da ElevenLabs do arquivo privado e NUNCA a mostra. Quem usa: scripts/podcast/*.mjs
// O arquivo fica fora do repositório, em Desktop\ProvaX. A chave do podcast deve ser criada só com
// Text to Speech (Access), Voices (Read) e User (Access).
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const PROVAX = join(homedir(), 'Desktop', 'ProvaX')
const ARQUIVO = process.env.ELEVEN_KEY_FILE || join(PROVAX, 'API eleven pod cast.txt')

// Chave da ElevenLabs: "sk_" (sublinhado) + letras e números. Qualquer outra coisa (chave de outro serviço, texto solto)
// é recusada ANTES de qualquer acesso à rede, para nunca mandar uma credencial errada a um terceiro.
const FORMATO = /^sk_[A-Za-z0-9]{30,70}$/

export function lerChave() {
  const bruto = readFileSync(ARQUIVO, 'utf8').replace(/^﻿/, '')
  const candidatos = bruto.split(/\s+/).filter(Boolean)
  const chave = candidatos.find((c) => FORMATO.test(c))
  if (!chave) {
    throw new Error(
      `O arquivo da chave não tem uma chave da ElevenLabs no formato esperado (sk_ + letras e números). Nada foi enviado pela rede. Arquivo: ${ARQUIVO}`,
    )
  }
  return chave
}

/** Chamada à API da ElevenLabs. Nunca registra cabeçalhos. */
export async function eleven(caminho, { metodo = 'GET', corpo, aceita = 'application/json' } = {}) {
  if (process.env.NODE_TLS_REJECT_UNAUTHORIZED === '0') {
    throw new Error('NODE_TLS_REJECT_UNAUTHORIZED=0 está ligado: a verificação de segurança da conexão está desligada. Rode com essa variável removida (env -u NODE_TLS_REJECT_UNAUTHORIZED).')
  }
  const chave = lerChave() // valida o formato antes de qualquer conexão
  const r = await fetch('https://api.elevenlabs.io' + caminho, {
    method: metodo,
    headers: { 'xi-api-key': chave, 'Content-Type': 'application/json', Accept: aceita },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  })
  return r
}
