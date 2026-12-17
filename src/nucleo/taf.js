// TAF (exame de aptidão física) da PRF: tabela de pontos e gerador do plano de treino.
// Funções puras (sem navegador): dá para testar com um script do Node.
//
// Fonte das tabelas: Edital PRF/Cebraspe nº 1/2021, Anexo III (cinco testes; mínimo de 2,00 em cada um e média de 3,00).
// Se sair um edital novo com outros índices, basta trocar SOBE e DESCE abaixo: o resto se adapta.

import { lerData } from './plano.js'

export const TESTES = ['barra', 'shuttle', 'impulsao', 'abdominal', 'corrida']
export const NOME = {
  barra: 'Flexão em barra fixa',
  shuttle: 'Shuttle run (ir e vir)',
  impulsao: 'Impulsão horizontal',
  abdominal: 'Flexão abdominal (1 minuto)',
  corrida: 'Corrida de 12 minutos',
}
export const unidade = (sexo, t) =>
  t === 'barra' ? (sexo === 'F' ? 'segundos em suspensão' : 'repetições') : t === 'shuttle' ? 'segundos' : t === 'impulsao' ? 'metros' : t === 'abdominal' ? 'repetições' : 'metros'

// [valor mínimo, pontos]: quanto maior o valor, mais pontos
const SOBE = {
  M: {
    barra: [[3, 2], [4, 2.5], [5, 3], [6, 3.5], [7, 4], [8, 4.5], [9, 5]],
    impulsao: [[2.01, 2], [2.06, 2.5], [2.11, 3], [2.16, 3.5], [2.21, 4], [2.26, 4.5], [2.31, 5]],
    abdominal: [[35, 2], [39, 2.5], [43, 3], [47, 3.5], [51, 4], [55, 4.5], [59, 5]],
    corrida: [[2301, 2], [2401, 2.5], [2501, 3], [2601, 3.5], [2701, 4], [2801, 4.5], [2901, 5]],
  },
  F: {
    barra: [[10, 2], [13, 2.5], [16, 3], [19, 3.5], [22, 4], [25, 4.5], [28, 5]],
    impulsao: [[1.61, 2], [1.66, 2.5], [1.71, 3], [1.76, 3.5], [1.81, 4], [1.86, 4.5], [1.91, 5]],
    abdominal: [[28, 2], [31, 2.5], [34, 3], [37, 3.5], [40, 4], [43, 4.5], [46, 5]],
    corrida: [[2001, 2], [2101, 2.5], [2201, 3], [2301, 3.5], [2401, 4], [2501, 4.5], [2601, 5]],
  },
}
// [tempo limite (exclusivo), pontos]: no shuttle, menos segundos é melhor
const DESCE = {
  M: { shuttle: [[11, 5], [11.5, 4.5], [12, 4], [12.5, 3.5], [13, 3], [13.5, 2.5], [14, 2]] },
  F: { shuttle: [[13, 5], [13.5, 4.5], [14, 4], [14.5, 3.5], [15, 3], [15.5, 2.5], [16, 2]] },
}

const valido = (v) => v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v)) && Number(v) >= 0

/** Pontos (0 a 5) de um resultado, ou null se o número não foi informado. */
export function pontos(sexo, teste, valor) {
  if (!valido(valor)) return null
  const v = Math.round(Number(valor) * 100) / 100
  if (teste === 'shuttle') {
    if (v === 0) return null
    for (const [lim, pts] of DESCE[sexo].shuttle) if (v < lim) return pts
    return 0
  }
  let pts = 0
  for (const [min, p] of SOBE[sexo][teste]) if (v >= min) pts = p
  return pts
}

/** Valor necessário para ganhar `pts` pontos num teste (ex.: alvoValor('M','corrida',3.5) = 2601). */
export function alvoValor(sexo, teste, pts) {
  if (teste === 'shuttle') {
    const l = DESCE[sexo].shuttle.find((x) => x[1] === pts)
    return l ? Math.round((l[0] - 0.01) * 100) / 100 : null
  }
  const l = SOBE[sexo][teste].find((x) => x[1] === pts)
  return l ? l[0] : null
}

