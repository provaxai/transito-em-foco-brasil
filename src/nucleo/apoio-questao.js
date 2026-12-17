// Ajudas que aparecem depois de responder uma questão, calculadas a partir dos dados que já existem
// (enunciado, "dispositivo legal" da questão, texto da lei e pegadinhas do bloco). Nada aqui precisa de conteúdo novo.

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

// ---------- 1) palavras e números que merecem atenção ----------
// A banca costuma esconder a pegadinha em palavras absolutas (sempre, nunca, somente...) e em números com unidade.
const ABSOLUTAS = [
  'em nenhuma hipótese', 'em nenhum caso', 'em qualquer hipótese', 'em qualquer caso',
  'sempre', 'nunca', 'jamais', 'somente', 'apenas', 'exclusivamente', 'unicamente', 'qualquer',
  'todos', 'todas', 'nenhum', 'nenhuma', 'obrigatoriamente', 'necessariamente', 'independentemente', 'automaticamente',
]
const UNIDADES = ['km/h', 'quilômetros', 'quilômetro', 'km', 'metros', 'metro', 'm', 'cm', 'mm', 'dias', 'dia', 'meses', 'mês', 'anos', 'ano', 'horas', 'hora', 'h', 'minutos', 'minuto', 'segundos', 'pontos', 'ponto', '%', 'vezes', 'UFIR', 'reais', 'kg', 'toneladas', 'tonelada', 'litros', 'decibéis', 'dB', 'cv']
const NUMERO = `\\d[\\d.,]*\\s*(?:${UNIDADES.join('|')})`
const ALERTA = new RegExp(`(?<![\\p{L}\\p{N}])(?:${NUMERO}|${ABSOLUTAS.join('|')})(?![\\p{L}\\p{N}])`, 'giu')

/** Texto seguro (já escapado) com os números e as palavras absolutas dentro de <mark>. Devolve também quantos trechos marcou. */
export function realcarAlertas(texto) {
  let saida = ''
  let ultimo = 0
  let n = 0
  for (const m of String(texto).matchAll(ALERTA)) {
    saida += esc(texto.slice(ultimo, m.index)) + `<mark class="alerta-banca">${esc(m[0])}</mark>`
    ultimo = m.index + m[0].length
    n += 1
  }
  saida += esc(texto.slice(ultimo))
  return { html: saida, quantos: n }
}

// ---------- 2) o artigo da lei ----------
const ROMANOS = /\b([IVXL]+)\b/

/** Números dos artigos citados no dispositivo ("CTB, arts. 3º e 4º" -> ['3', '4']). */
function artigosCitados(dispositivo) {
  const out = []
  for (const m of String(dispositivo).matchAll(/\barts?\.?\s*((?:\d+(?:-[A-Z])?[ºo°]?(?:\s*(?:,|e|a|ao)\s*(?=\d))?)+)/gi)) {
    for (const n of m[1].matchAll(/(\d+)(-[A-Z])?/g)) if (!out.includes(n[1] + (n[2] || ''))) out.push(n[1] + (n[2] || ''))
  }
  return out.slice(0, 2)
}

function cortarEmParagrafos(texto, limite) {
  const paragrafos = texto.split(/\n{2,}/)
  let total = 0
  const saida = []
  for (const p of paragrafos) {
    if (saida.length && total + p.length > limite) return { texto: saida.join('\n\n'), cortado: true }
    saida.push(p)
    total += p.length
  }
  return { texto: saida.join('\n\n'), cortado: false }
}

/**
 * Procura, no texto de lei do bloco, o artigo citado no dispositivo da questão.
 * Devolve { texto, cortado } ou null se não achar (aí a tela só mostra o dispositivo, como antes).
 */
