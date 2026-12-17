// De qual aula é uma questão: o código da questão começa com o número da aula (a9-q53 é da aula-09).
// Código puro (sem acesso ao navegador): dá para testar com um script do Node.

/** "a9-q53" vira "aula-09". Devolve null se o código não segue esse padrão. */
export function aulaDoIdQuestao(id) {
  const m = /^a(\d+)-/.exec(String(id))
  return m ? `aula-${m[1].padStart(2, '0')}` : null
}

/** Só os códigos que o aluno consegue abrir agora: com acesso completo, todos; sem ele, só os das aulas grátis. */
export function soLiberadas(ids, { acessoCompleto, aulasGratis }) {
  return acessoCompleto ? ids : ids.filter((id) => aulasGratis.includes(aulaDoIdQuestao(id)))
}