/** Nota do exame: pontos por teste, média e se passaria. `completo` = os cinco números foram informados. */
export function avaliar(sexo, nivel) {
  const pts = {}
  for (const t of TESTES) pts[t] = pontos(sexo, t, nivel?.[t])
  const informados = TESTES.filter((t) => pts[t] !== null)
  const soma = informados.reduce((s, t) => s + pts[t], 0)
  const media = informados.length ? soma / informados.length : 0
  const completo = informados.length === TESTES.length
  const reprovadosEm = informados.filter((t) => pts[t] < 2)
  return { pts, media, completo, reprovadosEm, aprovado: completo && reprovadosEm.length === 0 && media >= 3 }
}

// Quem ainda não fez nenhum teste: números de quem está começando do zero
const INICIANTE = {
  M: { barra: 0, shuttle: 15, impulsao: 1.8, abdominal: 20, corrida: 1800 },
  F: { barra: 0, shuttle: 17, impulsao: 1.4, abdominal: 15, corrida: 1600 },
}
export function nivelEfetivo(sexo, nivel) {
  const o = {}
  for (const t of TESTES) o[t] = valido(nivel?.[t]) && !(t === 'shuttle' && Number(nivel[t]) === 0) ? Number(nivel[t]) : INICIANTE[sexo][t]
  return o
}

/** O teste em que o aluno está mais fraco (menos pontos). */
export function pontoFraco(sexo, nivel) {
  const { pts } = avaliar(sexo, nivelEfetivo(sexo, nivel))
  return TESTES.reduce((a, t) => (pts[t] < pts[a] ? t : a), TESTES[0])
}

// ---------- datas ----------
const DIA = 86400000
const meia = (d) => {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}
const somar = (d, n) => {
  const x = meia(d)
  x.setDate(x.getDate() + n)
  return x
}
const segundaDe = (d) => somar(d, -((meia(d).getDay() + 6) % 7))
const entreDias = (a, b) => Math.round((meia(b) - meia(a)) / DIA)
export const NOME_DIA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const ordemSemana = (d) => (d + 6) % 7 // segunda = 0

const mmss = (s) => `${Math.floor(s / 60)}'${String(Math.round(s % 60)).padStart(2, '0')}"`

export const SEMANAS_SEM_DATA = 12

// ---------- plano ----------
const MODELOS = {
  1: ['longa'],
  2: ['forca', 'longa'],
  3: ['forca', 'intervalado', 'longa'],
  4: ['forca', 'intervalado', 'potencia', 'longa'],
  5: ['forca', 'intervalado', 'leve', 'potencia', 'longa'],
  6: ['forca', 'intervalado', 'leve', 'potencia', 'forca2', 'longa'],
}

const AQUECER = '10 minutos de aquecimento: trote bem leve, mobilidade de ombros, quadril e tornozelos.'

