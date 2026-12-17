import { COBRANCA, PLANOS, GARANTIA_DIAS } from '../nucleo/config.js'
import { temAcesso, atualizarAcesso, dadosAssinatura, dadosTeste } from '../nucleo/acesso.js'
import { ofertaTeste } from './teste.js'
import { temSessao, emailLogado } from '../nucleo/nuvem.js'
import { carregarIndice } from '../nucleo/conteudo.js'
import { esc } from '../nucleo/ui.js'

const MATERIA = 'legislacao-transito' // com mais matérias, vira parâmetro da rota

/** Aviso curto com botão para a tela de assinatura. Devolve '' para quem já assina (ou se a cobrança está desligada). */
export function avisoAssinatura(texto, { compacto = false } = {}) {
  if (!COBRANCA || temAcesso()) return ''
  // faixa de uma linha (página inicial): o aviso não pode ficar maior que a ação principal
  if (compacto) return `<a class="aviso-faixa" href="#/assinar"><span>${esc(texto)}</span><strong>Ver assinatura <span aria-hidden="true">›</span></strong></a>`
  return `<aside class="card aviso-assinatura"><p class="mini">${esc(texto)}</p><a class="botao botao-sec" href="#/assinar">Ver a assinatura</a></aside>`
}

const dataBr = (iso) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })

/** Tela da assinatura: o que está incluído, os planos, o botão de pagamento e o "já assinei". */
export async function telaAssinar(raiz, { bloqueado = false } = {}) {
  if (!COBRANCA) {
    location.hash = '#/'
    return
  }
  const indice = await carregarIndice(MATERIA).catch(() => null)
  const aulas = indice ? Object.keys(indice.aulas).length : 0
  const questoes = indice ? Object.values(indice.aulas).reduce((s, a) => s + a.blocos.reduce((t, b) => t + b.qs.length, 0), 0) : 0
  // números arredondados para baixo: o conteúdo cresce e o texto continua verdadeiro
  const abaixo = (n, passo) => Math.floor((n - 1) / passo) * passo
  const ass = dadosAssinatura()
  const teste = dadosTeste()
  const logado = temSessao()

  if (ass) {
    raiz.innerHTML = `
      <a class="voltar" href="#/">‹ Início</a>
      <h2>Seu acesso</h2>
      <div class="card">
        <p class="selo">Ativa</p>
        <p>Você tem acesso a todas as aulas${ass.plano ? ` (plano ${esc(ass.plano)})` : ''}, válido até <strong>${dataBr(ass.valida_ate)}</strong>.</p>
        ${ass.status === 'cancelada' ? '<p class="mini">O acesso continua até essa data e não será renovado.</p>' : '<p class="mini">O pagamento foi único: não há mensalidade nem renovação automática. Depois dessa data, é só renovar o acesso se quiser continuar.</p>'}
        <a class="botao botao-largo" href="#/materia/${MATERIA}">Ir para as aulas</a>
      </div>`
    return
  }

  // o plano recomendado vem primeiro; os outros seguem do mais curto ao mais longo
  const ordenados = [...PLANOS].sort((a, b) => Number(Boolean(b.destaque)) - Number(Boolean(a.destaque)))
  const planos = ordenados
    .map(
      (p) => `<a class="plano plano-link ${p.destaque ? 'plano-destaque' : ''}" data-plano="${esc(String(p.nome).toLowerCase().normalize('NFD').replace(/[^a-z]/g, ''))}" href="${esc(p.link)}" rel="noopener" aria-label="Liberar o ${esc(p.nome)}, ${esc(p.preco)}${p.economia ? ', ' + esc(p.economia) : ''}"><div><strong>${esc(p.preco)}</strong><small>${esc(p.detalhe)}</small></div><span class="plano-nome">${esc(p.nome)}${p.economia ? `<span class="plano-chip">${esc(p.economia)}</span>` : ''}<em>Liberar ›</em></span></a>`,
    )
    .join('')

  raiz.innerHTML = `
    ${bloqueado ? `<a class="voltar" href="#/materia/${MATERIA}">‹ Voltar às aulas</a>` : '<a class="voltar" href="#/">‹ Início</a>'}
    <h2>${bloqueado ? 'Esta aula é para quem tem o acesso completo' : 'Libere o Prova X por 1 ano'}</h2>
    ${teste ? `<div class="card card-obrigado"><p class="selo">Teste grátis · ${teste.diasRestantes === 1 ? 'último dia' : `faltam ${teste.diasRestantes} dias`}</p><p class="mini">Você tem acesso a tudo até ${dataBr(teste.valida_ate)}. Libere o acesso antes do fim para continuar sem interrupção. Se não liberar, nada é cobrado: você volta para o plano grátis e o seu progresso fica guardado.</p></div>` : ofertaTeste({ onde: 'assinar' })}
    <p class="suave">A Aula 1 é grátis para você conhecer o jeito de estudar. Com o acesso de 1 ano, você libera ${aulas ? `<strong>mais de ${abaixo(aulas, 10)} aulas</strong>` : 'todas as aulas'}${questoes ? ` e <strong>mais de ${abaixo(questoes, 100).toLocaleString('pt-BR')} questões</strong>` : ''}, com a busca no texto da lei, os flashcards, o simulado e a revisão espaçada.</p>
    <div class="planos" role="list" aria-label="Planos">${planos}</div>
    <p class="mini centro">Toque para pagar. Pagamento único: sem mensalidade.</p>
    <p class="mini centro">${GARANTIA_DIAS} dias de garantia: se não gostar, você pede o dinheiro de volta. O pagamento é feito na Hotmart.</p>

    <h3 class="secao">Depois de pagar</h3>
    <div class="card">
      ${
        logado
          ? `<p>Você está conectado como <strong>${esc(emailLogado())}</strong>. Na compra, use <strong>este mesmo e-mail</strong>: é por ele que o acesso é liberado.</p>`
          : `<p>Para liberar o acesso, crie a sua conta grátis aqui no app com <strong>o mesmo e-mail da compra</strong> e confirme o e-mail pelo link que enviamos.</p><a class="botao botao-sec botao-largo" href="#/conta">Criar conta ou entrar</a>`
      }
      ${logado ? '<button id="ja-assinei" class="botao botao-sec botao-largo" type="button">Já paguei: atualizar meu acesso</button><p id="ja-msg" class="mini" role="status" aria-live="polite"></p>' : ''}
    </div>`

  const botao = raiz.querySelector('#ja-assinei')
  if (botao) {
    botao.addEventListener('click', async () => {
      const msg = raiz.querySelector('#ja-msg')
      botao.disabled = true
      msg.textContent = 'Conferindo…'
      await atualizarAcesso({ forcar: true })
      botao.disabled = false
      if (temAcesso()) return telaAssinar(raiz)
      msg.textContent = 'Ainda não encontrei um pagamento aprovado neste e-mail. O pagamento pode levar alguns minutos para chegar; confirme também se o e-mail da compra é o mesmo desta conta e se você confirmou o e-mail da conta. Se persistir, fale com o suporte.'
    })
  }
}
