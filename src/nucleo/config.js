// Cobrança. Enquanto VITE_COBRANCA não for "1" (no build), o app continua 100% aberto, como sempre foi.
// Para ligar: na Cloudflare, no Worker prova-x, em Settings > Build > Variables, criar VITE_COBRANCA=1 e publicar de novo. O build então tira do site as aulas pagas (ver scripts/proteger-conteudo.mjs) e o app passa a pedir a assinatura.
// (o "?." deixa o arquivo funcionar também nos testes que rodam no Node, onde import.meta.env não existe)
const ENV = import.meta.env || {}
export const COBRANCA = ENV.VITE_COBRANCA === '1'

// Aulas liberadas para quem ainda não assina (a amostra). O mesmo valor está em api/_conteudo.js e scripts/proteger-conteudo.mjs.
export const AULAS_GRATIS = ['aula-01']

// Treino do TAF: quem não assina usa uma amostra (nota dos 5 testes, cronômetros, regras dos testes e as primeiras semanas do plano).
// O plano completo e o histórico com gráfico são da assinatura. Para mudar a amostra, mexa só aqui.
export const TAF_SEMANAS_GRATIS = 1

export const GARANTIA_DIAS = 7

// E-mail de suporte mostrado nas páginas de termos. Se ficar vazio, as páginas mandam o aluno para o suporte da Hotmart.
export const SUPORTE_EMAIL = 'contato@provaxai.com.br'

// ID do Pixel da Meta (Gerenciador de Eventos > Fontes de dados > seu Pixel). Fica vazio até você ter o ID: enquanto estiver vazio,
// nada é carregado e o aviso de cookies não aparece. Para ligar, preencha aqui E em public/prf/pixel.js (a página de vendas tem a própria cópia).
export const META_PIXEL_ID = '1803753087555620'

// Preços mostrados na tela de assinatura. O valor que vale é o que está cadastrado na Hotmart (produto 8900120): mantenha os dois iguais.
// Os links são as páginas de pagamento de cada plano na Hotmart (são públicos, como qualquer link de venda).
// Preço único: R$ 67,00, 1 ano de acesso, pagamento único (plano "Acesso 1 ano", oferta 3q68ttm5), sem mensalidade nem renovação.
export const PLANOS = [
  { id: 'acesso-1-ano', nome: 'Acesso por 1 ano', preco: 'R$ 67,00', detalhe: 'pagamento único · sem mensalidade · ou 12x de R$ 6,93* no cartão (*com acréscimo, total R$ 83,16)', link: 'https://pay.hotmart.com/X108364520Q?off=3q68ttm5', destaque: true },
]
