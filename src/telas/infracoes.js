// Tabela de infrações do CTB: uma linha por artigo (e inciso), lida do texto oficial das aulas (scripts/gerar-infracoes.mjs).
// Tem busca, filtro por gravidade e por medida, e dois treinos: "qual é a gravidade?" e "qual é a medida?". Os pontos vêm da natureza (art. 259).
import { carregarInfracoes } from '../nucleo/conteudo.js'
import { esc, largura } from '../nucleo/ui.js'
import { COBRANCA } from '../nucleo/config.js'
import { temAcesso } from '../nucleo/acesso.js'
import { botaoCompartilhar, ligarCompartilhar } from '../nucleo/compartilhar.js'
import { medir } from '../nucleo/medir.js'

const MATERIA = 'legislacao-transito'
const NOMES = { gravissima: 'Gravíssima', grave: 'Grave', media: 'Média', leve: 'Leve' }
const ORDEM = ['gravissima', 'grave', 'media', 'leve']
const MEDIDAS = [
  ['retencao', 'Retenção do veículo'],
  ['remocao', 'Remoção do veículo'],
  ['recolhimento', 'Recolhimento da CNH'],
  ['apreensao', 'Apreensão do veículo'],
  ['suspensao', 'Suspensão do direito de dirigir'],
  ['transbordo', 'Transbordo'],
]
// opções do treino "qual é a medida?": o que pode vir além da multa (penalidade ou medida administrativa)
const OPCOES_MEDIDA = [
  ['retencao', 'Retenção do veículo'],
  ['remocao', 'Remoção do veículo'],
  ['recolhimento', 'Recolhimento da CNH'],
  ['apreensao', 'Apreensão do veículo'],
  ['suspensao', 'Suspensão do direito de dirigir'],
]
const nomeMedida = (k) => (OPCOES_MEDIDA.find(([c]) => c === k) || [k, k])[1]
const PASSO = 40
const CH_TREINOS = 'pxlt:infracoes:treinos'

