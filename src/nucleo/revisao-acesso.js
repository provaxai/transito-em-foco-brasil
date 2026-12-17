// Revisão de erros e acesso: quem perdeu o acesso (fim do teste grátis, por exemplo) tem erros guardados de aulas que não consegue
// mais abrir. O contador do menu e a tela de revisão só devem contar o que dá para refazer; o resto fica guardado até o acesso voltar.
import { COBRANCA, AULAS_GRATIS } from './config.js'
import { temAcesso } from './acesso.js'
import { idsParaRevisar } from './armazenamento.js'
import { soLiberadas } from './id-questao.js'

/** Questões para revisar hoje que o aluno consegue abrir agora. */
export const idsParaRevisarLiberadas = () => soLiberadas(idsParaRevisar(), { acessoCompleto: !COBRANCA || temAcesso(), aulasGratis: AULAS_GRATIS })

/** Quantas questões vencidas ficam guardadas porque a aula delas não está no acesso atual. */
export const revisaoBloqueada = () => idsParaRevisar().length - idsParaRevisarLiberadas().length
