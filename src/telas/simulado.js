import { carregarMateria, carregarIndice, idsDaAula, questoesDasAulas } from '../nucleo/conteudo.js'
import { registrarResposta, registrarSimulado, salvarRascunhoSimulado, lerRascunhoSimulado, apagarRascunhoSimulado } from '../nucleo/armazenamento.js'
import { botaoCompartilhar, ligarCompartilhar } from '../nucleo/compartilhar.js'
import { medir } from '../nucleo/medir.js'
import { esc, pct, largura } from '../nucleo/ui.js'
import { COBRANCA } from '../nucleo/config.js'
import { temAcesso, aulaGratis } from '../nucleo/acesso.js'
import { avisoAssinatura } from './assinar.js'
import { realcarAlertas, htmlDeApoio, NOTA_ALERTA } from '../nucleo/apoio-questao.js'

const MATERIA = 'legislacao-transito' // com mais matérias, vira parâmetro da rota
const LETRAS = 'ABCDE'

// Prova da PRF (edital de 2021): 120 itens (55 + 30 de trânsito + 35) em 4h30, junto com a prova discursiva.
// O tempo de referência do simulado é proporcional: 4h30 ÷ 120 itens = 2 min 15 s por item.
const DURACAO_PROVA_MS = 270 * 60 * 1000
const ITENS_PROVA = 120
const LIMITE_LONGO = 120 // acima disso o simulado é longo demais para uma sentada: o app avisa e pede confirmação
const POR_ITEM_MS = DURACAO_PROVA_MS / ITENS_PROVA

const embaralhar = (lista) => {
  const a = [...lista]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/**
 * Sorteia `qtd` questões (0 = todas). O banco tem mais itens "certo" do que "errado", e um simulado assim ensinaria o aluno
 * a chutar "certo": por isso, entre os itens de certo ou errado, sorteia metade de cada gabarito (ou o máximo possível de "errado").
 */
export function escolherEquilibrado(pool, qtd) {
  const emb = embaralhar(pool)
  if (qtd <= 0 || emb.length <= qtd) return emb
  const certos = emb.filter((q) => q.tipo === 'ce' && q.gabarito === 'C')
  const errados = emb.filter((q) => q.tipo === 'ce' && q.gabarito === 'E')
  const outras = emb.filter((q) => q.tipo !== 'ce')
  const nCE = Math.min(certos.length + errados.length, Math.round((qtd * (certos.length + errados.length)) / emb.length))
  const nE = Math.min(errados.length, Math.ceil(nCE / 2))
  const nC = Math.min(certos.length, nCE - nE)
  const escolhidas = [...errados.slice(0, nE), ...certos.slice(0, nC)]
  escolhidas.push(...outras.slice(0, qtd - escolhidas.length))
  if (escolhidas.length < qtd) {
    const usados = new Set(escolhidas)
    escolhidas.push(...emb.filter((q) => !usados.has(q)).slice(0, qtd - escolhidas.length))
  }
  return embaralhar(escolhidas)
}
/** "1h 05min" ou "12min 03s" (para textos). */
const formatarTempo = (ms) => {
  const s = Math.round(ms / 1000)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const seg = s % 60
  return h ? `${h}h ${String(m).padStart(2, '0')}min` : `${m}min ${String(seg).padStart(2, '0')}s`
}

/** "1:05:09" (para o cronômetro). */
const relogio = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0')
  const seg = String(s % 60).padStart(2, '0')
  return h ? `${h}:${m}:${seg}` : `${m}:${seg}`
}

const dataCurta = (ts) => new Date(ts).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