function sessao(tipo, c) {
  const { sexo, nivel, fase, n, fraco, alvoPace } = c
  const folga = n % 4 === 0 && fase !== 'polimento' // toda 4ª semana é mais leve para o corpo absorver o treino
  const f = fase === 'polimento' ? 0.5 : folga ? 0.75 : 1
  const mult = Math.min(1.5, 1 + 0.04 * (n - 1)) * f
  const R = (x, k = 1) => Math.max(1, Math.round(x * k * mult))
  const forte = (t) => (fraco === t ? ' (seu ponto mais fraco: capriche)' : '')

  if (tipo === 'simulado') {
    return {
      tipo, titulo: 'Simulado do TAF', min: 75,
      ver: [sexo === 'F' ? 'sustentacao' : 'barra', 'shuttle', 'impulsao', 'abdominal', 'corrida'],
      itens: [
        AQUECER,
        'Faça os 5 testes na ordem da prova, com 5 minutos de intervalo: barra fixa, shuttle run, impulsão horizontal, abdominal (1 minuto) e corrida de 12 minutos.',
        'Peça para alguém contar as repetições e cronometrar, ou grave em vídeo.',
        'Depois, registre os resultados aqui no app (botão "Atualizar meus números"). O plano se ajusta ao seu novo nível.',
      ],
    }
  }
  if (tipo === 'longa') {
    const min = Math.min(50, Math.max(15, Math.round((20 + 2 * (n - 1)) * f)))
    const corre = nivel.corrida >= 2000
    let corpo
    if (fase === 'polimento') corpo = [`20 minutos de corrida leve, sem forçar. O objetivo é chegar descansado.`]
    else if (!corre) corpo = [`${min} minutos alternando 2 minutos correndo bem devagar e 1 minuto caminhando. A cada 2 semanas, aumente 30 segundos de corrida.`]
    else if (fase === 'especifico') corpo = [`10 minutos leves, depois 12 minutos no ritmo de prova (${mmss(alvoPace)} a cada 400 m), depois 5 minutos leves. É o ensaio da prova de 12 minutos.`]
    else if (fase === 'desenvolvimento') corpo = [`${min} minutos de corrida contínua em ritmo de conversa; nos últimos 5 minutos, acelere um pouco.`]
    else corpo = [`${min} minutos de corrida contínua em ritmo de conversa (dá para falar frases curtas). Não importa a velocidade agora, e sim a constância.`]
    return { tipo, titulo: 'Corrida longa', min: min + 15, ver: ['corrida'], itens: [AQUECER, ...corpo, 'Alongue panturrilha, coxa e quadril por 5 minutos no final.'] }
  }
  if (tipo === 'intervalado') {
    const tiros = Math.min(10, 4 + Math.floor(n / 2))
    let corpo
    if (fase === 'polimento') corpo = [`4 tiros de 200 m no ritmo de prova, descanso de 1'30" entre eles. Só para soltar as pernas.`]
    else if (fase === 'base') corpo = [`Fartlek: ${R(6)} repetições de 1 minuto mais forte (você ainda consegue manter o ritmo) e 1'30" bem leve.`]
    else if (fase === 'desenvolvimento') corpo = [`${tiros} tiros de 400 m em ${mmss(alvoPace)} cada (ritmo de prova), descanso de 1'30" caminhando.`]
    else corpo = [`${Math.min(5, 2 + Math.floor(n / 4))} tiros de 800 m em ${mmss(alvoPace * 2)} cada, descanso de 2 minutos. Depois, 1 tiro de 400 m mais forte do que o ritmo de prova.`]
    return { tipo, titulo: 'Tiros de corrida', min: 50, ver: ['corrida'], itens: [AQUECER, ...corpo, '5 minutos de trote leve para voltar ao normal e alongar.'] }
  }
  if (tipo === 'leve') {
    return { tipo, titulo: 'Rodagem leve e mobilidade', min: 40, ver: ['corrida'], itens: ['25 a 30 minutos de corrida ou bicicleta bem leve (você precisa terminar com vontade de continuar).', '10 minutos de mobilidade e alongamento: quadril, posterior de coxa, ombros e coluna.'] }
  }
  if (tipo === 'forca' || tipo === 'forca2') {
    const itens = [AQUECER]
    const leve = tipo === 'forca2'
    if (sexo === 'M') {
      if (nivel.barra < 3) {
        itens.push(`Barra com negativas${forte('barra')}: suba com ajuda (degrau ou elástico) e desça em 5 segundos, até os cotovelos esticarem. ${leve ? 3 : 4} séries de ${leve ? 3 : 4} a 5 repetições, descanso de 2 minutos.`)
        itens.push('Remada com mochila ou elástico: 3 séries de 10.')
      } else {
        itens.push(`Barra fixa${forte('barra')}: ${leve ? 3 : 4} séries de ${R(nivel.barra, leve ? 0.5 : 0.7)} repetições limpas (queixo passa da barra, cotovelos esticam embaixo, sem balançar), descanso de 2 minutos.`)
        if (!leve) itens.push('Última série: vá até perto da falha, sem perder a forma.')
      }
    } else if (nivel.barra < 10) {
      itens.push(`Sustentação na barra${forte('barra')}: com a ajuda de um degrau, fique com o queixo acima da barra (sem encostar) por ${Math.max(5, R(nivel.barra, 0.7))} segundos. ${leve ? 3 : 4} séries, descanso de 2 minutos.`)
      itens.push('Negativas: suba com ajuda e desça em 5 segundos. 3 séries de 3.')
    } else {
      itens.push(`Sustentação na barra${forte('barra')}: ${leve ? 3 : 4} séries de ${R(nivel.barra, 0.7)} segundos com queixo acima da barra, descanso de 2 minutos.`)
    }
    itens.push(`Abdominal completo${forte('abdominal')}: ${leve ? 2 : 3} séries de ${Math.max(10, R(nivel.abdominal, 0.6))} repetições (mãos nos ombros opostos, cotovelos tocam os joelhos, escápulas encostam no chão), descanso de 45 segundos.`)
    itens.push('Prancha: 3 séries de 30 a 45 segundos.')
    if (fase === 'especifico' && !leve) itens.push('Uma série de abdominal de 1 minuto cronometrado, contando só as repetições completas.')
    const barra = sexo === 'M' ? (nivel.barra < 3 ? ['negativa'] : ['barra']) : nivel.barra < 10 ? ['sustentacao', 'negativa'] : ['sustentacao']
    return { tipo, titulo: leve ? 'Força de apoio: puxar e abdômen' : 'Força: barra fixa e abdômen', min: 55, ver: [...barra, 'abdominal', 'prancha'], itens }
  }
  if (tipo === 'potencia') {
    const itens = [AQUECER]
    if (fase === 'base') itens.push('Agachamento com salto: 3 séries de 8. Afundo alternado: 3 séries de 10 por perna.')
    itens.push(`Saltos horizontais${forte('impulsao')}: 5 séries de 3 saltos máximos, parando entre cada um. Caia sem rolar. Descanso de 1'30" entre as séries.`)
    itens.push(`Shuttle run${forte('shuttle')}: ${Math.min(8, 4 + Math.floor(n / 3))} tiros de 9,14 m, indo pegar um objeto pequeno e colocando no chão (não vale jogar). Desça o corpo ao depositar. Descanso de 1 minuto.`)
    return { tipo, titulo: 'Potência: impulsão e shuttle', min: 45, ver: [...(fase === 'base' ? ['agachamento', 'afundo'] : []), 'impulsao', 'shuttle'], itens }
  }
  return null
}

