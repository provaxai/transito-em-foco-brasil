// Como se faz cada exercício do TAF: desenhos (começo e fim do movimento), dicas e o vídeo oficial do teste.
//
// Desenhos: RepDB (https://github.com/RepDB/exercise-dataset), plano grátis, com uso comercial dentro do app.
// A condição é mostrar o crédito "Exercise data by RepDB (repdb.co)" com link (CREDITO abaixo) numa tela
// de créditos ou "Sobre" (está na tela Sobre, em legal.js: NÃO remover enquanto usar os desenhos) e não
// redistribuir o conjunto. Os arquivos estão em public/taf/.
// Vídeos: os oficiais do Cebraspe do concurso PRF 2021, só por link (não copiamos os arquivos).
// Endereços conferidos em https://www.cebraspe.org.br/concursos/prf_21 em 26/11/2026.
import { DICAS } from './taf.js'

export const CREDITO = { texto: 'Exercise data by RepDB (repdb.co)', url: 'https://repdb.co' }

const CDN = 'https://cdn.cebraspe.org.br/concursos/prf_21/arquivos/'
export const VIDEOS = {
  barra: { url: `${CDN}2_BARRA_2_COMPRIMIDO.MP4`, mb: 28 },
  shuttle: { url: `${CDN}3_SHUTTLE_3_COMPRIMIDO.MP4`, mb: 25 },
  impulsao: { url: `${CDN}Impulsao.mp4`, mb: 41 },
  abdominal: { url: `${CDN}5_ABDOMINAL_5_COMPRIMIDO.MP4`, mb: 20 },
  corrida: { url: `${CDN}6_CORRIDA_6_COMPRIMIDO.MP4`, mb: 22 },
}

export const EXERCICIOS = {
  barra: {
    nome: 'Barra fixa',
    imagens: ['pull-up-start', 'pull-up-peak'],
    comoFazer: ['Comece pendurado, com os cotovelos esticados.', 'Puxe até o queixo passar da barra, sem balançar o corpo.', 'Desça com controle até esticar os braços de novo.'],
    naProva: [DICAS.barra[0], DICAS.barra[1], DICAS.barra[2]],
    video: 'barra',
  },
  sustentacao: {
    nome: 'Sustentação na barra',
    imagens: ['flexed-arm-hang-main'],
    comoFazer: ['Suba com ajuda de um degrau até o queixo ficar acima da barra.', 'Segure a posição, com o corpo parado e o abdômen firme, sem encostar o queixo.', 'Desça com controle quando não conseguir mais manter o queixo acima.'],
    naProva: [DICAS.barra[0], DICAS.barra[3]],
    video: 'barra',
  },
  negativa: {
    nome: 'Negativa na barra',
    imagens: ['negative-pull-ups-start', 'negative-pull-ups-peak'],
    comoFazer: ['Suba com ajuda (degrau ou elástico) até o queixo passar da barra.', 'Desça bem devagar, em cerca de 5 segundos, até os cotovelos esticarem.', 'Volte a subir com ajuda e repita.'],
  },
  abdominal: {
    nome: 'Abdominal',
    imagens: ['sit-ups-start', 'sit-ups-peak'],
    atencao: 'No desenho o cotovelo não chega ao joelho. Na prova, os cotovelos precisam tocar a parte de cima dos joelhos.',
    comoFazer: ['Deite com os joelhos dobrados e os braços cruzados no peito.', 'Suba até os cotovelos tocarem os joelhos.', 'Desça até as escápulas encostarem no chão.'],
    naProva: DICAS.abdominal,
    video: 'abdominal',
  },
  prancha: {
    nome: 'Prancha',
    imagens: ['plank-main'],
    comoFazer: ['Apoie os antebraços e as pontas dos pés, com os cotovelos embaixo dos ombros.', 'Mantenha o corpo em linha reta, sem deixar o quadril cair nem subir.', 'Respire normalmente enquanto segura a posição.'],
  },
  agachamento: {
    nome: 'Agachamento com salto',
    imagens: ['jump-squat-start', 'jump-squat-peak'],
    comoFazer: ['Agache com o tronco firme e os pés na largura dos ombros.', 'Salte para cima, esticando o corpo.', 'Caia suave, dobrando os joelhos, e já desça para a próxima repetição.'],
  },
  afundo: {
    nome: 'Afundo',
    imagens: ['lunge-start', 'lunge-peak'],
    comoFazer: ['Em pé, dê um passo largo à frente.', 'Desça até os dois joelhos ficarem perto de 90 graus, com o tronco reto.', 'Volte à posição inicial e troque de perna.'],
  },
  shuttle: {
    nome: 'Shuttle run (ir e vir)',
    imagens: [],
    comoFazer: ['Marque duas linhas a 9,14 m uma da outra.', 'Corra, pegue um objeto pequeno, volte e coloque no chão sem jogar.', 'Abaixe o corpo ao depositar o objeto, em vez de soltá-lo de cima.'],
    naProva: DICAS.shuttle,
    video: 'shuttle',
  },
  impulsao: {
    nome: 'Impulsão horizontal',
    imagens: [],
    comoFazer: ['Pare atrás da linha, com os pés paralelos.', 'Leve os braços para trás, dobre os joelhos e salte para a frente com os dois pés.', 'Puxe os joelhos no ar e caia firme, sem ir para trás.'],
    naProva: DICAS.impulsao,
    video: 'impulsao',
  },
  corrida: {
    nome: 'Corrida',
    imagens: ['running-main'],
    comoFazer: ['Corra com o tronco levemente inclinado e os ombros soltos.', 'Comece num ritmo que dê para manter até o fim.', 'Aumente a distância aos poucos, semana a semana.'],
    naProva: DICAS.corrida,
    video: 'corrida',
  },
}

export const caminhoImagem = (nome) => `/taf/${nome}.webp`

/** Todas as imagens, para guardar no aparelho e funcionar sem internet. */
export const IMAGENS_TAF = [...new Set(Object.values(EXERCICIOS).flatMap((e) => e.imagens))].map(caminhoImagem)

/** Exercício que mostra um teste do exame: no feminino, a barra é a sustentação. */
export const exercicioDoTeste = (sexo, teste) => (teste === 'barra' && sexo === 'F' ? 'sustentacao' : teste)
