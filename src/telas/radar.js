import { carregarMateria, carregarRadar, carregarAula } from '../nucleo/conteudo.js'
import { ErroSemAcesso, temAcesso, aulaGratis } from '../nucleo/acesso.js'
import { COBRANCA } from '../nucleo/config.js'
import { avisoAssinatura } from './assinar.js'
import { esc, lista, barra, largura } from '../nucleo/ui.js'

/** Radar da prova: o que está no edital, o que mais cai e as pegadinhas da banca. */
export async function telaRadar(raiz, materiaId) {
  const materia = await carregarMateria(materiaId)
  const dados = await carregarRadar(materiaId)

  const linhas = (grupo, destaques = []) => {
    const max = Math.max(1, ...grupo.porTopico.map((t) => t.qtd))
    return grupo.porTopico
      .filter((t) => t.topico)
      .slice(0, 10)
      .map(
        (t) => `<div class="linha-stat ${destaques.includes(t.topico) ? 'em-aula' : ''}"><span>${esc(t.topico)}</span>${barra(t.qtd, max, t.topico)}<b>${t.qtd}</b></div>`,
      )
      .join('')
  }
  const emAula = ['Classificação das Vias e Velocidades Genéricas', 'Disposições Preliminares do CTB', 'Anexo I do CTB', 'Normas Gerais de Circulação']

  // as pegadinhas ficam recolhidas, uma aula por vez: a página não vira uma lista de 50 telas e cada aula só é baixada quando o aluno abre
  const bloqueada = (id) => COBRANCA && !temAcesso() && !aulaGratis(id)
  const pegadinhas = materia.aulas
    .map(
      (ref) => `<details class="radar-aula" data-aula="${esc(ref.id)}"><summary>Aula ${ref.numero}: ${esc(ref.titulo)}${bloqueada(ref.id) ? ' <span class="mini">· com assinatura</span>' : ''}</summary><div class="radar-peg"></div></details>`,
    )
    .join('')

  largura(raiz, true)
  raiz.innerHTML = `
    <a class="voltar" href="#/">‹ Início</a>
    <h2>Radar da prova</h2>
    <p class="suave">${esc(materia.nome)}</p>

    <div class="rad-grade">
    <div class="rad-col">
    <h3 class="secao">O que o edital cobra</h3>
    <div class="card">
      <p class="mini">${esc(materia.edital.origem)}</p>
      ${lista(materia.edital.itens.map((i) => i.length > 260 ? i.replace(/;\s/g, '; ').slice(0, 260) + '…' : i))}
      <details><summary>Ver a lista completa de resoluções</summary><p class="mini">${esc(materia.edital.itens[2] || '')}</p></details>
    </div>

    <h3 class="secao">Peso: o que mais cai</h3>
    <div class="card">
      <p class="mini"><strong>Provas da PRF de 2019 a 2021</strong> (${dados.prf_2019_2021.total} questões de trânsito)</p>
      ${linhas(dados.prf_2019_2021, emAula)}
    </div>
    <div class="card">
      <p class="mini"><strong>Todas as provas Cebraspe</strong> do banco (${dados.cebraspe_geral.total} questões)</p>
      ${linhas(dados.cebraspe_geral, emAula)}
      <p class="mini">Em destaque: assuntos das aulas já disponíveis. ${esc(dados.aviso)}</p>
    </div>

    </div>
    <div class="rad-col">
    <h3 class="secao">Pegadinhas da banca</h3>
    <div class="card"><p class="mini">Toque numa aula para ver as pegadinhas que a banca costuma usar nela.</p>${pegadinhas}</div>
    <p class="mini">Os limites e valores variam com as mudanças da lei. Quando houver dúvida sobre a redação atual, o app marca <em>[CONFERIR NA LEGISLAÇÃO ATUALIZADA]</em>.</p>
    </div>
    </div>`

  raiz.querySelectorAll('.radar-aula').forEach((el) => {
    el.addEventListener('toggle', async () => {
      const caixa = el.querySelector('.radar-peg')
      if (!el.open || caixa.dataset.pronto) return
      caixa.dataset.pronto = '1'
      caixa.innerHTML = '<p class="mini">Carregando…</p>'
      try {
        const { aula } = await carregarAula(materiaId, el.dataset.aula)
        caixa.innerHTML = lista(aula.radar.pegadinhasClassicas || aula.radar.pegadinhas || [])
      } catch (e) {
        delete caixa.dataset.pronto
        caixa.innerHTML = e instanceof ErroSemAcesso ? avisoAssinatura('As pegadinhas desta aula aparecem para quem assina.') : '<p class="mini">Não consegui abrir agora. Tente de novo.</p>'
      }
    })
  })
}