/**
 * @param cfg  { sexo: 'M'|'F', prova: 'AAAA-MM-DD'|null, dias: [0..6] (0 = domingo), nivel: {...}|null, inicio: 'AAAA-MM-DD' }
 * @param hoje data de hoje (para testes)
 * Devolve { semanas: [{ n, fase, segunda, sessoes: [{ id, data, tipo, titulo, min, itens }] }], comData }
 */
export function gerarPlano(cfg, hoje = new Date()) {
  const sexo = cfg.sexo === 'F' ? 'F' : 'M'
  const nivel = nivelEfetivo(sexo, cfg.nivel)
  const ini = lerData(cfg.inicio) || meia(hoje)
  const prova = lerData(cfg.prova)
  const segunda1 = segundaDe(ini)
  const comData = Boolean(prova)
  const total = prova ? Math.max(1, Math.min(52, Math.ceil((entreDias(segunda1, prova) - 1) / 7))) : SEMANAS_SEM_DATA
  const dias = [...new Set(cfg.dias || [])]
    .filter((d) => d >= 0 && d <= 6)
    .sort((a, b) => ordemSemana(a) - ordemSemana(b))
    .slice(0, 6)
  const modelo = MODELOS[Math.max(1, dias.length)] || MODELOS[3]
  const fraco = pontoFraco(sexo, cfg.nivel)
  const alvoPace = Math.round((720 * 400) / alvoValor(sexo, 'corrida', 3.5))

  const semanas = []
  for (let n = 1; n <= total; n++) {
    const fase = total >= 3 && n === total && comData ? 'polimento' : (n - 1) / Math.max(1, total - 1) < 0.4 ? 'base' : (n - 1) / Math.max(1, total - 1) < 0.75 ? 'desenvolvimento' : 'especifico'
    const segunda = somar(segunda1, 7 * (n - 1))
    const sessoes = []
    dias.forEach((d, i) => {
      const data = somar(segunda, ordemSemana(d))
      if (data < ini) return
      if (prova && entreDias(data, prova) <= 1) return // véspera e dia da prova: descanso
      let tipo = modelo[i]
      const semSimulado = fase === 'polimento' || n === 1
      const ehSimulado = !semSimulado && (n % 4 === 0 || (comData && total >= 6 && n === total - 1)) && (tipo === 'intervalado' || (modelo.length < 3 && tipo === 'longa'))
      if (ehSimulado) tipo = 'simulado'
      const s = sessao(tipo, { sexo, nivel, fase, n, fraco, alvoPace })
      if (s) sessoes.push({ id: `${n}-${i}`, data, ...s })
    })
    semanas.push({ n, fase, segunda, sessoes })
  }
  return { semanas, comData, total, fraco, alvoPace }
}

