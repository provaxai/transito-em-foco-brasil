// Monta a amostra grátis da busca e dos flashcards. Usado no build (proteger-conteudo.mjs) e no servidor de desenvolvimento (vite.config.js).
export const GRATIS = ['aula-01'] // mesmo valor de src/nucleo/config.js e api/_conteudo.js
export const QTD_CARTOES_GRATIS = 20

export function buscaGratis(busca) {
  return { ...busca, itens: busca.itens.filter((i) => GRATIS.includes(i.a)) }
}

export function cartoesGratis(dados) {
  const escolhidos = dados.cartoes.filter((c) => GRATIS.includes(c.aula))
  // um de cada tema por vez, para a amostra mostrar a variedade
  const porTema = new Map()
  for (const c of dados.cartoes.filter((x) => !GRATIS.includes(x.aula) && x.tipo !== 'resumo')) porTema.set(c.tema, [...(porTema.get(c.tema) || []), c])
  // a amostra de números e prazos continua com 20 cartões; os de resumo da Aula 1 vêm além disso
  const numeros = () => escolhidos.filter((c) => c.tipo !== 'resumo').length
  while (numeros() < QTD_CARTOES_GRATIS && [...porTema.values()].some((l) => l.length)) {
    for (const lista of porTema.values()) {
      if (numeros() >= QTD_CARTOES_GRATIS) break
      if (lista.length) escolhidos.push(lista.shift())
    }
  }
  const temasUsados = new Set(escolhidos.map((c) => c.tema))
  return { ...dados, temas: dados.temas.filter((t) => temasUsados.has(t.id)), cartoes: escolhidos }
}
