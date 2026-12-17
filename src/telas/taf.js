// Treino do TAF (bônus): monta a programação de treino até a prova e acompanha as sessões feitas.
import { lerTaf, salvarTaf, chaveDia, registrarTaf, ultimoNivelTaf } from '../nucleo/armazenamento.js'
import { montarEvolucao } from './taf-historico.js'
import { abrirExercicio, botoesComoFazer } from './taf-exercicio.js'
import { exercicioDoTeste } from '../nucleo/taf-exercicios.js'
import { lerPlano } from '../nucleo/armazenamento.js'
import { situacaoDoPlano } from './plano.js'
import { lerData, dataCurta, diasAte } from '../nucleo/plano.js'
import { COBRANCA, TAF_SEMANAS_GRATIS } from '../nucleo/config.js'
import { temAcesso } from '../nucleo/acesso.js'
import { esc, largura } from '../nucleo/ui.js'
import { TESTES, NOME, unidade, avaliar, pontos, nivelEfetivo, gerarPlano, semanaDeHoje, FASES, NOME_DIA, DICAS, alvoValor, proximoNivel, tabelaPontos } from '../nucleo/taf.js'

const num = (v) => String(v).replace(',', '.')
const fmtPts = (p) => (p === null ? '—' : String(p).replace('.', ',').replace(/^(\d)$/, '$1,0'))
const fmtDia = (d) => `${NOME_DIA[d.getDay()]}, ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`
const mesmoDia = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()

const AVISO = `<p class="regra-banca aviso-taf"><strong>Antes de começar:</strong> o edital exige atestado médico específico para o TAF. Converse com um médico antes de treinar forte, principalmente se você está parado há tempos. Este plano é uma orientação geral baseada nos índices do edital da PRF de 2021 e não substitui um profissional de Educação Física. Sentiu dor ou tontura? Pare.</p>`

function camposNivel(sexo, nivel) {
  return TESTES.map((t) => {
    const v = nivel?.[t] ?? ''
    const passo = t === 'impulsao' || t === 'shuttle' ? '0.01' : '1'
    return `<label class="campo">${NOME[t]} <span class="mini">(${unidade(sexo, t)})</span>
      <input class="busca" type="number" inputmode="decimal" min="0" step="${passo}" name="n-${t}" value="${esc(v)}" placeholder="não sei / não fiz" /></label>`
  }).join('')
}

const lerNivel = (form) => {
  const n = {}
  let algum = false
  for (const t of TESTES) {
    const v = form.querySelector(`[name=n-${t}]`).value.trim()
    n[t] = v === '' || !Number.isFinite(Number(num(v))) ? null : Number(num(v))
    if (n[t] !== null) algum = true
  }
  return algum ? n : null
}

const virg = (n) => String(n).replace('.', ',')
const textoFalta = (t, sexo, f) => {
  if (t === 'shuttle') return `${virg(f.toFixed(2))} s a menos`
  if (t === 'impulsao') return `${Math.ceil(f * 100)} cm a mais`
  if (t === 'corrida') return `${Math.ceil(f)} m a mais`
  if (t === 'barra' && sexo === 'F') return `${Math.ceil(f)} s a mais`
  const n = Math.ceil(f)
  return `${n} ${n === 1 ? 'repetição' : 'repetições'} a mais`
}

