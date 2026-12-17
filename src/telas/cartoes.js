import { carregarCartoes, carregarMateria } from '../nucleo/conteudo.js'
import { estadoCartoes, registrarCartao, resumoCartoes, diasParaVoltar, contarCartaoHoje, estatisticasCartoes, definirMetaCartoes, marcaDoCartao, definirDificil, salvarNotaCartao, idsDificeis, lerPlano, MAX_NOTA } from '../nucleo/armazenamento.js'
import { diasAte } from '../nucleo/agenda-cartoes.js'
import { faseDaProva, escolherFoco, ritmoParaVerTudo, textoDiasParaProva, TAMANHO_TREINO } from '../nucleo/reta-final.js'
import { blocoErro, ligarErro } from './questao.js'
import { METAS_RAPIDAS, mensagemDeMeta } from '../nucleo/metas-cartoes.js'
import { descreverIntervalo } from '../nucleo/agenda-cartoes.js'
import { esc, quando, barra } from '../nucleo/ui.js'
import { avisoAssinatura } from './assinar.js'

const MATERIA = 'legislacao-transito' // com mais matérias, vira parâmetro da rota
const NOVOS_POR_SESSAO = 10

// as quatro respostas, na ordem dos botões
const NOTAS_UI = [
  ['errei', 'Errei'],
  ['dificil', 'Difícil'],
  ['bom', 'Bom'],
  ['facil', 'Fácil'],
]

// flashcard de lacuna: o texto vem como "A velocidade mínima é {{metade}} da máxima." e a pergunta esconde o que está entre chaves
const lacunaPergunta = (l) => esc(l).replace(/\{\{(.+?)\}\}/g, '<span class="lacuna" aria-label="lacuna">[...]</span>')
const lacunaResposta = (l) => esc(l).replace(/\{\{(.+?)\}\}/g, '<mark class="lacuna-r">$1</mark>')

