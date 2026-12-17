// Gera public/conteudo/legislacao-transito/infracoes.json: a tabela de infrações do CTB, lida do texto oficial que já está nas aulas.
// Nada é digitado à mão: cada linha vem de um artigo (e inciso) com "Infração / Penalidade / Medida administrativa".
// Os pontos vêm da natureza (art. 259: leve 3, média 4, grave 5, gravíssima 7).
// Uso: node scripts/gerar-infracoes.mjs   (rode de novo se o texto da lei nas aulas mudar)
import fs from 'node:fs'

const PASTA = new URL('../public/conteudo/legislacao-transito/', import.meta.url)
const SAIDA = new URL('infracoes.json', PASTA)
const PONTOS = { leve: 3, media: 4, grave: 5, gravissima: 7 }

const limpa = (t) =>
  String(t)
    .replace(/\((?:Redação dada|Incluído|Incluída|Vide|Vigência|Regulamento|Revogad[oa]|Vetado|Renumerad)[^)]*\)/gi, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([;:,.])/g, '$1')
    .trim()
const semFim = (t) => limpa(t).replace(/[;:.,\s]+$/g, '')
const natureza = (t) => {
  const x = limpa(t).toLowerCase()
  if (/^gravíssima$/.test(x)) return 'gravissima'
  if (/^grave$/.test(x)) return 'grave'
  if (/^média$/.test(x)) return 'media'
  if (/^leve$/.test(x)) return 'leve'
  return null
}
const marcas = (pen, med) => {
  const m = []
  const tudo = `${pen} | ${med}`.toLowerCase()
  if (/retenção do veículo/.test(tudo)) m.push('retencao')
  if (/remoção do veículo/.test(tudo)) m.push('remocao')
  if (/recolhimento do documento de habilitação|recolhimento da carteira|recolhimento do documento/.test(tudo)) m.push('recolhimento')
  if (/apreensão do veículo/.test(tudo)) m.push('apreensao')
  if (/suspensão do direito de dirigir/.test(tudo)) m.push('suspensao')
  if (/transbordo/.test(tudo)) m.push('transbordo')
  return m
}

