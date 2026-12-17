// Questão do dia: 3 questões por dia (de blocos diferentes, quando dá), só das aulas que o aluno já começou (pelo menos um bloco
// lido). Quem ainda não começou nenhuma recebe questões da Aula 1, que é também a amostra grátis.
// Assim a Revisão cuida do que ele errou e a Questão do dia mantém fresco o que ele já estudou, sem puxar assunto novo.
// As respostas entram no progresso normal (revisão espaçada, estatísticas, dias seguidos).
import { carregarIndice, questoesDasAulas } from '../nucleo/conteudo.js'
import { chaveDia, sequenciaDeDias, progresso } from '../nucleo/armazenamento.js'
import { COBRANCA, AULAS_GRATIS } from '../nucleo/config.js'
import { temAcesso, aulaGratis } from '../nucleo/acesso.js'
import { esc } from '../nucleo/ui.js'
import { botaoCompartilhar, ligarCompartilhar } from '../nucleo/compartilhar.js'
import { desenharQuestao } from './questao.js'
import { medir } from '../nucleo/medir.js'

const MATERIA = 'legislacao-transito'
const CH = 'pxlt:qdia:v1'
const TOTAL = 3
const CANDIDATAS = 8

// ---------- estado do dia (só neste aparelho) ----------
function lerDia() {
  try {
    const e = JSON.parse(localStorage.getItem(CH) || 'null')
    if (!e || e.dia !== chaveDia() || !Array.isArray(e.ids)) return null
    // sorteio de hoje feito quando eram mais questões, e ainda sem nenhuma resposta: sorteia de novo
    return e.ids.length > TOTAL && !Object.keys(e.resp || {}).length ? null : e
  } catch {
    return null
  }
}
function salvarDia(e) {
  try {
    localStorage.setItem(CH, JSON.stringify(e))
  } catch {
    /* modo privado ou sem espaço: o dia segue na memória da tela */
  }
}

/** Resumo para a página inicial, sem baixar nada. */
export function situacaoDoDia() {
  const e = lerDia()
  if (!e) return { feitas: 0, total: TOTAL, fim: false, acertos: 0, resp: [] }
  const resp = e.ids.map((id) => (id in e.resp ? e.resp[id] : null))
  return { feitas: resp.filter((r) => r !== null).length, total: e.ids.length, fim: Boolean(e.fim), acertos: resp.filter(Boolean).length, resp }
}

export function cartaoDia() {
  const s = situacaoDoDia()
  const pontos = Array.from({ length: s.total }, (_, i) => {
    const r = s.resp[i]
    return `<i class="${r === true ? 'ok' : r === false ? 'erro' : ''}"></i>`
  }).join('')
  const texto = s.fim
    ? `Feito hoje: ${s.acertos} de ${s.total} certas. Amanhã tem outras ${TOTAL}.`
    : s.feitas
      ? `${s.feitas} de ${s.total} feitas. Falta pouco.`
      : `${TOTAL} questões rápidas, uns 2 minutos.`
  return `<a class="painel-dia${s.fim ? ' feito' : ''}" href="#/hoje">
    <span class="pd-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4m-7 9 2 2 4-4"/></svg></span>
    <span class="pd-texto"><strong>Questão do dia</strong><span class="mini">${esc(texto)}</span></span>
    <span class="pd-pontos" aria-hidden="true">${pontos}</span>
    <span class="pd-seta" aria-hidden="true">${s.fim ? '✓' : '→'}</span>
  </a>`
}

