import { carregarAula, carregarCartoes } from '../nucleo/conteudo.js'
import { progresso, marcarLido, blocoLido, registrarPosicao } from '../nucleo/armazenamento.js'
import { esc, texto, lista, explicacaoHtml, incidenciaRotulo, dobra, destacarNaTela, largura } from '../nucleo/ui.js'
import { CHAVE_DESTAQUE } from './busca.js'
import { desenharQuestao } from './questao.js'
import { podcastDaAula } from './podcast.js'
import { medir } from '../nucleo/medir.js'
import { ofertaTeste } from './teste.js'
import { aulaGratis } from '../nucleo/acesso.js'

/** Tela da aula: um roteiro em passos (ouvir, estudar, revisar, fixar), na mesma ordem do método do curso. */
export async function telaAula(raiz, materiaId, aulaId) {
  const { materia, aula } = await carregarAula(materiaId, aulaId)
  const p = progresso()
  const nLidos = aula.blocos.filter((b) => p.lidos[b.id]).length
  const blocos = aula.blocos
    .map((b, i) => {
      const feitas = b.questoes.filter((q) => !q.soSimulado && p.respostas[q.id]).length
      const lido = Boolean(p.lidos[b.id])
      return `
      <a class="bloco-item bloco-linha${lido ? ' lido' : ''}" href="#/aula/${materiaId}/${aulaId}/${i + 1}">
        <span class="num"><span aria-hidden="true">${lido ? '✓' : i + 1}</span><span class="so-leitor">Bloco ${i + 1}${lido ? ', lido' : ''}</span></span>
        <div>
          <h3>${esc(b.titulo)}</h3>
          <p class="mini"><span class="inc inc-${b.incidencia}">${incidenciaRotulo[b.incidencia]}</span> · ${lido ? 'lido' : 'não lido'} · ${feitas}/${b.questoes.filter((q) => !q.soSimulado).length} questões</p>
        </div>
      </a>`
    })
    .join('')
  // próximo passo: o primeiro bloco ainda não lido; com tudo lido, a revisão final
  const iProx = aula.blocos.findIndex((b) => !p.lidos[b.id])
  const passoHref = `#/aula/${materiaId}/${aulaId}/${iProx < 0 ? 'revisao' : iProx + 1}`
  const passoBotao = iProx < 0 ? 'Fazer a revisão final' : nLidos ? 'Continuar' : 'Começar'
  const passoTexto = iProx < 0 ? 'Todos os blocos lidos' : `Próximo: bloco ${iProx + 1}, ${aula.blocos[iProx].titulo}`
  largura(raiz, true)
  raiz.innerHTML = `
    <a class="voltar" href="#/materia/${materiaId}">‹ ${esc(materia.nome)}</a>
    <header class="aula-cab">
      <h2><span class="aula-num">Aula ${aula.numero}</span>${esc(aula.titulo)}</h2>
      <p class="aula-resumo">${esc(aula.resumoAula)}</p>
    </header>
    <div class="aula-prog">
      <div class="ap-info">
        <p class="ap-conta"><strong>${nLidos} de ${aula.blocos.length}</strong> blocos lidos</p>
        <progress max="${aula.blocos.length}" value="${nLidos}" aria-label="Blocos lidos nesta aula"></progress>
        <p class="ap-prox">${esc(passoTexto)}</p>
      </div>
      <a class="botao ap-botao" href="${passoHref}">${passoBotao}</a>
    </div>
    <ol class="roteiro">
      <li class="passo" id="passo-podcast" hidden>
        <h3 class="passo-t"><span class="passo-n" aria-hidden="true"></span>Ouça o podcast</h3>
        <p class="passo-d">Uma conversa curta com a visão geral da aula. Ouça antes de abrir os blocos.</p>
        <div id="podcast-aula"></div>
      </li>
      <li class="passo">
        <h3 class="passo-t"><span class="passo-n" aria-hidden="true"></span>Estude os blocos</h3>
        <p class="passo-d">Um bloco de cada vez. Cada um termina com exercícios.</p>
        <div class="lista-blocos">${blocos}</div>
      </li>
      <li class="passo">
        <h3 class="passo-t"><span class="passo-n" aria-hidden="true"></span>Faça a revisão final</h3>
        <p class="passo-d">Depois dos blocos: as pegadinhas da banca e o simulado desta aula.</p>
        <a class="passo-link" href="#/aula/${materiaId}/${aulaId}/revisao"><span><strong>Revisão final da aula</strong><span class="suave">Pegadinhas e simulado</span></span></a>
      </li>
      <li class="passo" id="passo-cartoes" hidden>
        <h3 class="passo-t"><span class="passo-n" aria-hidden="true"></span>Fixe com flashcards</h3>
        <p class="passo-d">Para não esquecer: números, prazos e o resumo desta aula.</p>
        <a class="passo-link" id="link-cartoes" href="#/cartoes/${esc(aulaId)}"><span><strong>Flashcards desta aula</strong><span class="suave"></span></span></a>
      </li>
    </ol>
    ${aulaGratis(aulaId) ? ofertaTeste({ onde: 'aula1-inicio', titulo: 'A Aula 1 é grátis. Quer ver o resto? Libere 7 dias de tudo, grátis.' }) : ''}
    <details class="card aula-sobre">
      <summary>Sobre esta aula na prova</summary>
      <p class="mini">Edital: ${esc(aula.edital)}</p>
      <p class="mini">${esc(aula.radar.peso)}</p>
    </details>`
  podcastDaAula(raiz, materia, aulaId) // o episódio da aula aparece assim que o índice do podcast chegar (não atrasa a tela)
  cartoesDaAula(raiz, materiaId, aulaId)
}

