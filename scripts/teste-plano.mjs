import { calcularPlano, frasePlano, lerData, diasAte, reservaDeRevisao } from '../src/nucleo/plano.js'
const agora = new Date(2026, 10, 8, 15, 0) // 08/11/2026 15h
const ts = (diasAtras, h = 10) => new Date(2026, 10, 8 - diasAtras, h).getTime()
const prova = (dias) => { const d = new Date(2026, 10, 8 + dias); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
let falhas = 0
const ok = (nome, cond, extra = '') => { if (!cond) { falhas++; console.log('FALHOU:', nome, extra) } else console.log('ok    ', nome) }

// datas
ok('lerData válida', lerData('2026-11-08')?.getDate() === 8)
ok('lerData inválida', lerData('2026-02-31') === null && lerData('abc') === null && lerData('') === null)
ok('diasAte hoje=0, amanhã=1, ontem=-1', diasAte(new Date(2026, 10, 8), agora) === 0 && diasAte(new Date(2026, 10, 9), agora) === 1 && diasAte(new Date(2026, 10, 7), agora) === -1)
ok('reserva: 100d->14, 20d->6, 3d->0', reservaDeRevisao(100) === 14 && reservaDeRevisao(20) === 6 && reservaDeRevisao(3) === 0)

// 1) 100 dias, 5 dias/sem, 140 blocos, nenhum lido: leitura = 86 dias; estudo = ceil(86*5/7)=62; meta = ceil(140/62)=3
let c = calcularPlano({ plano: { prova: prova(100), diasSemana: 5 }, total: 140, lidos: [], agora })
ok('meta 100d/140 blocos = 3', c.meta === 3 && c.diasDeLeitura === 86 && c.diasDeEstudo === 62 && c.restantes === 140, JSON.stringify(c))
ok('situação sem ritmo', c.situacao === 'sem-ritmo')

// 2) meta estável durante o dia: ler 2 blocos hoje não muda a meta
const lidosHoje = [ts(0, 9), ts(0, 11)]
const c2 = calcularPlano({ plano: { prova: prova(100), diasSemana: 5 }, total: 140, lidos: lidosHoje, agora })
ok('meta não muda depois de ler hoje', c2.meta === 3 && c2.feitoHoje === 2 && c2.restantes === 138, JSON.stringify(c2))

// 3) em dia pelo ritmo: 28 blocos nos últimos 14 dias (14/sem) -> 112 restantes / 14 = 8 semanas = 56 dias < 86
const lid = Array.from({ length: 28 }, (_, i) => ts(i % 14))
const c3 = calcularPlano({ plano: { prova: prova(100), diasSemana: 5 }, total: 140, lidos: lid, agora })
ok('em dia pelo ritmo', c3.situacao === 'em-dia', c3.situacao + ' ' + c3.previsaoPeloRitmo)

// 4) apertado: 4 blocos em 14 dias (2/sem) -> 136/2 = 68 semanas
const c4 = calcularPlano({ plano: { prova: prova(100), diasSemana: 5 }, total: 140, lidos: [ts(1), ts(2), ts(3), ts(4)], agora })
ok('apertado pelo ritmo', c4.situacao === 'apertado', c4.situacao)
ok('frase apertado menciona a data', /depois do prazo/.test(frasePlano(c4)))

// 5) prova em 10 dias: reserva 3, leitura 7 dias, 3 dias/sem -> estudo 3; 20 restantes -> meta 7
const c5 = calcularPlano({ plano: { prova: prova(10), diasSemana: 3 }, total: 20, lidos: [], agora })
ok('prova em 10 dias', c5.reserva === 3 && c5.diasDeLeitura === 7 && c5.diasDeEstudo === 3 && c5.meta === 7, JSON.stringify(c5))

// 6) reta final: prova em 2 dias
const c6 = calcularPlano({ plano: { prova: prova(2), diasSemana: 5 }, total: 20, lidos: [], agora })
ok('reta final', c6.situacao === 'reta-final' && c6.meta === 0)

// 7) prova passou, e prova hoje
ok('prova passou', calcularPlano({ plano: { prova: prova(-1) }, total: 20, lidos: [], agora }).situacao === 'passou')
ok('prova hoje = reta final', calcularPlano({ plano: { prova: prova(0) }, total: 20, lidos: [], agora }).situacao === 'reta-final')

// 8) concluído
ok('concluído', calcularPlano({ plano: { prova: prova(50) }, total: 3, lidos: [ts(1), ts(2), ts(3)], agora }).situacao === 'concluido')

// 9) sem data: meta fixa 2/dia, 140 blocos, 5 dias/sem -> 70 dias de estudo -> 98 dias corridos
const c9 = calcularPlano({ plano: { prova: null, diasSemana: 5, metaDia: 2 }, total: 140, lidos: [], agora })
ok('sem data: meta 2, 70 dias de estudo', c9.meta === 2 && c9.diasDeEstudo === 70 && c9.modo === 'livre', JSON.stringify(c9))
ok('sem data: previsão 98 dias', diasAte(c9.previsaoPeloPlano, agora) === 98, String(diasAte(c9.previsaoPeloPlano, agora)))

// 10) plano nulo / valores esquisitos não quebram
const c10 = calcularPlano({ plano: null, total: 10, lidos: [], agora })
ok('plano nulo usa padrão', c10.meta === 2 && c10.diasSemana === 5)
const c11 = calcularPlano({ plano: { prova: prova(30), diasSemana: 99, metaDia: -4 }, total: 0, lidos: [], agora })
ok('total 0 não quebra', c11 && Number.isFinite(c11.meta))
console.log(falhas ? `\n${falhas} FALHA(S)` : '\ntudo certo')
process.exit(falhas ? 1 : 0)