function tabelaNivel(sexo, nivel) {
  const r = avaliar(sexo, nivel)
  const temAlgum = TESTES.some((t) => r.pts[t] !== null)
  const medidores = TESTES.map((t) => {
    const p = r.pts[t]
    const v = nivel?.[t]
    const cor = p === null ? 'sem' : p < 2 ? 'ruim' : p < 3 ? 'medio' : 'bom'
    const valor = v === null || v === undefined ? 'sem número ainda' : `${virg(v)} ${unidade(sexo, t)}`
    const prox = proximoNivel(sexo, t, v)
    const dica =
      p === null
        ? 'Faça este teste para ver seus pontos.'
        : p >= 5
          ? 'Nota máxima neste teste.'
          : `${p < 2 ? 'Para o mínimo (2,0)' : `Para ${fmtPts(prox.pts)} pontos`}: ${textoFalta(t, sexo, prox.falta)}.`
    return `<div class="medidor ${cor}">
      <div class="medidor-topo"><span class="medidor-nome">${NOME[t]}</span><span class="medidor-pts">${p === null ? '—' : fmtPts(p)}<small>${p === null ? '' : ' / 5'}</small></span></div>
      <span class="degraus" role="img" aria-label="${p === null ? 'sem pontos' : `${fmtPts(p)} de 5 pontos`}">${Array.from({ length: 10 }, (_, i) => `<i class="${p !== null && i < p * 2 ? 'cheio' : ''}${i < 4 ? ' zona' : ''}${i === 3 ? ' marca-min' : ''}${i === 6 ? ' marca-meta' : ''}"></i>`).join('')}</span>
      <div class="medidor-base"><span class="medidor-valor">${esc(valor)}</span><span class="medidor-dica">${esc(dica)}</span></div>
    </div>`
  }).join('')
  const media = Math.round(r.media * 100) / 100
  const veredito = !r.completo
    ? ['neutro', 'Preencha os cinco testes para ver se você passaria.']
    : r.aprovado
      ? ['ok', 'Com esses números, você passaria.']
      : r.reprovadosEm.length
        ? ['no', `Ainda não passa: ${r.reprovadosEm.map((t) => NOME[t]).join(', ')} abaixo de 2,0 pontos.`]
        : ['no', 'Ainda não passa: a média precisa chegar a 3,0.']
  const resumo = temAlgum
    ? `<div class="nivel-resumo ${veredito[0]}">
        <h3 class="nivel-titulo">Nota</h3>
        <div class="nivel-nota"><strong>${fmtPts(media)}</strong><span>${r.completo ? 'média dos 5 testes' : 'média parcial'}<br/>a prova pede 3,0 e nada abaixo de 2,0</span></div>
        <p class="veredito ${veredito[0]}">${veredito[1]}</p>
      </div>`
    : `<p class="veredito neutro">${veredito[1]}</p>`
  return `${resumo}<h3 class="nivel-titulo sub">Pontos por teste</h3>
    <div class="medidores">${medidores}</div>
    <p class="medidor-legenda"><span class="lg zona"></span>abaixo do mínimo (2,0) <span class="lg meta"></span>meta (3,5)</p>`
}