// ---------- sorteio pela data ----------
function semente(texto) {
  let h1 = 1779033703
  let h2 = 3144134277
  for (let i = 0; i < texto.length; i++) {
    const k = texto.charCodeAt(i)
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067)
    h2 = h1 ^ Math.imul(h2 ^ k, 2869860233)
  }
  return (h1 ^ h2) >>> 0
}
function gerador(a) {
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
function embaralhar(v, rnd) {
  const a = [...v]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Aulas de onde saem as questões: as que o aluno já começou (entre as que ele pode abrir); se não há nenhuma, a Aula 1. */
function aulasDoSorteio(indice, lidos) {
  const liberada = (aulaId) => !COBRANCA || temAcesso() || aulaGratis(aulaId)
  const comecadas = Object.keys(indice.aulas).filter((id) => liberada(id) && indice.aulas[id].blocos.some((b) => lidos[b.id]))
  return comecadas.length ? comecadas : AULAS_GRATIS
}

/** Candidatas: uma questão de cada um de até 8 blocos diferentes; com poucos blocos, completa com outras dos mesmos. */
function sortearCandidatas(indice) {
  const rnd = gerador(semente(chaveDia()))
  const blocos = aulasDoSorteio(indice, progresso().lidos)
    .flatMap((id) => indice.aulas[id]?.blocos || [])
    .map((b) => (b.qt && b.qt.length ? b.qt : b.qs))
    .filter((ids) => ids.length)
  const escolhidos = embaralhar(blocos, rnd).slice(0, CANDIDATAS).map((ids) => ids[Math.floor(rnd() * ids.length)])
  if (escolhidos.length < CANDIDATAS) {
    const resto = embaralhar(blocos.flat().filter((id) => !escolhidos.includes(id)), rnd)
    escolhidos.push(...resto.slice(0, CANDIDATAS - escolhidos.length))
  }
  return { candidatas: escolhidos, rnd }
}

/** Das candidatas, fica com 3 em que 1 ou 2 itens de certo ou errado têm gabarito "errado" (o banco tem mais "certo", e isso ensinaria a chutar "certo"). */
function escolherDoDia(qs, rnd) {
  const alvoErrados = rnd() < 0.5 ? 1 : 2
  const errados = qs.filter((q) => q.tipo === 'ce' && q.gabarito === 'E')
  const demais = qs.filter((q) => !(q.tipo === 'ce' && q.gabarito === 'E'))
  const escolhidas = [...errados.slice(0, alvoErrados), ...demais.slice(0, TOTAL - Math.min(alvoErrados, errados.length))]
  if (escolhidas.length < TOTAL) escolhidas.push(...qs.filter((q) => !escolhidas.includes(q)).slice(0, TOTAL - escolhidas.length))
  return qs.filter((q) => escolhidas.includes(q)).slice(0, TOTAL).map((q) => q.id) // mantém a ordem do sorteio
}

const dataLonga = () => new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
const dataCurta = () => new Date().toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })

