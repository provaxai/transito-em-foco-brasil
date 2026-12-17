// Evolução do aluno no TAF: gráfico e lista com todos os resultados guardados.
// O histórico completo é para assinantes; quem não assina vê só o último resultado de cada teste.
import { lerHistoricoTaf } from '../nucleo/armazenamento.js'
import { COBRANCA } from '../nucleo/config.js'
import { temAcesso } from '../nucleo/acesso.js'
import { esc } from '../nucleo/ui.js'
import { TESTES, NOME, unidade, pontos, alvoValor } from '../nucleo/taf.js'

const virg = (n) => String(n).replace('.', ',')
const fmtPts = (p) => (p === null ? '—' : virg(p).replace(/^(\d)$/, '$1,0'))
const fmtValor = (t, v) => (t === 'impulsao' || t === 'shuttle' ? virg(Number(v).toFixed(2)) : String(Math.round(v)))
const dia = (q) => {
  const d = new Date(q)
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`
}
const diaLongo = (q) => `${dia(q)}/${new Date(q).getFullYear()}`
const NOME_CURTO = { barra: 'Barra', shuttle: 'Shuttle', impulsao: 'Impulsão', abdominal: 'Abdominal', corrida: 'Corrida' }

export const podeVerHistoricoCompleto = () => !COBRANCA || temAcesso()

/** A "nota" ao longo do tempo: a média sempre que os cinco testes já têm algum resultado. */
function serieNota(hist, sexo) {
  const atual = {}
  const porDia = new Map() // um ponto por dia: vale a nota do fim do dia
  for (const x of hist) {
    atual[x.t] = x.v
    if (TESTES.every((t) => atual[t] !== undefined)) {
      const media = TESTES.reduce((s, t) => s + pontos(sexo, t, atual[t]), 0) / TESTES.length
      porDia.set(diaLongo(x.q), { q: x.q, v: Math.round(media * 100) / 100 })
    }
  }
  return [...porDia.values()]
}

function grafico(serie, { lo, hi, inverter, linhas, fmt }) {
  const W = 320
  const H = 176
  const L = 14
  const R = 64
  const T = 18
  const B = 28
  const n = serie.length
  const x = (i) => (n === 1 ? W / 2 : L + (i * (W - L - R)) / (n - 1))
  const y = (v) => {
    const k = hi === lo ? 0.5 : (v - lo) / (hi - lo)
    return T + (1 - (inverter ? 1 - k : k)) * (H - T - B)
  }
  const guias = linhas
    .map((g) => `<line class="gf-guia ${g.classe}" x1="${L}" x2="${W - R + 4}" y1="${y(g.valor).toFixed(1)}" y2="${y(g.valor).toFixed(1)}"/><text class="gf-rotulo ${g.classe}" x="${W - R + 8}" y="${(y(g.valor) + 3.5).toFixed(1)}">${esc(g.rotulo)}</text>`)
    .join('')
  const pts = serie.map((p, i) => `${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ')
  const bolas = serie.map((p, i) => `<circle class="gf-ponto ${i === n - 1 ? 'ultimo' : ''}" cx="${x(i).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="${i === n - 1 ? 5.5 : 3.5}"/>`).join('')
  const ult = serie[n - 1]
  const ux = x(n - 1)
  const ancora = 'middle'
  return `<svg class="grafico" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico da sua evolução: ${n} ${n === 1 ? 'resultado' : 'resultados'}, o último foi ${esc(fmt(ult.v))}">
    ${guias}
    ${n > 1 ? `<polyline class="gf-linha" points="${pts}"/>` : ''}
    ${bolas}
    <text class="gf-valor" x="${ux.toFixed(1)}" y="${(y(ult.v) - 11).toFixed(1)}" text-anchor="${ancora}">${esc(fmt(ult.v))}</text>
    <text class="gf-data" x="${L}" y="${H - 6}">${dia(serie[0].q)}</text>
    ${n > 1 ? `<text class="gf-data" x="${W - R}" y="${H - 6}" text-anchor="end">${dia(ult.q)}</text>` : ''}
  </svg>`
}

/** Desenha a seção dentro de `el` e liga as abas. */
export function montarEvolucao(el, sexo) {
  const hist = lerHistoricoTaf()
  const completo = podeVerHistoricoCompleto()
  if (!hist.length) {
    el.innerHTML = `<p class="mini">Ainda não há resultados guardados. Faça um teste nos <a href="#/taf/cronometro">cronômetros</a> e toque em "Salvar no meu nível": cada resultado entra aqui e mostra sua evolução.</p>`
    return
  }
  if (!completo) {
    const ultimos = TESTES.map((t) => [t, [...hist].reverse().find((x) => x.t === t)]).filter(([, x]) => x)
    el.innerHTML = `<ul class="hist-lista">${ultimos.map(([t, x]) => `<li><span>${esc(NOME_CURTO[t])}</span><span>${esc(fmtValor(t, x.v))} <small>${esc(unidade(sexo, t))}</small></span><b>${fmtPts(pontos(sexo, t, x.v))}</b></li>`).join('')}</ul>
      <div class="hist-trava"><p><strong>Histórico completo e gráfico são da assinatura.</strong> Aqui você vê só o último resultado de cada teste.</p><a class="botao" href="#/assinar">Ver a assinatura</a></div>`
    return
  }
  let aba = 'nota'
  const desenhar = () => {
    const abas = ['nota', ...TESTES]
    const nomeAba = (a) => (a === 'nota' ? 'Nota' : NOME_CURTO[a])
    let serie
    let opcoes
    let linhaLista
    if (aba === 'nota') {
      serie = serieNota(hist, sexo)
      opcoes = { lo: 0, hi: 5, inverter: false, linhas: [{ valor: 3, rotulo: 'mínima 3,0', classe: 'min' }], fmt: (v) => fmtPts(v) }
      linhaLista = (p) => `<li><span>${diaLongo(p.q)}</span><span>média dos 5 testes</span><b>${fmtPts(p.v)}</b></li>`
    } else {
      serie = hist.filter((x) => x.t === aba).map((x) => ({ q: x.q, v: x.v }))
      const v2 = alvoValor(sexo, aba, 2)
      const v35 = alvoValor(sexo, aba, 3.5)
      const valores = [...serie.map((p) => p.v), v2, v35]
      const lo = Math.min(...valores)
      const hi = Math.max(...valores)
      const folga = (hi - lo) * 0.1 || 1
      opcoes = {
        lo: lo - folga,
        hi: hi + folga,
        inverter: aba === 'shuttle',
        linhas: [
          { valor: v2, rotulo: 'mínimo 2,0', classe: 'min' },
          { valor: v35, rotulo: 'meta 3,5', classe: 'meta' },
        ],
        fmt: (v) => fmtValor(aba, v),
      }
      linhaLista = (p) => `<li><span>${diaLongo(p.q)}</span><span>${esc(fmtValor(aba, p.v))} <small>${esc(unidade(sexo, aba))}</small></span><b>${fmtPts(pontos(sexo, aba, p.v))}</b></li>`
    }
    el.innerHTML = `
      <div class="hist-abas" role="tablist" aria-label="Qual teste">${abas.map((a) => `<button type="button" role="tab" aria-selected="${a === aba}" data-aba="${a}">${nomeAba(a)}</button>`).join('')}</div>
      ${
        serie.length
          ? `${grafico(serie, opcoes)}
             ${aba === 'shuttle' ? '<p class="mini">No shuttle, menos segundos é melhor: o gráfico sobe quando você melhora.</p>' : ''}
             <ul class="hist-lista">${[...serie].reverse().map(linhaLista).join('')}</ul>`
          : `<p class="mini">${aba === 'nota' ? 'A nota aparece quando você tiver resultado nos cinco testes.' : 'Nenhum resultado deste teste ainda.'}</p>`
      }`
    el.querySelectorAll('[data-aba]').forEach((b) =>
      b.addEventListener('click', () => {
        aba = b.dataset.aba
        desenhar()
      }),
    )
  }
  desenhar()
}