/** Tela de configuração: aulas, quantidade, tempo e tipo de questão; e retomada de simulado em andamento. */
export async function telaSimulado(raiz, aulaSel = null) {
  const materia = await carregarMateria(MATERIA)
  const indice = await carregarIndice(MATERIA)
  const rascunho = lerRascunhoSimulado()
  const temRascunho = rascunho && rascunho.materia === MATERIA && rascunho.ids?.length
  // aulas agrupadas por módulo (cada módulo recolhido; abre sozinho o da aula escolhida)
  const porId = new Map(materia.aulas.map((a) => [a.id, a]))
  const naoAgrupadas = new Set(materia.aulas.map((a) => a.id))
  const linhaAula = (a) => {
    const trancada = COBRANCA && !temAcesso() && !aulaGratis(a.id)
    const marcada = !trancada && (!aulaSel || aulaSel === a.id)
    return `<label class="linha-check linha-aula"><input type="checkbox" name="aula" value="${esc(a.id)}" ${trancada ? 'disabled' : marcada ? 'checked' : ''} /> <span>Aula ${a.numero}: ${esc(a.titulo)} <small class="mini">(${idsDaAula(indice, a.id).length} questões${trancada ? ' · com assinatura' : ''})</small></span></label>`
  }
  const grupoModulo = (titulo, aulas) =>
    `<details class="sim-modulo" ${aulaSel && aulas.some((a) => a.id === aulaSel) ? 'open' : ''}>
      <summary><span class="sim-modulo-nome">${esc(titulo)}</span><span class="mini sim-modulo-cont"></span></summary>
      <label class="linha-check linha-aula linha-todas"><input type="checkbox" class="modulo-todas" /> <span><strong>Marcar o módulo todo</strong></span></label>
      ${aulas.map(linhaAula).join('')}
    </details>`
  let opcoesAulas = (materia.modulos || [])
    .map((m) => {
      const aulas = (m.aulas || []).map((a) => porId.get(a.id)).filter(Boolean)
      aulas.forEach((a) => naoAgrupadas.delete(a.id))
      return aulas.length ? grupoModulo(m.titulo, aulas) : ''
    })
    .join('')
  if (naoAgrupadas.size) opcoesAulas += grupoModulo('Outras aulas', [...naoAgrupadas].map((id) => porId.get(id)))

  largura(raiz, true)
  raiz.innerHTML = `
    <a class="voltar" href="#/">‹ Início</a>
    <header class="tela-cab"><h2>Simulado</h2><p class="suave">Treine como na prova da PRF: sem ver o gabarito até o fim.</p></header>
    <div class="sim-grade">
    <div class="sim-lado">
    ${avisoAssinatura('Sem assinatura, o simulado usa só as questões da Aula 1. Assine para simular com todas as aulas.')}
    <p class="regra-banca"><strong>Regra da Cebraspe:</strong> nos itens de certo ou errado, <strong>cada item errado anula um certo</strong>. Deixar em branco não pontua nem tira ponto.</p>
    ${
      temRascunho
        ? `<div class="card continuar" id="rascunho">
        <h3>Simulado em andamento</h3>
        <p class="sim-andamento">${rascunho.respostas.filter(Boolean).length} de ${rascunho.ids.length} questões respondidas</p>
        <p class="mini">Iniciado em ${dataCurta(rascunho.inicio)}${rascunho.limiteMs ? ` · tempo de referência de ${formatarTempo(rascunho.limiteMs)}` : ''}. O relógio continua correndo, como na prova.</p>
        <div class="navegar"><button class="botao botao-sec" type="button" id="descartar">Descartar</button><button class="botao" type="button" id="retomar">Continuar</button></div>
      </div>`
        : ''
    }
    <div class="card sim-bloco2 sim-destaque">
      <h3>Simulado do Bloco II: Legislação de Trânsito</h3>
      <p class="mini">Na PRF, o Bloco II tem <strong>30 itens de certo ou errado só de trânsito</strong>. Aqui: 30 itens sorteados de todas as aulas liberadas para você, metade certo e metade errado, com tempo de referência de ${formatarTempo(30 * POR_ITEM_MS)} e nota pela regra da Cebraspe.</p>
      <button class="botao botao-largo" type="button" id="preset-bloco2">Fazer o simulado do Bloco II</button>
    </div>
    </div>
    <form id="cfg" class="card sim-form">
      <h3>Quantas questões?</h3>
      <div class="seg">
        ${[10, 20, 30, 60, 120].map((n, i) => `<label><input type="radio" name="qtd" value="${n}" ${i === 0 ? 'checked' : ''}/><span>${n}</span></label>`).join('')}
        <label><input type="radio" name="qtd" value="0"/><span>Todas</span></label>
      </div>
      <p class="mini aviso-longo" id="aviso-longo" role="status" aria-live="polite" hidden></p>
      <h3 class="espaco">Tipo</h3>
      <label class="linha-check"><input type="checkbox" id="so-ce" checked /> <span>Só certo ou errado (como na prova da PRF)</span></label>
      <label class="linha-check"><input type="checkbox" id="so-prova" /> <span>Só questões de prova (com banca e ano)</span></label>
      <details class="sim-bloco" id="bloco-aulas" ${aulaSel ? 'open' : ''}>
        <summary><span class="sim-bloco-nome">Aulas</span><span class="mini" id="aulas-resumo"></span></summary>
        <p class="sim-acoes"><button type="button" class="link-branco" id="todas">Marcar todas</button><button type="button" class="link-branco" id="nenhuma">Limpar</button></p>
        ${opcoesAulas}
      </details>
      <details class="sim-bloco">
        <summary><span class="sim-bloco-nome">Tempo</span><span class="mini" id="tempo-resumo"></span></summary>
        <div class="seg seg-v">
          <label><input type="radio" name="tempo" value="ref" checked/><span>Tempo proporcional da prova (referência)</span></label>
          <label><input type="radio" name="tempo" value="livre"/><span>Só cronômetro, sem referência</span></label>
        </div>
        <p class="mini" id="tempo-info"></p>
        <label class="linha-check"><input type="checkbox" id="corte" /> <span>Encerrar sozinho quando o tempo de referência acabar</span></label>
      </details>
      <div class="sim-barra"><button class="botao botao-largo" type="submit" id="comecar">Começar simulado</button></div>
    </form>
    </div>`

  const aulasHabilitadas = () => [...raiz.querySelectorAll('input[name=aula]:not(:disabled)')]
  const totalSelecionado = () => [...raiz.querySelectorAll('input[name=aula]:checked')].reduce((t, i) => t + idsDaAula(indice, i.value).length, 0)
  const contaItens = () => {
    const qtd = Number(raiz.querySelector('input[name=qtd]:checked').value)
    const total = totalSelecionado()
    return qtd > 0 ? Math.min(qtd, total) : total
  }
  /** Atualiza tudo o que depende da escolha: resumos, contagem dos módulos, texto do botão fixo. */
  const atualizarResumo = () => {
    const marcadas = [...raiz.querySelectorAll('input[name=aula]:checked')].length
    const todas = aulasHabilitadas()
    raiz.querySelector('#aulas-resumo').textContent = !marcadas ? 'nenhuma' : marcadas === todas.length ? `todas (${marcadas})` : `${marcadas} de ${todas.length}`
    raiz.querySelectorAll('.sim-modulo').forEach((m) => {
      const caixas = [...m.querySelectorAll('input[name=aula]:not(:disabled)')]
      const ligadas = caixas.filter((c) => c.checked).length
      m.querySelector('.sim-modulo-cont').textContent = caixas.length ? `${ligadas}/${caixas.length}` : 'com assinatura'
      const mestre = m.querySelector('.modulo-todas')
      mestre.disabled = !caixas.length
      mestre.checked = caixas.length > 0 && ligadas === caixas.length
      mestre.indeterminate = ligadas > 0 && ligadas < caixas.length
    })
    const botao = raiz.querySelector('#comecar')
    const n = contaItens()
    if (!botao.dataset.ocupado) {
      botao.disabled = !marcadas
      // com "Todas", com o filtro de prova ou com poucas questões nas aulas marcadas, o número exato só se sabe ao começar: o botão diz "até"
      const aprox = Number(raiz.querySelector('input[name=qtd]:checked').value) === 0 || raiz.querySelector('#so-prova').checked
      botao.textContent = marcadas ? `Começar simulado · ${aprox ? 'até ' : ''}${n.toLocaleString('pt-BR')} ${n === 1 ? 'questão' : 'questões'}` : 'Escolha ao menos uma aula'
    }
  }
  const atualizarInfoTempo = () => {
    const ref = raiz.querySelector('input[name=tempo]:checked').value === 'ref'
    raiz.querySelector('#corte').disabled = !ref
    if (!ref) raiz.querySelector('#corte').checked = false
    const n = contaItens()
    const qtdFixa = Number(raiz.querySelector('input[name=qtd]:checked').value) > 0
    const longo = raiz.querySelector('#aviso-longo')
    longo.hidden = qtdFixa || n <= LIMITE_LONGO
    if (!longo.hidden) longo.textContent = `Atenção: "Todas" nas aulas marcadas dá até ${n.toLocaleString('pt-BR')} questões, com referência de ${formatarTempo(n * POR_ITEM_MS)}. É longo demais para uma sentada. Para treinar uma aula ou um módulo inteiro, marque só ele em "Aulas"; ou escolha uma quantidade menor.`
    raiz.querySelector('#tempo-resumo').textContent = ref ? `referência de ${formatarTempo(n * POR_ITEM_MS)}` : 'só cronômetro'
    raiz.querySelector('#tempo-info').textContent = ref
      ? `A prova da PRF tinha ${ITENS_PROVA} itens em ${formatarTempo(DURACAO_PROVA_MS)} (junto com a discursiva): ${formatarTempo(POR_ITEM_MS)} por item. Para ${qtdFixa ? n + ' questões' : 'todas as questões das aulas marcadas (até ' + n + ')'}, a referência é de ${formatarTempo(n * POR_ITEM_MS)}. É só uma referência: o simulado não é cortado.`
      : 'O relógio só conta o tempo que você levar, sem comparar com a prova.'
    atualizarResumo()
  }
  raiz.querySelectorAll('input[name=tempo], input[name=qtd], input[name=aula]').forEach((i) => i.addEventListener('change', atualizarInfoTempo))
  raiz.querySelectorAll('.modulo-todas').forEach((mestre) =>
    mestre.addEventListener('change', () => {
      mestre.closest('.sim-modulo').querySelectorAll('input[name=aula]:not(:disabled)').forEach((c) => (c.checked = mestre.checked))
      atualizarInfoTempo()
    }),
  )
  atualizarInfoTempo()

  // atalho: 30 itens de certo ou errado, de todas as aulas liberadas, com o tempo de referência da prova
  raiz.querySelector('#preset-bloco2').addEventListener('click', () => {
    raiz.querySelector('input[name=qtd][value="30"]').checked = true
    raiz.querySelector('#so-ce').checked = true
    raiz.querySelector('#so-prova').checked = false
    raiz.querySelector('input[name=tempo][value=ref]').checked = true
    raiz.querySelector('#corte').checked = false
    aulasHabilitadas().forEach((i) => (i.checked = true))
    atualizarInfoTempo()
    medir('tela', { detalhe: 'simulado-bloco2' })
    raiz.querySelector('#cfg').requestSubmit()
  })
  raiz.querySelector('#todas').addEventListener('click', () => { aulasHabilitadas().forEach((i) => (i.checked = true)); atualizarInfoTempo() })
  raiz.querySelector('#nenhuma').addEventListener('click', () => { raiz.querySelectorAll('input[name=aula]').forEach((i) => (i.checked = false)); atualizarInfoTempo() })

  if (temRascunho) {
    raiz.querySelector('#descartar').addEventListener('click', () => {
      if (confirm('Descartar o simulado em andamento? As respostas dele serão perdidas.')) {
        apagarRascunhoSimulado()
        telaSimulado(raiz, aulaSel)
      }
    })
    raiz.querySelector('#retomar').addEventListener('click', async () => {
      const botao = raiz.querySelector('#retomar')
      botao.disabled = true
      botao.textContent = 'Abrindo…'
      // acha as aulas das questões do rascunho e baixa só elas
      const aulaDe = {}
      for (const [aulaId, a] of Object.entries(indice.aulas)) for (const b of a.blocos) for (const id of b.qs) aulaDe[id] = aulaId
      const aulas = [...new Set(rascunho.ids.map((id) => aulaDe[id]).filter(Boolean))]
      const porId = new Map((await questoesDasAulas(MATERIA, aulas)).map((q) => [q.id, q]))
      const questoes = []
      const respostas = []
      const marcadas = []
      rascunho.ids.forEach((id, i) => {
        const q = porId.get(id)
        if (!q) return // questão que saiu do conteúdo: some do simulado
        questoes.push(q)
        respostas.push(rascunho.respostas[i] ?? null)
        marcadas.push(Boolean(rascunho.marcadas?.[i]))
      })
      if (!questoes.length) {
        apagarRascunhoSimulado()
        telaSimulado(raiz, aulaSel)
        return
      }
      executar(raiz, { questoes, respostas, marcadas, pos: Math.min(rascunho.pos || 0, questoes.length - 1), inicio: rascunho.inicio, limiteMs: rascunho.limiteMs || 0, corte: rascunho.corte ?? Boolean(rascunho.limiteMs) })
    })
  }

  raiz.querySelector('#cfg').addEventListener('submit', async (e) => {
    e.preventDefault()
    const aulas = [...raiz.querySelectorAll('input[name=aula]:checked')].map((i) => i.value)
    const qtd = Number(raiz.querySelector('input[name=qtd]:checked').value)
    const comReferencia = raiz.querySelector('input[name=tempo]:checked').value === 'ref'
    const corte = comReferencia && raiz.querySelector('#corte').checked
    const soCE = raiz.querySelector('#so-ce').checked
    const soProva = raiz.querySelector('#so-prova').checked
    if (!aulas.length) {
      alert('Escolha ao menos uma aula.')
      return
    }
    if (temRascunho && !confirm('Há um simulado em andamento. Começar um novo apaga o anterior. Continuar?')) return
    const botao = raiz.querySelector('#comecar')
    botao.dataset.ocupado = '1'
    botao.disabled = true
    botao.textContent = 'Preparando as questões…'
    const todas = await questoesDasAulas(MATERIA, aulas)
    let pool = todas.filter((q) => (!soProva || q.fonte?.origem === 'prova') && (!soCE || q.tipo === 'ce'))
    if (!pool.length) {
      delete botao.dataset.ocupado
      atualizarResumo()
      alert('Nenhuma questão com esses filtros. Escolha outras aulas ou tire um filtro (só de prova, só certo ou errado).')
      return
    }
    pool = escolherEquilibrado(pool, qtd)
    if (qtd === 0 && pool.length > LIMITE_LONGO && !confirm(`Este simulado terá ${pool.length.toLocaleString('pt-BR')} questões, com tempo de referência de ${formatarTempo(pool.length * POR_ITEM_MS)}. É muito longo. Quer começar mesmo assim?`)) {
      delete botao.dataset.ocupado
      atualizarResumo()
      return
    }
    const limiteMs = comReferencia ? Math.round(pool.length * POR_ITEM_MS) : 0
    apagarRascunhoSimulado()
    executar(raiz, { questoes: pool, respostas: new Array(pool.length).fill(null), marcadas: new Array(pool.length).fill(false), pos: 0, inicio: Date.now(), limiteMs, corte })
  })
}

