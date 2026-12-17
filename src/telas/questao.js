import { esc, quando } from '../nucleo/ui.js'
import { registrarResposta, estadoCaderno, definirFavorita, salvarNota, MAX_NOTA } from '../nucleo/armazenamento.js'
import { realcarAlertas, htmlDeApoio, NOTA_ALERTA } from '../nucleo/apoio-questao.js'
import { medir } from '../nucleo/medir.js'
import { enviarErro, MAX_MENSAGEM, MAX_CONTATO } from '../nucleo/reportar.js'
import { SUPORTE_EMAIL } from '../nucleo/config.js'

const LETRAS = 'ABCDE'

/**
 * Desenha uma questão dentro de `alvo`. Depois de responder, mostra o gabarito comentado.
 * `aoResponder(acertou)` é chamado uma vez por tentativa.
 * `anterior` (o registro salvo da questão) faz ela aparecer já respondida, com o botão "Responder de novo".
 */
export function desenharQuestao(alvo, q, ajustes = {}) {
  const { numero, total, aoResponder, rotuloOrigem = '', bloco = q._bloco, anterior = null } = ajustes
  const ce = q.tipo === 'ce'
  const opcoes = ce
    ? [
        { letra: 'C', texto: 'Certo' },
        { letra: 'E', texto: 'Errado' },
      ]
    : q.opcoes.map((t, i) => ({ letra: LETRAS[i], texto: t }))

  alvo.innerHTML = `
    <article class="questao" data-id="${esc(q.id)}">
      <p class="questao-topo">${numero ? `<span class="chip">Questão ${numero}${total ? ` de ${total}` : ''}</span>` : ''}<span class="chip chip-suave">${ce ? 'Certo ou errado' : 'Múltipla escolha'}</span>${rotuloOrigem ? `<span class="chip chip-suave">${esc(rotuloOrigem)}</span>` : ''}</p>
      ${q.fonte ? `<p class="fonte fonte-${esc(q.fonte.origem)}"><span class="fonte-selo">${q.fonte.origem === 'prova' ? 'Questão de prova' : 'Inédita'}</span> ${esc(q.fonte.origem === 'inedita' ? 'Escrita para o Prova X' : q.fonte.texto)}${q.fonte.conferido ? ' <span class="conferido" title="Gabarito conferido com o texto atual da lei">✔ gabarito conferido com a lei atual</span>' : ''}</p>` : ''}
      <p class="enunciado">${esc(q.enunciado)}</p>
      <div class="opcoes ${ce ? 'opcoes-ce' : ''}" role="group" aria-label="Alternativas">
        ${opcoes.map((o) => `<button type="button" class="opcao" data-letra="${o.letra}">${ce ? '' : `<b>${o.letra}</b>`}<span>${esc(o.texto)}</span></button>`).join('')}
      </div>
      <div class="resposta" hidden></div>
      ${barraCaderno(q.id)}
    </article>`
  ligarCaderno(alvo, q.id)

  const botoes = [...alvo.querySelectorAll('.opcao')]
  const caixa = alvo.querySelector('.resposta')
  let respondida = false

  // trava as alternativas e mostra o gabarito comentado (`escolha` pode faltar em respostas guardadas antes)
  const mostrarGabarito = (escolha, acertou, rodape) => {
    botoes.forEach((x) => {
      x.disabled = true
      if (x.dataset.letra === q.gabarito) x.classList.add('certa')
      else if (x.dataset.letra === escolha) x.classList.add('errada')
    })
    // marca no enunciado os números e as palavras absolutas (onde a banca costuma esconder a pegadinha)
    const destaque = realcarAlertas(q.enunciado)
    if (destaque.quantos) alvo.querySelector('.enunciado').innerHTML = destaque.html
    const gabTexto = ce ? (q.gabarito === 'C' ? 'Certo' : 'Errado') : `Alternativa ${q.gabarito}`
    caixa.hidden = false
    caixa.className = `resposta ${acertou ? 'acerto' : 'erro'}`
    caixa.innerHTML = `
      <p class="resposta-titulo">${acertou ? 'Você acertou' : 'Você errou'}. Gabarito: <strong>${gabTexto}</strong></p>
      <p>${esc(q.comentario)}</p>
      <p class="dispositivo"><span>Dispositivo legal</span> ${esc(q.dispositivo)}</p>
      ${htmlDeApoio(q, bloco)}
      ${destaque.quantos ? NOTA_ALERTA : ''}
      ${rodape}
      ${blocoErro(q.id)}`
    ligarErro(caixa, q.id)
  }

  botoes.forEach((b) =>
    b.addEventListener('click', () => {
      if (respondida) return
      respondida = true
      const escolha = b.dataset.letra
      const acertou = escolha === q.gabarito
      const reg = registrarResposta(q.id, acertou, escolha)
      medir('resposta')
      mostrarGabarito(escolha, acertou, avisoRevisao(reg, acertou))
      caixa.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
      aoResponder?.(acertou)
    }),
  )

  if (anterior) {
    respondida = true
    // respostas antigas não guardaram a alternativa: dá para deduzir quando acertou ou quando é certo/errado
    const escolha = anterior.escolha || (anterior.ok ? q.gabarito : ce ? (q.gabarito === 'C' ? 'E' : 'C') : null)
    mostrarGabarito(escolha, escolha === q.gabarito, '<button type="button" class="botao botao-sec q-refazer">Responder de novo</button>')
    caixa.querySelector('.q-refazer').addEventListener('click', () => {
      desenharQuestao(alvo, q, { ...ajustes, anterior: null })
      alvo.querySelector('.opcao')?.focus({ preventScroll: true })
    })
  }
}

