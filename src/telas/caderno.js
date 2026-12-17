// Caderno: as questões que o aluno guardou e as anotações dele. Cada item abre a questão de novo, para responder e ajustar a anotação.
import { carregarIndice, questoesDasAulas } from '../nucleo/conteudo.js'
import { itensDoCaderno } from '../nucleo/armazenamento.js'
import { COBRANCA } from '../nucleo/config.js'
import { temAcesso, aulaGratis } from '../nucleo/acesso.js'
import { esc, largura } from '../nucleo/ui.js'
import { desenharQuestao } from './questao.js'

const MATERIA = 'legislacao-transito'
const FILTROS = [
  ['todas', 'Todas'],
  ['guardadas', 'Guardadas'],
  ['notas', 'Com anotação'],
]

/** Quantos itens o caderno tem (para o atalho da página inicial). */
export const totalNoCaderno = () => itensDoCaderno().length

export async function telaCaderno(raiz) {
  const indice = await carregarIndice(MATERIA)
  const aulaDoId = {}
  for (const [aulaId, aula] of Object.entries(indice.aulas)) for (const b of aula.blocos) for (const id of b.qs) aulaDoId[id] = aulaId
  const liberada = (aulaId) => !COBRANCA || temAcesso() || aulaGratis(aulaId)

  let filtro = 'todas'
  let aberta = null // id da questão aberta para responder

  async function desenhar() {
    const itens = itensDoCaderno().filter((x) => aulaDoId[x.id]) // some o que saiu do curso
    const aulas = [...new Set(itens.map((x) => aulaDoId[x.id]).filter(liberada))]
    const baixadas = aulas.length ? await questoesDasAulas(MATERIA, aulas) : []
    const porId = new Map(baixadas.map((q) => [q.id, q]))
    const conta = { todas: itens.length, guardadas: itens.filter((x) => x.fav).length, notas: itens.filter((x) => x.nota.trim()).length }
    const lista = itens.filter((x) => (filtro === 'guardadas' ? x.fav : filtro === 'notas' ? x.nota.trim() : true))

    const cartao = (x) => {
      const q = porId.get(x.id)
      const nota = x.nota.trim() ? `<p class="cad-nota"><span>Minha anotação</span>${esc(x.nota)}</p>` : ''
      if (!q) {
        return `<article class="card cad-item cad-trava">
          <p class="mini">${x.fav ? 'Guardada' : 'Anotação'} · questão de aula da assinatura</p>
          ${nota}
          <a class="botao botao-sec" href="#/assinar">Ver a assinatura para abrir</a>
        </article>`
      }
      const aberta_ = aberta === x.id
      return `<article class="card cad-item" data-id="${esc(x.id)}">
        <p class="mini">${x.fav ? '<span class="cad-fav">Guardada</span> · ' : ''}Aula ${q.aulaNumero}, ${esc(q.blocoTitulo)}</p>
        ${aberta_ ? '<div class="cad-q"></div>' : `<p class="cad-enunciado">${esc(q.enunciado.length > 230 ? q.enunciado.slice(0, 227) + '…' : q.enunciado)}</p>${nota}<button type="button" class="botao botao-sec cad-abrir" data-abrir="${esc(x.id)}">Responder de novo</button>`}
        ${aberta_ ? '<button type="button" class="botao botao-sec cad-fechar">Fechar</button>' : ''}
      </article>`
    }

    largura(raiz, itens.length > 0)
    raiz.innerHTML = `
      <a class="voltar" href="#/">‹ Início</a>
      <h2>Meu caderno</h2>
      <p class="suave">As questões que você guardou e as suas anotações. Em qualquer questão, toque em “Guardar” ou “Anotar”.</p>
      ${
        itens.length
          ? `<div class="cad-grade"><div class="cad-lado"><div class="filtros filtros-uma" role="group" aria-label="Filtrar o caderno">
            ${FILTROS.map(([k, nome]) => `<button type="button" class="filtro" data-filtro="${k}" aria-pressed="${filtro === k}">${nome} <small>${conta[k]}</small></button>`).join('')}
          </div></div>
          <div class="cad-corpo">${lista.length ? lista.map(cartao).join('') : '<div class="card vazio-card"><p>Nada neste filtro ainda.</p></div>'}</div></div>`
          : `<div class="card vazio">
            <p><strong>Seu caderno está vazio.</strong></p>
            <p class="suave">Ao resolver uma questão, toque em <strong>Guardar</strong> para voltar a ela depois ou em <strong>Anotar</strong> para escrever o que quer lembrar. Tudo aparece aqui e acompanha a sua conta.</p>
            <a class="botao" href="#/materia/${MATERIA}">Ir para as aulas</a>
          </div>`
      }`

    raiz.querySelectorAll('[data-filtro]').forEach((b) =>
      b.addEventListener('click', () => {
        filtro = b.dataset.filtro
        aberta = null
        desenhar()
      }),
    )
    raiz.querySelectorAll('[data-abrir]').forEach((b) =>
      b.addEventListener('click', () => {
        aberta = b.dataset.abrir
        desenhar()
      }),
    )
    raiz.querySelector('.cad-fechar')?.addEventListener('click', () => {
      aberta = null
      desenhar()
    })
    if (aberta && porId.get(aberta)) {
      const alvo = raiz.querySelector('.cad-q')
      if (alvo) desenharQuestao(alvo, porId.get(aberta), {})
    }
  }

  await desenhar()
}