/** Mostra o passo dos flashcards só se a aula tiver (o conteúdo chega depois, sem atrasar a tela). */
async function cartoesDaAula(raiz, materiaId, aulaId) {
  try {
    const dados = await carregarCartoes(materiaId)
    const n = dados.cartoes.filter((c) => c.aula === aulaId).length
    const passo = document.querySelector('#passo-cartoes')
    if (!n || !passo || !location.hash.includes(`/${aulaId}`)) return
    passo.querySelector('.suave').textContent = `${n} flashcards`
    passo.hidden = false
  } catch {
    /* sem flashcards: o passo fica escondido */
  }
}

/** Figuras opcionais do bloco (sinais, esquemas): [{ src, legenda, alt? }], com a fonte logo abaixo. */
function figurasHtml(figuras) {
  if (!figuras?.length) return ''
  const itens = figuras
    .map(
      (f) => `<figure class="figura">
        <a href="${esc(f.src)}" target="_blank" rel="noopener" class="figura-link"><img src="${esc(f.src)}" alt="${esc(f.alt || f.legenda)}" loading="lazy" decoding="async"></a>
        <figcaption>${esc(f.legenda)}</figcaption>
      </figure>`,
    )
    .join('')
  return `
    <section class="bloco figuras">
      <h3><span class="rotulo">Figuras do manual</span></h3>
      ${itens}
      <p class="fonte-figuras">Imagens reproduzidas, sem alteração do conteúdo, do Manual Brasileiro de Sinalização de Trânsito (Senatran/CONTRAN); quando aparece a página inteira, só as margens foram cortadas. Toque na imagem para ampliar.</p>
    </section>
`
}

const POR_VEZ = 10 // questões mostradas de cada vez

