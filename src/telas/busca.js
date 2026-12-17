import { carregarBusca } from '../nucleo/conteudo.js'
import { esc, dobra, realcar } from '../nucleo/ui.js'
import { avisoAssinatura } from './assinar.js'

const MATERIA = 'legislacao-transito' // com mais matérias, vira parâmetro da rota
const POR_PAGINA = 20
export const CHAVE_DESTAQUE = 'pxlt:destacar' // termo que a tela do bloco deve destacar ao abrir

let preparado = null
// se a assinatura muda (assinou, venceu, saiu da conta), a busca guardada pode ser a versão errada (amostra x completa)
if (typeof window !== 'undefined') window.addEventListener('pxlt:acesso', () => (preparado = null))

/** Baixa o texto de todos os blocos (uma vez) e guarda também a versão sem acento, do mesmo tamanho do original. */
async function carregar() {
  if (!preparado) {
    const dados = await carregarBusca(MATERIA)
    preparado = dados.itens.map((i) => ({ ...i, tf: dobra(i.t), lf: dobra(i.l), ef: dobra(i.e) }))
  }
  return preparado
}

const palavrasDe = (q) => dobra(q).split(/\s+/).filter(Boolean)

/** Blocos que têm todas as palavras (em qualquer ordem), do mais relevante ao menos. */
function pesquisar(itens, q, escopo) {
  const palavras = palavrasDe(q)
  const frase = dobra(q).trim()
  const saida = []
  for (const it of itens) {
    const campos = escopo === 'lei' ? [it.lf] : escopo === 'estudo' ? [it.ef] : [it.tf, it.lf, it.ef]
    if (!palavras.every((w) => campos.some((c) => c.includes(w)))) continue
    let nota = 0
    if (escopo !== 'estudo' && it.lf.includes(frase)) nota += 6
    if (escopo !== 'lei' && it.ef.includes(frase)) nota += 3
    if (escopo === 'tudo' && it.tf.includes(frase)) nota += 8
    for (const w of palavras) {
      if (escopo === 'tudo' && it.tf.includes(w)) nota += 2
      if (escopo !== 'estudo') nota += Math.min(3, it.lf.split(w).length - 1) * 0.5
    }
    saida.push({ it, nota })
  }
  return saida.sort((a, b) => b.nota - a.nota || a.it.n - b.it.n || a.it.b - b.it.b)
}

/** Trecho do texto em volta da primeira ocorrência (com as palavras em destaque). */
function trecho(texto, dobrado, palavras, frase) {
  let pos = frase ? dobrado.indexOf(frase) : -1
  if (pos < 0) {
    const ps = palavras.map((w) => dobrado.indexOf(w)).filter((p) => p >= 0)
    pos = ps.length ? Math.min(...ps) : 0
  }
  let ini = Math.max(0, pos - 70)
  let fim = Math.min(texto.length, pos + 190)
  // não corta palavra no meio
  if (ini > 0) ini = (texto.indexOf(' ', ini) + 1) || ini
  if (fim < texto.length) {
    const sp = texto.lastIndexOf(' ', fim)
    if (sp > pos) fim = sp
  }
  const corte = texto.slice(ini, fim).replace(/\s*\n\s*/g, ' ')
  return (ini > 0 ? '… ' : '') + realcar(corte, palavras) + (fim < texto.length ? ' …' : '')
}

