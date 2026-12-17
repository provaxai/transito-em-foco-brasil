import { mesclarProgresso, mesclarCaderno, mesclarDocumentos } from '../src/nucleo/mesclar.js'
let falhas = 0
const ok = (n, c) => { if (!c) { falhas++; console.log('FALHOU:', n) } else console.log('ok    ', n) }
const velho = { plano: { prova: '2027-01-10', diasSemana: 5, metaDia: 2, atualizado: 1000 } }
const novo = { plano: { prova: '2027-03-01', diasSemana: 4, metaDia: 2, atualizado: 2000 } }
ok('vale o plano mais recente', mesclarProgresso(velho, novo).plano.prova === '2027-03-01')
ok('ordem não importa', mesclarProgresso(novo, velho).plano.prova === '2027-03-01')
ok('só um lado tem plano', mesclarProgresso({}, novo).plano.diasSemana === 4)
ok('nenhum lado tem plano', mesclarProgresso({}, {}).plano === null)
const removido = { plano: { removido: true, atualizado: 3000 } }
ok('remoção mais recente vence', mesclarProgresso(novo, removido).plano.removido === true)
ok('plano criado depois da remoção vence', mesclarProgresso({ plano: { prova: null, diasSemana: 5, metaDia: 2, atualizado: 4000 } }, removido).plano.removido !== true)
ok('o resto continua mesclando', mesclarProgresso({ lidos: { a: 5 } }, { lidos: { a: 9, b: 1 } }).lidos.a === 9)
// caderno (favoritas e anotações)
const c1 = { 'a1-q01': { fav: true, nota: 'olhar o art. 1', atualizado: 1000 } }
const c2 = { 'a1-q01': { fav: false, nota: 'olhar o art. 1', atualizado: 2000 }, 'a2-q05': { fav: true, nota: '', atualizado: 500 } }
ok('caderno: vale o registro mais recente', mesclarCaderno(c1, c2)['a1-q01'].fav === false)
ok('caderno: ordem não importa', mesclarCaderno(c2, c1)['a1-q01'].fav === false)
ok('caderno: junta questões dos dois lados', Object.keys(mesclarCaderno(c1, c2)).length === 2)
ok('caderno: nuvem sem caderno', mesclarCaderno(c1, undefined)['a1-q01'].nota === 'olhar o art. 1')
ok('caderno: anotação limitada a 600 letras', mesclarCaderno({ x1: { fav: false, nota: 'a'.repeat(5000), atualizado: 1 } }, null).x1.nota.length === 600)
ok('caderno: lixo da nuvem não entra', Object.keys(mesclarCaderno({ '<script>': { fav: true, nota: 'x', atualizado: 1 }, ok1: 'texto', ok2: null }, [1, 2])).length === 0)
ok('caderno: nota que não é texto vira vazia', mesclarCaderno({ q1: { fav: 'sim', nota: { a: 1 }, atualizado: 5 } }, null).q1.nota === '' && mesclarCaderno({ q1: { fav: 'sim', nota: 1, atualizado: 5 } }, null).q1.fav === false)
ok('caderno: documento antigo da nuvem (sem caderno) mantém o local', mesclarDocumentos({ progresso: {}, cartoes: {}, caderno: c1 }, { v: 1, progresso: {}, cartoes: {} }).caderno['a1-q01'].fav === true)
ok('flashcards: dias estudados juntam pelo maior valor', (() => { const m = mesclarProgresso({ diasCartoes: { '2026-12-01': 5, '2026-12-02': 2 } }, { diasCartoes: { '2026-12-01': 9, '2026-11-30': 4 } }).diasCartoes; return m['2026-12-01'] === 9 && m['2026-12-02'] === 2 && m['2026-11-30'] === 4 })())
ok('flashcards: a meta mais recente vale', mesclarProgresso({ metaCartoes: { valor: 20, atualizado: 5 } }, { metaCartoes: { valor: 50, atualizado: 9 } }).metaCartoes.valor === 50)
ok('flashcards: sem meta dos dois lados fica nulo e sem dias vazio', (() => { const m = mesclarProgresso({}, {}); return m.metaCartoes === null && Object.keys(m.diasCartoes).length === 0 })())
ok('flashcards: marca de difícil sobrevive à junção e a desmarcação mais recente vence', (() => { const a = { c001: { fav: false, dif: true, nota: '', atualizado: 5 } }; const b = { c001: { fav: false, nota: 'lembrar', atualizado: 9 }, f10: { fav: false, dif: true, nota: '', atualizado: 1 } }; const m = mesclarCaderno(a, b); return m.c001.dif === undefined && m.c001.nota === 'lembrar' && m.f10.dif === true && mesclarCaderno(b, { c001: { dif: true, atualizado: 20 } }).c001.dif === true })())
console.log(falhas ? falhas + ' FALHA(S)' : 'tudo certo')
process.exit(falhas ? 1 : 0)
