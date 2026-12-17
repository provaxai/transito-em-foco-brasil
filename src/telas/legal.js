import { GARANTIA_DIAS, SUPORTE_EMAIL, META_PIXEL_ID } from '../nucleo/config.js'
import { esc } from '../nucleo/ui.js'
import { CREDITO } from '../nucleo/taf-exercicios.js'

// Páginas de texto: sobre, termos, privacidade, reembolso e como instalar no celular.
// Os textos são escritos em linguagem simples.

// Frase sobre anúncios: só muda se o Pixel da Meta estiver ligado em config.js
const TEXTO_PIXEL = META_PIXEL_ID
  ? 'Só se você aceitar no aviso de cookies, usamos o <strong>Pixel da Meta</strong> (Facebook e Instagram) para medir se os nossos anúncios funcionam: ele registra que você visitou uma página, fez o teste de 2 minutos, deixou o seu contato, abriu uma aula ou tocou num plano de assinatura, e a Meta recebe essas informações junto com os dados do seu navegador (como o endereço de IP). Se você recusar, nada é carregado. Você pode mudar a escolha a qualquer momento no link “Cookies”, no rodapé.'
  : 'Não usamos cookies de publicidade.'

const ATUALIZADO = 'dezembro de 2026'

const contato = () =>
  SUPORTE_EMAIL
    ? `Fale com a gente pelo e-mail <a href="mailto:${esc(SUPORTE_EMAIL)}">${esc(SUPORTE_EMAIL)}</a>. Respondemos em até 2 dias úteis.`
    : 'Para falar com a gente, use o canal de suporte que aparece na sua compra na Hotmart.'