/** Busca no texto de lei e nas explicações: #/busca?q=…&e=tudo|lei|estudo. */
export async function telaBusca(raiz, parametros) {
  const params = new URLSearchParams(parametros || '')
  let escopo = ['lei', 'estudo'].includes(params.get('e')) ? params.get('e') : 'tudo'
  const inicial = params.get('q') || ''

  raiz.innerHTML = `
    <a class="voltar" href="#/">‹ Início</a>
    <h2>Buscar no texto da lei</h2>
    ${avisoAssinatura('Sem assinatura, a busca vale só para a Aula 1. Assine para pesquisar no texto de todas as aulas.')}
    <input id="q" class="busca" type="search" placeholder="Ex.: 30 dias, art. 165, hidrante, 0,05" aria-label="Buscar no texto da lei e nas explicações" autocomplete="off" enterkeyhint="search" value="${esc(inicial)}" />
    <div class="seg" role="radiogroup" aria-label="Onde buscar">
      <label><input type="radio" name="escopo" value="tudo" ${escopo === 'tudo' ? 'checked' : ''}/><span>Tudo</span></label>
      <label><input type="radio" name="escopo" value="lei" ${escopo === 'lei' ? 'checked' : ''}/><span>Só texto de lei</span></label>
      <label><input type="radio" name="escopo" value="estudo" ${escopo === 'estudo' ? 'checked' : ''}/><span>Só explicações</span></label>
    </div>
    <p id="resumo" class="mini" role="status" aria-live="polite"></p>
    <div id="res"></div>
    <button id="mais" class="botao botao-sec botao-largo" type="button" hidden></button>`

  const campo = raiz.querySelector('#q')
  const resumo = raiz.querySelector('#resumo')
  const res = raiz.querySelector('#res')
  const mais = raiz.querySelector('#mais')
  resumo.textContent = 'Carregando o texto das aulas…'
  let itens
  try {
    itens = await carregar()
  } catch (e) {
    resumo.textContent = 'Não consegui carregar o texto das aulas. Abra o app uma vez com internet para a busca funcionar.'
    return
  }

  let achados = []
  let mostradas = 0
  let q = ''
  const desenhar = () => {
    const palavras = palavrasDe(q)
    const frase = dobra(q).trim()
    const fim = Math.min(achados.length, mostradas + POR_PAGINA)
    let h = ''
    for (let k = mostradas; k < fim; k++) {
      const { it } = achados[k]
      const naLei = escopo !== 'estudo' && palavras.some((w) => it.lf.includes(w))
      const onde = naLei ? 'Texto de lei' : 'Explicação'
      const corpo = naLei ? trecho(it.l, it.lf, palavras, frase) : trecho(it.e, it.ef, palavras, frase)
      h += `<a class="card card-link achado-busca" href="#/aula/${MATERIA}/${esc(it.a)}/${it.b}" data-q="${esc(q)}">
        <p class="mini"><span class="inc inc-media">${onde}</span> Aula ${it.n} · bloco ${it.b}</p>
        <h3>${realcar(it.t, escopo === 'tudo' ? palavras : [])}</h3>
        <p class="trecho">${corpo}</p>
      </a>`
    }
    res.insertAdjacentHTML('beforeend', h)
    mostradas = fim
    const restam = achados.length - mostradas
    mais.hidden = restam <= 0
    mais.textContent = `Mostrar mais ${Math.min(POR_PAGINA, restam)} (restam ${restam})`
  }

  const rodar = () => {
    q = campo.value.trim()
    // a busca fica na endereço: o botão "voltar" do aparelho volta para os mesmos resultados
    const url = q ? `#/busca?q=${encodeURIComponent(q)}${escopo === 'tudo' ? '' : '&e=' + escopo}` : '#/busca'
    history.replaceState(null, '', url)
    res.innerHTML = ''
    mostradas = 0
    achados = []
    if (q.length < 2) {
      resumo.textContent = q ? 'Digite pelo menos 2 letras.' : `Procure uma palavra, um número ou um artigo em ${itens.length} blocos de estudo. Todas as palavras precisam aparecer no mesmo bloco.`
      mais.hidden = true
      return
    }
    achados = pesquisar(itens, q, escopo)
    resumo.textContent = achados.length
      ? `${achados.length} ${achados.length === 1 ? 'bloco encontrado' : 'blocos encontrados'}. Toque em um para abrir com o trecho destacado.`
      : 'Nada encontrado. Tente menos palavras, só o número do artigo ou outra grafia (ex.: "30 dias" em vez de "trinta dias").'
    desenhar()
  }

  let espera
  campo.addEventListener('input', () => {
    clearTimeout(espera)
    espera = setTimeout(rodar, 160)
  })
  raiz.querySelectorAll('input[name=escopo]').forEach((r) =>
    r.addEventListener('change', () => {
      escopo = r.value
      rodar()
    }),
  )
  mais.addEventListener('click', desenhar)
  // ao abrir um resultado, a tela do bloco destaca o termo procurado
  res.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-q]')
    if (!a) return
    try {
      sessionStorage.setItem(CHAVE_DESTAQUE, a.dataset.q)
    } catch {
      /* sem armazenamento: o bloco abre sem destaque */
    }
  })
  rodar()
  if (!inicial) campo.focus({ preventScroll: true })
}