/** Diz ao aluno o que acontece com a questão na revisão espaçada. */
function avisoRevisao(reg, acertou) {
  if (reg.dominada) return '<p class="mini revisao-aviso">Questão dominada: ela não volta mais para a revisão.</p>'
  if (!reg.emRevisao) return ''
  if (!acertou) {
    return reg.vence > Date.now()
      ? `<p class="mini revisao-aviso">Errou de novo: ela volta para a revisão ${quando(reg.vence)}.</p>`
      : '<p class="mini revisao-aviso">Ela foi para a aba Revisão.</p>'
  }
  return `<p class="mini revisao-aviso">Na revisão espaçada: esta questão volta ${quando(reg.vence)}.</p>`
}

// ---------- "Achou um erro nesta questão?" ----------
export function blocoErro(id, rotulo = 'Achou um erro nesta questão?') {
  return `<div class="q-erro">
    <button type="button" class="q-erro-abrir" aria-expanded="false">${esc(rotulo)}</button>
    <form class="q-erro-form" hidden novalidate>
      <label for="erro-${esc(id)}">O que está errado?</label>
      <textarea id="erro-${esc(id)}" rows="3" maxlength="${MAX_MENSAGEM}" required placeholder="Conte o que está errado e, se puder, o que diz o texto da lei"></textarea>
      <label for="erro-contato-${esc(id)}">Seu e-mail (opcional, só se quiser resposta)</label>
      <input id="erro-contato-${esc(id)}" type="email" maxlength="${MAX_CONTATO}" autocomplete="email" inputmode="email">
      <div class="q-erro-acoes">
        <button type="submit" class="botao">Enviar aviso</button>
        <button type="button" class="botao botao-sec q-erro-cancelar">Cancelar</button>
      </div>
      <p class="mini q-erro-estado" role="status" aria-live="polite"></p>
    </form>
  </div>`
}

export function ligarErro(caixa, id, agradecimento = 'Obrigado! Vamos conferir esta questão com o texto da lei.') {
  const abrir = caixa.querySelector('.q-erro-abrir')
  const form = caixa.querySelector('.q-erro-form')
  if (!abrir || !form) return
  const campo = form.querySelector('textarea')
  const contato = form.querySelector('input')
  const estado = form.querySelector('.q-erro-estado')
  const alternar = (mostrar) => {
    form.hidden = !mostrar
    abrir.setAttribute('aria-expanded', String(mostrar))
    if (mostrar) campo.focus()
  }
  abrir.addEventListener('click', () => alternar(form.hidden))
  form.querySelector('.q-erro-cancelar').addEventListener('click', () => alternar(false))
  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    if (campo.value.trim().length < 5) {
      estado.textContent = 'Conte em poucas palavras o que está errado.'
      campo.focus()
      return
    }
    const botao = form.querySelector('[type="submit"]')
    botao.disabled = true
    estado.textContent = 'Enviando…'
    const ok = await enviarErro({ questaoId: id, mensagem: campo.value, contato: contato.value })
    if (ok) {
      form.innerHTML = `<p class="mini q-erro-estado" role="status">${esc(agradecimento)}</p>`
      abrir.hidden = true
    } else {
      botao.disabled = false
      estado.textContent = SUPORTE_EMAIL
        ? `Não deu para enviar agora. Tente de novo com internet ou escreva para ${SUPORTE_EMAIL}, citando o código ${id}.`
        : 'Não deu para enviar agora. Tente de novo com internet.'
    }
  })
}

// ---------- Caderno: guardar a questão e anotar ----------
const ICONE_GUARDAR = '<svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1z"/></svg>'
const ICONE_ANOTAR = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>'

function barraCaderno(id) {
  const e = estadoCaderno(id)
  return `<div class="q-caderno">
    <button type="button" class="q-guardar" aria-pressed="${e.fav}">${ICONE_GUARDAR}<span>${e.fav ? 'Guardada' : 'Guardar'}</span></button>
    <button type="button" class="q-anotar" aria-expanded="${Boolean(e.nota)}">${ICONE_ANOTAR}<span>${e.nota ? 'Minha anotação' : 'Anotar'}</span></button>
    <div class="q-nota" ${e.nota ? '' : 'hidden'}>
      <label class="so-leitor" for="nota-${esc(id)}">Sua anotação sobre esta questão</label>
      <textarea id="nota-${esc(id)}" rows="3" maxlength="${MAX_NOTA}" placeholder="Escreva o que quer lembrar desta questão">${esc(e.nota)}</textarea>
      <p class="mini q-nota-estado" role="status" aria-live="polite"></p>
    </div>
  </div>`
}

function ligarCaderno(alvo, id) {
  const guardar = alvo.querySelector('.q-guardar')
  const anotar = alvo.querySelector('.q-anotar')
  const caixa = alvo.querySelector('.q-nota')
  const campo = alvo.querySelector('.q-nota textarea')
  const estado = alvo.querySelector('.q-nota-estado')
  if (!guardar) return
  guardar.addEventListener('click', () => {
    const fav = guardar.getAttribute('aria-pressed') !== 'true'
    definirFavorita(id, fav)
    if (fav) medir('caderno_guardou')
    guardar.setAttribute('aria-pressed', String(fav))
    guardar.querySelector('span').textContent = fav ? 'Guardada' : 'Guardar'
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
    if (campo.value !== estadoCaderno(id).nota) {
      salvarNota(id, campo.value)
      if (campo.value.trim()) medir('caderno_anotou')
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
}