/** Um bloco: explicação, texto de lei (recolhível), resumo, macete, pegadinhas e questões. */
export async function telaBloco(raiz, materiaId, aulaId, n) {
  const { aula } = await carregarAula(materiaId, aulaId)
  const i = Number(n) - 1
  const b = aula.blocos[i]
  if (!b) {
    location.hash = `#/aula/${materiaId}/${aulaId}`
    return
  }
  // questões marcadas "soSimulado" não aparecem no bloco, mas valem no simulado e na revisão
  const treino = b.questoes.filter((q) => !q.soSimulado)
  registrarPosicao(materiaId, aulaId, i + 1)
  const anterior = i > 0 ? `#/aula/${materiaId}/${aulaId}/${i}` : null
  const proximo = i < aula.blocos.length - 1 ? `#/aula/${materiaId}/${aulaId}/${i + 2}` : null

  // o texto de lei longo começa recolhido; o aluno escolhe e o app lembra a escolha
  let prefLei = null
  try {
    prefLei = localStorage.getItem('pxlt:lei')
  } catch {
    /* sem armazenamento: segue o padrão */
  }
  const leiAberta = prefLei === null ? b.lei.texto.length <= 2500 : prefLei === '1'

  largura(raiz, true)
  raiz.innerHTML = `
    <a class="voltar" href="#/aula/${materiaId}/${aulaId}">‹ Aula ${aula.numero}</a>
    <p class="mini">Bloco ${i + 1} de ${aula.blocos.length} · <span class="inc inc-${b.incidencia}">${incidenciaRotulo[b.incidencia]}</span></p>
    <h2>${esc(b.titulo)}</h2>

    <div class="bl-grade">
    <aside class="bl-lado">
    <nav class="sumario" aria-label="Ir para uma parte do bloco">
      <button type="button" data-alvo="sec-pratica">Na prática</button>
      <button type="button" data-alvo="sec-lei">Lei</button>
      <button type="button" data-alvo="sec-resumo">Resumo</button>
      <button type="button" data-alvo="sec-macete">Macete</button>
      <button type="button" data-alvo="sec-pegadinhas">Pegadinhas</button>
      <button type="button" data-alvo="sec-exercicios">Exercícios (${treino.length})</button>
    </nav>
    </aside>
    <div class="bl-corpo">

    <section class="bloco" id="sec-pratica">
      <h3><span class="rotulo">Na prática</span></h3>
      <div class="explicacao">${explicacaoHtml(b.explicacao)}</div>
    </section>

    <details class="bloco lei" id="sec-lei" ${leiAberta ? 'open' : ''}>
      <summary><span class="rotulo rotulo-lei">Texto de lei</span> ${esc(b.lei.artigo)}<span class="mini lei-dica"> · toque para ${leiAberta ? 'recolher' : 'abrir'}</span></summary>
      <blockquote>${esc(b.lei.texto)
        .split(/\n{2,}/)
        .map((p) => `<p>${p.replace(/\n/g, '<br>')}</p>`)
        .join('')}</blockquote>
      ${b.revisarLei ? '<p class="aviso">[CONFERIR NA LEGISLAÇÃO ATUALIZADA]</p>' : ''}
    </details>
${figurasHtml(b.figuras)}

    <section class="bloco" id="sec-resumo">
      <h3><span class="rotulo">Quadro-resumo</span></h3>
      ${lista(b.resumo)}
    </section>

    <section class="bloco macete" id="sec-macete">
      <h3><span class="rotulo rotulo-macete">Macete</span></h3>
      <p>${esc(b.macete)}</p>
    </section>

    <section class="bloco pegadinha" id="sec-pegadinhas">
      <h3><span class="rotulo rotulo-alerta">Pegadinhas</span></h3>
      ${lista(b.pegadinhas)}
    </section>

    <label class="marcar"><input type="checkbox" id="lido" ${blocoLido(b.id) ? 'checked' : ''}/> <span class="marcar-nao">Marcar bloco como lido</span><span class="marcar-sim">Bloco lido ✓</span></label>

    <h2 class="secao" id="sec-exercicios">Exercícios</h2>
    <div class="salvas" id="salvas" hidden></div>
    <div id="questoes"></div>
    <button type="button" class="botao botao-sec botao-largo" id="mais" hidden></button>
    <div class="card fim-bloco" id="fim-bloco" hidden></div>
    ${aulaGratis(aulaId) ? ofertaTeste({ onde: 'aula1-bloco' }) : ''}

    <nav class="navegar">
      ${anterior ? `<a class="botao botao-sec" href="${anterior}">‹ Anterior</a>` : '<span></span>'}
      ${proximo ? `<a class="botao" href="${proximo}">Próximo bloco ›</a>` : `<a class="botao" href="#/aula/${materiaId}/${aulaId}/revisao">Revisão final ›</a>`}
    </nav>
    </div>
    </div>`

  raiz.querySelector('#lido').addEventListener('change', (e) => marcarLido(b.id, e.target.checked))

  // sumário: rola até a parte escolhida (a rota usa o "#", por isso não usamos âncoras)
  raiz.querySelectorAll('.sumario button').forEach((bt) =>
    bt.addEventListener('click', () => {
      const alvo = raiz.querySelector('#' + bt.dataset.alvo)
      if (alvo?.tagName === 'DETAILS') alvo.open = true
      alvo?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }),
  )
  const detalheLei = raiz.querySelector('#sec-lei')
  let abertoPelaBusca = false
  detalheLei.addEventListener('toggle', () => {
    detalheLei.querySelector('.lei-dica').textContent = ` · toque para ${detalheLei.open ? 'recolher' : 'abrir'}`
    if (abertoPelaBusca) {
      abertoPelaBusca = false // abrir para mostrar o resultado da busca não vira preferência do aluno
      return
    }
    try {
      localStorage.setItem('pxlt:lei', detalheLei.open ? '1' : '0')
    } catch {
      /* segue sem lembrar */
    }
  })

  // veio da busca: destaca o termo procurado no texto do bloco e rola até o primeiro trecho
  let termo = ''
  try {
    termo = sessionStorage.getItem(CHAVE_DESTAQUE) || ''
    sessionStorage.removeItem(CHAVE_DESTAQUE)
  } catch {
    /* sem armazenamento: abre sem destaque */
  }
  if (termo) {
    const palavras = dobra(termo).split(/\s+/).filter(Boolean)
    const marcas = ['#sec-pratica', '#sec-lei', '#sec-resumo', '#sec-macete', '#sec-pegadinhas'].flatMap((s) => destacarNaTela(raiz.querySelector(s), palavras))
    const aviso = document.createElement('p')
    aviso.className = 'achado-aviso'
    aviso.innerHTML = `Você procurou <strong>${esc(termo)}</strong>: ${marcas.length ? `${marcas.length} ${marcas.length === 1 ? 'trecho destacado' : 'trechos destacados'}` : 'nenhum trecho com as palavras juntas neste bloco'}. <a href="#/busca?q=${encodeURIComponent(termo)}">Voltar à busca</a>`
    raiz.querySelector('h2').after(aviso)
    const primeira = marcas[0]
    if (primeira) {
      if (marcas.some((m) => m.closest('#sec-lei')) && !detalheLei.open) {
        abertoPelaBusca = true
        detalheLei.open = true
      }
      setTimeout(() => primeira.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60)
    }
  }

  // exercícios: de 10 em 10, para o bloco não ficar interminável.
  // O que o aluno já respondeu volta como ele deixou; "Refazer" mostra tudo em branco nesta visita.
  let refazendo = false
  const caixa = raiz.querySelector('#questoes')
  const botaoMais = raiz.querySelector('#mais')
  let mostradas = 0
  const mostrarMais = () => {
    const fim = Math.min(treino.length, mostradas + POR_VEZ)
    const salvas = progresso().respostas
    for (let k = mostradas; k < fim; k++) {
      const alvo = document.createElement('div')
      caixa.appendChild(alvo)
      desenharQuestao(alvo, treino[k], {
        numero: k + 1,
        total: treino.length,
        bloco: b,
        anterior: refazendo ? null : salvas[treino[k].id],
        aoResponder: () => {
          alvo.querySelector('.continue-daqui')?.remove()
          // Responder NÃO marca o bloco como lido: "lido" (estudado) é só o que o aluno marca na caixinha; "treinado" (10 questões feitas)
          // é contado à parte, pelas respostas. Os blocos já marcados antes continuam marcados.
          atualizarFim()
        },
      })
    }
    mostradas = fim
    const restam = treino.length - mostradas
    botaoMais.hidden = restam <= 0
    botaoMais.textContent = `Mostrar mais ${Math.min(POR_VEZ, restam)} questões (restam ${restam})`
  }
  botaoMais.addEventListener('click', mostrarMais)

  // fecho do bloco: ao responder a última questão, um cartão diz que o bloco acabou e leva ao próximo passo
  const fim = raiz.querySelector('#fim-bloco')
  const destinoFim = proximo || `#/aula/${materiaId}/${aulaId}/revisao`
  function atualizarFim() {
    if (!treino.length) return
    const resp = progresso().respostas
    const feitas = treino.filter((q) => resp[q.id])
    if (feitas.length < treino.length) return
    const certas = feitas.filter((q) => resp[q.id].ok).length
    fim.hidden = false
    medir('bloco_concluido', { detalhe: aulaId })
    fim.innerHTML = `<h3>Bloco concluído</h3>
      <p>Você respondeu as ${treino.length} questões e acertou ${certas}. ${certas < treino.length ? 'As que errou voltam na Revisão, para você fixar.' : 'Sem nenhum erro. Boa!'}</p>
      <a class="botao botao-largo" href="${destinoFim}">${proximo ? 'Próximo bloco ›' : 'Ir para a Revisão final ›'}</a>`
  }

  // a barra de partes some enquanto o aluno lê para baixo e volta quando ele rola para cima
  const sumario = raiz.querySelector('.sumario')
  let ultimoY = window.scrollY
  const aoRolar = () => {
    if (!sumario.isConnected) return window.removeEventListener('scroll', aoRolar)
    const y = window.scrollY
    if (y > ultimoY + 8 && y > 240) sumario.classList.add('recolhido')
    else if (y < ultimoY - 8 || y < 120) sumario.classList.remove('recolhido')
    ultimoY = y
  }
  window.addEventListener('scroll', aoRolar, { passive: true })

  const jaEstudado = blocoLido(b.id)
  const respostas = progresso().respostas
  const feitas = treino.filter((q) => respostas[q.id]).length
  const proximaQuestao = treino.findIndex((q) => !respostas[q.id])
  mostrarMais()
  while (proximaQuestao >= mostradas) mostrarMais() // mostra até a primeira que falta responder
  atualizarFim()
  if (!feitas) return

  const aviso = raiz.querySelector('#salvas')
  aviso.hidden = false
  aviso.innerHTML = `<p>Suas respostas estão salvas: <strong>${feitas} de ${treino.length}</strong> ${feitas === 1 ? 'feita' : 'feitas'}.</p>
    <button type="button" class="botao botao-sec" id="refazer">Refazer as questões</button>`
  aviso.querySelector('#refazer').addEventListener('click', () => {
    refazendo = true
    aviso.hidden = true
    fim.hidden = true
    caixa.innerHTML = ''
    mostradas = 0
    mostrarMais()
    raiz.querySelector('#sec-exercicios').scrollIntoView({ block: 'start' })
  })

  // quem volta a um bloco que já estudava, com questões por fazer, vai direto para a próxima
  if (jaEstudado && proximaQuestao >= 0 && !termo) {
    const alvo = caixa.children[proximaQuestao]
    alvo.classList.add('alvo-continuar')
    alvo.insertAdjacentHTML('afterbegin', '<p class="continue-daqui">Continue daqui</p>')
    setTimeout(() => alvo.scrollIntoView({ block: 'start' }), 60) // depois que o app leva a tela nova para o topo
  }
}