function formConfig(raiz, cfg) {
  const dias = cfg?.dias || [1, 3, 5]
  const sexo = cfg?.sexo || 'M'
  largura(raiz, false)
  raiz.innerHTML = `
    <a class="voltar" href="#/">‹ Início</a>
    <header class="tela-cab"><h2>Treino do TAF</h2><p class="suave">Um plano de treino para os 5 testes do exame de aptidão física da PRF, do jeito da sua rotina. Responda abaixo e o app monta as semanas até a prova.</p></header>
    ${AVISO}
    <form id="taf" class="card">
      <h3>Seu perfil</h3>
      <p class="mini">Os índices de aprovação são diferentes para homens e mulheres.</p>
      <div class="seg" role="radiogroup" aria-label="Sexo para a tabela do edital">
        <label><input type="radio" name="sexo" value="M" ${sexo === 'M' ? 'checked' : ''}/><span>Masculino</span></label>
        <label><input type="radio" name="sexo" value="F" ${sexo === 'F' ? 'checked' : ''}/><span>Feminino</span></label>
      </div>
      <h3 class="espaco">Data da prova do TAF</h3>
      <label class="campo" for="taf-prova"><span class="mini">Se não souber, deixe em branco: o app monta um ciclo de ${12} semanas e você ajusta quando a data sair.</span></label>
      <input class="busca" type="date" id="taf-prova" min="${chaveDia()}" value="${esc(cfg?.prova || '')}" />
      <h3 class="espaco">Em que dias da semana você consegue treinar?</h3>
      <p class="mini">Escolha de 3 a 6 dias. Pense na sua rotina de estudo: o treino cabe melhor num horário fixo (antes de estudar, ou como pausa no meio do dia). Deixe 1 dia inteiro de descanso.</p>
      <div class="seg dias-taf" role="group" aria-label="Dias de treino">
        ${[1, 2, 3, 4, 5, 6, 0].map((d) => `<label><input type="checkbox" name="dia" value="${d}" ${dias.includes(d) ? 'checked' : ''}/><span>${NOME_DIA[d]}</span></label>`).join('')}
      </div>
      <h3 class="espaco">Como você está hoje?</h3>
      <p class="mini">Se já testou algum exercício, coloque o seu melhor resultado. Se não sabe, deixe em branco: o app parte de um nível de quem está começando e, depois do primeiro simulado, você atualiza.</p>
      <div id="campos-nivel" class="campos-nivel">${camposNivel(sexo, cfg?.nivel || ultimoNivelTaf())}</div>
      <p class="mini" id="erro-taf" role="alert" hidden></p>
      <button class="botao botao-largo" type="submit">${cfg ? 'Atualizar plano' : 'Montar meu treino'}</button>
      ${cfg ? '<p class="navegar"><a class="link-branco" href="#/taf" id="cancelar">Cancelar</a> · <button class="link-branco" id="remover" type="button">Apagar treino</button></p>' : ''}
    </form>`
  const form = raiz.querySelector('#taf')
  const campos = raiz.querySelector('#campos-nivel')
  form.addEventListener('change', (e) => {
    if (e.target.name === 'sexo') campos.innerHTML = camposNivel(e.target.value, lerNivel(form))
  })
  form.addEventListener('submit', (e) => {
    e.preventDefault()
    const erro = raiz.querySelector('#erro-taf')
    const diasSel = [...form.querySelectorAll('[name=dia]:checked')].map((i) => Number(i.value))
    const prova = form.querySelector('#taf-prova').value
    erro.hidden = true
    if (diasSel.length < 1) return mostrar('Escolha pelo menos 1 dia de treino.')
    if (diasSel.length > 6) return mostrar('Escolha no máximo 6 dias: o descanso faz parte do treino.')
    if (prova && !lerData(prova)) return mostrar('Essa data não parece certa. Confira o dia, o mês e o ano.')
    if (prova && diasAte(lerData(prova)) < 0) return mostrar('A data da prova já passou. Escolha uma data de hoje em diante.')
    function mostrar(t) {
      erro.textContent = t
      erro.hidden = false
    }
    const nivelNovo = lerNivel(form)
    const base = cfg?.nivel || ultimoNivelTaf() || {}
    for (const t of TESTES) if (nivelNovo?.[t] != null && nivelNovo[t] !== base[t]) registrarTaf(t, nivelNovo[t], form.sexo.value)
    salvarTaf({ sexo: form.sexo.value, prova: prova || null, dias: diasSel, nivel: nivelNovo, inicio: cfg?.inicio || chaveDia(), feitos: cfg?.feitos || {} })
    telaTaf(raiz)
    window.scrollTo({ top: 0 })
  })
  raiz.querySelector('#cancelar')?.addEventListener('click', (e) => {
    e.preventDefault()
    telaTaf(raiz)
  })
  raiz.querySelector('#remover')?.addEventListener('click', () => {
    if (!confirm('Apagar o treino do TAF? Os treinos marcados como feitos também somem.')) return
    salvarTaf(null)
    telaTaf(raiz)
  })
}