export function trechoDaLei(leiTexto, dispositivo, leiArtigo = '') {
  if (!leiTexto || !dispositivo) return null
  const artigos = artigosCitados(dispositivo)
  if (!artigos.length) return null
  // cada artigo começa numa linha "Art. N" (com º, ponto ou hífen depois do número)
  const pedacos = leiTexto.split(/\n(?=\s*Art\.\s*\d)/)
  const achados = []
  for (const num of artigos) {
    const [base, letra] = num.split('-')
    const re = new RegExp(`^\\s*Art\\.\\s*${base}${letra ? `-${letra}` : ''}\\s*[ºo°.\\-–]`, 'i')
    const p = pedacos.find((x) => re.test(x))
    if (p) achados.push(p.trim())
  }
  // o bloco pode trazer só um trecho do artigo (sem a linha "Art. N"): se o bloco é desse mesmo artigo, usa o texto dele
  if (!achados.length && artigosCitados(leiArtigo).some((n) => artigos.includes(n))) achados.push(leiTexto.trim())
  if (!achados.length) return null

  // se o dispositivo cita um inciso (", II") e o artigo é longo, mostra só o começo (caput) e esse inciso
  let texto = achados.join('\n\n')
  // se o dispositivo cita um parágrafo ("§ 3º") e o artigo é longo, mostra o começo (caput) e esse parágrafo
  const par = String(dispositivo).match(/§§?\s*(\d+)[ºo°]?/)?.[1]
  if (par && texto.length > 700 && achados.length === 1) {
    const linhas = texto.split(/\n+/)
    const i = linhas.findIndex((l) => new RegExp(`^§\\s*${par}\\s*[ºo°]?(?![\\d])`).test(l.trim()))
    if (i > 0) {
      let fim = i + 1
      while (fim < linhas.length && !/^§/.test(linhas[fim].trim()) && !/^Parágrafo único/i.test(linhas[fim].trim()) && !/^Art\./i.test(linhas[fim].trim())) fim += 1
      return { texto: [linhas[0], ...linhas.slice(i, fim)].join('\n'), cortado: true }
    }
  }
  const inciso = String(dispositivo).match(/,\s*([IVXL]+)(?=\s*[,;)]|\s*$|\s+e\b|\s*[a-z]\b)/)?.[1]
  if (inciso && texto.length > 900) {
    const linhas = texto.split(/\n+/)
    const caput = linhas[0]
    const i = linhas.findIndex((l) => new RegExp(`^${inciso}\\s*[-–]`).test(l.trim()))
    if (i > 0) {
      // o inciso e as alíneas que vêm logo depois (até o próximo inciso)
      let fim = i + 1
      while (fim < linhas.length && !/^[IVXL]+\s*[-–]/.test(linhas[fim].trim()) && !/^Art\./i.test(linhas[fim].trim())) fim += 1
      texto = [caput, ...linhas.slice(i, fim)].join('\n')
      return { texto, cortado: true }
    }
  }
  return cortarEmParagrafos(texto, 1100)
}

/** Monta o HTML do texto da lei (parágrafos e quebras de linha). */
export function htmlDoTrecho(texto) {
  return texto
    .split(/\n{2,}/)
    .map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`)
    .join('')
}

// ---------- 3) pegadinha do bloco que combina com a questão ----------
const SEM_VALOR = new Set('para como quando onde essa esse isso esta este esses essas pela pelo pelas pelos mais menos entre sobre desde ainda sendo serem serao deve devem podem pode tambem apenas somente sempre nunca qualquer outro outra outros outras cada todo toda todos todas muito pouco tanto quanto porque porem assim entao entre contra ate sera seja forem foram esta estao tem tem cuja cujo'.split(' '))
const raiz = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const palavras = (s) => new Set((raiz(String(s)).match(/[a-z0-9]{4,}/g) || []).filter((w) => !SEM_VALOR.has(w)).map((w) => w.replace(/(s|es|ra|ras|do|dos|da|das)$/, '')))

/**
 * A pegadinha do bloco que mais combina com a questão, ou null se nenhuma combinar bem.
 * Exige palavras em comum de verdade para não mostrar uma pegadinha sem relação.
 */
export function pegadinhaRelacionada(pegadinhas, q) {
  if (!pegadinhas?.length) return null
  const base = palavras([q.enunciado, ...(q.tipo === 'ce' ? [] : q.opcoes || []), q.comentario].join(' '))
  let melhor = null
  let melhorNota = 0
  for (const p of pegadinhas) {
    const pw = palavras(p)
    if (pw.size < 3) continue
    let comuns = 0
    for (const w of pw) if (base.has(w)) comuns += 1
    const nota = comuns / Math.sqrt(pw.size)
    if (comuns >= 3 && nota > melhorNota) { melhor = p; melhorNota = nota }
  }
  return melhorNota >= 1.6 ? melhor : null
}

// ---------- junta tudo para a tela ----------
/** HTML das ajudas que vêm depois do comentário: pegadinha do bloco e o artigo da lei (recolhido). */
export function htmlDeApoio(q, bloco) {
  if (!bloco) return ''
  const t = trechoDaLei(bloco.lei?.texto, q.dispositivo, bloco.lei?.artigo)
  const p = pegadinhaRelacionada(bloco.pegadinhas, q)
  let h = ''
  if (p) h += `<p class="pegadinha-rel"><span class="rotulo rotulo-alerta">Pegadinha do bloco</span> ${esc(p)}</p>`
  if (t) {
    h += `<details class="lei-da-questao"><summary>Ver o artigo na lei</summary><div class="lei-trecho">${htmlDoTrecho(t.texto)}${
      t.cortado ? '<p class="mini">Trecho do artigo. O texto completo está no bloco, na parte "Lei".</p>' : ''
    }</div></details>`
  }
  return h
}

export const NOTA_ALERTA = '<p class="mini nota-alerta">Em amarelo no enunciado: números e palavras absolutas (como "sempre" e "somente"). É onde a banca costuma colocar a pegadinha.</p>'
