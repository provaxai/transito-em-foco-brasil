import { carregarMateria, carregarIndice } from '../nucleo/conteudo.js'
import { progresso, lerPlano, salvarPlano, chaveDia } from '../nucleo/armazenamento.js'
import { calcularPlano, frasePlano, dataCurta, lerData } from '../nucleo/plano.js'
import { esc, barra } from '../nucleo/ui.js'
import { COBRANCA } from '../nucleo/config.js'
import { temAcesso, aulaGratis } from '../nucleo/acesso.js'

const MATERIA = 'legislacao-transito' // com mais matérias, vira parâmetro da rota

/** Blocos que o aluno tem liberados (a amostra grátis, se ele não assina) e a hora em que cada um foi lido. */
async function dadosDoPlano(p = progresso()) {
  const materia = await carregarMateria(MATERIA)
  const indice = await carregarIndice(MATERIA)
  const ids = []
  for (const a of materia.aulas) {
    if (COBRANCA && !temAcesso() && !aulaGratis(a.id)) continue
    for (const b of indice.aulas[a.id]?.blocos || []) ids.push(b.id)
  }
  return { total: ids.length, lidos: ids.map((id) => p.lidos[id]).filter(Boolean) }
}

/** Situação do plano hoje. */
export async function situacaoDoPlano(p = progresso()) {
  return calcularPlano({ plano: lerPlano(), ...(await dadosDoPlano(p)) })
}

/** Frase da prévia, enquanto o aluno ainda está mexendo nas opções (nada é salvo até apertar o botão). */
function frasePrevia(c) {
  if (c.meta > 0 && c.modo === 'data') {
    const puxada = c.meta >= 15 ? ' Isso não cabe na prática: aumente os dias de estudo por semana ou tente um prazo mais longo.' : c.meta >= 6 ? ' É puxado: estudar mais dias por semana deixa cada dia mais leve.' : ''
    return `Com essas escolhas: <strong>${c.meta} ${plural(c.meta, 'bloco', 'blocos')} por dia de estudo</strong>, lendo até ${dataCurta(c.limiteLeitura)}.${puxada}`
  }
  if (c.situacao === 'livre') return `Com essas escolhas: <strong>${c.meta} ${plural(c.meta, 'bloco', 'blocos')} por dia de estudo</strong>. Você termina a leitura em cerca de ${dataCurta(c.previsaoPeloPlano)}.`
  return esc(frasePlano(c))
}

const plural = (n, um, varios) => (n === 1 ? um : varios)

/** Cartão da tela inicial: convite para criar o plano ou a meta de hoje. */
export function cartaoPlano(c, temPlano) {
  if (!temPlano) {
    return `<a class="card card-link destaque plano-vazio" href="#/plano">
      <h3>Monte seu plano de estudos</h3>
      <p class="suave">Informe a data da prova e veja sua meta por dia.</p>
    </a>`
  }
  if (c.meta > 0) {
    const cumprida = c.feitoHoje >= c.meta
    const rodape =
      c.modo === 'data'
        ? `${c.diasParaProva} ${plural(c.diasParaProva, 'dia', 'dias')} para a prova · faltam ${c.restantes} ${plural(c.restantes, 'bloco', 'blocos')}`
        : `Faltam ${c.restantes} ${plural(c.restantes, 'bloco', 'blocos')} no total`
    return `<a class="card card-link plano-card ${cumprida ? 'cumprida' : ''}" href="#/plano">
      <p class="selo">${cumprida ? 'Meta de hoje cumprida' : 'Meta de hoje'}</p>
      <h3>${cumprida ? `${c.feitoHoje} ${plural(c.feitoHoje, 'bloco lido', 'blocos lidos')} hoje` : `${c.feitoHoje} de ${c.meta} ${plural(c.meta, 'bloco', 'blocos')}`}</h3>
      ${barra(Math.min(c.feitoHoje, c.meta), c.meta, 'Meta de hoje')}
      <p class="mini">${rodape}</p>
    </a>`
  }
  return `<a class="card card-link plano-card" href="#/plano"><p class="selo">Plano de estudos</p><p>${esc(frasePlano(c))}</p></a>`
}

function resumo(c) {
  const linhas = []
  if (c.meta > 0) {
    const cumprida = c.feitoHoje >= c.meta
    linhas.push(`<div class="card plano-card ${cumprida ? 'cumprida' : ''}">
      <p class="selo">${cumprida ? 'Meta de hoje cumprida' : 'Meta de hoje'}</p>
      <h3>${c.meta} ${plural(c.meta, 'bloco', 'blocos')}</h3>
      ${barra(Math.min(c.feitoHoje, c.meta), c.meta, 'Meta de hoje')}
      <p class="mini">${c.feitoHoje} de ${c.meta} feitos hoje. Ler um bloco ou responder uma questão dele conta como estudado.</p>
    </div>`)
  }
  const cartas = []
  if (c.modo === 'data') {
    cartas.push(`<div class="card card-mini"><strong>${Math.max(0, c.diasParaProva)}</strong><span>${plural(c.diasParaProva, 'dia para a prova', 'dias para a prova')}</span></div>`)
  }
  cartas.push(`<div class="card card-mini"><strong>${c.restantes}</strong><span>${plural(c.restantes, 'bloco restante', 'blocos restantes')}</span></div>`)
  if (c.meta > 0) cartas.push(`<div class="card card-mini"><strong>${c.meta}</strong><span>por dia de estudo</span></div>`)
  linhas.push(`<div class="grade grade3">${cartas.join('')}</div>`)
  const detalhe =
    c.modo === 'data' && c.limiteLeitura
      ? `<p>Leitura até <strong>${dataCurta(c.limiteLeitura)}</strong>. Os últimos <strong>${c.reserva} ${plural(c.reserva, 'dia', 'dias')}</strong> ficam para revisão, flashcards e simulados.</p>`
      : ''
  const puxada =
    c.modo === 'data' && c.meta >= 6
      ? c.meta >= 15
        ? '<p>Essa meta não cabe na prática. Aumente os dias de estudo por semana ou tente um prazo mais longo.</p>'
        : '<p>Essa meta é puxada. Estudar mais dias por semana, ou começar mais cedo, deixa cada dia mais leve.</p>'
      : ''
  linhas.push(`<div class="card"><h3>Como você está</h3>${detalhe}<p>${esc(frasePlano(c))}</p>${puxada}
    <p class="mini">Além dos blocos, faça todo dia a Revisão e os flashcards que vencem: é isso que fixa o que você leu.</p></div>`)
  return linhas.join('')
}