const cartaoSessao = (s, feitos, hoje = false) => {
  const feita = Boolean(feitos[s.id])
  const marca = `<label class="sessao-marca"><input type="checkbox" data-sessao="${esc(s.id)}" ${feita ? 'checked' : ''} aria-label="Marcar ${esc(s.titulo)} como feito"/></label>`
  const lista = `<ul>${s.itens.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`
  if (hoje) {
    return `<article class="card sessao sessao-hoje ${feita ? 'feita' : ''}">
      ${marca}
      <div>
        <p class="mini"><span class="pill-hoje">Hoje</span> ${fmtDia(s.data)} · cerca de ${s.min} min</p>
        <h3>${esc(s.titulo)}</h3>
        ${lista}
        ${botoesComoFazer(s.ver)}
      </div>
    </article>`
  }
  return `<article class="card sessao sessao-compacta ${feita ? 'feita' : ''}">
    ${marca}
    <details>
      <summary><span class="mini">${fmtDia(s.data)} · ${s.min} min</span><strong>${esc(s.titulo)}</strong></summary>
      ${lista}
      ${botoesComoFazer(s.ver)}
    </details>
  </article>`
}

/** Convite para a assinatura, mostrado a quem usa só a amostra do TAF. */
function cartaoAssinar(semanaTerminou, totalSemanas) {
  return `<div class="card taf-assine">
    <h3>${semanaTerminou ? 'Sua semana de teste terminou' : 'Você está na amostra grátis'}</h3>
    <p>${semanaTerminou ? 'Para continuar treinando, assine e libere o plano completo.' : `Você usa a primeira semana do plano. Com a assinatura, libera as ${totalSemanas} semanas até a prova:`}</p>
    <ul>
      <li>Plano completo, com as fases base, desenvolvimento, específico e polimento</li>
      <li>Simulado do TAF a cada 4 semanas e ajuste do plano ao seu nível</li>
      <li>Histórico de todos os resultados e gráfico de evolução</li>
    </ul>
    <a class="botao" href="#/assinar">Ver a assinatura</a>
  </div>`
}