/** Execução: uma questão por vez, sem gabarito até o fim, com cronômetro, mapa das questões e marcação para rever. */
function executar(raiz, estado) {
  const { questoes, respostas, marcadas, inicio, limiteMs, corte } = estado
  let pos = estado.pos
  let mapaAberto = false
  let encerrado = false
  let relogioId = null

  const salvar = () =>
    salvarRascunhoSimulado({ materia: MATERIA, ids: questoes.map((q) => q.id), respostas, marcadas, pos, inicio, limiteMs, corte })

  const finalizar = (esgotado = false) => {
    if (encerrado) return
    encerrado = true
    clearInterval(relogioId)
    apagarRascunhoSimulado()
    const gasto = esgotado && limiteMs ? limiteMs : Date.now() - inicio
    resultado(raiz, questoes, respostas, gasto, limiteMs, esgotado)
  }

  const atualizarRelogio = () => {
    const tempo = raiz.querySelector('#cron-tempo')
    if (!tempo) {
      clearInterval(relogioId) // o aluno saiu desta tela
      return
    }
    const decorrido = Date.now() - inicio
    const cron = raiz.querySelector('#cron')
    if (limiteMs) {
      const resta = limiteMs - decorrido
      const rotulo = cron.querySelector('.cron-rotulo')
      if (resta >= 0) {
        tempo.textContent = relogio(resta)
        rotulo.textContent = 'Tempo de referência restante'
      } else {
        tempo.textContent = '+' + relogio(-resta)
        rotulo.textContent = corte ? 'Tempo esgotado' : 'Passou da referência'
      }
      cron.classList.toggle('urgente', resta < Math.min(300000, limiteMs * 0.1))
      if (resta <= 0 && corte) finalizar(true)
    } else {
      tempo.textContent = relogio(decorrido)
    }
  }

  const desenhar = () => {
    const q = questoes[pos]
    const ce = q.tipo === 'ce'
    const opcoes = ce ? [{ letra: 'C', texto: 'Certo' }, { letra: 'E', texto: 'Errado' }] : q.opcoes.map((t, i) => ({ letra: LETRAS[i], texto: t }))
    const feitas = respostas.filter(Boolean).length
    largura(raiz, false)
    const mapa = questoes.map((_, i) => `<button type="button" class="mapa-n ${respostas[i] ? 'feita' : ''} ${marcadas[i] ? 'marcada' : ''} ${i === pos ? 'atual' : ''}" data-i="${i}" aria-label="Ir para a questão ${i + 1}${respostas[i] ? ', respondida' : ''}${marcadas[i] ? ', marcada para rever' : ''}">${i + 1}</button>`).join('')
    raiz.innerHTML = `
      <div class="cronometro" id="cron" role="timer"><span class="cron-rotulo">${limiteMs ? 'Tempo de referência restante' : 'Tempo decorrido'}</span><strong id="cron-tempo">--:--</strong></div>
      <div class="sim-prog">
        <p class="sim-q"><strong>Questão ${pos + 1}</strong> de ${questoes.length}</p>
        <p class="mini">${feitas} respondida(s)${marcadas.some(Boolean) ? ` · ${marcadas.filter(Boolean).length} marcada(s) para rever` : ''}</p>
      </div>
      <div class="barra"><span style="--p:${pct(pos + 1, questoes.length) / 100}"></span></div>
      <details class="mapa" ${mapaAberto ? 'open' : ''}><summary>Mapa das questões</summary>
        <div class="mapa-grade">${mapa}</div>
        <p class="mini">Azul: respondida · amarelo: marcada para rever · contorno: a atual.</p>
      </details>
      <article class="questao">
        <p class="questao-topo"><span class="chip chip-suave">${ce ? 'Certo ou errado' : 'Múltipla escolha'}</span></p>
        ${q.fonte?.origem === 'prova' ? `<p class="fonte fonte-prova"><span class="fonte-selo">Questão de prova</span> ${esc(q.fonte.texto)}</p>` : '<p class="fonte"><span class="fonte-selo">Inédita</span> Prova X</p>'}
        <p class="enunciado">${esc(q.enunciado)}</p>
        <div class="opcoes ${ce ? 'opcoes-ce' : ''}">
          ${opcoes.map((o) => `<button type="button" class="opcao ${respostas[pos] === o.letra ? 'marcada' : ''}" data-letra="${o.letra}">${ce ? '' : `<b>${o.letra}</b>`}<span>${esc(o.texto)}</span></button>`).join('')}
        </div>
        <p class="acoes-q">
          <button type="button" class="link-branco" id="branco">${respostas[pos] ? 'Limpar resposta (deixar em branco)' : 'Deixar em branco'}</button>
          <button type="button" class="link-branco" id="marcar" aria-pressed="${marcadas[pos]}">${marcadas[pos] ? '⚑ Desmarcar' : '⚐ Marcar para rever'}</button>
        </p>
      </article>
      <nav class="navegar">
        <button class="botao botao-sec" id="ant" type="button" ${pos === 0 ? 'disabled' : ''}>‹ Anterior</button>
        ${pos === questoes.length - 1 ? '<button class="botao" id="fim" type="button">Finalizar</button>' : '<button class="botao" id="prox" type="button">Próxima ›</button>'}
      </nav>
      <p class="navegar"><button class="link-branco" id="fim2" type="button">Finalizar simulado agora</button></p>`
    raiz.querySelectorAll('.opcao').forEach((b) => b.addEventListener('click', () => { respostas[pos] = b.dataset.letra; salvar(); desenhar() }))
    raiz.querySelector('#branco').addEventListener('click', () => { respostas[pos] = null; salvar(); desenhar() })
    raiz.querySelector('#marcar').addEventListener('click', () => { marcadas[pos] = !marcadas[pos]; salvar(); desenhar() })
    raiz.querySelector('details.mapa').addEventListener('toggle', (ev) => { mapaAberto = ev.target.open })
    raiz.querySelectorAll('.mapa-n').forEach((b) => b.addEventListener('click', () => { pos = Number(b.dataset.i); salvar(); desenhar(); window.scrollTo({ top: 0 }) }))
    raiz.querySelector('#ant').addEventListener('click', () => { pos -= 1; salvar(); desenhar(); window.scrollTo({ top: 0 }) })
    raiz.querySelector('#prox')?.addEventListener('click', () => { pos += 1; salvar(); desenhar(); window.scrollTo({ top: 0 }) })
    const tentarFinalizar = () => {
      const faltam = respostas.filter((r) => !r).length
      if (faltam && !confirm(`${faltam} questão(ões) em branco. Finalizar mesmo assim?`)) return
      finalizar(false)
    }
    raiz.querySelector('#fim')?.addEventListener('click', tentarFinalizar)
    raiz.querySelector('#fim2').addEventListener('click', tentarFinalizar)
    atualizarRelogio()
  }
  salvar()
  desenhar()
  relogioId = setInterval(atualizarRelogio, 1000)
}

