// Revisão de erros e acesso: de qual aula é cada questão e o que o aluno sem acesso completo consegue refazer.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { aulaDoIdQuestao, soLiberadas } from '../src/nucleo/id-questao.js'

assert.equal(aulaDoIdQuestao('a9-q53'), 'aula-09')
assert.equal(aulaDoIdQuestao('a44-q031'), 'aula-44')
assert.equal(aulaDoIdQuestao('a1-p3'), 'aula-01')
assert.equal(aulaDoIdQuestao('c12'), null)
assert.equal(aulaDoIdQuestao(''), null)

const ids = ['a1-q1', 'a2-q1', 'a30-q9']
assert.deepEqual(soLiberadas(ids, { acessoCompleto: true, aulasGratis: ['aula-01'] }), ids, 'com acesso completo, tudo abre')
assert.deepEqual(soLiberadas(ids, { acessoCompleto: false, aulasGratis: ['aula-01'] }), ['a1-q1'], 'sem acesso, só as aulas grátis')
assert.deepEqual(soLiberadas(ids, { acessoCompleto: false, aulasGratis: [] }), [], 'sem acesso e sem aula grátis, nada abre')

// todo código de questão do curso aponta para a aula em que ele está (o índice do curso é a verdade)
const indice = JSON.parse(readFileSync(new URL('../public/conteudo/legislacao-transito/indice.json', import.meta.url), 'utf8'))
let n = 0
for (const [aulaId, a] of Object.entries(indice.aulas)) for (const b of a.blocos) for (const id of b.qs) { assert.equal(aulaDoIdQuestao(id), aulaId, `${id} deveria ser de ${aulaId}`); n += 1 }
assert.ok(n > 5000)
console.log(`teste-id-questao: ok (${n} questões conferidas)`)