export async function telaTaf(raiz) {
  const completo = !COBRANCA || temAcesso() // quem não assina vê só a amostra
  const liberada = (w) => completo || w.n <= TAF_SEMANAS_GRATIS
  const cfg = lerTaf()
  if (!cfg) return formConfig(raiz, null)
  const hoje = new Date()
  const plano = gerarPlano(cfg, hoje)
  const idx = semanaDeHoje(plano, hoje)
  const feitos = cfg.feitos || {}
  const prova = lerData(cfg.prova)
  const diasProva = prova ? diasAte(prova) : null
  const acabou = idx < 0 && plano.semanas.length && hoje >= plano.semanas[plano.semanas.length - 1].segunda
  const semana = idx >= 0 ? plano.semanas[idx] : plano.semanas[0]
  const sessoesHoje = idx >= 0 ? semana.sessoes.filter((s) => mesmoDia(s.data, hoje)) : []
  const abertas = plano.semanas.filter(liberada)
  const feitasTotal = abertas.reduce((n, w) => n + w.sessoes.filter((s) => feitos[s.id]).length, 0)
  const totalSessoes = abertas.reduce((n, w) => n + w.sessoes.length, 0)
  const semanaAberta = idx >= 0 && liberada(semana)

  let estudo = ''
  try {
    if (lerPlano()) {
      const c = await situacaoDoPlano()
      if (c.meta > 0) estudo = `<p class="mini">Seu plano de estudos pede <strong>${c.meta} ${c.meta === 1 ? 'bloco' : 'blocos'}</strong> hoje (${c.feitoHoje} feitos). Encaixe o treino sem tirar o estudo: nos dias de treino mais pesado, deixe a revisão e os cartões, que cansam menos.</p>`
    }
  } catch {
    /* o treino nunca pode ficar fora do ar por causa do plano de estudos */
  }

  const cabeca = diasProva !== null
    ? `${Math.max(0, diasProva)} ${diasProva === 1 ? 'dia' : 'dias'} para o TAF (${dataCurta(prova)})`
    : `Ciclo de ${plano.total} semanas, sem data de prova`
  const fase = FASES[semana.fase]

  largura(raiz, true)
  raiz.innerHTML = `
    <a class="voltar" href="#/">‹ Início</a>
    <header class="tela-cab"><h2>Treino do TAF</h2></header>
    <div class="taf-grade">
    <div class="taf-lado">
    <section class="taf-hero o1" aria-label="Resumo do seu treino">
      ${
        diasProva !== null
          ? `<p class="grande"><strong>${Math.max(0, diasProva)}</strong><span>${diasProva === 1 ? 'dia' : 'dias'} para o TAF</span></p><p class="data">${esc(dataCurta(prova))}</p>`
          : `<p class="grande"><strong>${idx >= 0 ? semana.n : 1}</strong><span>de ${plano.total} semanas</span></p><p class="data">Ciclo sem data de prova</p>`
      }
      <div class="barra" role="img" aria-label="${feitasTotal} de ${totalSessoes} treinos feitos"><span style="--p:${totalSessoes ? feitasTotal / totalSessoes : 0}"></span></div>
      <p class="mini">${feitasTotal} de ${totalSessoes} treinos feitos${idx >= 0 ? ` · semana ${semana.n} de ${plano.total}, fase ${esc(FASES[semana.fase].nome)}` : ''}</p>
    </section>
    <a class="card card-link destaque o3" href="#/taf/cronometro">
      <h3>Cronômetros dos testes</h3>
      <p class="suave">Corrida de 12 minutos, abdominal de 1 minuto e shuttle, com aviso sonoro e cálculo dos pontos.</p>
    </a>
    <div class="taf-nivel o4">
    <h2 class="secao-taf">Seu nível hoje</h2>
    <div class="card card-nivel">
      ${tabelaNivel(cfg.sexo, cfg.nivel)}
      <details class="atualizar-nivel"><summary>Atualizar meus números</summary>
        <form id="novo-nivel">
          <p class="mini">Fez um simulado ou testou algum exercício? Coloque aqui e o plano se ajusta ao seu novo nível.</p>
          ${camposNivel(cfg.sexo, cfg.nivel)}
          <button class="botao botao-largo" type="submit">Salvar números</button>
        </form>
      </details>
    </div>
    <h2 class="secao-taf">Sua evolução</h2>
    <div class="card" id="evolucao"></div>
    </div>
    </div>
    <div class="taf-corpo">
    <div class="taf-esq o2">
    ${acabou ? `<div class="card destaque-cartao"><h3>${plano.comData ? 'Plano concluído' : 'Ciclo concluído'}</h3><p>${plano.comData ? 'A data do TAF chegou ou passou. Se ainda não fez, atualize a data.' : 'Faça um simulado, atualize seus números e comece um novo ciclo.'}</p><button class="botao" id="novo-ciclo" type="button">Começar de novo a partir de hoje</button></div>` : ''}
    ${idx < 0 && !acabou ? `<div class="card"><p>O treino começa na semana de ${fmtDia(plano.semanas[0].segunda)}. Até lá, comece com caminhadas e mobilidade.</p></div>` : ''}
    ${semanaAberta ? `<section aria-labelledby="t-hoje-taf">
      <p class="fase-texto"><strong>Fase ${esc(fase.nome)}.</strong> ${esc(fase.texto)}</p>
      <h2 class="secao-taf" id="t-hoje-taf">Hoje</h2>
      ${sessoesHoje.length ? sessoesHoje.map((s) => cartaoSessao(s, feitos, true)).join('') : '<div class="card"><p>Hoje é dia de descanso do TAF. Descansar também é treinar: durma bem e faça só uma caminhada leve se quiser.</p></div>'}
      ${estudo}
      <h2 class="secao-taf">Treinos da semana</h2>
      ${semana.sessoes.filter((s) => !mesmoDia(s.data, hoje)).map((s) => cartaoSessao(s, feitos)).join('') || ''}
    </section>` : ''}
    ${completo ? '' : cartaoAssinar(idx >= 0 && !semanaAberta, plano.total)}
    </div>
    <div class="taf-fim o5">
    <details class="card dobra">
      <summary><span class="dobra-titulo">Todas as semanas</span><span class="dobra-sub">O plano semana a semana</span></summary>
      ${plano.semanas.map((w) => (liberada(w) ? `<h4>Semana ${w.n} · ${esc(FASES[w.fase].nome)} <span class="mini">(a partir de ${fmtDia(w.segunda)})</span></h4><ul>${w.sessoes.map((s) => `<li>${feitos[s.id] ? '✓ ' : ''}${fmtDia(s.data)}: ${esc(s.titulo)}</li>`).join('') || '<li>Sem treinos</li>'}</ul>` : `<h4 class="semana-trava">Semana ${w.n} · ${esc(FASES[w.fase].nome)} <span class="mini">só para assinantes</span></h4>`)).join('')}
    </details>
    <details class="card dobra dobra-forte">
      <summary><span class="dobra-titulo">Como é cada teste</span><span class="dobra-sub">Valores, notas, regras e vídeo oficial</span></summary>
      <p class="mini">Tabela do edital da PRF de 2021 para o público ${cfg.sexo === 'F' ? 'feminino' : 'masculino'}. A linha da sua nota atual fica destacada.</p>
      ${TESTES.map((t) => {
        const minha = pontos(cfg.sexo, t, cfg.nivel?.[t])
        return `<h4 class="teste-nome">${NOME[t]}</h4>
        <button type="button" class="botao-video" data-ex="${exercicioDoTeste(cfg.sexo, t)}"><span class="play" aria-hidden="true"></span>Ver como se faz + vídeo oficial</button>
        <table class="tabela-pontos"><thead><tr><th>Resultado (${esc(unidade(cfg.sexo, t))})</th><th>Nota</th></tr></thead><tbody>${tabelaPontos(cfg.sexo, t)
          .map((l) => `<tr class="${l.pts === 0 ? 'zero' : ''}${minha !== null && l.pts === minha ? ' minha' : ''}"><td>${esc(l.faixa)}</td><td>${fmtPts(l.pts)}</td></tr>`)
          .join('')}</tbody></table>
        <ul>${DICAS[t].map((d) => `<li>${esc(d)}</li>`).join('')}</ul>`
      }).join('')}
      <p class="mini">Aprovação: no mínimo 2,00 pontos em cada teste e média de 3,00 nos cinco. Quem não atinge o mínimo em barra, shuttle, impulsão ou abdominal tem uma segunda tentativa; na corrida, só uma. Confira sempre o edital novo.</p>
    </details>
    ${AVISO}
    <p class="navegar"><button class="link-branco" id="editar" type="button">Mudar data, dias ou perfil</button></p>
    </div>
    </div>
    </div>`

  raiz.querySelectorAll('[data-sessao]').forEach((cx) =>
    cx.addEventListener('change', () => {
      const atual = lerTaf()
      if (!atual) return
      const f = { ...(atual.feitos || {}) }
      if (cx.checked) f[cx.dataset.sessao] = Date.now()
      else delete f[cx.dataset.sessao]
      salvarTaf({ ...atual, feitos: f })
      cx.closest('.sessao').classList.toggle('feita', cx.checked)
    }),
  )
  montarEvolucao(raiz.querySelector('#evolucao'), cfg.sexo)
  raiz.querySelectorAll('[data-ex]').forEach((b) => b.addEventListener('click', () => abrirExercicio(b.dataset.ex)))
  raiz.querySelector('#editar').addEventListener('click', () => formConfig(raiz, lerTaf()))
  raiz.querySelector('#novo-ciclo')?.addEventListener('click', () => {
    salvarTaf({ ...lerTaf(), inicio: chaveDia(), feitos: {}, prova: plano.comData ? null : lerTaf().prova })
    telaTaf(raiz)
  })
  raiz.querySelector('#novo-nivel').addEventListener('submit', (e) => {
    e.preventDefault()
    const novo = lerNivel(e.target)
    const antigo = lerTaf().nivel || {}
    for (const t of TESTES) if (novo?.[t] != null && novo[t] !== antigo[t]) registrarTaf(t, novo[t], cfg.sexo)
    salvarTaf({ ...lerTaf(), nivel: novo })
    telaTaf(raiz)
    window.scrollTo({ top: 0 })
  })
}