/** Revisão final da aula: pegadinhas da banca (depois de estudar a teoria) e atalho para o simulado da aula. */
export async function telaRevisaoAula(raiz, materiaId, aulaId) {
  const { aula } = await carregarAula(materiaId, aulaId)
  const porBloco = aula.blocos
    .map((b, i) => `<details class="card"><summary>Bloco ${i + 1}: ${esc(b.titulo)}</summary>${lista(b.pegadinhas)}</details>`)
    .join('')
  raiz.innerHTML = `
    <a class="voltar" href="#/aula/${materiaId}/${aulaId}">‹ Aula ${aula.numero}</a>
    <p class="selo">Revisão final</p>
    <h2>${esc(aula.titulo)}</h2>
    <p class="suave">Agora que você já viu a lei, veja onde a banca costuma armar a pegadinha.</p>
    <h3 class="secao">Pegadinhas clássicas desta aula</h3>
    <div class="card">${lista(aula.radar.pegadinhasClassicas)}<p class="mini">${esc(aula.radar.baseadoEm)}</p></div>
    <h3 class="secao">Pegadinhas por bloco</h3>
    ${porBloco}
    <a class="botao botao-largo" href="#/simulado?aula=${esc(aulaId)}">Fazer o simulado desta aula</a>
    <p class="navegar"><a class="botao botao-sec" href="#/materia/${materiaId}">Voltar à trilha</a></p>`
}