const embaralhar = (lista) => {
  const a = [...lista]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// Filtro do aluno: estudar tudo, só os números e prazos, ou só o resumo das aulas. Fica guardado neste aparelho.
const CH_FILTRO = 'pxlt:flashcards:filtro'
const FILTROS = [
  ['tudo', 'Tudo'],
  ['numeros', 'Números e prazos'],
  ['resumo', 'Resumo das aulas'],
]
const NOME_FILTRO = { tudo: 'Todos os flashcards', numeros: 'Números e prazos', resumo: 'Resumo das aulas' }
function lerFiltro() {
  try {
    const f = localStorage.getItem(CH_FILTRO)
    return FILTROS.some(([id]) => id === f) ? f : 'tudo'
  } catch {
    return 'tudo'
  }
}
function gravarFiltro(f) {
  try {
    localStorage.setItem(CH_FILTRO, f)
  } catch {
    /* sem armazenamento: vale só nesta tela */
  }
}
const tipoDe = (c) => (c.tipo === 'resumo' ? 'resumo' : 'numeros')
const comFiltro = (lista, filtro) => (filtro === 'tudo' ? lista : lista.filter((c) => tipoDe(c) === filtro))

/** Flashcards: escolha (#/cartoes), sessão de estudo por tema de números (#/cartoes/<tema>), por aula (#/cartoes/aula-NN) ou de tudo (#/cartoes/todos). */
export async function telaCartoes(raiz, temaId, livre) {
  const dados = await carregarCartoes(MATERIA)
  const filtro = lerFiltro()
  if (!temaId) return escolherTema(raiz, dados, filtro)
  let nome
  let cartoes
  if (temaId === 'todos') {
    nome = NOME_FILTRO[filtro]
    cartoes = comFiltro(dados.cartoes, filtro)
  } else if (temaId === 'reta-final') {
    nome = 'Treino de reta final'
    cartoes = escolherFoco(dados.cartoes, estadoCartoes(), new Set(idsDificeis()), { limite: TAMANHO_TREINO })
    livre = true // treino à parte: não mexe na agenda
  } else if (temaId === 'dificeis') {
    const marcados = new Set(idsDificeis())
    nome = 'Meus flashcards difíceis'
    cartoes = dados.cartoes.filter((c) => marcados.has(c.id))
    livre = true // treino à parte: não mexe na agenda
  } else if (/^aula-\d+$/.test(temaId)) {
    const aula = (await carregarMateria(MATERIA)).aulas.find((a) => a.id === temaId)
    nome = aula ? `Aula ${aula.numero}: ${aula.titulo}` : ''
    cartoes = comFiltro(dados.cartoes.filter((c) => c.aula === temaId), filtro)
  } else {
    nome = dados.temas.find((t) => t.id === temaId)?.nome
    cartoes = dados.cartoes.filter((c) => c.tema === temaId)
  }
  if (!nome || !cartoes.length) {
    location.hash = '#/cartoes'
    return
  }
  estudar(raiz, dados, nome, cartoes, livre, temaId)
}

/** Resumo de hoje para a página inicial e para a aba Revisão: quantos flashcards vencem hoje e quantos são novos. */
export async function resumoDeHoje() {
  try {
    const dados = await carregarCartoes(MATERIA)
    const r = resumoCartoes(dados.cartoes.map((c) => c.id))
    const e = estatisticasCartoes()
    return { ...r, total: dados.cartoes.length, feitosHoje: e.hoje, meta: e.meta, sequencia: e.sequencia }
  } catch {
    return null
  }
}

/** Cartão de atalho (aba Revisão) com o que há para rever hoje. */
export function cartaoDeAtalho(r) {
  if (!r) return ''
  const partes = []
  if (r.hoje) partes.push(`${r.hoje} ${r.hoje === 1 ? 'flashcard para rever hoje' : 'flashcards para rever hoje'}`)
  if (r.novos) partes.push(`${r.novos} ${r.novos === 1 ? 'novo' : 'novos'}`)
  const meta = r.meta ? ` Meta de hoje: ${Math.min(r.feitosHoje, r.meta)} de ${r.meta}${r.sequencia >= 2 ? ` · ${r.sequencia} dias seguidos` : ''}.` : ''
  return `
    <a class="card card-link destaque" href="#/cartoes">
      <h3>Flashcards</h3>
      <p class="suave">${r.total} flashcards: números e prazos que a banca troca e o resumo de cada aula. ${partes.length ? partes.join(' · ') + '.' : 'Tudo em dia por hoje.'}${meta}</p>
    </a>`
}

const INICIAL_DIA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
const textoSequencia = (n) => (n === 1 ? '1 dia seguido' : `${n} dias seguidos`)

/** Reta final: só aparece quando faltam 30 dias ou menos para a prova do plano; sem data no plano, mostra um convite para informar. */
function blocoRetaFinal(dados) {
  const dias = diasAte(lerPlano()?.prova)
  const fase = faseDaProva(dias)
  if (fase === 'sem') return '<p class="mini flash-reta-dica">Informe a data da prova no <a href="#/plano">seu plano</a> para ligar o modo reta final dos flashcards.</p>'
  if (fase !== 'reta' && fase !== 'ultima') return ''
  const estado = estadoCartoes()
  const fracos = escolherFoco(dados.cartoes, estado, new Set(idsDificeis()), { limite: Infinity }).length
  const treino = Math.min(fracos, TAMANHO_TREINO)
  const novos = dados.cartoes.filter((c) => !estado[c.id]).length
  const vistos = dados.cartoes.length - novos
  const ritmo = ritmoParaVerTudo(novos, dias)
  const linhas = [
    `Você já viu <strong>${vistos}</strong> de ${dados.cartoes.length} flashcards.`,
    novos ? (ritmo === null ? '' : ritmo >= novos ? `Faltam ${novos} para ver: comece agora.` : `Para ver os ${novos} que faltam até 2 dias antes da prova, são cerca de <strong>${ritmo} novos por dia</strong>.`) : 'Você já viu todos.',
    fracos ? `<strong>${fracos}</strong> ${fracos === 1 ? 'flashcard precisa' : 'flashcards precisam'} de reforço: ${fracos === 1 ? 'foi errado' : 'foram errados'}, marcados como difíceis ou ainda sem firmeza.` : 'Nenhum flashcard precisa de reforço por enquanto.',
  ].filter(Boolean)
  return `
    <section class="card tema-cartao flash-reta" aria-label="Reta final">
      <div class="tc-topo"><h3>Reta final</h3><span class="tc-chip hoje">${fase === 'ultima' ? 'última semana' : 'reta final'}</span></div>
      <p class="fr-linha">${textoDiasParaProva(dias).replace(/^./, (x) => x.toUpperCase())}.</p>
      ${linhas.map((l) => `<p class="mini">${l}</p>`).join('')}
      ${treino ? `<div class="tema-acoes"><a class="botao" href="#/cartoes/reta-final">Treino de reta final (${treino})</a></div>` : ''}
    </section>`
}

/** Atalho para treinar os flashcards que o aluno marcou como difíceis (só aparece se houver). */
function blocoDificeis(dados) {
  const marcados = new Set(idsDificeis())
  const n = dados.cartoes.filter((c) => marcados.has(c.id)).length
  if (!n) return ''
  return `
    <section class="card tema-cartao flash-dificeis" aria-label="Meus difíceis">
      <div class="tc-topo"><h3>Meus difíceis</h3><span class="tc-chip hoje">${n}</span></div>
      <p class="mini">${n} ${n === 1 ? 'flashcard marcado' : 'flashcards marcados'} como difícil. É um treino à parte: não mexe na sua agenda.</p>
      <div class="tema-acoes"><a class="botao" href="#/cartoes/dificeis">Treinar difíceis</a></div>
    </section>`
}

/** Meta de hoje, sequência, últimos 7 dias e números do aluno nos flashcards. */
function blocoRitmo() {
  const e = estatisticasCartoes()
  const maior = Math.max(e.meta, ...e.semana.map((x) => x.n), 1)
  const colunas = e.semana
    .map((x, i) => {
      const [a, m, d] = x.dia.split('-').map(Number)
      const letra = INICIAL_DIA[new Date(a, m - 1, d).getDay()]
      const alt = x.n ? Math.max(8, Math.round((x.n / maior) * 100)) : 0
      const classe = `${x.n >= e.meta ? ' bateu' : ''}${i === e.semana.length - 1 ? ' hoje' : ''}`
      return `<li class="fr-dia${classe}" aria-label="${x.dia.split('-').reverse().join('/')}: ${x.n} ${x.n === 1 ? 'flashcard' : 'flashcards'}"><span class="fr-valor">${x.n || ''}</span><span class="fr-coluna"><i style="height:${alt}%"></i></span><span class="fr-letra">${letra}</span></li>`
    })
    .join('')
  const opcoes = [...new Set([...METAS_RAPIDAS, e.meta])].sort((a, b) => a - b)
  const radios = opcoes.map((v) => `<label><input type="radio" name="meta" value="${v}" ${v === e.meta ? 'checked' : ''} /><span>${v}</span></label>`).join('')
  const bateu = e.hoje >= e.meta
  return `
    <section class="card flash-ritmo" aria-label="Seu ritmo">
      <div class="fr-topo"><h3>Meta de hoje</h3><span class="fr-seq${e.sequencia ? ' ativa' : ''}">${e.sequencia ? textoSequencia(e.sequencia) : 'sem sequência ainda'}</span></div>
      ${barra(Math.min(e.hoje, e.meta), e.meta, 'Meta diária de flashcards')}
      <p class="fr-linha"><strong>${e.hoje}</strong> de ${e.meta} flashcards${bateu ? ' · <span class="fr-ok">meta batida</span>' : e.hoje ? ` · faltam ${e.meta - e.hoje}` : ''}</p>
      <ol class="fr-semana" aria-label="Flashcards respondidos nos últimos 7 dias">${colunas}</ol>
      <div class="fr-nums">
        <p><strong>${e.melhor}</strong><span>melhor sequência</span></p>
        <p><strong>${e.firmes}</strong><span>firmes de ${e.vistos} vistos</span></p>
        <p><strong>${e.taxa === null ? '-' : e.taxa + '%'}</strong><span>de acerto</span></p>
      </div>
      <p class="fr-rotulo">Sua meta por dia</p>
      <div class="seg filtro-flash fr-metas" role="radiogroup" aria-label="Meta diária de flashcards">${radios}</div>
      <p class="mini">A sequência conta os dias seguidos em que você respondeu pelo menos um flashcard. Se você ainda não estudou hoje, ela só quebra se passar um dia inteiro sem estudar.</p>
    </section>`
}

const ICONE_BANDEIRA = '<svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21V4"/><path d="M5 4h12l-2.5 4L17 12H5"/></svg>'
const ICONE_ANOTAR = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>'

/** Marcar como difícil, anotar e avisar erro, dentro da resposta do flashcard. */
function ferramentasCartao(id) {
  const m = marcaDoCartao(id)
  return `<div class="q-caderno flash-ferr">
      <button type="button" class="q-guardar f-dificil" aria-pressed="${m.dificil}">${ICONE_BANDEIRA}<span>${m.dificil ? 'Marcado como difícil' : 'Marcar como difícil'}</span></button>
      <button type="button" class="q-anotar f-anotar" aria-expanded="${Boolean(m.nota)}">${ICONE_ANOTAR}<span>${m.nota ? 'Minha anotação' : 'Anotar'}</span></button>
      <div class="q-nota" ${m.nota ? '' : 'hidden'}>
        <label class="so-leitor" for="nota-${esc(id)}">Sua anotação sobre este flashcard</label>
        <textarea id="nota-${esc(id)}" rows="3" maxlength="${MAX_NOTA}" placeholder="Escreva o que quer lembrar deste flashcard">${esc(m.nota)}</textarea>
        <p class="mini q-nota-estado" role="status" aria-live="polite"></p>
      </div>
    </div>
    ${blocoErro(id, 'Achou um erro neste flashcard?')}`
}

function ligarFerramentas(alvo, id) {
  const dificil = alvo.querySelector('.f-dificil')
  const anotar = alvo.querySelector('.f-anotar')
  const caixa = alvo.querySelector('.q-nota')
  const campo = alvo.querySelector('.q-nota textarea')
  const estado = alvo.querySelector('.q-nota-estado')
  if (!dificil) return
  dificil.addEventListener('click', () => {
    const marcar = dificil.getAttribute('aria-pressed') !== 'true'
    definirDificil(id, marcar)
    dificil.setAttribute('aria-pressed', String(marcar))
    dificil.querySelector('span').textContent = marcar ? 'Marcado como difícil' : 'Marcar como difícil'
  })
  anotar.addEventListener('click', () => {
    const abrir = caixa.hidden
    caixa.hidden = !abrir
    anotar.setAttribute('aria-expanded', String(abrir))
    if (abrir) campo.focus()
  })
  let timer = null
  const gravar = () => {
    clearTimeout(timer)
    if (campo.value !== marcaDoCartao(id).nota) {
      salvarNotaCartao(id, campo.value)
      estado.textContent = 'Anotação salva.'
    }
    anotar.querySelector('span').textContent = campo.value.trim() ? 'Minha anotação' : 'Anotar'
  }
  campo.addEventListener('input', () => {
    estado.textContent = ''
    clearTimeout(timer)
    timer = setTimeout(gravar, 700)
  })
  campo.addEventListener('blur', gravar)
  const erro = alvo.querySelector('.q-erro')
  if (erro) ligarErro(erro, id, 'Obrigado! Vamos conferir este flashcard com o texto da lei.')
}

async function escolherTema(raiz, dados, filtro) {
  const materia = await carregarMateria(MATERIA)
  const linhas = (r) => {
    const partes = []
    if (r.hoje) partes.push(`<strong>${r.hoje}</strong> para hoje`)
    if (r.novos) partes.push(`${r.novos} ${r.novos === 1 ? 'novo' : 'novos'}`)
    if (r.dominados) partes.push(`${r.dominados} ${r.dominados === 1 ? 'firme' : 'firmes'}`)
    return partes.length ? partes.join(' · ') : 'tudo agendado'
  }
  // chip no canto do cartão: o que pede atenção primeiro (vencidos), depois novos, depois "em dia"
  const chipSituacao = (r) =>
    r.hoje
      ? `<span class="tc-chip hoje">${r.hoje} ${r.hoje === 1 ? 'hoje' : 'hoje'}</span>`
      : r.novos
        ? `<span class="tc-chip novo">${r.novos} ${r.novos === 1 ? 'novo' : 'novos'}</span>`
        : '<span class="tc-chip ok">Em dia</span>'
  const escolhidos = comFiltro(dados.cartoes, filtro)
  const geral = resumoCartoes(escolhidos.map((c) => c.id))

  // números e prazos: um cartão por tema
  const temas = dados.temas
    .filter((t) => t.id !== 'resumo')
    .map((t) => {
      const ids = dados.cartoes.filter((c) => c.tema === t.id && tipoDe(c) === 'numeros').map((c) => c.id)
      if (!ids.length) return ''
      const r = resumoCartoes(ids)
      return `
      <div class="card tema-cartao">
        <div class="tc-topo"><h3>${esc(t.nome)}</h3>${chipSituacao(r)}</div>
        <p class="mini">${ids.length} flashcards · ${linhas(r)}</p>
        ${barra(r.dominados, ids.length, 'Flashcards firmes')}
        <div class="tema-acoes">
          <a class="botao" href="#/cartoes/${esc(t.id)}">Estudar</a>
          <a class="botao botao-sec" href="#/cartoes/${esc(t.id)}?livre=1">Rever todos</a>
        </div>
      </div>`
    })
    .join('')

  // resumo das aulas: um cartão por aula (com "Tudo", o estudo da aula inclui também os números dela)
  const porAula = materia.aulas
    .map((a) => {
      const cs = comFiltro(dados.cartoes.filter((c) => c.aula === a.id), filtro)
      if (!cs.some((c) => tipoDe(c) === 'resumo')) return ''
      const r = resumoCartoes(cs.map((c) => c.id))
      return `
      <div class="card tema-cartao">
        <div class="tc-topo"><h3>Aula ${a.numero}: ${esc(a.titulo)}</h3>${chipSituacao(r)}</div>
        <p class="mini">${cs.length} flashcards · ${linhas(r)}</p>
        ${barra(r.dominados, cs.length, 'Flashcards firmes')}
        <div class="tema-acoes">
          <a class="botao" href="#/cartoes/${esc(a.id)}">Estudar</a>
          <a class="botao botao-sec" href="#/cartoes/${esc(a.id)}?livre=1">Rever todos</a>
        </div>
      </div>`
    })
    .join('')

  const radios = FILTROS.map(([id, nome]) => `<label><input type="radio" name="filtro" value="${id}" ${id === filtro ? 'checked' : ''} /><span>${nome}</span></label>`).join('')
  raiz.innerHTML = `
    <a class="voltar" href="#/">‹ Início</a>
    <h2>Flashcards</h2>
    ${avisoAssinatura('Sem assinatura, você usa uma amostra dos flashcards. Assine para estudar todos.')}
    <p class="suave">Veja a pergunta, tente lembrar e só então vire o flashcard. O que você erra volta amanhã; o que acerta volta em intervalos cada vez maiores, até a prova. Cada botão mostra quando o flashcard volta.</p>
    <div class="seg filtro-flash" role="radiogroup" aria-label="O que estudar">${radios}</div>
    <section class="flash-hoje" aria-label="Hoje">
      <p class="flash-rotulo">Hoje · ${esc(NOME_FILTRO[filtro])}</p>
      <div class="flash-numeros">
        <p><strong>${geral.hoje}</strong><span>${geral.hoje === 1 ? 'para rever' : 'para rever'}</span></p>
        <p><strong>${geral.novos}</strong><span>${geral.novos === 1 ? 'novo' : 'novos'}</span></p>
        <p><strong>${geral.dominados}</strong><span>${geral.dominados === 1 ? 'firme' : 'firmes'}</span></p>
      </div>
      <p class="flash-nota">${geral.novos ? `Entram até ${NOVOS_POR_SESSAO} novos por sessão.` : 'Nada novo por enquanto.'}</p>
      <a class="botao botao-largo" href="#/cartoes/todos">${filtro === 'tudo' ? 'Estudar tudo' : `Estudar: ${esc(NOME_FILTRO[filtro]).toLowerCase()}`}</a>
    </section>
    ${blocoRetaFinal(dados)}
    ${blocoDificeis(dados)}
    ${blocoRitmo()}
    ${filtro !== 'numeros' && porAula ? `<h2 class="secao">Resumo das aulas, por aula</h2>${porAula}` : ''}
    ${filtro !== 'resumo' && temas ? `<h2 class="secao">Números e prazos, por tema</h2>${temas}` : ''}
    <p class="mini">Dentro de cada flashcard, depois de virar, você pode marcar como difícil, anotar e avisar se achar um erro. "Números e prazos" são os valores, prazos e limites que a banca adora trocar. "Resumo das aulas" são as ideias principais de cada bloco, em pergunta e resposta. Depois de virar, o link leva ao texto de onde saiu. "Rever todos" embaralha e não mexe na sua agenda.</p>`
  raiz.querySelectorAll('input[name=meta]').forEach((r) =>
    r.addEventListener('change', () => {
      definirMetaCartoes(Number(r.value))
      escolherTema(raiz, dados, filtro)
    }),
  )
  raiz.querySelectorAll('input[name=filtro]').forEach((r) =>
    r.addEventListener('change', () => {
      gravarFiltro(r.value)
      escolherTema(raiz, dados, r.value)
    }),
  )
}

function estudar(raiz, dados, nomeTema, cartoes, livre, temaId) {
  const estado = estadoCartoes()
  const agora = Date.now()
  let fila
  if (livre) {
    fila = embaralhar(cartoes).map((c) => ({ c, repetir: false }))
  } else {
    const vencidos = cartoes
      .filter((c) => estado[c.id]?.vistas > 0 && estado[c.id].vence <= agora)
      .sort((a, b) => estado[a.id].vence - estado[b.id].vence)
    const novos = embaralhar(cartoes.filter((c) => !estado[c.id])).slice(0, NOVOS_POR_SESSAO)
    fila = [...vencidos, ...novos].map((c) => ({ c, repetir: false }))
  }

  if (!fila.length) {
    const r = resumoCartoes(cartoes.map((c) => c.id))
    raiz.innerHTML = `
      <a class="voltar" href="#/cartoes">‹ Flashcards</a>
      <h2>${esc(nomeTema)}</h2>
      <div class="card vazio">
        <p><strong>Nada para estudar hoje aqui.</strong></p>
        <p class="suave">${r.proxima ? `O próximo flashcard volta ${quando(r.proxima)}.` : r.dominados ? 'Todos os flashcards daqui estão firmes.' : ''}</p>
      </div>
      <a class="botao" href="#/cartoes/${esc(temaId)}?livre=1">Rever todos mesmo assim</a>`
    return
  }

  const total = fila.length
  const primeira = new Map() // id -> true (lembrou de primeira) | false (errou)
  let feitos = 0

  const mostrar = () => {
    if (!fila.length) {
      const lembrou = [...primeira.values()].filter(Boolean).length
      const errou = primeira.size - lembrou
      const meta = estatisticasCartoes()
      raiz.innerHTML = `
        <a class="voltar" href="#/cartoes">‹ Flashcards</a>
        <h2>Sessão concluída</h2>
        <div class="card flash-fim">
          <p class="flash-grande"><strong>${lembrou}</strong><span> de ${primeira.size}</span></p>
          <p>Você lembrou de primeira <strong>${lembrou}</strong> de <strong>${primeira.size}</strong> ${primeira.size === 1 ? 'flashcard' : 'flashcards'}.</p>
          <p class="suave">${
            livre
              ? 'Foi um treino livre: sua agenda não mudou.'
              : errou
                ? `${errou === 1 ? 'O flashcard que você errou volta' : 'Os flashcards que você errou voltam'} amanhã. Os que você lembrou voltam em intervalos cada vez maiores, até a prova.`
                : 'Todos certos: eles voltam em intervalos cada vez maiores, até a prova.'
          }</p>
        </div>
        <div class="card flash-meta-fim">
          <p><strong>${esc(mensagemDeMeta(meta))}</strong></p>
          ${barra(Math.min(meta.hoje, meta.meta), meta.meta, 'Meta diária de flashcards')}
        </div>
        <a class="botao" href="#/cartoes">Voltar aos flashcards</a>`
      return
    }
    const { c, repetir } = fila[0]
    const agenda = !livre && !repetir // treino livre e repetição da sessão não mexem na agenda: só duas respostas
    const tema = dados.temas.find((t) => t.id === c.tema)?.nome || ''
    raiz.innerHTML = `
      <a class="voltar" href="#/cartoes">‹ Flashcards</a>
      <div class="flash-meta"><span class="flash-nome">${esc(nomeTema)}${livre ? ' · treino livre' : ''}</span><span class="flash-cont">${repetir ? primeira.size : primeira.size + 1} de ${total}${repetir ? ' · repetição' : ''}</span></div>
      ${barra(feitos, total, 'Flashcards da sessão')}
      <article class="cartao flash-cartao" aria-live="polite">
        <p class="selo">${esc(tema)}</p>
        <p class="rotulo-p">${c.l ? 'Complete a lacuna' : 'Pergunta'}</p>
        <p class="cartao-p">${c.l ? lacunaPergunta(c.l) : esc(c.p)}</p>
        <div id="resp" class="flash-resp" hidden>
          <p class="rotulo-resp">Resposta</p>
          <p class="cartao-r">${c.l ? lacunaResposta(c.l) : esc(c.r)}</p>
          <p class="mini flash-fonte">${esc(c.fonte)} · <a href="#/aula/${MATERIA}/${esc(c.aula)}/${c.bloco}">abrir o bloco</a></p>
          ${ferramentasCartao(c.id)}
        </div>
      </article>
      <button id="ver" class="botao botao-largo" type="button">Mostrar resposta</button>
      ${
        agenda
          ? `<div id="nota" class="notas-flash" hidden role="group" aria-label="Como foi?">${NOTAS_UI.map(([n, rotulo]) => `<button id="n-${n}" class="botao botao-${n === 'bom' ? 'lembrei' : n}" type="button" data-nota="${n}"><span>${rotulo}</span><small>volta ${descreverIntervalo(diasParaVoltar(c.id, n))}</small></button>`).join('')}</div>`
          : `<div id="nota" class="duas" hidden>
        <button id="n-errei" class="botao botao-errei" type="button" data-nota="errei">Errei</button>
        <button id="n-bom" class="botao botao-lembrei" type="button" data-nota="bom">Lembrei</button>
      </div>`
      }`
    ligarFerramentas(raiz.querySelector('#resp'), c.id)
    const ver = raiz.querySelector('#ver')
    ver.addEventListener('click', () => {
      raiz.querySelector('#resp').hidden = false
      ver.hidden = true
      raiz.querySelector('#nota').hidden = false
      raiz.querySelector('#n-bom').focus({ preventScroll: true })
    })
    const responder = (nota) => {
      const lembrou = nota !== 'errei'
      fila.shift()
      if (!primeira.has(c.id)) {
        primeira.set(c.id, lembrou)
        contarCartaoHoje() // vale para a meta do dia e para a sequência, em qualquer modo de estudo
      }
      if (agenda) registrarCartao(c.id, nota)
      if (lembrou) {
        feitos += 1
      } else if (!livre) {
        // errou: o cartão volta no fim desta sessão (a agenda já foi marcada para amanhã)
        fila.push({ c, repetir: true })
      } else {
        feitos += 1
      }
      mostrar()
      window.scrollTo({ top: 0 })
    }
    raiz.querySelectorAll('[data-nota]').forEach((b) => b.addEventListener('click', () => responder(b.dataset.nota)))
  }
  mostrar()
}