export const FASES = {
  base: { nome: 'Base', texto: 'Criar o hábito e a resistência. Treinos mais leves e constantes.' },
  desenvolvimento: { nome: 'Desenvolvimento', texto: 'Aumentar a força e o ritmo de corrida.' },
  especifico: { nome: 'Específico', texto: 'Treinar do jeito da prova: ritmo, tempo e movimento certo.' },
  polimento: { nome: 'Polimento', texto: 'Semana da prova: menos treino, mais descanso.' },
}

/** Qual semana do plano é a de hoje (índice), ou -1 se ainda não começou / já acabou. */
export function semanaDeHoje(plano, hoje = new Date()) {
  const h = meia(hoje)
  return plano.semanas.findIndex((s) => h >= s.segunda && h < somar(s.segunda, 7))
}

/** Dicas de técnica de cada teste, seguindo as regras do edital. */
export const DICAS = {
  barra: ['Mãos na largura dos ombros, palma virada para a frente (pegada pronada).', 'O queixo precisa passar do nível da barra, sem encostar nela; embaixo, os cotovelos esticam por completo.', 'Não vale pedalar, chutar, balançar nem flexionar o quadril ou o joelho (os mais altos podem dobrar só os joelhos, levando os pés para trás).', 'Para mulheres, o teste é ficar suspensa com o queixo acima da barra, sem tocá-la, o maior tempo possível.'],
  shuttle: ['A distância é de 9,14 m, com dois blocos de madeira pequenos. Você corre, pega um bloco, volta e deposita; repete com o segundo.', 'O bloco tem de ser colocado no chão, nunca jogado. Se jogar, a tentativa é anulada.', 'Pelo menos um pé precisa passar cada linha. Quem não atinge o mínimo na primeira vez tem uma segunda tentativa.', 'Treine a freada e a mudança de direção: é onde se ganha ou perde décimos.'],
  impulsao: ['Pés paralelos atrás da linha, parado, sem tocar a linha (salto queimado não vale).', 'Salto com os dois pés ao mesmo tempo, sem rolar. A medida vai até a parte do corpo que tocar o chão mais perto da linha de saída: caia firme, sem cair para trás.', 'Use os braços para ganhar impulso e puxe os joelhos ao cair.'],
  abdominal: ['Deitado, braços cruzados no peito, mãos nos ombros opostos, joelhos a 90 graus; alguém segura seus pés.', 'A repetição só vale se os cotovelos tocarem a parte de cima dos joelhos e as escápulas voltarem a encostar no chão. Soltar a mão do ombro anula a repetição.', 'São 60 segundos: comece num ritmo que dê para sustentar até o fim.'],
  corrida: ['São 12 minutos para percorrer a maior distância possível; pode correr, andar ou até parar, mas o relógio não para.', 'Só há uma tentativa. Largue num ritmo controlado: quem sai rápido demais costuma quebrar no meio.', 'Divida o objetivo em voltas: por exemplo, para 2.601 m (nota 3,5 no masculino), o ritmo é de cerca de 1\'51" a cada 400 m.', 'Não saia da pista nem se mova depois do apito final sem liberação do fiscal.'],
}

