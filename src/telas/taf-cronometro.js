// Cronômetros do TAF: corrida de 12 minutos, abdominal de 1 minuto e shuttle run.
// O relógio usa a hora do aparelho (Date.now), por isso não atrasa mesmo se a tela travar um instante.
import { lerTaf, salvarTaf, registrarTaf } from '../nucleo/armazenamento.js'
import { esc } from '../nucleo/ui.js'
import { pontos, alvoValor, fmtTempo, ritmoPorVolta, folgaNaVolta } from '../nucleo/taf.js'

const fmtPts = (p) => (p === null ? '—' : String(p).replace('.', ',').replace(/^(\d)$/, '$1,0'))
const aprovaTeste = (p) => (p >= 2 ? '' : ' Abaixo do mínimo de 2,0 pontos: nesse número você seria reprovado neste teste.')
const mmss = (s) => `${Math.floor(s / 60)}'${String(Math.round(s % 60)).padStart(2, '0')}"`

// ---- som, vibração e tela ligada
let audio = null
function bip(freq = 880, ms = 150) {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)()
    if (audio.state === 'suspended') audio.resume()
    const o = audio.createOscillator()
    const g = audio.createGain()
    o.frequency.value = freq
    g.gain.value = 0.25
    o.connect(g)
    g.connect(audio.destination)
    o.start()
    o.stop(audio.currentTime + ms / 1000)
  } catch {
    /* sem som: segue só com a tela */
  }
  try {
    navigator.vibrate?.(ms)
  } catch {
    /* sem vibração */
  }
}
let trava = null
async function ligarTela() {
  try {
    trava = await navigator.wakeLock?.request('screen')
  } catch {
    /* o aparelho pode negar: o aluno só precisa evitar que a tela apague */
  }
}
const soltarTela = () => {
  try {
    trava?.release()
  } catch {
    /* já solta */
  }
  trava = null
}