export async function telaPlano(raiz) {
  const plano = lerPlano()
  const c = await situacaoDoPlano()
  const diasSel = plano?.diasSemana || 5
  const metaSel = plano?.metaDia || 2
  raiz.innerHTML = `
    <a class="voltar" href="#/">‹ Início</a>
    <h2>Plano de estudos</h2>
    <p class="suave">Diga quando é a prova e quantos dias por semana você estuda. O app calcula quantos blocos ler por dia e separa os últimos dias para revisão e simulados.</p>
    ${plano ? resumo(c) : ''}
    <form id="plano" class="card">
      <label class="campo" for="prova">Data da prova <span class="mini">(se ainda não sabe, deixe em branco)</span></label>
      <div class="campo-limpavel">
        <input class="busca" type="date" id="prova" min="${chaveDia()}" value="${esc(plano?.prova || '')}" />
        <button type="button" id="limpar-data" class="limpar" aria-label="Apagar a data" title="Apagar a data" hidden>×</button>
      </div>
      <h3 class="espaco">Dias de estudo por semana</h3>
      <div class="seg" role="radiogroup" aria-label="Dias de estudo por semana">
        ${[1, 2, 3, 4, 5, 6, 7].map((n) => `<label><input type="radio" name="dias" value="${n}" ${n === diasSel ? 'checked' : ''}/><span>${n}</span></label>`).join('')}
      </div>
      <div id="bloco-meta">
        <h3 class="espaco">Blocos por dia de estudo</h3>
        <div class="seg">
          ${[1, 2, 3, 4, 5].map((n) => `<label><input type="radio" name="meta" value="${n}" ${n === metaSel ? 'checked' : ''}/><span>${n}</span></label>`).join('')}
        </div>
        <p class="mini">Sem data de prova, você escolhe o ritmo. Com data, o app calcula sozinho.</p>
      </div>
      <p class="previa" id="previa" aria-live="polite"></p>
      <p class="mini" id="erro-plano" role="alert" hidden></p>
      <button class="botao botao-largo" type="submit">${plano ? 'Atualizar plano' : 'Criar plano'}</button>
      ${plano ? '<p class="navegar"><button class="link-branco" id="remover" type="button">Remover plano</button></p>' : ''}
    </form>`

  const prova = raiz.querySelector('#prova')
  const limpar = raiz.querySelector('#limpar-data')
  const blocoMeta = raiz.querySelector('#bloco-meta')
  const previa = raiz.querySelector('#previa')
  const dados = await dadosDoPlano()
  const escolhas = () => ({
    prova: prova.value || null,
    diasSemana: Number(raiz.querySelector('input[name=dias]:checked')?.value) || 5,
    metaDia: Number(raiz.querySelector('input[name=meta]:checked')?.value) || 2,
  })
  // a cada mudança: mostra ou esconde o "×" e o campo de blocos por dia, e refaz a prévia do cálculo
  const atualizar = () => {
    limpar.hidden = !prova.value
    blocoMeta.hidden = Boolean(prova.value)
    const data = lerData(prova.value)
    const passou = data && data < lerData(chaveDia())
    previa.innerHTML = passou ? '' : frasePrevia(calcularPlano({ plano: escolhas(), ...dados }))
  }
  prova.addEventListener('input', atualizar)
  raiz.querySelector('#plano').addEventListener('change', atualizar)
  limpar.addEventListener('click', () => {
    prova.value = ''
    atualizar()
    prova.focus()
  })
  atualizar()

  raiz.querySelector('#plano').addEventListener('submit', (e) => {
    e.preventDefault()
    const erro = raiz.querySelector('#erro-plano')
    const data = prova.value
    if (data && !lerData(data)) {
      erro.textContent = 'Essa data não parece certa. Confira o dia, o mês e o ano.'
      erro.hidden = false
      return
    }
    if (data && lerData(data) < lerData(chaveDia())) {
      erro.textContent = 'A data da prova já passou. Escolha uma data de hoje em diante.'
      erro.hidden = false
      return
    }
    salvarPlano(escolhas())
    telaPlano(raiz)
    window.scrollTo({ top: 0 })
  })
  raiz.querySelector('#remover')?.addEventListener('click', () => {
    if (!confirm('Remover o plano de estudos? Seu progresso nos blocos e questões não muda.')) return
    salvarPlano(null)
    telaPlano(raiz)
  })
}