// palavras do dia a dia que a lei não usa: a busca também procura pelos termos que ela usa
const SINONIMOS = {
  bafometro: ['alcool', 'etilometro', 'psicoativa'],
  embriaguez: ['alcool', 'psicoativa'],
  cnh: ['habilitacao'],
  radar: ['velocidade'],
  racha: ['corrida', 'competicao', 'disputar'],
  pisca: ['indicadora'],
  seta: ['indicadora'],
  cadeirinha: ['crianca', 'criancas'],
  moto: ['motocicleta'],
  motoqueiro: ['motocicleta'],
  semaforo: ['sinal vermelho', 'semaforico'],
  documento: ['licenciamento', 'habilitacao', 'registro'],
}
const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
// só entra no treino de medida a linha cujo texto fala apenas de coisas que o app sabe classificar (sem "remoção da bicicleta", "recolhimento das placas"...)
const elegivelMedida = (x) => {
  const t = norm(`${x.penalidade} ${x.medida}`)
  const resto = t.replace(/retencao do veiculo|remocao do veiculo|recolhimento do documento de habilitacao|recolhimento da carteira nacional de habilitacao|recolhimento da carteira|recolhimento do documento|apreensao do veiculo|suspensao do direito de dirigir/g, '')
  return !/(retenc|remoc|recolhiment|apreens|suspens)/.test(resto)
}
const corretasMedida = (x) => x.marcas.filter((k) => OPCOES_MEDIDA.some(([c]) => c === k))
const rotuloArtigo = (x) => `Art. ${x.artigo}${x.inciso ? `, ${x.inciso}` : ''}`
const maiuscula = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t)
const embaralhar = (v) => {
  const a = [...v]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
// sorteio do treino de medida: no máximo 3 "só multa" em 10, para não virar chute
const sortearMedida = (base) => {
  const solo = embaralhar(base.filter((x) => !corretasMedida(x).length)).slice(0, 3)
  const com = embaralhar(base.filter((x) => corretasMedida(x).length)).slice(0, 10 - solo.length)
  return embaralhar([...com, ...solo])
}
const treinosFeitos = (modo) => {
  try {
    return Number(sessionStorage.getItem(`${CH_TREINOS}:${modo}`)) || 0
  } catch {
    return 0
  }
}
const contarTreino = (modo) => {
  try {
    sessionStorage.setItem(`${CH_TREINOS}:${modo}`, String(treinosFeitos(modo) + 1))
  } catch {
    /* sem armazenamento: o limite de amostra simplesmente não conta */
  }
}

const selo = (x) =>
  x.natureza
    ? `<span class="infr-nat nat-${x.natureza}">${NOMES[x.natureza]} · ${x.pontos} pontos</span>`
    : '<span class="infr-nat nat-varia">Depende do caso</span>'

function cartao(x) {
  const nat = x.natureza ? '' : `<p class="infr-obs">${esc(maiuscula(x.naturezaTexto || ''))}.</p>`
  return `<article class="card infr">
    <header><span class="infr-art">${esc(rotuloArtigo(x))}</span>${selo(x)}</header>
    <p class="infr-conduta">${esc(x.conduta)}.</p>
    ${nat}
    <dl class="infr-det">
      <div><dt>Penalidade</dt><dd>${esc(maiuscula(x.penalidade) || 'Não informada')}</dd></div>
      <div><dt>Medida administrativa</dt><dd>${x.medida ? esc(maiuscula(x.medida)) : '<span class="suave">Nenhuma prevista no artigo</span>'}</dd></div>
    </dl>
  </article>`
}

export async function telaInfracoes(raiz) {
  const dados = await carregarInfracoes(MATERIA)
  const todas = dados.infracoes
  const estado = { busca: '', nat: '', medida: '', limite: PASSO }
  const medidasPresentes = MEDIDAS.filter(([k]) => todas.some((x) => x.marcas.includes(k)))
  const contaNat = Object.fromEntries(ORDEM.map((n) => [n, todas.filter((x) => x.natureza === n).length]))

  const filtradas = () => {
    const palavras = norm(estado.busca).split(/\s+/).filter(Boolean)
    return todas.filter((x) => {
      if (estado.nat && x.natureza !== estado.nat) return false
      if (estado.medida && !x.marcas.includes(estado.medida)) return false
      if (!palavras.length) return true
      const palheiro = norm(`art ${x.artigo} ${x.inciso || ''} ${x.conduta} ${x.penalidade} ${x.medida}`)
      return palavras.every((p) => palheiro.includes(p) || (SINONIMOS[p] || []).some((sn) => palheiro.includes(sn)))
    })
  }

  // ---------- lista ----------
  function desenharLista() {
    largura(raiz, true)
    raiz.innerHTML = `
      <a class="voltar" href="#/">‹ Início</a>
      <h2 class="titulo-materia">Tabela de infrações</h2>
      <p class="suave">${todas.length} infrações do CTB (arts. 162 a 255), lidas do texto da lei. Pontos na CNH (art. 259): gravíssima 7, grave 5, média 4, leve 3.</p>
      <div class="inf-grade">
      <div class="inf-lado">
      <div class="treinos-botoes">
        <button class="botao botao-treino" type="button" id="treinar">Treinar: qual é a gravidade?</button>
        <button class="botao botao-treino botao-sec" type="button" id="treinar-medida">Treinar: qual é a medida?</button>
      </div>
      <input id="inf-busca" class="busca" type="search" placeholder="Buscar (ex.: celular, cinto, 165, bafômetro)" aria-label="Buscar infração" autocomplete="off" value="${esc(estado.busca)}" />
      <div class="filtros filtros-uma" role="group" aria-label="Filtrar por gravidade">
        <button type="button" class="filtro" data-nat="" aria-pressed="${estado.nat === ''}">Todas</button>
        ${ORDEM.map((n) => `<button type="button" class="filtro filtro-${n}" data-nat="${n}" aria-pressed="${estado.nat === n}">${NOMES[n]} <small>${contaNat[n]}</small></button>`).join('')}
      </div>
      <label class="campo-medida"><span class="so-leitor">Filtrar por medida ou penalidade</span>
        <select id="inf-medida" class="busca">
          <option value="">Qualquer medida ou penalidade</option>
          ${medidasPresentes.map(([k, nome]) => `<option value="${k}" ${estado.medida === k ? 'selected' : ''}>${nome}</option>`).join('')}
        </select>
      </label>
      <p class="mini" id="inf-conta" role="status" aria-live="polite"></p>
      </div>
      <div class="inf-corpo">
      <div id="inf-lista"></div>
      <p class="mini nota-tabela">Alguns artigos têm parágrafos que mudam a gravidade em outros casos e algumas infrações só valem para certos veículos. Confira sempre o artigo na aula.</p>
      </div>
      </div>`

    const lista = raiz.querySelector('#inf-lista')
    const conta = raiz.querySelector('#inf-conta')
    const pinta = () => {
      const itens = filtradas()
      const mostra = itens.slice(0, estado.limite)
      conta.textContent = itens.length === todas.length ? `Mostrando ${mostra.length} de ${itens.length} infrações` : `${itens.length} ${itens.length === 1 ? 'infração encontrada' : 'infrações encontradas'}${itens.length > mostra.length ? `, mostrando ${mostra.length}` : ''}`
      lista.innerHTML =
        (mostra.length ? mostra.map(cartao).join('') : '<div class="card vazio-card"><p>Nenhuma infração com esse filtro. Tente outra palavra ou limpe os filtros.</p></div>') +
        (itens.length > mostra.length ? `<button class="botao botao-sec" type="button" id="inf-mais">Mostrar mais ${Math.min(PASSO, itens.length - mostra.length)}</button>` : '')
      lista.querySelector('#inf-mais')?.addEventListener('click', () => {
        estado.limite += PASSO
        pinta()
      })
    }
    pinta()

    raiz.querySelector('#inf-busca').addEventListener('input', (e) => {
      estado.busca = e.target.value
      estado.limite = PASSO
      pinta()
    })
    raiz.querySelectorAll('[data-nat]').forEach((b) =>
      b.addEventListener('click', () => {
        estado.nat = b.dataset.nat
        estado.limite = PASSO
        raiz.querySelectorAll('[data-nat]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)))
        pinta()
      }),
    )
    raiz.querySelector('#inf-medida').addEventListener('change', (e) => {
      estado.medida = e.target.value
      estado.limite = PASSO
      pinta()
    })
    raiz.querySelector('#treinar').addEventListener('click', () => iniciarTreino('gravidade'))
    raiz.querySelector('#treinar-medida').addEventListener('click', () => iniciarTreino('medida'))
  }

  // ---------- treinos: "qual é a gravidade?" e "qual é a medida?" ----------
  const elegiveisMedida = todas.filter(elegivelMedida)

  function iniciarTreino(modo = 'gravidade') {
    const limitada = COBRANCA && !temAcesso()
    if (limitada && treinosFeitos(modo) >= 1) {
      largura(raiz, false)
      raiz.innerHTML = `
        <a class="voltar" href="#/infracoes" id="voltar-tabela">‹ Tabela de infrações</a>
        <div class="card destaque">
          <h3>A amostra grátis deste treino acabou</h3>
          <p class="suave">Você já treinou 10 infrações nesta visita. Quem assina treina quantas vezes quiser, com todas as infrações do CTB.</p>
          <a class="botao" href="#/assinar">Ver a assinatura</a>
        </div>`
      raiz.querySelector('#voltar-tabela').addEventListener('click', (e) => {
        e.preventDefault()
        desenharLista()
      })
      return
    }
    const base = modo === 'medida' ? elegiveisMedida : todas.filter((x) => x.natureza)
    const sorteio = (modo === 'medida' ? sortearMedida(base) : embaralhar(base)).slice(0, 10)
    let i = 0
    let acertos = 0
    const erradas = []
    if (limitada) contarTreino(modo)

    const topo = `<a class="voltar" href="#/infracoes" id="voltar-tabela">‹ Tabela de infrações</a>`
    const ligarVoltar = () =>
      raiz.querySelector('#voltar-tabela').addEventListener('click', (e) => {
        e.preventDefault()
        desenharLista()
      })

    const avancar = (ultimo) => {
      const p = raiz.querySelector('#inf-prox')
      p.addEventListener('click', () => {
        if (ultimo) fim()
        else {
          i += 1
          pergunta()
        }
      })
      p.focus({ preventScroll: true })
    }

    const dispositivo = (x) => `<p class="dispositivo"><span>Dispositivo legal</span> CTB, ${esc(rotuloArtigo(x).replace('Art.', 'art.'))}</p>`

    // ----- gravidade -----
    const perguntaGravidade = (x) => {
      largura(raiz, false)
      raiz.innerHTML = `
        ${topo}
        <p class="selo">Treino · infração ${i + 1} de ${sorteio.length}</p>
        <div class="card infr-treino">
          <h3>Qual é a gravidade desta infração?</h3>
          <p class="infr-conduta" tabindex="-1" id="inf-q">${esc(x.conduta)}.</p>
          <div class="infr-opcoes" role="group" aria-label="Gravidade">
            ${ORDEM.slice().reverse().map((n) => `<button type="button" class="opcao infr-op" data-r="${n}">${NOMES[n]}</button>`).join('')}
          </div>
          <div id="inf-fb" role="status" aria-live="polite"></div>
        </div>`
      ligarVoltar()
      raiz.querySelector('#inf-q').focus({ preventScroll: true })
      raiz.querySelectorAll('[data-r]').forEach((b) => b.addEventListener('click', () => responderGravidade(b.dataset.r, x)))
    }

    const responderGravidade = (r, x) => {
      const ok = r === x.natureza
      if (ok) acertos += 1
      else erradas.push(x)
      raiz.querySelectorAll('[data-r]').forEach((b) => {
        b.disabled = true
        if (b.dataset.r === x.natureza) b.classList.add('certa')
        else if (b.dataset.r === r) b.classList.add('errada')
      })
      const ultimo = i === sorteio.length - 1
      raiz.querySelector('#inf-fb').innerHTML = `
        <div class="resposta ${ok ? 'acerto' : 'erro'}">
          <p class="resposta-titulo">${ok ? 'Você acertou' : 'Você errou'}. É <strong>${NOMES[x.natureza].toLowerCase()}</strong> (${x.pontos} pontos).</p>
          <p><strong>Penalidade:</strong> ${esc(x.penalidade)}.</p>
          <p><strong>Medida administrativa:</strong> ${x.medida ? esc(x.medida) : 'nenhuma prevista no artigo'}.</p>
          ${dispositivo(x)}
        </div>
        <button class="botao infr-prox" type="button" id="inf-prox">${ultimo ? 'Ver o resultado' : 'Próxima'} →</button>`
      avancar(ultimo)
    }

    // ----- medida -----
    const perguntaMedida = (x) => {
      largura(raiz, false)
      raiz.innerHTML = `
        ${topo}
        <p class="selo">Treino · infração ${i + 1} de ${sorteio.length}</p>
        <div class="card infr-treino">
          <h3>Além da multa, o que mais vale para esta infração?</h3>
          <p class="infr-conduta" tabindex="-1" id="inf-q">${esc(x.conduta)}.</p>
          <p class="mini">Marque tudo o que se aplica, seja penalidade ou medida administrativa. Se é só a multa, marque “Só a multa”.</p>
          <div class="infr-multi" role="group" aria-label="O que mais se aplica">
            ${OPCOES_MEDIDA.map(([k, nome]) => `<button type="button" class="opcao infr-op" data-k="${k}" aria-pressed="false">${nome}</button>`).join('')}
            <button type="button" class="opcao infr-op" data-k="nada" aria-pressed="false">Só a multa</button>
          </div>
          <button class="botao infr-prox" type="button" id="inf-confirmar" disabled>Confirmar</button>
          <div id="inf-fb" role="status" aria-live="polite"></div>
        </div>`
      ligarVoltar()
      raiz.querySelector('#inf-q').focus({ preventScroll: true })
      const botoes = [...raiz.querySelectorAll('[data-k]')]
      const confirmar = raiz.querySelector('#inf-confirmar')
      const marcados = () => botoes.filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.k)
      botoes.forEach((b) =>
        b.addEventListener('click', () => {
          const ligando = b.getAttribute('aria-pressed') !== 'true'
          if (ligando && b.dataset.k === 'nada') botoes.forEach((o) => o.setAttribute('aria-pressed', 'false'))
          if (ligando && b.dataset.k !== 'nada') raiz.querySelector('[data-k="nada"]').setAttribute('aria-pressed', 'false')
          b.setAttribute('aria-pressed', String(ligando))
          confirmar.disabled = marcados().length === 0
        }),
      )
      confirmar.addEventListener('click', () => responderMedida(marcados(), x, botoes, confirmar))
    }

    const responderMedida = (escolha, x, botoes, confirmar) => {
      const certas = corretasMedida(x)
      const gabarito = certas.length ? certas : ['nada']
      const ok = escolha.length === gabarito.length && gabarito.every((k) => escolha.includes(k))
      if (ok) acertos += 1
      else erradas.push(x)
      botoes.forEach((b) => {
        const k = b.dataset.k
        b.disabled = true
        if (gabarito.includes(k)) b.classList.add('certa')
        else if (escolha.includes(k)) b.classList.add('errada')
      })
      confirmar.remove()
      const ultimo = i === sorteio.length - 1
      raiz.querySelector('#inf-fb').innerHTML = `
        <div class="resposta ${ok ? 'acerto' : 'erro'}">
          <p class="resposta-titulo">${ok ? 'Você acertou' : 'Você errou'}. ${certas.length ? `Além da multa, vale: <strong>${esc(certas.map(nomeMedida).join(', ').toLowerCase())}</strong>` : 'Vale <strong>só a multa</strong>'}.</p>
          <p><strong>Penalidade:</strong> ${esc(x.penalidade)}.</p>
          <p><strong>Medida administrativa:</strong> ${x.medida ? esc(x.medida) : 'nenhuma prevista no artigo'}.</p>
          <p class="mini">Gravidade: ${x.natureza ? `${NOMES[x.natureza].toLowerCase()} (${x.pontos} pontos)` : 'depende do caso'}.</p>
          ${dispositivo(x)}
        </div>
        <button class="botao infr-prox" type="button" id="inf-prox">${ultimo ? 'Ver o resultado' : 'Próxima'} →</button>`
      avancar(ultimo)
    }

    const pergunta = () => (modo === 'medida' ? perguntaMedida(sorteio[i]) : perguntaGravidade(sorteio[i]))

    const fim = () => {
      medir('treino_concluido', { detalhe: modo, valor: acertos })
      const resumo = (x) =>
        modo === 'medida'
          ? `${esc(rotuloArtigo(x))} · ${corretasMedida(x).length ? esc(corretasMedida(x).map(nomeMedida).join(', ').toLowerCase()) : 'só a multa'}: ${esc(x.conduta.length > 90 ? x.conduta.slice(0, 87) + '…' : x.conduta)}`
          : `<strong>${esc(rotuloArtigo(x))}</strong> · ${NOMES[x.natureza]}: ${esc(x.conduta.length > 110 ? x.conduta.slice(0, 107) + '…' : x.conduta)}`
      largura(raiz, false)
      raiz.innerHTML = `
        ${topo}
        <div class="card infr-resultado">
          <p class="selo">Resultado do treino</p>
          <p class="infr-nota"><strong>${acertos}</strong> de ${sorteio.length}</p>
          ${
            erradas.length
              ? `<p class="suave">Para rever:</p><ul class="infr-erradas">${erradas.map((x) => `<li>${resumo(x)}</li>`).join('')}</ul>`
              : '<p class="suave">Gabaritou! Nenhuma infração para rever.</p>'
          }
          <button class="botao" type="button" id="inf-de-novo">Treinar de novo</button>
          ${botaoCompartilhar()}
          <button class="botao botao-sec" type="button" id="inf-tabela">Voltar à tabela</button>
        </div>`
      ligarVoltar()
      raiz.querySelector('#inf-de-novo').addEventListener('click', () => iniciarTreino(modo))
      raiz.querySelector('#inf-tabela').addEventListener('click', desenharLista)
      ligarCompartilhar(raiz, () => ({
        rotulo: 'Treino de infrações',
        nota: `${acertos}/${sorteio.length}`,
        sub: modo === 'medida' ? 'acertos em "qual é a medida?"' : 'acertos em "qual é a gravidade?"',
        linhas: ['Tabela de infrações do CTB, arts. 162 a 255'],
        texto: `Treinei as infrações do CTB no Prova X e acertei ${acertos} de ${sorteio.length}.`,
      }))
    }

    pergunta()
  }

  desenharLista()
}