// ---------- cronômetros ----------
/** Tempo em "mm:ss" (ou "mm:ss,d" com décimos). */
export function fmtTempo(ms, decimos = false) {
  const t = Math.max(0, ms)
  const s = Math.floor(t / 1000)
  const base = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
  return decimos ? `${base},${Math.floor((t % 1000) / 100)}` : base
}

/** Segundos que o aluno tem para cada volta para chegar à distância-alvo em 12 minutos. */
export const ritmoPorVolta = (distanciaAlvo, volta = 400) => (720 * volta) / distanciaAlvo

/** Diferença (em segundos) entre o tempo real e o esperado na volta `k`: negativo = adiantado. */
export const folgaNaVolta = (k, tempoMs, distanciaAlvo, volta = 400) => tempoMs / 1000 - k * ritmoPorVolta(distanciaAlvo, volta)

// ---------- próximo degrau ----------
/** O que falta para o próximo degrau de pontos: { pts, alvo, falta } (ou null se já é nota máxima ou não há número). */
export function proximoNivel(sexo, teste, valor) {
  const p = pontos(sexo, teste, valor)
  if (p === null || p >= 5) return null
  const pts = p < 2 ? 2 : p + 0.5
  const alvo = alvoValor(sexo, teste, pts)
  const v = Number(valor)
  const falta = teste === 'shuttle' ? v - alvo : alvo - v
  return { pts, alvo, falta: Math.round(Math.max(0, falta) * 100) / 100 }
}

// ---------- tabela de pontos para mostrar ao aluno ----------
/** Linhas da tabela do edital de um teste, da melhor nota para a pior: [{ pts, faixa }]. */
export function tabelaPontos(sexo, teste) {
  const virg = (n) => String(n).replace('.', ',')
  const dec = teste === 'impulsao' ? 2 : 0
  const num = (v) => (teste === 'impulsao' ? virg(v.toFixed(2)) : String(Math.round(v)))
  const un = teste === 'impulsao' ? ' m' : teste === 'corrida' ? ' m' : teste === 'barra' && sexo === 'F' ? ' s' : teste === 'shuttle' ? ' s' : ''
  const passo = teste === 'impulsao' ? 0.01 : 1
  const linhas = []
  if (teste === 'shuttle') {
    const d = DESCE[sexo].shuttle // [[11,5],[11.5,4.5],...,[14,2]]
    d.forEach(([lim, pts], i) => {
      const faixa = i === 0 ? `menos de ${virg(lim.toFixed(2))}${un}` : `${virg(d[i - 1][0].toFixed(2))} a ${virg((lim - 0.01).toFixed(2))}${un}`
      linhas.push({ pts, faixa })
    })
    linhas.push({ pts: 0, faixa: `${virg(d[d.length - 1][0].toFixed(2))}${un} ou mais (reprovado)` })
    return linhas
  }
  const t = SOBE[sexo][teste] // [[min, pts], ...] crescente
  for (let i = t.length - 1; i >= 0; i--) {
    const [min, pts] = t[i]
    const fim = i === t.length - 1 ? null : t[i + 1][0] - passo
    const faixa = fim === null ? `${num(min)}${un} ou mais` : Math.abs(fim - min) < 1e-9 ? `${num(min)}${un}` : `${num(min)} a ${num(fim)}${un}`
    linhas.push({ pts, faixa })
  }
  linhas.push({ pts: 0, faixa: `${dec ? num(t[0][0] - passo) : num(t[0][0] - 1)}${un} ou menos (reprovado)` })
  return linhas
}
