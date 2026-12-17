import { carregarIndice, questoesDasAulas } from '../nucleo/conteudo.js'
import { resumoRevisao, caixaDaQuestao, INTERVALOS_DIAS } from '../nucleo/armazenamento.js'
import { idsParaRevisarLiberadas, revisaoBloqueada } from '../nucleo/revisao-acesso.js'
import { esc, quando, largura } from '../nucleo/ui.js'
import { desenharQuestao } from './questao.js'
import { resumoDeHoje, cartaoDeAtalho } from './cartoes.js'

const MATERIA = 'legislacao-transito' // com mais matérias, vira parâmetro da rota

const CABECALHO = '<header class="tela-cab"><h2>Revisão de erros</h2><p class="suave">Refaça o que você errou. A cada acerto, a questão volta mais tarde, até você dominá-la.</p></header>'

const listaDias = (v) => (v.length > 1 ? `${v.slice(0, -1).join(', ')} e ${v[v.length - 1]}` : String(v[0]))

/** O caminho de uma questão errada: do erro até ficar dominada (os intervalos vêm da agenda do app). */
function linhaDoTempo() {
  const nos = ['Errou', ...INTERVALOS_DIAS.map((d) => `${d} ${d === 1 ? 'dia' : 'dias'}`), 'Dominada']
  return `<section class="rev-metodo" aria-labelledby="t-rev">
    <h3 class="secao" id="t-rev">Como a revisão funciona</h3>
    <ol class="rev-linha">${nos.map((n) => `<li>${n}</li>`).join('')}</ol>
    <p class="mini">Você errou: a questão volta em 1 dia. A cada acerto no dia marcado, ela volta mais tarde: ${listaDias(INTERVALOS_DIAS.slice(1))} dias. Errou no meio do caminho: recomeça. No ${INTERVALOS_DIAS.length + 1}º acerto seguido, ela sai da revisão. Se você informou a data da prova no plano, nenhuma volta passa dela.</p>
  </section>`
}

/** As etapas da questão (bolinhas): quantas já foram vencidas. */
function etapas(caixa) {
  const n = INTERVALOS_DIAS.length + 1
  return `<span class="rev-etapas" role="img" aria-label="Etapa ${caixa + 1} de ${n}">${Array.from({ length: n }, (_, i) => `<i class="${i <= caixa ? 'on' : ''}"></i>`).join('')}</span>`
}

/** Modo revisão: refaz uma a uma as questões cuja última resposta foi errada. */
export async function telaRevisao(raiz) {
  // baixa só as aulas das questões a revisar (e não o curso inteiro)
  const indice = await carregarIndice(MATERIA)
  const ids = idsParaRevisarLiberadas()
  const aulaDe = {}
  for (const [aulaId, a] of Object.entries(indice.aulas)) for (const b of a.blocos) for (const id of b.qs) aulaDe[id] = aulaId
  const aulasNecessarias = [...new Set(ids.map((id) => aulaDe[id]).filter(Boolean))]
  const carregadas = aulasNecessarias.length ? await questoesDasAulas(MATERIA, aulasNecessarias) : []
  const porId = new Map(carregadas.map((q) => [q.id, q]))
  const fila = ids.map((id) => porId.get(id)).filter(Boolean)

  if (!fila.length) {
    const r = resumoRevisao()
    const bloqueadas = revisaoBloqueada()
    largura(raiz, true)
    raiz.innerHTML = `
      <a class="voltar" href="#/">‹ Início</a>
      ${CABECALHO}
      <div class="rev-grade">
      <div class="card vazio">
        <span class="vazio-ok" aria-hidden="true">✓</span>
        <p><strong>Nada para revisar hoje.</strong></p>
        <p class="suave">${
          r.agendadas
            ? `Você tem ${r.agendadas} ${r.agendadas === 1 ? 'questão agendada' : 'questões agendadas'}; a próxima volta ${quando(r.proxima)}.`
            : bloqueadas
              ? 'Você não tem erros pendentes nas aulas que o seu acesso inclui.'
              : 'Quando você errar uma questão, ela entra aqui.'
        }</p>
        ${r.dominadas ? `<p class="mini">${r.dominadas} ${r.dominadas === 1 ? 'questão já dominada' : 'questões já dominadas'}.</p>` : ''}
      </div>
      ${bloqueadas ? `<aside class="card aviso-assinatura"><p><strong>${bloqueadas} ${bloqueadas === 1 ? 'questão' : 'questões'} para revisar de aulas que o seu acesso não inclui.</strong></p><p class="mini">Elas ficam guardadas e voltam a aparecer aqui quando você liberar o acesso. O seu progresso não se perde.</p><a class="botao botao-sec" href="#/assinar">Ver os planos</a></aside>` : ''}
      ${linhaDoTempo()}
      ${cartaoDeAtalho(await resumoDeHoje())}
      <div class="rev-acoes">
        <a class="botao" href="#/materia/${MATERIA}">Ir para as aulas</a>
        <a class="botao botao-sec" href="#/caderno">Meu caderno</a>
      </div>
      </div>`
    return
  }

  let pos = 0
  let acertosNaSessao = 0
  const total = fila.length

  const mostrar = () => {
    largura(raiz, false)
    if (pos >= total) {
      raiz.innerHTML = `
        <a class="voltar" href="#/">‹ Início</a>
        <header class="tela-cab"><h2>Revisão concluída</h2></header>
        <div class="card res-fim"><p>Você acertou <strong>${acertosNaSessao}</strong> de <strong>${total}</strong> nesta rodada.</p>
        <p class="suave">${acertosNaSessao < total ? 'As que você errou voltam amanhã. As que acertou voltam em intervalos cada vez maiores' : 'Todas certas: elas voltam em intervalos cada vez maiores'} (${listaDias(INTERVALOS_DIAS)} dias) até ficarem dominadas.</p></div>
        <a class="botao" href="#/">Voltar ao início</a>`
      return
    }
    const q = fila[pos]
    raiz.innerHTML = `
      <a class="voltar" href="#/">‹ Início</a>
      ${CABECALHO}
      <div class="rev-prog">
        <p class="rev-pos"><strong>${pos + 1}</strong> de ${total}</p>
        <p class="rev-etapa">Etapa ${caixaDaQuestao(q.id) + 1} de ${INTERVALOS_DIAS.length + 1} ${etapas(caixaDaQuestao(q.id))}</p>
      </div>
      <div class="barra"><span style="--p:${(pos + 1) / total}"></span></div>
      <p class="mini rev-onde">Aula ${q.aulaNumero}, ${esc(q.blocoTitulo)}</p>
      <div id="q"></div>
      <div id="proxima" class="navegar" hidden><span></span><button class="botao" type="button">${pos + 1 === total ? 'Concluir' : 'Próxima'}</button></div>`
    desenharQuestao(raiz.querySelector('#q'), q, {
      numero: pos + 1,
      aoResponder: (ok) => {
        if (ok) acertosNaSessao += 1
        const barra = raiz.querySelector('#proxima')
        barra.hidden = false
        barra.querySelector('button').addEventListener('click', () => {
          pos += 1
          mostrar()
          window.scrollTo({ top: 0 })
        })
      },
    })
  }
  mostrar()
}