export async function telaHoje(raiz) {
  const indice = await carregarIndice(MATERIA)
  let est = lerDia()
  const aulaDoId = {}
  for (const [aulaId, aula] of Object.entries(indice.aulas)) for (const b of aula.blocos) for (const id of b.qs) aulaDoId[id] = aulaId
  let baixadas
  if (!est) {
    const { candidatas, rnd } = sortearCandidatas(indice)
    const aulasCand = [...new Set(candidatas.map((id) => aulaDoId[id]).filter(Boolean))]
    const todas = aulasCand.length ? await questoesDasAulas(MATERIA, aulasCand) : []
    const achadas = candidatas.map((id) => todas.find((q) => q.id === id)).filter(Boolean)
    est = { dia: chaveDia(), ids: escolherDoDia(achadas, rnd), resp: {}, fim: false }
    salvarDia(est)
    baixadas = todas
  } else {
    const aulas = [...new Set(est.ids.map((id) => aulaDoId[id]).filter(Boolean))]
    baixadas = aulas.length ? await questoesDasAulas(MATERIA, aulas) : []
  }
  const qs = est.ids.map((id) => baixadas.find((q) => q.id === id)).filter(Boolean)
  if (qs.length !== est.ids.length) {
    // o conteúdo mudou desde o sorteio de hoje: segue só com as que ainda existem
    est.ids = qs.map((q) => q.id)
    salvarDia(est)
  }

  const passos = (atual) =>
    `<ol class="dia-passos" aria-label="Andamento: ${qs.filter((q) => q.id in est.resp).length} de ${qs.length} questões respondidas">${qs
      .map((q, i) => {
        const r = est.resp[q.id]
        return `<li class="${r === true ? 'ok' : r === false ? 'erro' : ''}${i === atual ? ' atual' : ''}"><span class="so-leitor">Questão ${i + 1}</span></li>`
      })
      .join('')}</ol>`

  function pergunta(i) {
    const q = qs[i]
    const ultima = i === qs.length - 1
    raiz.innerHTML = `
      <a class="voltar" href="#/">‹ Início</a>
      <h2>Questão do dia</h2>
      <p class="mini dia-data">${esc(dataLonga())}</p>
      <p class="mini dia-origem">Das aulas que você já começou. Antes disso, da Aula 1.</p>
      ${passos(i)}
      <div id="q"></div>
      <div id="nav"></div>`
    desenharQuestao(raiz.querySelector('#q'), q, {
      numero: i + 1,
      total: qs.length,
      aoResponder: (acertou) => {
        est.resp[q.id] = acertou
        salvarDia(est)
        raiz.querySelector('ol.dia-passos').outerHTML = passos(i)
        raiz.querySelector('#nav').innerHTML = `<button class="botao dia-prox" type="button" id="prox">${ultima ? 'Ver o resultado' : 'Próxima questão'} →</button>`
        const b = raiz.querySelector('#prox')
        b.addEventListener('click', () => {
          if (ultima) {
            est.fim = true
            salvarDia(est)
            resultado()
          } else pergunta(i + 1)
          window.scrollTo({ top: 0 })
        })
      },
    })
  }

  function resultado() {
    const acertos = qs.filter((q) => est.resp[q.id]).length
    const erradas = qs.filter((q) => est.resp[q.id] === false)
    const seq = sequenciaDeDias()
    medir('dia_concluido', { valor: acertos })
    const frase =
      acertos === qs.length
        ? 'Gabaritou a de hoje. Amanhã tem outras.'
        : acertos > qs.length / 2
          ? 'Bom caminho. As que você errou já foram para a Revisão.'
          : erradas.length
            ? 'Hoje foi para aprender: as que você errou já foram para a Revisão.'
            : 'Volte amanhã para mais questões.'
    const semAcesso = COBRANCA && !temAcesso()
    raiz.innerHTML = `
      <a class="voltar" href="#/">‹ Início</a>
      <h2>Questão do dia</h2>
      <p class="mini dia-data">${esc(dataLonga())}</p>
      <div class="card dia-resultado">
        <p class="selo">Resultado de hoje</p>
        <p class="infr-nota"><strong>${acertos}</strong> de ${qs.length}</p>
        <p class="suave">${esc(frase)}${seq > 1 ? ` Você está há <strong>${seq} dias seguidos</strong> estudando.` : ''}</p>
        <ul class="dia-lista">${qs
          .map((q) => `<li class="${est.resp[q.id] ? 'ok' : 'erro'}"><span aria-hidden="true">${est.resp[q.id] ? '✓' : '✗'}</span><span class="so-leitor">${est.resp[q.id] ? 'Acertou' : 'Errou'}: </span>${esc(q.enunciado.length > 95 ? q.enunciado.slice(0, 92) + '…' : q.enunciado)}</li>`)
          .join('')}</ul>
        ${erradas.length ? '<a class="botao" href="#/revisao">Revisar o que errei</a>' : '<a class="botao" href="#/simulado">Fazer um simulado</a>'}
        ${botaoCompartilhar()}
        <a class="botao botao-sec" href="#/">Voltar ao início</a>
      </div>
      ${semAcesso ? '<p class="mini">A amostra grátis usa só questões da Aula 1. Quem assina recebe questões de todas as aulas que já começou a estudar. <a href="#/assinar">Ver a assinatura</a></p>' : ''}`
    ligarCompartilhar(raiz, () => ({
      rotulo: 'Questão do dia',
      nota: `${acertos}/${qs.length}`,
      sub: 'acertos hoje',
      linhas: [dataCurta(), seq > 1 ? `${seq} dias seguidos estudando` : 'Legislação de Trânsito, texto da lei'],
      texto: `Fiz a Questão do dia do Prova X e acertei ${acertos} de ${qs.length}.`,
    }))
  }

  if (!qs.length) {
    raiz.innerHTML = '<a class="voltar" href="#/">‹ Início</a><div class="card"><p>Não consegui montar as questões de hoje. Volte à página inicial e tente de novo.</p></div>'
    return
  }
  const proxima = qs.findIndex((q) => !(q.id in est.resp))
  if (est.fim || proxima === -1) {
    if (!est.fim) {
      est.fim = true
      salvarDia(est)
    }
    resultado()
  } else pergunta(proxima)
}