const PAGINAS = {
  sobre: {
    titulo: 'Sobre o Prova X',
    corpo: () => `
      <p>O <strong>Prova X · Legislação de Trânsito</strong> é um aplicativo de estudo. Ele reúne aulas, questões, flashcards, simulados e revisão espaçada sobre a legislação de trânsito.</p>
      <div class="card">
        <h3>O que ele não é</h3>
        <p>O Prova X é um produto independente. <strong>Não tem ligação com a Polícia Rodoviária Federal, com bancas organizadoras de concursos, com órgãos de trânsito ou com qualquer órgão do governo</strong>, e não é aprovado nem recomendado por eles.</p>
        <p>Os nomes de órgãos e de concursos aparecem só para dizer a qual assunto o estudo se refere.</p>
      </div>
      <div class="card">
        <h3>Como o conteúdo é feito</h3>
        <p>As aulas seguem o texto da lei e das resoluções. A maior parte das questões é <strong>inédita</strong>, escrita a partir desse texto, para treinar o raciocínio. Só uma parte pequena das questões vem de provas anteriores, e elas aparecem identificadas como tal.</p>
        <p>A legislação muda. Confira sempre o texto oficial vigente antes de uma prova. Nós atualizamos o conteúdo, mas não garantimos que ele esteja completo ou sem erros.</p>
      </div>
      <div class="card">
        <h3>Sem promessa de aprovação</h3>
        <p>O app ajuda a estudar, mas o resultado depende de você. Não prometemos aprovação em nenhum concurso.</p>
      </div>
      <div class="card">
        <h3>Créditos</h3>
        <p class="mini">Ilustrações dos exercícios do Treino do TAF: <a href="${CREDITO.url}" target="_blank" rel="nofollow noopener">${CREDITO.texto}</a>.</p>
      </div>
      <p class="mini">${contato()}</p>`,
  },
  termos: {
    titulo: 'Termos de uso',
    corpo: () => `
      <p class="mini">Atualizado em ${ATUALIZADO}.</p>
      <h3>1. O que você contrata</h3>
      <p>Ao criar uma conta ou pagar, você aceita estes termos. A Aula 1 é grátis. As demais aulas, a busca completa e os flashcards completos fazem parte do acesso pago, de 1 ano.</p>
      <p><strong>Teste grátis de 7 dias:</strong> você pode pedir 7 dias de acesso completo, sem cartão e sem cobrança automática, uma vez por pessoa (por e-mail). O teste começa quando você confirma o e-mail da conta. No oitavo dia o acesso volta ao plano grátis, o seu progresso continua guardado, e nada é cobrado. No teste, as aulas não ficam guardadas no aparelho para uso sem internet; isso vale só para quem tem o acesso pago.</p>
      <h3>2. Quem presta o serviço</h3>
      <p>O Prova X é quem oferece o app e responde pelo conteúdo e pelo atendimento. A <strong>Hotmart</strong> é a intermediária do pagamento: ela cobra e devolve o dinheiro quando há reembolso, e não é responsável pelo conteúdo. Para qualquer problema, fale com a gente: ${contato()}</p>
      <h3>3. Preço e pagamento</h3>
      <p>O acesso é de <strong>1 ano</strong>, com <strong>pagamento único</strong> de R$ 67,00 (ou parcelado no cartão, com acréscimo cobrado pela Hotmart). Não há mensalidade nem renovação automática: ao fim do ano, o acesso às aulas pagas termina e você decide se quer comprar de novo. Nós não recebemos nem guardamos os dados do seu cartão. O valor que vale é o mostrado na página de pagamento. Se o preço mudar, a mudança vale só para compras futuras.</p>
      <h3>4. Fim do acesso</h3>
      <p>Como o pagamento é único, não existe nada para cancelar: não haverá nova cobrança. O acesso vale por 1 ano a partir da compra. Se quiser desistir logo no começo, use a garantia de 7 dias (página de Reembolso).</p>
      <h3>5. Garantia e reembolso</h3>
      <p>Você tem ${GARANTIA_DIAS} dias de garantia a partir da compra. Veja os detalhes na página de Reembolso.</p>
      <h3>6. Quem pode usar</h3>
      <p>O app é para maiores de 18 anos. Quem tem menos de 18 só pode usar com a autorização e o acompanhamento de um responsável legal.</p>
      <h3>7. Sua conta</h3>
      <p>Use o mesmo e-mail na compra e na conta do app: é por ele que o acesso é liberado. A conta é pessoal. Não compartilhe seu acesso. Se notarmos uso por várias pessoas, avisamos pelo e-mail da conta antes de bloquear, e você pode explicar a situação.</p>
      <h3>8. Uso do conteúdo</h3>
      <p>O conteúdo é protegido por direitos autorais. Você pode estudar por ele, mas não pode copiar para revender, publicar ou distribuir, nem fazer cópia em massa das aulas.</p>
      <h3>9. Limites</h3>
      <p>O app é uma ferramenta de estudo. Fazemos o possível para manter o conteúdo correto e atualizado, e corrigimos os erros que nos forem apontados. Mas a legislação muda, e não garantimos que o conteúdo esteja sempre completo ou sem erros. Confira sempre a lei oficial vigente. O app pode ficar fora do ar por manutenção ou por falha de serviços de terceiros. Não prometemos aprovação em concurso. Nada disso retira os seus direitos como consumidor.</p>
      <h3>10. Mudanças</h3>
      <p>Podemos mudar estes termos e o conteúdo do app. Mudanças importantes serão avisadas no próprio app e por e-mail, com pelo menos 15 dias de antecedência. Se você não concordar com uma mudança importante, pode cancelar e pedir o reembolso proporcional ao período que ainda não usou.</p>
      <h3>11. Contato</h3>
      <p>${contato()}</p>`,
  },
  privacidade: {
    titulo: 'Política de privacidade',
    corpo: () => `
      <p class="mini">Atualizado em ${ATUALIZADO}.</p>
      <h3>Quem é responsável pelos dados</h3>
      <p>O responsável pelos dados tratados no app é o <strong>Prova X</strong>. Para qualquer assunto sobre os seus dados, fale com a gente: ${contato()}</p>
      <h3>O que guardamos</h3>
      <p>Se você criar uma conta, guardamos o <strong>seu e-mail</strong> e o <strong>seu progresso de estudo</strong>: respostas, blocos lidos, flashcards, simulados, as questões que você guardar no caderno, as suas anotações e as datas dos estudos. Se você pagar, guardamos também o e-mail, o plano e a data de validade do acesso, que vêm da Hotmart, e os avisos de pagamento que ela envia (compra, cancelamento, reembolso).</p>
      <p>Sem conta, o progresso fica só no seu aparelho.</p>
      <p>Se você pedir o <strong>teste grátis de 7 dias</strong>, guardamos também o <strong>seu nome</strong>, o <strong>WhatsApp</strong> (só se você informar) e a data em que o teste começou. Só mandamos avisos e novidades (no e-mail ou no WhatsApp) se você marcar a caixinha de consentimento, e guardamos a data em que você marcou. Você pode cancelar os avisos quando quiser, falando com a gente. Usamos esses dados para o teste funcionar, para os avisos que você aceitou e para entender se o teste ajuda quem estuda.</p>
      <p>Se você fizer o <strong>teste rápido</strong> da página de vendas e deixar o seu e-mail no resultado, guardamos o <strong>e-mail</strong>, o <strong>WhatsApp</strong> (só se você informar e marcar a autorização), se você autorizou avisos e de onde veio a visita (por exemplo, de um anúncio). Só mandamos avisos e novidades se você marcar a caixinha. Esse contato fica guardado até você pedir para apagar, falando com a gente.</p>
      <p>Se você usar o botão “Achou um erro nesta questão?”, guardamos o <strong>código da questão</strong>, a <strong>mensagem</strong> que você escreveu e, só se você quiser resposta, o <strong>e-mail</strong> que informar, além de se você está sem conta, com conta grátis ou assinante. Esses avisos servem para conferir e corrigir a questão e ficam guardados só pelo tempo necessário para isso.</p>
      <h3>Para que usamos, e com que base legal</h3>
      <p>Só para o app funcionar: entrar na conta, guardar e sincronizar o seu progresso, liberar o acesso de quem assina e dar suporte. O e-mail, o progresso e os dados da assinatura são usados para <strong>executar o contrato</strong> com você. Os registros de pagamento também são guardados para <strong>cumprir obrigações legais</strong>. Cuidamos da segurança do app e da prevenção de fraudes com base no <strong>legítimo interesse</strong>. Não vendemos seus dados, não mostramos anúncios e só enviamos e-mails da sua conta (confirmação, nova senha) e de suporte.</p>
      <h3>Por quanto tempo guardamos</h3>
      <p>O e-mail de login e o progresso ficam enquanto a sua conta existir e são apagados quando você a exclui. O registro da assinatura e os avisos de pagamento ficam por até 5 anos depois do fim da assinatura, para pagamento, defesa em eventual reclamação e obrigações legais.</p>
      <h3>Com quem os dados passam</h3>
      <p>Usamos serviços de terceiros para manter o app no ar: <strong>Supabase</strong> (conta e progresso), <strong>Cloudflare</strong> (hospedagem do app), <strong>Resend</strong> (envio dos e-mails de confirmação e de nova senha) e <strong>Hotmart</strong> (pagamento e assinatura). Eles tratam os dados só para prestar esse serviço. Os dados do cartão ficam com a Hotmart, nunca conosco. Também podemos compartilhar dados com autoridades quando a lei exigir.</p>
      <h3>Dados fora do Brasil</h3>
      <p>Alguns desses serviços podem tratar dados fora do Brasil, por exemplo nos Estados Unidos. Escolhemos serviços que adotam medidas de segurança e protegem os dados conforme a LGPD.</p>
      <h3>Armazenamento no seu aparelho</h3>
      <p>O app guarda no seu aparelho o progresso, a sessão da conta e as suas preferências (como o modo escuro e o tamanho da letra). Isso é necessário para ele funcionar, inclusive sem internet. ${TEXTO_PIXEL} Na página de vendas (não dentro do app) usamos o Cloudflare Web Analytics, que conta as visitas e de onde elas vêm (por exemplo, do Instagram) sem usar cookies e sem criar perfil de cada pessoa. Ela também tem um contador simples, sem identificar ninguém, de quantas pessoas veem e fazem o teste “Você passaria?” e tocam o episódio de exemplo: guardamos só o tipo do evento, a origem do link (por exemplo, “instagram”) e a nota do teste, sem nome, e-mail nem endereço IP, e o contador respeita o sinal “Não rastrear” do navegador. Dentro do app também contamos, sem identificar ninguém, quais telas e aulas são abertas e onde as pessoas avançam (por exemplo, responder uma questão, concluir um bloco, ver a tela de assinatura): guardamos só o tipo do evento, o nome da tela ou da aula, um número (como os acertos) e se a pessoa está sem conta, com conta grátis ou assinante, sem nome, e-mail, identificador da conta nem endereço IP, e também respeitando o sinal “Não rastrear”. Para entender onde as pessoas desistem, cada visita recebe um código aleatório que existe só enquanto a aba está aberta e some quando você a fecha; ele não é ligado ao seu nome, e-mail, conta nem endereço IP. A página de vendas também carrega fontes do Google (Google Fonts): ao abri-la, o seu navegador pede essas fontes ao Google, que recebe o seu endereço de IP.</p>
      <h3>Seus direitos</h3>
      <p>Conforme a Lei Geral de Proteção de Dados (LGPD), você pode pedir a confirmação de que tratamos seus dados, o acesso a eles, a correção, a cópia (portabilidade), a eliminação, a informação sobre com quem compartilhamos e, se for o caso, retirar um consentimento. Respondemos em até 15 dias. Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).</p>
      <p>Para apagar a sua conta, entre em "Sua conta" e use "Excluir minha conta": o login e o progresso saem da nuvem. Isso <strong>não apaga o registro do pagamento</strong>. O registro do acesso e os avisos de pagamento seguem o prazo de guarda acima; para pedir que sejam apagados antes, ou para qualquer outro pedido, fale com a gente.</p>
      <h3>Segurança</h3>
      <p>A conexão é protegida e o acesso aos dados é restrito. Nenhum sistema é perfeito, mas cuidamos para guardar o mínimo necessário. Se houver um incidente de segurança que possa afetar você, avisamos você e a ANPD, como a lei exige.</p>
      <h3>Maiores de 18 anos</h3>
      <p>O app é para maiores de 18 anos. Quem tem menos de 18 só pode usá-lo com a autorização e o acompanhamento de um responsável legal.</p>
      <h3>Mudanças</h3>
      <p>Se esta política mudar de forma importante, avisamos no app. A data de atualização fica no começo desta página.</p>
      <h3>Contato</h3>
      <p>${contato()}</p>`,
  },
  reembolso: {
    titulo: 'Reembolso',
    corpo: () => `
      <p class="mini">Atualizado em ${ATUALIZADO}.</p>
      <div class="card">
        <h3>${GARANTIA_DIAS} dias de garantia</h3>
        <p>Se você pagou e não gostou, pode pedir o dinheiro de volta em até <strong>${GARANTIA_DIAS} dias corridos</strong> depois da compra. O pedido é feito pela Hotmart, que devolve o valor pelo mesmo meio de pagamento.</p>
      </div>
      <h3>Como pedir o reembolso, passo a passo</h3>
      <ol>
        <li>Abra a página de reembolso da Hotmart: <a href="https://refund.hotmart.com/" target="_blank" rel="noopener">refund.hotmart.com</a>. Não precisa entrar em conta.</li>
        <li>Digite o <strong>código da transação</strong> da sua compra (começa com <strong>HP</strong>, por exemplo HP0000000000) e o <strong>e-mail que você usou na compra</strong>. Toque em <strong>Avançar</strong>.</li>
        <li>A Hotmart envia um <strong>código de segurança</strong> para esse e-mail. Digite o código e confirme. Se não chegar em alguns minutos, olhe a caixa de spam.</li>
        <li>Escolha o <strong>motivo</strong> do reembolso.</li>
        <li>Confira as informações e <strong>confirme</strong>. A compra é cancelada e o acesso às aulas pagas é encerrado.</li>
        <li>Na própria página você acompanha o pedido, com o valor e o prazo de devolução.</li>
      </ol>
      <h3>Onde achar o código da transação</h3>
      <ul>
        <li><strong>No e-mail da compra.</strong> A Hotmart manda esse e-mail logo depois do pagamento. Pesquise na sua caixa de entrada pela palavra <strong>Hotmart</strong>. O código aparece nos detalhes da compra.</li>
        <li><strong>Em "Minhas compras" na Hotmart.</strong> Entre com o e-mail da compra, abra a compra do Prova X e veja o número da transação e o prazo do reembolso.</li>
        <li><strong>Na própria página de reembolso.</strong> Ela tem o botão "Não encontrei o código da transação", com ajuda para achar.</li>
      </ul>
      <p>Não achou de jeito nenhum? Escreva para a gente com o e-mail da compra, e a gente ajuda. ${contato()}</p>
      <h3>Como o dinheiro volta</h3>
      <p>O valor volta pelo mesmo meio de pagamento. No <strong>cartão</strong>, vai para a operadora do cartão. No <strong>Pix</strong>, volta para a conta de onde saiu; o prazo é da Hotmart e costuma ser de até 7 dias úteis depois da confirmação. No <strong>boleto</strong>, a Hotmart envia um e-mail para você informar seus dados bancários.</p>
      <h3>O que acontece com o acesso</h3>
      <p>Quando a Hotmart confirma o reembolso, o acesso às aulas pagas é encerrado. A Hotmart analisa o pedido, então isso pode levar alguns dias. A Aula 1 continua grátis.</p>
      <p class="mini">A garantia de ${GARANTIA_DIAS} dias vale para a compra do acesso de 1 ano.</p>
      <h3>Depois dos 7 dias</h3>
      <p>Passados os ${GARANTIA_DIAS} dias, não há reembolso. Como o pagamento é único, não existe renovação para cancelar: o acesso vale por 1 ano e termina sozinho, sem nova cobrança.</p>
      <h3>Cobrança que você não reconhece</h3>
      <p>Se aparecer uma cobrança que você não reconhece, fale com a gente logo que perceber, ou use as regras de reembolso da própria Hotmart.</p>`,
  },
  instalar: {
    titulo: 'Como instalar no celular',
    corpo: () => `
      <p>O Prova X funciona como um aplicativo, sem precisar de loja. Instalando, ele fica na tela do celular e abre sem a barra do navegador.</p>
      <div class="card">
        <h3>iPhone (Safari)</h3>
        <ol>
          <li>Abra o endereço do app no <strong>Safari</strong>.</li>
          <li>Toque no botão de <strong>compartilhar</strong> (o quadrado com uma seta para cima).</li>
          <li>Role e toque em <strong>"Adicionar à Tela de Início"</strong>.</li>
          <li>Toque em <strong>Adicionar</strong>.</li>
        </ol>
      </div>
      <div class="card">
        <h3>Android (Chrome)</h3>
        <ol>
          <li>Abra o endereço do app no <strong>Chrome</strong>.</li>
          <li>Toque nos <strong>três pontinhos</strong> no canto de cima.</li>
          <li>Toque em <strong>"Instalar app"</strong> ou <strong>"Adicionar à tela inicial"</strong>.</li>
          <li>Confirme.</li>
        </ol>
      </div>
      <div class="card">
        <h3>Computador (Chrome ou Edge)</h3>
        <p>Na barra de endereço, clique no ícone de <strong>instalar</strong> (um monitor com uma seta) e confirme.</p>
      </div>
      <h3>Para estudar sem internet</h3>
      <p>Abra o app uma vez com internet e espere alguns instantes: as aulas ficam guardadas no aparelho. Quem assina também guarda as aulas pagas, devagar, uma por vez.</p>
      <p class="mini">Se a opção não aparecer, confira se você está no Safari (iPhone) ou no Chrome (Android).</p>`,
  },
}

export const ROTAS_LEGAIS = Object.keys(PAGINAS)

export function telaLegal(raiz, id) {
  const p = PAGINAS[id]
  if (!p) {
    raiz.innerHTML = '<p>Página não encontrada.</p><a class="botao" href="#/">Voltar ao início</a>'
    return
  }
  raiz.innerHTML = `
    <a class="voltar" href="#/">‹ Início</a>
    <h2>${esc(p.titulo)}</h2>
    <div class="texto-legal">${p.corpo()}</div>`
}

/** Linha de links no pé das telas principais. */
export const RODAPE_LEGAL = `
  <footer class="rodape-legal">
    <nav aria-label="Informações">
      <a href="#/sobre">Sobre</a>
      <a href="#/termos">Termos</a>
      <a href="#/privacidade">Privacidade</a>
      <a href="#/reembolso">Reembolso</a>
      <a href="#/instalar">Instalar</a>
      ${META_PIXEL_ID ? '<button type="button" class="link-cookies" id="abrir-cookies">Cookies</button>' : ''}
    </nav>
    <p>Produto independente, sem ligação com a PRF, com bancas ou com órgãos públicos.</p>
  </footer>`
