// Pequenos utilitários de tela.

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

/** Texto simples com **negrito** e parágrafos (linha em branco). Escapa HTML antes. */
export function texto(s) {
  return esc(s)
    .split(/\n{2,}/)
    .map((p) => `<p>${p.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>')}</p>`)
    .join('')
}

const negrito = (s) => s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')

// "(a)", "(II)", "(3)": marcadores de enumeração dentro de um parágrafo corrido
const ENUM = /(?<=^|[\s;:.,*])\(([a-z]|[ivxIVX]{1,5}|\d{1,2}|§ ?\d{1,2}º?)\)\s+(?=\S)/g

// reparte um trecho em itens mantendo os ** de negrito sempre em pares
function itensBalanceados(partes) {
  let aberto = false
  return partes.map((p) => {
    let t = (aberto ? '**' : '') + p
    const n = (p.match(/\*\*/g) || []).length
    if (n % 2 === 1) aberto = !aberto
    if (aberto) t += '**'
    return t
  })
}

/**
 * Texto do "Na prática": o conteúdo vem corrido, com **tópicos:** e enumerações (a), (b), (I), (II)...
 * Aqui ele vira parágrafos por tópico, listas nas enumerações e respiro entre as ideias.
 * Quem escrever linhas em branco no texto mantém a própria divisão.
 */