export async function telaCronometro(raiz) {
  const cfg = lerTaf()
  let sexo = cfg?.sexo || 'M'
  let modo = 'corrida'
  let relogio = null

  raiz.innerHTML = `
    <a class="voltar" href="#/taf">‹ Treino do TAF</a>
    <header class="tela-cab"><h2>Cronômetros do TAF</h2><p class="suave">Deixe o celular num lugar firme (ou com um ajudante), com o som ligado. A tela fica acesa durante o teste.</p></header>
    ${cfg ? '' : `<div class="card"><label class="campo">Tabela de pontos
      <span class="seg"><label><input type="radio" name="sexo-c" value="M" checked/><span>Masculino</span></label><label><input type="radio" name="sexo-c" value="F"/><span>Feminino</span></label></span></label>
      <p class="mini">Você ainda não montou o treino, mas seus resultados ficam guardados na sua evolução. <a href="#/taf">Montar meu treino</a></p></div>`}
    <div class="seg" role="radiogroup" aria-label="Qual teste">
      <label><input type="radio" name="modo" value="corrida" checked/><span>Corrida</span></label>
      <label><input type="radio" name="modo" value="abdominal"/><span>Abdominal</span></label>
      <label><input type="radio" name="modo" value="shuttle"/><span>Shuttle</span></label>
    </div>
    <div id="painel" class="card cron-painel" aria-live="off"></div>`
  const painel = raiz.querySelector('#painel')
  const vivo = () => painel.isConnected

  const parar = () => {
    if (relogio) clearInterval(relogio)
    relogio = null
    painel.classList.remove('rodando')
    soltarTela()
  }
  window.addEventListener('hashchange', parar, { once: true })

  /** Contagem de 5 segundos e depois chama `comecar`. */
  const preparar = (rotulo, comecar) => {
    let n = 5
    painel.classList.add('rodando')
    painel.innerHTML = `<p class="cron-rotulo">${esc(rotulo)}</p><p class="cron-tempo" id="cron">${n}</p><p class="mini">Fique na posição inicial.</p><button class="botao botao-sec botao-largo" id="cancelar" type="button">Cancelar</button>`
    bip(660, 120)
    painel.querySelector('#cancelar').addEventListener('click', () => {
      parar()
      desenhar()
    })
    relogio = setInterval(() => {
      if (!vivo()) return parar()
      n -= 1
      if (n > 0) {
        painel.querySelector('#cron').textContent = String(n)
        bip(660, 120)
      } else {
        clearInterval(relogio)
        relogio = null
        bip(1200, 400)
        comecar()
      }
    }, 1000)
  }

  const salvar = (teste, valor, aviso) => {
    registrarTaf(teste, valor, sexo)
    const atual = lerTaf()
    if (atual) {
      salvarTaf({ ...atual, nivel: { ...(atual.nivel || {}), [teste]: valor } })
      aviso.innerHTML = 'Salvo! O plano já usa esse número e ele entrou na sua <a href="#/taf">evolução</a>.'
    } else {
      aviso.innerHTML = 'Salvo na sua evolução. Quando <a href="#/taf">montar o treino</a>, esse número já aparece lá.'
    }
  }

  // ---------------- corrida de 12 minutos ----------------
  function corrida() {
    const meta = 3.5
    painel.innerHTML = `
      <h3>Corrida de 12 minutos</h3>
      <label class="campo">Meta de pontos
        <select class="busca" id="meta">${[2, 2.5, 3, 3.5, 4, 4.5, 5].map((p) => `<option value="${p}" ${p === meta ? 'selected' : ''}>${fmtPts(p)} pontos (${alvoValor(sexo, 'corrida', p)} m)</option>`).join('')}</select></label>
      <label class="campo">Tamanho da volta na sua pista (metros)
        <input class="busca" id="volta" type="number" inputmode="numeric" min="100" max="1000" step="50" value="400"/></label>
      <p class="mini" id="ritmo"></p>
      <button class="botao botao-largo cron-grande" id="ir" type="button">Começar</button>
      <p class="mini">Durante a corrida, toque em "Passei uma volta" cada vez que completar uma volta. O app avisa se você está adiantado ou atrasado em relação à meta.</p>`
    const metaEl = painel.querySelector('#meta')
    const voltaEl = painel.querySelector('#volta')
    const ritmoEl = painel.querySelector('#ritmo')
    const ler = () => ({ pts: Number(metaEl.value), volta: Math.min(1000, Math.max(100, Number(voltaEl.value) || 400)) })
    const mostrarRitmo = () => {
      const { pts, volta } = ler()
      ritmoEl.textContent = `Para ${fmtPts(pts)} pontos: ${alvoValor(sexo, 'corrida', pts)} m, ou seja, uma volta de ${volta} m a cada ${mmss(ritmoPorVolta(alvoValor(sexo, 'corrida', pts), volta))}.`
    }
    mostrarRitmo()
    metaEl.addEventListener('change', mostrarRitmo)
    voltaEl.addEventListener('input', mostrarRitmo)
    painel.querySelector('#ir').addEventListener('click', () => {
      const { pts, volta } = ler()
      const alvo = alvoValor(sexo, 'corrida', pts)
      bip(0.1, 1) // acorda o som no gesto do toque
      ligarTela()
      preparar('Prepare-se', () => correr(alvo, volta))
    })
  }

  function correr(alvo, volta) {
    const TOTAL = 720000
    const voltas = []
    const t0 = Date.now()
    let avisados = new Set()
    painel.innerHTML = `
      <p class="cron-rotulo">Tempo que falta</p>
      <p class="cron-tempo" id="cron">12:00</p>
      <p class="cron-info" id="info">Voltas: 0 · ${alvo} m é a meta</p>
      <p class="cron-folga" id="folga">&nbsp;</p>
      <button class="botao botao-largo cron-grande" id="volta" type="button">Passei uma volta</button>
      <button class="botao botao-sec botao-largo" id="desfaz" type="button">Desfazer última volta</button>`
    const cron = painel.querySelector('#cron')
    const info = painel.querySelector('#info')
    const folga = painel.querySelector('#folga')
    painel.querySelector('#volta').addEventListener('click', () => {
      const t = Date.now() - t0
      if (t >= TOTAL) return
      voltas.push(t)
      const k = voltas.length
      const f = folgaNaVolta(k, t, alvo, volta)
      bip(988, 80)
      folga.className = `cron-folga ${f > 3 ? 'atras' : f < -3 ? 'adiante' : 'ritmo'}`
      folga.textContent = Math.abs(f) <= 3 ? 'No ritmo da meta' : f < 0 ? `Adiantado ${Math.round(-f)} s` : `Atrasado ${Math.round(f)} s`
      info.textContent = `Voltas: ${k} (${k * volta} m) · ${alvo} m é a meta`
    })
    painel.querySelector('#desfaz').addEventListener('click', () => {
      voltas.pop()
      info.textContent = `Voltas: ${voltas.length} (${voltas.length * volta} m) · ${alvo} m é a meta`
      folga.textContent = ' '
    })
    relogio = setInterval(() => {
      if (!vivo()) return parar()
      const falta = TOTAL - (Date.now() - t0)
      if (falta <= 0) {
        parar()
        bip(1200, 800)
        return fimCorrida(voltas.length, volta)
      }
      cron.textContent = fmtTempo(Math.ceil(falta / 1000) * 1000)
      const resta = Math.ceil(falta / 1000)
      if ([360, 180, 60, 30, 10, 5, 4, 3, 2, 1].includes(resta) && !avisados.has(resta)) {
        avisados.add(resta)
        bip(resta <= 5 ? 760 : 880, resta <= 5 ? 100 : 250)
      }
    }, 200)
  }

  function fimCorrida(nVoltas, volta) {
    painel.innerHTML = `
      <h3>Tempo!</h3>
      <p>Você completou <strong>${nVoltas}</strong> ${nVoltas === 1 ? 'volta' : 'voltas'} de ${volta} m. Pare de correr e ande devagar.</p>
      <label class="campo">Quantos metros você correu na volta que não terminou? <span class="mini">(0 se não passou da última volta)</span>
        <input class="busca" id="extra" type="number" inputmode="numeric" min="0" max="${volta}" value="0"/></label>
      <p id="resultado" class="cron-resultado"></p>
      <button class="botao botao-largo" id="salvar" type="button">Salvar no meu nível</button>
      <p class="mini" id="aviso" role="status"></p>
      <button class="botao botao-sec botao-largo" id="de-novo" type="button">Fazer de novo</button>`
    const extra = painel.querySelector('#extra')
    const res = painel.querySelector('#resultado')
    const dist = () => nVoltas * volta + Math.min(volta, Math.max(0, Number(extra.value) || 0))
    const mostrar = () => {
      const p = pontos(sexo, 'corrida', dist())
      res.innerHTML = `Distância: <strong>${dist()} m</strong> · <strong>${fmtPts(p)}</strong> pontos.${aprovaTeste(p)}`
    }
    mostrar()
    extra.addEventListener('input', mostrar)
    painel.querySelector('#salvar').addEventListener('click', () => salvar('corrida', dist(), painel.querySelector('#aviso')))
    painel.querySelector('#de-novo').addEventListener('click', desenhar)
  }

  // ---------------- abdominal de 1 minuto ----------------
  function abdominal() {
    painel.innerHTML = `
      <h3>Abdominal de 1 minuto</h3>
      <p class="mini">O app só marca o minuto. Faça o máximo de repetições completas (cotovelos tocam os joelhos e as escápulas voltam ao chão, com as mãos nos ombros opostos). Quando o minuto acabar, o relógio para e você digita quantas fez.</p>
      <button class="botao botao-largo cron-grande" id="ir" type="button">Começar</button>`
    painel.querySelector('#ir').addEventListener('click', () => {
      bip(0.1, 1)
      ligarTela()
      preparar('Prepare-se', contarAbdominal)
    })
  }

  function contarAbdominal() {
    const TOTAL = 60000
    const t0 = Date.now()
    const avisados = new Set()
    painel.innerHTML = `
      <p class="cron-rotulo">Tempo que falta</p>
      <p class="cron-tempo" id="cron">01:00</p>
      <button class="botao botao-sec botao-largo" id="cancelar" type="button">Cancelar</button>`
    painel.querySelector('#cancelar').addEventListener('click', desenhar)
    relogio = setInterval(() => {
      if (!vivo()) return parar()
      const falta = TOTAL - (Date.now() - t0)
      if (falta <= 0) {
        parar()
        bip(1200, 800)
        return fimAbdominal()
      }
      const resta = Math.ceil(falta / 1000)
      painel.querySelector('#cron').textContent = fmtTempo(resta * 1000)
      if ([30, 10, 5, 4, 3, 2, 1].includes(resta) && !avisados.has(resta)) {
        avisados.add(resta)
        bip(resta <= 5 ? 760 : 880, resta <= 5 ? 100 : 250)
      }
    }, 200)
  }

  function fimAbdominal() {
    painel.innerHTML = `
      <h3>Tempo! Pare.</h3>
      <label class="campo">Quantas repetições completas você fez?
        <input class="busca" id="reps" type="number" inputmode="numeric" min="0" max="200" step="1" placeholder="ex.: 45"/></label>
      <p class="cron-resultado" id="resultado" aria-live="polite"></p>
      <button class="botao botao-largo" id="salvar" type="button" disabled>Salvar no meu nível</button>
      <p class="mini" id="aviso" role="status"></p>
      <button class="botao botao-sec botao-largo" id="de-novo" type="button">Fazer de novo</button>`
    const campo = painel.querySelector('#reps')
    const res = painel.querySelector('#resultado')
    const salvarBt = painel.querySelector('#salvar')
    const valor = () => (campo.value.trim() === '' ? null : Math.max(0, Math.round(Number(campo.value))))
    campo.addEventListener('input', () => {
      const v = valor()
      salvarBt.disabled = v === null || !Number.isFinite(v)
      if (v === null || !Number.isFinite(v)) {
        res.textContent = ''
        return
      }
      const p = pontos(sexo, 'abdominal', v)
      res.innerHTML = `<strong>${v}</strong> repetições · <strong>${fmtPts(p)}</strong> pontos.${aprovaTeste(p)}`
    })
    salvarBt.addEventListener('click', () => salvar('abdominal', valor(), painel.querySelector('#aviso')))
    painel.querySelector('#de-novo').addEventListener('click', desenhar)
    campo.focus()
  }

  // ---------------- shuttle run ----------------
  const tentativas = []
  function shuttle() {
    const melhor = tentativas.length ? Math.min(...tentativas) : null
    painel.innerHTML = `
      <h3>Shuttle run (ir e vir)</h3>
      <p class="mini">São 9,14 m entre as linhas. Corra, pegue um bloco, volte e deposite (não vale jogar), repita com o segundo. O cronômetro para quando o segundo bloco é colocado. O edital dá uma segunda tentativa, com pelo menos 5 minutos de descanso.</p>
      <button class="botao botao-largo cron-grande" id="ir" type="button">Começar</button>
      ${
        tentativas.length
          ? `<h4>Suas tentativas</h4><ul>${tentativas.map((t, i) => `<li>${i + 1}ª: ${String(t.toFixed(2)).replace('.', ',')} s · ${fmtPts(pontos(sexo, 'shuttle', t))} pontos${t === melhor ? ' (melhor)' : ''}</li>`).join('')}</ul>
      <button class="botao botao-largo" id="salvar" type="button">Salvar a melhor no meu nível</button><p class="mini" id="aviso" role="status"></p>`
          : ''
      }`
    painel.querySelector('#ir').addEventListener('click', () => {
      bip(0.1, 1)
      ligarTela()
      preparar('Prepare-se', correrShuttle)
    })
    painel.querySelector('#salvar')?.addEventListener('click', () => salvar('shuttle', melhor, painel.querySelector('#aviso')))
  }

  function correrShuttle() {
    const t0 = Date.now()
    painel.innerHTML = `
      <p class="cron-rotulo">Vai!</p>
      <p class="cron-tempo" id="cron">00:00,0</p>
      <button class="botao botao-largo cron-grande cron-parar" id="parar" type="button">Parar (segundo bloco no chão)</button>`
    const cron = painel.querySelector('#cron')
    relogio = setInterval(() => {
      if (!vivo()) return parar()
      cron.textContent = fmtTempo(Date.now() - t0, true)
    }, 50)
    painel.querySelector('#parar').addEventListener('click', () => {
      const s = Math.round(((Date.now() - t0) / 1000) * 100) / 100
      parar()
      bip(1200, 200)
      tentativas.push(s)
      shuttle()
    })
  }

  function desenhar() {
    parar()
    if (modo === 'corrida') corrida()
    else if (modo === 'abdominal') abdominal()
    else shuttle()
  }

  raiz.querySelectorAll('[name=modo]').forEach((r) =>
    r.addEventListener('change', () => {
      modo = r.value
      desenhar()
    }),
  )
  raiz.querySelectorAll('[name=sexo-c]').forEach((r) =>
    r.addEventListener('change', () => {
      sexo = r.value
      desenhar()
    }),
  )
  desenhar()
}
