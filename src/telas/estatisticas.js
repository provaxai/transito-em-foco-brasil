import { carregarMateria, carregarIndice, idsDaAula } from '../nucleo/conteudo.js'
import { progresso, sequenciaDeDias, zerarProgresso, resumoRevisao, chaveDia } from '../nucleo/armazenamento.js'
import { idsParaRevisarLiberadas } from '../nucleo/revisao-acesso.js'
import { esc, pct, quando } from '../nucleo/ui.js'
import { temSessao } from '../nucleo/nuvem.js'

const MATERIA = 'legislacao-transito'

export async function telaEstatisticas(raiz) {
  const materia = await carregarMateria(MATERIA)
  const indice = await carregarIndice(MATERIA)
  const p = progresso()
  const todosIds = Object.keys(indice.aulas).flatMap((a) => idsDaAula(indice, a))
  const respondidas = todosIds.filter((id) => p.respostas[id])
  const acertos = respondidas.filter((id) => p.respostas[id].ok).length
  const tentativas = Object.values(p.respostas).reduce((s, r) => s + r.tentativas, 0)
  const blocosLidos = Object.keys(p.lidos).length
  const rev = resumoRevisao()

  const aulasTreinadas = []
  const semResposta = []
  for (const ref of materia.aulas) {
    const qs = idsDaAula(indice, ref.id)
    const feitas = qs.filter((id) => p.respostas[id])
    if (!feitas.length) {
      semResposta.push(ref.numero)
      continue
    }
    const ok = feitas.filter((id) => p.respostas[id].ok).length
    aulasTreinadas.push({ numero: ref.numero, ok, feitas: feitas.length, taxa: pct(ok, feitas.length) })
  }
  aulasTreinadas.sort((a, b) => a.taxa - b.taxa || a.numero - b.numero)
  const faixa = (t) => (t >= 70 ? 'alto' : t >= 50 ? 'medio' : 'baixo')
  const porAula = aulasTreinadas.map(
    (a) => `<div class="ac-linha"><span class="ac-nome">Aula ${a.numero}<small>${a.ok} de ${a.feitas} ${a.feitas === 1 ? 'resposta certa' : 'respostas certas'}</small></span><div class="barra ac-${faixa(a.taxa)}" role="img" aria-label="Aula ${a.numero}: ${a.taxa}% de acerto"><span style="--p:${a.taxa / 100}"></span></div><b>${a.taxa}%</b></div>`,
  )

  // pontos fracos: blocos com mais erros
  const errosPorBloco = {}
  for (const [aulaId, aulaIdx] of Object.entries(indice.aulas)) {
    for (const b of aulaIdx.blocos) {
      const erros = b.qs.reduce((s, id) => s + (p.respostas[id]?.erros || 0), 0)
      if (erros) errosPorBloco[b.id] = { titulo: b.titulo, aula: aulaIdx.numero, aulaId, erros }
    }
  }
  const fracos = Object.values(errosPorBloco).filter((b) => b.erros > 0).sort((a, b) => b.erros - a.erros).slice(0, 3)

  const ultimos = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    const chave = chaveDia(d)
    ultimos.push({ dia: i === 0 ? 'hoje' : ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][d.getDay()], n: p.dias[chave] || 0, hoje: i === 0 })
  }
  const maximo = Math.max(1, ...ultimos.map((u) => u.n))
  const totalSemana = ultimos.reduce((t, u) => t + u.n, 0)
  const paraRevisar = idsParaRevisarLiberadas().length
  const temTaxa = respondidas.length >= 10

  raiz.innerHTML = `
    <a class="voltar" href="#/">‹ Início</a>
    <header class="tela-cab"><h2>Estatísticas</h2><p class="suave">Como você está indo nas questões e onde vale reforçar.</p></header>
    <div class="est-colunas">
    <div class="est-col">
    <section class="res-hero est-hero" aria-label="Seu desempenho">
      <p class="res-nota"><strong>${temTaxa ? pct(acertos, respondidas.length) : respondidas.length}</strong>${temTaxa ? '<span>%</span>' : ''}</p>
      <p class="res-leg">${temTaxa ? 'de acerto nas questões respondidas' : 'questões respondidas: o % de acerto aparece a partir de 10'}</p>
      <div class="barra" role="img" aria-label="${respondidas.length} de ${todosIds.length} questões feitas"><span style="--p:${todosIds.length ? respondidas.length / todosIds.length : 0}"></span></div>
      <p class="est-feitas">${respondidas.length} de ${todosIds.length} questões feitas</p>
      <dl class="res-stats">
        <div><dt>respostas dadas</dt><dd>${tentativas}</dd></div>
        <div><dt>${sequenciaDeDias() === 1 ? 'dia seguido' : 'dias seguidos'}</dt><dd>${sequenciaDeDias()}</dd></div>
        <div><dt>blocos lidos</dt><dd>${blocosLidos}</dd></div>
      </dl>
    </section>
    ${paraRevisar ? `<a class="passo-link est-revisar" href="#/revisao"><span><strong>${paraRevisar} ${paraRevisar === 1 ? 'questão para revisar' : 'questões para revisar'} hoje</strong><span class="suave">Abrir a revisão de erros</span></span></a>` : ''}

    <h3 class="secao">Revisão espaçada</h3>
    <div class="card">
      <div class="res-trio">
        <span><b>${rev.hoje}</b>vencem hoje</span>
        <span><b>${rev.agendadas}</b>agendadas</span>
        <span class="rt-certo"><b>${rev.dominadas}</b>dominadas</span>
      </div>
      <p class="mini">${rev.agendadas ? `A próxima volta ${quando(rev.proxima)}. ` : ''}Cada erro volta depois de 1, 3, 7, 15, 30, 60 e 120 dias, sempre antes da sua prova; o 8º acerto seguido deixa a questão dominada.</p>
    </div>

    <h3 class="secao">Últimos 7 dias</h3>
    <div class="card">
      <div class="dias" role="img" aria-label="Questões respondidas por dia nos últimos 7 dias">${ultimos.map((u) => `<div class="dia ${u.hoje ? 'hoje' : ''}"><b>${u.n || ''}</b><span class="coluna" style="height:${Math.max(4, (u.n / maximo) * 72)}px"></span><small>${u.dia}</small></div>`).join('')}</div>
      <p class="mini est-total">${totalSemana} ${totalSemana === 1 ? 'questão respondida' : 'questões respondidas'} na semana</p>
    </div>

    <h3 class="secao">Últimos simulados</h3>
    <div class="card">${
      (p.simulados || []).length
        ? (p.simulados || [])
            .slice(0, 5)
            .map((x) => `<div class="sim-linha"><span>${new Date(x.quando).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}<small>${Number(x.total) || 0} questões · ${Math.floor((Number(x.tempoMs) || 0) / 60000)} min</small></span><b>${Number(x.pontos) || 0}/${Number(x.maximo) || 0}</b></div>`)
            .join('')
        : '<p class="suave">Nenhum simulado concluído ainda.</p>'
    }</div>

    </div>
    <div class="est-col">
    <h3 class="secao">Acerto por aula</h3>
    ${
      aulasTreinadas.length
        ? `<div class="card"><p class="mini est-ordem">Da aula com menos acerto para a com mais: comece pelas de cima.</p>${porAula.join('')}</div>`
        : '<div class="card vazio"><p><strong>Nada por aqui ainda.</strong></p><p class="suave">Responda algumas questões e o acerto de cada aula aparece aqui.</p><a class="botao" href="#/materia/legislacao-transito">Ir para as aulas</a></div>'
    }
    ${semResposta.length && aulasTreinadas.length ? `<details class="est-nao"><summary>${semResposta.length} ${semResposta.length === 1 ? 'aula ainda sem resposta' : 'aulas ainda sem resposta'}</summary><p class="mini">Aulas ${semResposta.join(', ')}.</p></details>` : ''}

    <h3 class="secao">Pontos fracos</h3>
    <div class="card">${
      fracos.length
        ? fracos.map((f) => `<a class="fraco" href="#/aula/${MATERIA}/${esc(f.aulaId)}"><span><strong>Aula ${f.aula}</strong>, ${esc(f.titulo)}</span><small>${f.erros} ${f.erros === 1 ? 'erro' : 'erros'}</small></a>`).join('')
        : '<p class="suave">Sem erros registrados ainda.</p>'
    }</div>

    </div>
    </div>

    <div class="est-zerar"><p class="mini">Quer recomeçar do zero? Isso apaga o progresso das questões.</p><button class="botao botao-perigo" id="zerar" type="button">Zerar meu progresso</button></div>`

  raiz.querySelector('#zerar').addEventListener('click', () => {
    const aviso = temSessao() ? 'Apagar todo o progresso, neste aparelho e na sua conta? Isso não pode ser desfeito. Suas questões guardadas e anotações do caderno ficam.' : 'Apagar todo o progresso deste aparelho? Isso não pode ser desfeito. Suas questões guardadas e anotações do caderno ficam.'
    if (confirm(aviso)) {
      zerarProgresso()
      telaEstatisticas(raiz)
    }
  })
}