export function explicacaoHtml(s) {
  const bruto = esc(s).replace(/&#39;/g, "'")
  const blocos = /\n{2,}/.test(bruto) ? bruto.split(/\n{2,}/) : bruto.split(/\s+(?=\*\*[^*]{3,90}:\*\*)/)
  return blocos
    .map((b) => b.trim())
    .filter(Boolean)
    .map((b) => {
      const marcas = [...b.matchAll(ENUM)]
      if (marcas.length >= 3) {
        // um "**" colado antes do marcador abre o negrito do próprio item: ele acompanha o item
        const pos = marcas.map((m) => {
          const ini = b.slice(0, m.index).endsWith('**') ? m.index - 2 : m.index
          return { m, ini, abre: ini !== m.index }
        })
        const intro = b.slice(0, pos[0].ini).replace(/[\s:;,]+$/, '')
        const partes = pos.map((x, k) => {
          const corpo = b.slice(x.m.index + x.m[0].length, k + 1 < pos.length ? pos[k + 1].ini : b.length)
          const marca = x.m[1].startsWith('§') ? (x.abre ? `${x.m[1]} ` : `**${x.m[1]}** `) : ''
          return (x.abre ? '**' : '') + marca + corpo
        })
        // o fecho depois do último item (outra frase) volta a ser parágrafo
        let fecho = ''
        const ult = partes[partes.length - 1]
        const corte = ult.search(/\.\s+(?=\*\*|[A-ZÁÉÍÓÚÂÊÔÃÕÇ])/)
        if (corte > 0) {
          fecho = ult.slice(corte + 1).trim()
          partes[partes.length - 1] = ult.slice(0, corte + 1)
        }
        const limpos = partes.map((p) => p.replace(/[\s;,]+$/, '').replace(/\s+e$/, '').trim())
        // abertura, itens e fecho passam juntos pelo balanceamento, para o negrito que atravessa a lista fechar certo
        const todos = itensBalanceados([...(intro ? [intro] : []), ...limpos, ...(fecho ? [fecho] : [])])
        const abre = intro ? `<p>${aliviar(comTopico(negrito(todos.shift())))}</p>` : ''
        const fim = fecho ? `<p>${aliviar(negrito(todos.pop()))}</p>` : ''
        return `${abre}<ul class="enum">${todos.map((i) => `<li>${aliviar(negrito(i)).replace(/^(§ ?\d{1,2}º?)\s/, '<strong>$1</strong> ')}</li>`).join('')}</ul>${fim}`
      }
      return `<p>${aliviar(comTopico(negrito(b.replace(/\n/g, '<br>'))))}</p>`
    })
    .join('')
}

// O texto original põe quase tudo em negrito, e negrito em tudo não destaca nada.
// Quando o negrito toma mais da metade de um parágrafo ou item, os trechos longos perdem o destaque;
// ficam em negrito os termos curtos e os números com unidade (prazos, pesos, limites).
const NUMERO = /(\d[\d.,]*\s?(?:%|(?:mg\/L|dg\/L|kg|km\/h|dias úteis|dias|meses|mês|anos|ano|horas|hora|vezes|t|m)\b))/g
function aliviar(h) {
  const total = h.replace(/<[^>]+>/g, '').length
  const forte = [...h.matchAll(/<strong>(.*?)<\/strong>/g)].reduce((n, m) => n + m[1].length, 0)
  if (!total || forte / total <= 0.55) return h
  const sem = h.replace(/<strong>(.*?)<\/strong>/g, (m, t) => (t.length > 28 ? t : m))
  let emNegrito = false
  return sem
    .split(/(<[^>]+>)/)
    .map((trecho) => {
      if (trecho.startsWith('<')) {
        if (trecho.startsWith('<strong')) emNegrito = true
        else if (trecho === '</strong>') emNegrito = false
        return trecho
      }
      return emNegrito ? trecho : trecho.replace(NUMERO, '<strong>$1</strong>')
    })
    .join('')
}

// o primeiro trecho em negrito que termina em ":" vira o título do parágrafo
const comTopico = (h) => h.replace(/^<strong>([^<]{3,90}:)<\/strong>\s*/, '<strong class="topico">$1</strong> ')

export const lista = (itens) => `<ul>${itens.map((i) => `<li>${esc(i).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')}</li>`).join('')}</ul>`

export const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0)

export const barra = (valor, total, rotulo = '') =>
  `<div class="barra" role="img" aria-label="${esc(rotulo)} ${pct(valor, total)}%"><span style="--p:${pct(valor, total) / 100}"></span></div>`

export const incidenciaRotulo = { alta: 'Cai muito', media: 'Cai bastante', baixa: 'Cai menos' }

/** "hoje", "amanhã" ou "em N dias", contando por dias do calendário. */
export function quando(ts) {
  const ini = new Date()
  ini.setHours(0, 0, 0, 0)
  const alvo = new Date(ts)
  alvo.setHours(0, 0, 0, 0)
  const dias = Math.round((alvo - ini) / 86400000)
  if (dias <= 0) return 'hoje'
  if (dias === 1) return 'amanhã'
  return `em ${dias} dias`
}

// ---- Busca: texto sem acento e em minúsculas, sempre com o mesmo tamanho do original (para achar o trecho no texto de lei)
export const dobra = (s) => String(s ?? '').toLowerCase().replace(/[^\x00-\x7f]/g, (c) => c.normalize('NFD')[0])

/** Intervalos [início, fim) em que alguma das palavras (já dobradas) aparece em `dobrado`, sem sobreposição. */
function achados(dobrado, palavras) {
  const iv = []
  for (const w of palavras) {
    if (!w) continue
    let i = dobrado.indexOf(w)
    while (i !== -1) {
      iv.push([i, i + w.length])
      i = dobrado.indexOf(w, i + w.length)
    }
  }
  iv.sort((a, b) => a[0] - b[0])
  const junto = []
  for (const x of iv) {
    const u = junto[junto.length - 1]
    if (u && x[0] <= u[1]) u[1] = Math.max(u[1], x[1])
    else junto.push([...x])
  }
  return junto
}

/** HTML do texto com as palavras buscadas dentro de <mark> (o resto vai escapado). */
export function realcar(texto, palavras) {
  const t = String(texto ?? '')
  let fim = 0
  let h = ''
  for (const [a, b] of achados(dobra(t), palavras)) {
    h += esc(t.slice(fim, a)) + '<mark>' + esc(t.slice(a, b)) + '</mark>'
    fim = b
  }
  return h + esc(t.slice(fim))
}

/** Destaca as palavras dentro de um trecho já na tela (percorre só os textos, sem mexer nas tags). Devolve as marcas criadas. */
export function destacarNaTela(raiz, palavras) {
  const marcas = []
  const andador = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT)
  const nos = []
  while (andador.nextNode()) nos.push(andador.currentNode)
  for (const no of nos) {
    if (!no.parentElement || no.parentElement.closest('mark, script, style')) continue
    const iv = achados(dobra(no.data), palavras)
    if (!iv.length) continue
    const frag = document.createDocumentFragment()
    let fim = 0
    for (const [a, b] of iv) {
      if (a > fim) frag.append(no.data.slice(fim, a))
      const m = document.createElement('mark')
      m.textContent = no.data.slice(a, b)
      frag.append(m)
      marcas.push(m)
      fim = b
    }
    if (fim < no.data.length) frag.append(no.data.slice(fim))
    no.replaceWith(frag)
  }
  return marcas
}

/** Telas com duas colunas pedem mais largura no computador (a regra de CSS só vale a partir de 1180 px). */
export const largura = (raiz, larga) => (larga ? raiz.setAttribute('data-largo', '1') : raiz.removeAttribute('data-largo'))