function resultado(raiz, questoes, respostas, tempo, limiteMs, esgotado) {
  let ceCertos = 0, ceErrados = 0, ceBranco = 0, ceTotal = 0
  let meCertos = 0, meErrados = 0, meBranco = 0, meTotal = 0
  const erros = []
  questoes.forEach((q, i) => {
    const r = respostas[i]
    const ok = r === q.gabarito
    if (r) registrarResposta(q.id, ok, r) // o que foi respondido entra no progresso; os erros vão para a revisão
    if (q.tipo === 'ce') {
      ceTotal += 1
      if (!r) ceBranco += 1
      else if (ok) ceCertos += 1
      else ceErrados += 1
    } else {
      meTotal += 1
      if (!r) meBranco += 1
      else if (ok) meCertos += 1
      else meErrados += 1
    }
    if (r && !ok) erros.push({ q, r })
  })
  const liquidoCE = ceCertos - ceErrados // regra da Cebraspe: cada errado anula um certo
  const pontos = liquidoCE + meCertos
  const maximo = ceTotal + meTotal
  const acertosBrutos = ceCertos + meCertos
  const respondidas = questoes.length - ceBranco - meBranco
  medir('simulado_concluido', { valor: pct(acertosBrutos, maximo) })
  registrarSimulado({ quando: Date.now(), total: questoes.length, pontos, maximo, acerto: pct(acertosBrutos, maximo), tempoMs: tempo, limiteMs: limiteMs || 0 })

  // pontos fracos por bloco
  const porBloco = {}
  questoes.forEach((q, i) => {
    const r = respostas[i]
    const x = (porBloco[q.blocoId] ||= { titulo: q.blocoTitulo, aula: q.aulaNumero, feitas: 0, erros: 0 })
    if (r) { x.feitas += 1; if (r !== q.gabarito) x.erros += 1 }
  })
  const fracos = Object.values(porBloco).filter((b) => b.erros > 0).sort((a, b) => b.erros - a.erros).slice(0, 3)

  const ritmo = respondidas >= 3 ? Math.round(tempo / 1000 / respondidas) : 0 // com menos de 3 respondidas a média engana
  const textoTempo = limiteMs
    ? esgotado
      ? `O tempo de referência acabou (${formatarTempo(limiteMs)}) e o simulado foi encerrado.`
      : tempo <= limiteMs
        ? `Você usou ${formatarTempo(tempo)} de uma referência de ${formatarTempo(limiteMs)} (proporcional à prova): sobraram ${formatarTempo(limiteMs - tempo)}.`
        : `Você levou ${formatarTempo(tempo)}, ${formatarTempo(tempo - limiteMs)} a mais que a referência de ${formatarTempo(limiteMs)} (proporcional à prova).`
    : `Você levou ${formatarTempo(tempo)}.`

  largura(raiz, false)
  raiz.innerHTML = `
    <a class="voltar" href="#/">‹ Início</a>
    <header class="tela-cab"><h2>Resultado do simulado</h2></header>
    ${esgotado ? '<div class="card erro-tela"><p><strong>Tempo esgotado.</strong> Você pediu para encerrar sozinho ao fim do tempo de referência; o que estava marcado foi corrigido.</p></div>' : ''}
    <section class="res-hero" aria-label="Sua nota">
      <p class="res-nota"><strong>${pontos}</strong><span>/${maximo}</span></p>
      <p class="res-leg">pontos (regra Cebraspe)</p>
      <dl class="res-stats">
        <div><dt>de acerto bruto</dt><dd>${pct(acertosBrutos, maximo)}%</dd></div>
        <div><dt>de tempo</dt><dd>${formatarTempo(tempo)}</dd></div>
        ${ritmo ? `<div><dt>por questão</dt><dd>${ritmo} s</dd></div>` : ''}
      </dl>
    </section>
    <div class="card"><h3>Tempo</h3><p>${textoTempo}${ritmo ? ` Ritmo médio: <strong>${ritmo} s por questão respondida</strong>.` : ''}</p></div>
    ${ceTotal ? `<div class="card"><h3>Itens de certo ou errado</h3><div class="res-trio"><span class="rt-certo"><b>${ceCertos}</b>certos</span><span class="rt-errado"><b>${ceErrados}</b>errados</span><span><b>${ceBranco}</b>em branco</span></div><p>Cada errado anula um certo: <strong>${ceCertos} − ${ceErrados} = ${liquidoCE}</strong>${liquidoCE < 0 ? ' (nota líquida negativa: chutar custa caro)' : ''}.</p></div>` : ''}
    ${meTotal ? `<div class="card"><h3>Múltipla escolha</h3><p>${meCertos} certas, ${meErrados} erradas, ${meBranco} em branco (cada certa vale 1 ponto, sem desconto).</p></div>` : ''}
    ${fracos.length ? `<h3 class="secao">Onde reforçar</h3><div class="card">${fracos.map((f) => `<p>Aula ${f.aula}, <strong>${esc(f.titulo)}</strong> <span class="mini">(${f.erros} de ${f.feitas} erradas)</span></p>`).join('')}</div>` : ''}
    ${erros.length ? `<h3 class="secao">O que você errou</h3>${erros.map(({ q, r }) => `
      <article class="questao">
        ${q.fonte?.origem === 'prova' ? `<p class="fonte fonte-prova"><span class="fonte-selo">Questão de prova</span> ${esc(q.fonte.texto)}</p>` : ''}
        <p class="enunciado">${realcarAlertas(q.enunciado).html}</p>
        <p>Sua resposta: <strong>${esc(q.tipo === 'ce' ? (r === 'C' ? 'Certo' : 'Errado') : 'Alternativa ' + r)}</strong> · Gabarito: <strong>${esc(q.tipo === 'ce' ? (q.gabarito === 'C' ? 'Certo' : 'Errado') : 'Alternativa ' + q.gabarito)}</strong></p>
        <div class="resposta erro"><p>${esc(q.comentario)}</p><p class="dispositivo"><span>Dispositivo legal</span> ${esc(q.dispositivo)}</p>${htmlDeApoio(q, q._bloco)}${realcarAlertas(q.enunciado).quantos ? NOTA_ALERTA : ''}</div>
      </article>`).join('')}<p class="mini">Os erros foram para a aba Revisão.</p>` : '<div class="card vazio"><p><strong>Sem erros neste simulado.</strong></p></div>'}
    <div class="navegar"><a class="botao botao-sec" href="#/simulado">Novo simulado</a><a class="botao" href="#/revisao">Revisar erros</a></div>
    ${botaoCompartilhar()}`
  ligarCompartilhar(raiz, () => ({
    rotulo: 'Simulado',
    nota: `${Math.max(0, pontos)}/${maximo}`,
    sub: 'pontos (regra Cebraspe)',
    linhas: [`${pct(acertosBrutos, maximo)}% de acerto bruto`, `Tempo: ${formatarTempo(tempo)}`],
    texto: `Fiz um simulado de ${questoes.length} questões no Prova X e fiz ${Math.max(0, pontos)} de ${maximo} pontos.`,
  }))
  window.scrollTo({ top: 0 })
}
