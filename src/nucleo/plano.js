// Plano de estudos: dada a data da prova e quantos dias por semana o aluno estuda, calcula quantos blocos ler por dia.
// Funções puras (sem acesso ao navegador): dá para testar com um script do Node.
//
// Ideias do cálculo:
//  - a unidade é o "bloco" (um pedaço de aula); vale como estudado o bloco marcado como lido;
//  - os últimos dias antes da prova ficam reservados para revisão, flashcards e simulados (não entram na leitura);
//  - a meta de hoje não muda durante o dia: parte do que faltava de manhã (restantes + o que já foi feito hoje).

export const RESERVA_MAXIMA_DIAS = 14
const DIA = 86400000

const meiaNoite = (d) => {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}

/** Lê "AAAA-MM-DD" como data local (meia-noite). Devolve null se o texto não for uma data válida. */
export function lerData(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''))
  if (!m) return null
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  return d.getFullYear() === Number(m[1]) && d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[3]) ? d : null
}

/** Dias de calendário de hoje até a data (0 = hoje; negativo = já passou). */
export const diasAte = (data, agora = new Date()) => Math.round((meiaNoite(data) - meiaNoite(agora)) / DIA)

const somarDias = (agora, n) => {
  const d = meiaNoite(agora)
  d.setDate(d.getDate() + Math.ceil(n))
  return d
}

/** Quantos dias do fim ficam reservados para revisão: até 14, mas nunca mais de 30% do tempo que resta. */
export const reservaDeRevisao = (diasParaProva) => Math.max(0, Math.min(RESERVA_MAXIMA_DIAS, Math.floor(diasParaProva * 0.3)))

/**
 * @param plano  { prova: 'AAAA-MM-DD' | null, diasSemana: 1..7, metaDia: 1..10 } (ou null)
 * @param total  quantos blocos o aluno tem liberados
 * @param lidos  lista com a hora (timestamp) em que cada bloco liberado foi marcado como lido
 * @param agora  data de hoje (para testes)
 */
export function calcularPlano({ plano, total, lidos, agora = new Date() }) {
  const inicioHoje = meiaNoite(agora).getTime()
  const feitoHoje = lidos.filter((t) => t >= inicioHoje).length
  const restantes = Math.max(0, total - lidos.length)
  const diasSemana = Math.min(7, Math.max(1, Number(plano?.diasSemana) || 5))
  const prova = lerData(plano?.prova)

  // ritmo real: blocos lidos nos últimos 14 dias (incluindo hoje) por semana
  const limite14 = inicioHoje - 13 * DIA
  const ultimos14 = lidos.filter((t) => t >= limite14).length
  const porSemana = ultimos14 / 2
  const previsaoPeloRitmo = restantes === 0 ? null : porSemana > 0 ? somarDias(agora, (restantes / porSemana) * 7) : null

  const base = { total, lidos: lidos.length, restantes, feitoHoje, diasSemana, ritmoPorSemana: porSemana, previsaoPeloRitmo }

  if (restantes === 0 && total > 0) return { ...base, modo: prova ? 'data' : 'livre', situacao: 'concluido', meta: 0, diasParaProva: prova ? diasAte(prova, agora) : null }

  // com data de prova
  if (prova) {
    const diasParaProva = diasAte(prova, agora)
    if (diasParaProva < 0) return { ...base, modo: 'data', situacao: 'passou', meta: 0, diasParaProva }
    const reserva = reservaDeRevisao(diasParaProva)
    const diasDeLeitura = Math.max(0, diasParaProva - reserva)
    const limiteLeitura = somarDias(agora, diasDeLeitura)
    // na última semana não se começa conteúdo novo: só revisão, flashcards e simulados
    if (diasParaProva < 7 || diasDeLeitura === 0) return { ...base, modo: 'data', situacao: 'reta-final', meta: 0, diasParaProva, reserva, diasDeLeitura, limiteLeitura }
    const diasDeEstudo = Math.max(1, Math.ceil((diasDeLeitura * diasSemana) / 7))
    const meta = Math.max(1, Math.ceil((restantes + feitoHoje) / diasDeEstudo))
    const noRitmo = previsaoPeloRitmo && previsaoPeloRitmo <= limiteLeitura
    return {
      ...base,
      modo: 'data',
      situacao: previsaoPeloRitmo ? (noRitmo ? 'em-dia' : 'apertado') : 'sem-ritmo',
      meta,
      diasParaProva,
      reserva,
      diasDeLeitura,
      diasDeEstudo,
      limiteLeitura,
    }
  }

  // sem data: o aluno escolhe quantos blocos por dia quer estudar
  const meta = Math.min(10, Math.max(1, Number(plano?.metaDia) || 2))
  const diasDeEstudo = Math.ceil((restantes + feitoHoje) / meta)
  const previsaoPeloPlano = somarDias(agora, Math.ceil((diasDeEstudo * 7) / diasSemana))
  return { ...base, modo: 'livre', situacao: 'livre', meta, diasDeEstudo, previsaoPeloPlano }
}

/** "12/03/2027" */
export const dataCurta = (d) => d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })

/** Frase curta de situação, em linguagem simples. */
export function frasePlano(c) {
  switch (c.situacao) {
    case 'concluido':
      return 'Você já estudou todos os blocos. Agora é revisão, flashcards e simulados.'
    case 'passou':
      return 'A data da prova já passou. Atualize o plano com a nova data.'
    case 'reta-final':
      return 'Reta final: pare de ler conteúdo novo e foque em revisão, flashcards e simulados.'
    case 'em-dia':
      return `No seu ritmo dos últimos 14 dias, você termina a leitura até ${dataCurta(c.previsaoPeloRitmo)}. Dentro do prazo.`
    case 'apertado':
      return `No ritmo dos últimos 14 dias, você terminaria só em ${dataCurta(c.previsaoPeloRitmo)}, depois do prazo. Tente cumprir a meta de cada dia.`
    case 'sem-ritmo':
      return 'Marque alguns blocos como lidos e o app mostra se o seu ritmo cabe no prazo.'
    default:
      return `Cumprindo a meta, você termina a leitura em cerca de ${dataCurta(c.previsaoPeloPlano)}.`
  }
}
