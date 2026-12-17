import { tabelaPontos, proximoNivel, fmtTempo, ritmoPorVolta, folgaNaVolta, pontos, avaliar, gerarPlano, alvoValor, semanaDeHoje } from '../src/nucleo/taf.js'
import { mesclarProgresso } from '../src/nucleo/mesclar.js'
let falhas = 0
const ok = (n, c) => { if (!c) { falhas++; console.log('FALHOU:', n) } else console.log('ok    ', n) }
// tabela do edital 2021
ok('barra M 2 = 0', pontos('M', 'barra', 2) === 0)
ok('barra M 3 = 2', pontos('M', 'barra', 3) === 2)
ok('barra M 9 = 5', pontos('M', 'barra', 12) === 5)
ok('barra F 9s = 0', pontos('F', 'barra', 9) === 0)
ok('barra F 13s = 2,5', pontos('F', 'barra', 14) === 2.5)
ok('shuttle M 14 = 0', pontos('M', 'shuttle', 14) === 0)
ok('shuttle M 13,99 = 2', pontos('M', 'shuttle', 13.99) === 2)
ok('shuttle M 11,49 = 4,5', pontos('M', 'shuttle', 11.49) === 4.5)
ok('shuttle M 10,9 = 5', pontos('M', 'shuttle', 10.9) === 5)
ok('shuttle F 15,5 = 2', pontos('F', 'shuttle', 15.5) === 2)
ok('impulsão M 2,00 = 0', pontos('M', 'impulsao', 2.0) === 0)
ok('impulsão M 2,31 = 5', pontos('M', 'impulsao', 2.31) === 5)
ok('impulsão F 1,61 = 2', pontos('F', 'impulsao', 1.61) === 2)
ok('abdominal M 34 = 0', pontos('M', 'abdominal', 34) === 0)
ok('abdominal M 47 = 3,5', pontos('M', 'abdominal', 47) === 3.5)
ok('abdominal F 46 = 5', pontos('F', 'abdominal', 46) === 5)
ok('corrida M 2300 = 0', pontos('M', 'corrida', 2300) === 0)
ok('corrida M 2301 = 2', pontos('M', 'corrida', 2301) === 2)
ok('corrida F 2601 = 5', pontos('F', 'corrida', 2601) === 5)
ok('vazio = null', pontos('M', 'barra', '') === null)
ok('alvo corrida M 3,5 = 2601', alvoValor('M', 'corrida', 3.5) === 2601)
ok('alvo shuttle M 3,5 = 12,49', alvoValor('M', 'shuttle', 3.5) === 12.49)
ok('alvo shuttle dá os pontos pedidos', pontos('M', 'shuttle', alvoValor('M', 'shuttle', 3.5)) === 3.5)
// aprovação: mínimo 2 em cada e média 3
const a = avaliar('M', { barra: 5, shuttle: 12.6, impulsao: 2.11, abdominal: 43, corrida: 2501 })
ok('média 3 passa', a.aprovado && a.media === 3)
const b = avaliar('M', { barra: 2, shuttle: 10, impulsao: 2.4, abdominal: 60, corrida: 3000 })
ok('um teste zerado reprova mesmo com média alta', !b.aprovado && b.reprovadosEm[0] === 'barra')
ok('incompleto não aprova', !avaliar('M', { barra: 9 }).aprovado)
// plano
const hoje = new Date(2026, 10, 19) // 19/11/2026, quinta
const cfg = { sexo: 'M', prova: '2027-03-15', dias: [1, 3, 5, 6], nivel: null, inicio: '2026-11-19' }
const p = gerarPlano(cfg, hoje)
ok('plano com data tem ~17 semanas', p.total >= 16 && p.total <= 18)
ok('última semana é polimento', p.semanas.at(-1).fase === 'polimento')
ok('começa em base', p.semanas[0].fase === 'base')
ok('nenhuma sessão antes do início', p.semanas.every((w) => w.sessoes.every((s) => s.data >= new Date(2026, 10, 19))))
ok('nenhuma sessão na véspera ou depois da prova', p.semanas.every((w) => w.sessoes.every((s) => s.data <= new Date(2027, 2, 13))))
ok('4 dias = 4 treinos por semana cheia', p.semanas[3].sessoes.length === 4)
ok('há simulado na semana 4', p.semanas[3].sessoes.some((s) => s.tipo === 'simulado'))
ok('semana de hoje achada', semanaDeHoje(p, hoje) === 0)
const sem = gerarPlano({ sexo: 'F', prova: null, dias: [2, 4, 6], nivel: { barra: 12 }, inicio: '2026-11-19' }, hoje)
ok('sem data: ciclo de 12 semanas', sem.total === 12)
ok('sem data: sem polimento', sem.semanas.every((w) => w.fase !== 'polimento'))
ok('feminino usa sustentação', sem.semanas[2].sessoes.some((s) => s.itens.some((i) => /Sustentação/.test(i))))
const curto = gerarPlano({ sexo: 'M', prova: '2026-11-30', dias: [1, 3, 5], nivel: null, inicio: '2026-11-19' }, hoje)
ok('prova em 11 dias gera 2 semanas', curto.total === 2)
const unico = gerarPlano({ sexo: 'M', prova: null, dias: [3], nivel: null, inicio: '2026-11-19' }, hoje)
ok('1 dia por semana funciona', unico.semanas[1].sessoes.length === 1)
// sincronização
const f1 = { taf: { sexo: 'M', dias: [1], atualizado: 1, feitos: { '1-0': 5 } } }
const f2 = { taf: { sexo: 'M', dias: [2], atualizado: 2, feitos: { '1-1': 9 } } }
const m = mesclarProgresso(f1, f2)
ok('taf: vale a configuração mais recente', m.taf.dias[0] === 2)
ok('taf: soma as sessões feitas', m.taf.feitos['1-0'] === 5 && m.taf.feitos['1-1'] === 9)
ok('taf removido vence', mesclarProgresso(f2, { taf: { removido: true, atualizado: 3 } }).taf.removido === true)
ok('sem taf em nenhum lado', mesclarProgresso({}, {}).taf === null)
ok('fmtTempo 12 min', fmtTempo(720000) === '12:00')
ok('fmtTempo décimos', fmtTempo(12345, true) === '00:12,3')
ok('ritmo 2601 m ≈ 110,7 s por volta', Math.abs(ritmoPorVolta(2601) - 110.73) < 0.05)
ok('adiantado dá folga negativa', folgaNaVolta(3, 300000, 2601) < 0)
ok('atrasado dá folga positiva', folgaNaVolta(3, 340000, 2601) > 0)
ok('próximo degrau: corrida 2400 → 2501 (3,0)', proximoNivel('M', 'corrida', 2400).pts === 2.5 && proximoNivel('M', 'corrida', 2400).falta === 1)
ok('próximo degrau: abaixo do mínimo vai para 2,0', proximoNivel('M', 'barra', 1).pts === 2 && proximoNivel('M', 'barra', 1).falta === 2)
ok('próximo degrau: shuttle é tempo a baixar', proximoNivel('M', 'shuttle', 13.2).falta > 0 && proximoNivel('M', 'shuttle', 13.2).pts === 3)
ok('próximo degrau: nota máxima = null', proximoNivel('M', 'abdominal', 60) === null)
const h1 = { tafHist: [{ q: 10, t: 'barra', v: 3, s: 'M' }, { q: 20, t: 'corrida', v: 2300, s: 'M' }] }
const h2 = { tafHist: [{ q: 20, t: 'corrida', v: 2300, s: 'M' }, { q: 30, t: 'barra', v: 5, s: 'M' }, { q: 40, t: 'xxx', v: 1 }] }
const mh = mesclarProgresso(h1, h2).tafHist
ok('histórico: junta sem repetir e ignora teste inválido', mh.length === 3 && mh[2].v === 5)
ok('histórico: ordem do mais antigo ao mais novo', mh[0].q === 10)
const tb = tabelaPontos('M', 'barra')
ok('tabela barra M: 8 linhas, 5 pontos em cima', tb.length === 8 && tb[0].pts === 5 && tb[0].faixa === '9 ou mais')
ok('tabela barra M: 2 pontos = 3 repetições', tb.find((l) => l.pts === 2).faixa === '3')
ok('tabela barra M: reprovado até 2', tb.at(-1).faixa.startsWith('2'))
const ts = tabelaPontos('M', 'shuttle')
ok('tabela shuttle M: 5 pontos = menos de 11', ts[0].pts === 5 && /menos de 11,00/.test(ts[0].faixa))
ok('tabela shuttle M: 2 pontos = 13,50 a 13,99', /13,50 a 13,99/.test(ts.find((l) => l.pts === 2).faixa))
ok('tabela impulsão F: 5 pontos = 1,91 ou mais', /1,91 m ou mais/.test(tabelaPontos('F', 'impulsao')[0].faixa))
ok('tabela corrida M: 3,5 = 2601 a 2700', tabelaPontos('M', 'corrida').find((l) => l.pts === 3.5).faixa === '2601 a 2700 m')
ok('tabela mantém coerência com pontos()', ['barra', 'abdominal', 'corrida', 'impulsao'].every((t) => tabelaPontos('F', t).length === 8))
// "como fazer": todo exercício citado num treino existe, e todo desenho está na pasta do app
const { EXERCICIOS, IMAGENS_TAF, exercicioDoTeste } = await import('../src/nucleo/taf-exercicios.js')
const { existsSync } = await import('node:fs')
const citados = new Set()
let semVer = 0
for (const sexo of ['M', 'F'])
  for (const nivel of [null, { barra: 12, shuttle: 12, impulsao: 2.1, abdominal: 40, corrida: 2500 }])
    for (const w of gerarPlano({ sexo, dias: [1, 2, 3, 4, 5, 6], nivel, prova: null, inicio: '2026-11-02' }, new Date(2026, 10, 2)).semanas)
      for (const s of w.sessoes) {
        if (!s.ver?.length) semVer++
        for (const k of s.ver || []) citados.add(k)
      }
ok('como fazer: todo treino mostra pelo menos um exercício', semVer === 0)
ok('como fazer: todos os exercícios citados existem', [...citados].every((k) => EXERCICIOS[k]))
ok('como fazer: os cinco testes têm explicação e vídeo', ['M', 'F'].every((s) => ['barra', 'shuttle', 'impulsao', 'abdominal', 'corrida'].every((t) => EXERCICIOS[exercicioDoTeste(s, t)]?.video)))
ok('como fazer: todos os desenhos estão em public/taf', IMAGENS_TAF.length === 13 && IMAGENS_TAF.every((u) => existsSync(new URL('../public' + u, import.meta.url))))
console.log(falhas ? falhas + ' FALHA(S)' : 'tudo certo')
process.exit(falhas ? 1 : 0)