const linhasInfracoes = []
for (const nome of fs.readdirSync(PASTA).filter((f) => /^aula-\d+\.json$/.test(f)).sort()) {
  const aula = JSON.parse(fs.readFileSync(new URL(nome, PASTA), 'utf8'))
  for (const bloco of aula.blocos) {
    const texto = bloco.lei?.texto || ''
    if (!/Infração\s*[-–]/.test(texto)) continue
    const pedacos = ('\n' + texto).split(/\n(?=\s*Art\.\s*\d)/).map((p) => p.trim()).filter(Boolean)
    for (const ped of pedacos) {
      const cab = ped.match(/^Art\.\s*(\d+(?:-[A-Z])?)[ºo°]?\.?\s*([\s\S]*)$/)
      if (!cab) continue
      const art = cab[1]
      const linhas = cab[2].split('\n').map((l) => l.trim())
      let caput = ''
      let i = 0
      // caput: até a linha que termina em ":" (quando o artigo tem incisos) ou até a linha "Infração" (artigo sem incisos)
      const cabCaput = []
      while (i < linhas.length && !/^Infração\s*[-–]/.test(linhas[i]) && !/^[IVXLC]+\s*[-–]/.test(linhas[i]) && !/^(§|Parágrafo único)/.test(linhas[i])) {
        if (linhas[i]) cabCaput.push(linhas[i])
        i++
      }
      caput = semFim(cabCaput.join(' '))
      let pend = [] // incisos ainda sem natureza
      let atual = null // inciso em leitura
      let bloco_ = null // { nat, pen, med } em leitura
      const fecha = () => {
        if (!bloco_) return
        const alvo = pend.length ? pend : [{ inciso: null, texto: '' }]
        for (const it of alvo) {
          const bruta = semFim(bloco_.nat)
          const nat = natureza(bruta)
          const conduta = it.paragrafo ? limpa(it.texto) : limpa(`${caput}${caput && it.texto ? ' ' : ''}${it.texto}`)
          linhasInfracoes.push({
            id: `${art}${it.inciso ? '-' + it.inciso.replace(/Parágrafo único/i, 'PU').replace(/[^\wº]/g, '') : ''}`,
            artigo: art,
            inciso: it.inciso,
            conduta: conduta.replace(/[;:.,\s]+$/g, ''),
            natureza: nat,
            naturezaTexto: nat ? null : bruta,
            pontos: nat ? PONTOS[nat] : null,
            penalidade: semFim(bloco_.pen || ''),
            medida: semFim(bloco_.med || ''),
            marcas: marcas(bloco_.pen || '', bloco_.med || ''),
            tema: bloco.titulo,
            aula: aula.id,
          })
        }
        pend = []
        bloco_ = null
      }
      for (; i < linhas.length; i++) {
        const l = linhas[i]
        if (!l) {
          // linha em branco: encerra o inciso em leitura e, se já havia bloco completo, fecha
          atual = null
          continue
        }
        if (/^(§|Parágrafo único)/.test(l)) {
          // parágrafo: só vira linha da tabela se vier um bloco "Infração" logo depois dele (ex.: art. 244, § 2º)
          fecha()
          const rot = l.match(/^(§\s*\d+\s*[ºo°]?|Parágrafo único)/)[1].replace(/\s+/g, ' ')
          atual = { inciso: rot, texto: limpa(l), paragrafo: true }
          pend = [atual]
          // parágrafo que diz a gravidade ("caracterizar-se-á como infração gravíssima ..."): vira linha; a penalidade é a multa do artigo
          const dita = l.match(/infração\s+(gravíssima|grave|média|leve)/i)
          if (dita) {
            bloco_ = { nat: dita[1], pen: 'multa', med: '' }
            fecha()
            atual = null
          }
          continue
        }
        if (/^Infração\s*[-–]/.test(l)) {
          atual = null
          fecha()
          const partes = l.split(/;\s*(?=Penalidade\s*[-–]|Medida administrativa\s*[-–])/i)
          bloco_ = { nat: partes[0].replace(/^Infração\s*[-–]\s*/, ''), pen: '', med: '' }
          for (const p of partes.slice(1)) {
            if (/^Penalidade/.test(p)) bloco_.pen = p.replace(/^Penalidade\s*[-–]\s*/, '')
            else bloco_.med = p.replace(/^Medida administrativa\s*[-–]\s*/i, '')
          }
          continue
        }
        if (/^Penalidade\s*[-–]/i.test(l) && bloco_) {
          bloco_.pen = l.replace(/^Penalidade\s*[-–]\s*/, '')
          continue
        }
        if (/^Medida administrativa\s*[-–]/i.test(l) && bloco_) {
          bloco_.med = l.replace(/^Medida administrativa\s*[-–]\s*/i, '')
          continue
        }
        const ins = l.match(/^([IVXLC]+)\s*[-–]\s*([\s\S]*)$/)
        if (ins) {
          if (bloco_) fecha() // um novo inciso depois de um bloco fechado começa outro grupo
          const t = limpa(ins[2])
          if (/^\(?revogad/i.test(t) || t === '') {
            atual = null
            continue
          }
          atual = { inciso: ins[1], texto: t }
          pend.push(atual)
          continue
        }
        // continuação (alíneas etc.) do inciso em leitura
        if (atual) atual.texto = limpa(`${atual.texto} ${l}`)
      }
      fecha()
    }
  }
}

// ordem natural: número do artigo, depois inciso (romano)
const romano = (r) => {
  if (!r) return 0
  if (/^§|^Parágrafo/.test(r)) return 100 + (parseInt(r.replace(/\D/g, ''), 10) || 0)
  const v = { I: 1, V: 5, X: 10, L: 50, C: 100 }
  let n = 0
  for (let k = 0; k < r.length; k++) n += v[r[k]] < (v[r[k + 1]] || 0) ? -v[r[k]] : v[r[k]]
  return n
}
const numArt = (a) => parseInt(a, 10) + (a.includes('-') ? 0.5 : 0)
linhasInfracoes.sort((a, b) => numArt(a.artigo) - numArt(b.artigo) || romano(a.inciso) - romano(b.inciso))

const contagem = {}
for (const l of linhasInfracoes) contagem[l.natureza || 'varia'] = (contagem[l.natureza || 'varia'] || 0) + 1
fs.writeFileSync(SAIDA, JSON.stringify({ fonte: 'CTB (Lei 9.503/1997), texto das aulas do app', pontos: PONTOS, total: linhasInfracoes.length, infracoes: linhasInfracoes }, null, 1))
console.log(`infracoes.json: ${linhasInfracoes.length} linhas`, contagem)
