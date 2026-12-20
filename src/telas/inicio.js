import { listarMaterias, carregarMateria, carregarIndice, idsDaAula, idsDeTreino } from '../nucleo/conteudo.js'
import { progresso, sequenciaDeDias, lerPlano, chaveDia } from '../nucleo/armazenamento.js'
import { idsParaRevisarLiberadas } from '../nucleo/revisao-acesso.js'
import { diasAte } from '../nucleo/agenda-cartoes.js'
import { calcularPreparo, blocoTreinado, proximaMeta, POR_BLOCO } from '../nucleo/preparo.js'
import { esc, pct, barra } from '../nucleo/ui.js'
import { resumoDeHoje } from './cartoes.js'
import { temSessao } from '../nucleo/nuvem.js'
import { COBRANCA } from '../nucleo/config.js'
import { temAcesso, aulaGratis } from '../nucleo/acesso.js'
import { avisoAssinatura } from './assinar.js'
import { faixaTeste } from './teste.js'
import { situacaoDoPlano } from './plano.js'
import { contarEpisodios } from './podcast.js'
import { cartaoDia } from './hoje.js'
import { totalNoCaderno } from './caderno.js'
import { iconeGrupo } from '../nucleo/capas.js'
import { carregarEpisodios, episodiosDaAula } from '../nucleo/podcast.js'

/** O bloco em que o aluno está: o aberto por último, ou o seguinte se ele já foi todo respondido. */
function proximaAtividade(materia, indice, p) {
  const ordem = []
  for (const a of materia.aulas) {
    const ia = indice.aulas[a.id]
    ia?.blocos.forEach((bloco, i) => ordem.push({ aulaId: a.id, n: i + 1, numeroAula: ia.numero, total: ia.blocos.length, bloco }))
  }
  if (!ordem.length) return ''
  const u = p.ultimo
  const pos = u && u.materia === materia.id ? ordem.findIndex((x) => x.aulaId === u.aula && x.n === u.bloco) : -1
  const treino = (x) => x.bloco.qt || x.bloco.qs
  const completo = (x) => treino(x).length > 0 && treino(x).every((id) => p.respostas[id])
  let alvo = ordem[pos >= 0 ? pos : 0]
  let rotulo = pos >= 0 ? 'Continue de onde parou' : 'Comece por aqui'
  if (pos >= 0 && completo(alvo) && pos < ordem.length - 1) {
    alvo = ordem[pos + 1]
    rotulo = 'Próximo bloco'
  }
  const feitas = treino(alvo).filter((id) => p.respostas[id]).length
  const botao = !feitas ? 'Começar agora' : feitas < treino(alvo).length ? 'Continuar' : 'Revisar bloco'
  return {
    rotulo,
    botao,
    feitas,
    total: treino(alvo).length,
    numeroAula: alvo.numeroAula,
    n: alvo.n,
    blocos: alvo.total,
    titulo: alvo.bloco.titulo,
    href: `#/aula/${materia.id}/${alvo.aulaId}/${alvo.n}`,
  }
}

/** Quadro "Sua próxima atividade": onde o aluno está e quanto falta do bloco. */
function cartaoAtividade(a) {
  if (!a) return ''
  const etapa = !a.feitas ? 1 : a.feitas < a.total ? 2 : 3
  return `<a class="card card-link ini-atividade" href="${a.href}">
    <img class="at-fig" src="/img/proxima-sinalizacao.webp" alt="" width="720" height="405" />
    <span class="at-cab"><span class="at-cab-texto"><small>Roteiro de estudo</small><strong>Sua próxima atividade</strong></span><span class="at-acao">Abrir bloco <span aria-hidden="true">→</span></span></span>
    <span class="at-txt">
      <span class="at-selo">${a.feitas && a.rotulo === 'Comece por aqui' ? 'Continue estudando' : a.rotulo}</span>
      <strong>Aula ${a.numeroAula} · Bloco ${a.n} de ${a.blocos}</strong>
      <span class="at-titulo">${esc(a.titulo)}</span>
    </span>
    <span class="at-prog">${barra(a.feitas, a.total, 'Questões do bloco')}<small>${a.feitas} de ${a.total} questões</small></span>
    <ol class="at-passos" aria-label="Sequência de aprendizagem">
      <li ${etapa === 1 ? 'class="atual" aria-current="step"' : ''}><b>1</b><span>Estudar</span></li>
      <li ${etapa === 2 ? 'class="atual" aria-current="step"' : ''}><b>2</b><span>Praticar</span></li>
      <li ${etapa === 3 ? 'class="atual" aria-current="step"' : ''}><b>3</b><span>Revisar</span></li>
    </ol>
  </a>`
}

const ICONES = {
  plano: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  simulado: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',
  cartoes: '<rect x="3" y="7" width="14" height="12" rx="2"/><path d="M7 3h13a1 1 0 0 1 1 1v11"/>',
  radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
  stats: '<path d="M4 20V10M10 20V4M16 20v-8M2 20h20"/>',
  busca: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  tabela: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 4v16"/>',
  caderno: '<path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1z"/>',
  livro: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5M9 7h6"/>',
  taf: '<path d="M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12"/>',
  podcast: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="2.5" y="13" width="4" height="7" rx="2"/><rect x="17.5" y="13" width="4" height="7" rx="2"/>',
  revisar: '<path d="M3 12a9 9 0 0 1 15.5-6.2L21 8M21 3v5h-5M21 12a9 9 0 0 1-15.5 6.2L3 16M3 21v-5h5"/>',
}

const ICONES_NUMERO = {
  feitas: '<path d="m5 12.5 4.5 4.5L19 7"/>',
  acerto: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
  revisoes: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  seguidos: '<path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-4 2.5-5 .3 2 1 3 2 3.5C10 9 11 6 12 3z"/>',
}

const ferramenta = (href, icone, titulo, texto) =>
  `<a class="ferramenta" href="${href}"><span class="ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONES[icone]}</svg></span><strong>${titulo}</strong><span class="suave">${texto}</span></a>`

/** As ferramentas em quadros pequenos, na ordem do método (ouvir, estudar, treinar, revisar) e o TAF. Simulado e revisão de erros ficam só no menu. */
function quadrosDeFerramentas({ nEpisodios, cartoesHoje }) {
  const noCaderno = totalNoCaderno()
  return `<section class="ferramentas-secao" aria-labelledby="t-ferramentas">
    <div class="secao-topo"><h2 class="secao" id="t-ferramentas">Ferramentas</h2><span class="secao-nota">Consulta, prática e revisão</span></div>
    <div class="ini-ferr">${[
      nEpisodios ? ferramenta('#/podcast', 'podcast', 'Podcast', `${nEpisodios} episódios`) : '',
      ferramenta('#/radar/legislacao-transito', 'radar', 'Radar da prova', 'O que mais cai'),
      ferramenta('#/busca', 'busca', 'Buscar na lei', 'Texto exato'),
      ferramenta('#/infracoes', 'tabela', 'Infrações', 'Tabela e treino'),
      ferramenta('#/cartoes', 'cartoes', 'Flashcards', cartoesHoje ? `${cartoesHoje} para rever` : 'Números e prazos'),
      ferramenta('#/caderno', 'caderno', 'Meu caderno', noCaderno ? `${noCaderno} ${noCaderno === 1 ? 'item' : 'itens'}` : 'Guardadas e anotações'),
      ferramenta('#/taf', 'taf', 'Treino do TAF', COBRANCA && !temAcesso() ? 'Grátis para testar' : 'Prova física'),
    ].join('')}</div>
  </section>`
}

/** As três tarefas do dia: estudar, treinar e revisar. */
function rotinaDeHoje({ p, situacao, erros, href }) {
  const hoje = chaveDia()
  const lidosHoje = Object.values(p.lidos).filter((t) => chaveDia(new Date(t)) === hoje).length
  const feitasHoje = p.dias[hoje] || 0
  const meta = situacao?.meta > 0 ? situacao.meta : 1
  const blocos = situacao?.meta > 0 ? situacao.feitoHoje : lidosHoje
  const tarefas = [
    { nome: `Estudar ${meta} ${meta === 1 ? 'bloco' : 'blocos'}`, dica: `${Math.min(blocos, meta)} de ${meta}`, ok: blocos >= meta, href },
    { nome: 'Fazer 10 questões', dica: `${Math.min(feitasHoje, 10)} de 10`, ok: feitasHoje >= 10, href },
    { nome: 'Revisar os erros', dica: erros ? `${erros} para refazer` : feitasHoje ? 'tudo em dia' : 'quando houver erros', ok: !erros && feitasHoje > 0, href: '#/revisao' },
  ]
  const n = tarefas.filter((t) => t.ok).length
  return `<section class="card ini-rotina" aria-labelledby="t-rotina">
    <div class="ir-topo"><div class="ir-titulo"><small>Plano diário</small><h2 id="t-rotina">Sua rotina de hoje</h2></div><span class="ir-cont" role="img" aria-label="${n} de 3 tarefas feitas">${n} de 3</span></div>
    <div class="ir-corpo">
    <ul>${tarefas.map((t) => `<li><a href="${t.href}" class="${t.ok ? 'feita' : ''}"><i aria-hidden="true">${t.ok ? '✓' : ''}</i><span>${t.nome}<span class="so-leitor">${t.ok ? ', feito' : ''}</span></span><small>${t.dica}</small></a></li>`).join('')}</ul>
    </div>
    <a class="ir-plano" href="#/plano">${lerPlano() ? 'Ver meu plano de estudos' : 'Monte seu plano de estudos'} ›</a>
  </section>`
}

/** Os dois cartões: quanto o aluno já acertou do curso e qual é a meta seguinte. */
function cartoesDePreparo(preparo, meta, diasProva) {
  const prazo = diasProva > 0 ? `<span class="pr-prazo">${diasProva} ${diasProva === 1 ? 'dia' : 'dias'} para a prova</span>` : ''
  return `<section class="preparo-secao" aria-labelledby="t-preparo">
    <div class="secao-topo"><h2 class="secao" id="t-preparo">Seu progresso</h2><span class="secao-nota">Blocos e próxima meta</span></div>
    <div class="preparo-grade">
    <a class="card card-link preparo" href="#/estatisticas">
      <p class="pr-selo"><span>Seu preparo</span><span class="pr-porcentagem">${pct(preparo.treinados, preparo.total)}%</span>${prazo}</p>
      <p class="pr-num">${preparo.treinados} <small>de ${preparo.total} blocos treinados</small></p>
      ${barra(preparo.treinados, preparo.total, 'Blocos treinados')}
      <p class="mini"><span>Um bloco conta com ${POR_BLOCO} questões feitas.</span><span class="pr-link">Ver estatísticas <span aria-hidden="true">→</span></span></p>
    </a>
    ${
      meta
        ? `<a class="card card-link preparo" href="${meta.href}">
      <p class="pr-selo"><span>Próxima meta</span><span class="pr-porcentagem">${pct(meta.feito, meta.total)}%</span></p>
      <p class="pr-meta">${meta.titulo}</p>
      ${barra(meta.feito, meta.total, 'Andamento da meta')}
      <p class="mini"><span>${meta.feito} de ${meta.total}</span><span class="pr-link">Abrir meta <span aria-hidden="true">→</span></span></p>
    </a>`
        : ''
    }
    </div>
  </section>`
}

const saudacao = () => {
  const h = new Date().getHours()
  return h < 12 ? 'Bom dia!' : h < 18 ? 'Boa tarde!' : 'Boa noite!'
}
const milhar = (n) => n.toLocaleString('pt-BR')
const dataDeHoje = () => {
  const t = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
  return t.charAt(0).toUpperCase() + t.slice(1)
}
export async function telaInicio(raiz) {
  const materias = await listarMaterias()
  const p = progresso()
  const erros = idsParaRevisarLiberadas().length
  const cards = []
  let atividade = null
  // números do curso e do aluno, somando todas as matérias
  let feitas = 0
  let totalAulas = 0
  const idsDosBlocos = [] // uma lista de ids por bloco
  const aulasDoCurso = []
  let hrefContinuar = ''
  for (const m of materias) {
    const materia = await carregarMateria(m.id)
    const indice = await carregarIndice(m.id)
    const todosIds = Object.keys(indice.aulas).flatMap((a) => idsDaAula(indice, a))
    if (!atividade) atividade = proximaAtividade(materia, indice, p)
    feitas += todosIds.filter((id) => p.respostas[id]).length
    // o progresso da matéria conta só as questões dos blocos (as que só caem nos simulados não travam os 100%)
    const treinoM = Object.keys(indice.aulas).flatMap((a) => idsDeTreino(indice, a))
    const feitasM = treinoM.filter((id) => p.respostas[id]).length
    const blocosM = Object.values(indice.aulas).flatMap((a) => a.blocos.map((b) => b.qt || b.qs || []))
    const treinadosM = blocosM.filter((b) => blocoTreinado(b, p.respostas)).length
    idsDosBlocos.push(...blocosM)
    for (const a of materia.aulas) {
      const ia = indice.aulas[a.id]
      if (ia) aulasDoCurso.push({ numero: ia.numero, href: `#/aula/${m.id}/${a.id}`, blocos: ia.blocos.map((b) => b.id) })
    }
    if (!hrefContinuar) hrefContinuar = `#/materia/${m.id}`
    totalAulas += materia.aulas.length
    const perc = pct(treinadosM, blocosM.length)
    const estado = perc === 100 ? 'Concluída' : treinadosM > 0 ? 'Em andamento' : 'Não iniciada'
    const estadoClasse = perc === 100 ? 'concluida' : treinadosM > 0 ? 'andamento' : 'nao-iniciada'
    const rodape = `<div class="materia-rodape">
        <div class="materia-prog-topo"><span><strong>${perc}%</strong> concluído</span><span>${treinadosM} de ${blocosM.length} blocos treinados</span></div>
        ${barra(treinadosM, blocosM.length, `Progresso em ${m.nome}`)}
        <p class="mini">${materia.aulas.length} aulas disponíveis</p>
      </div>`
    cards.push(
      `<a class="card card-link card-materia ${estadoClasse}" href="#/materia/${m.id}" style="--cor-materia: ${esc(m.cor || '#1b4a96')}">
        <span class="ico-materia" aria-hidden="true"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONES.livro}</svg></span>
        <span class="materia-txt"><span class="materia-status ${estadoClasse}"><i aria-hidden="true"></i>${estado}</span><h3>${esc(m.nome)}</h3><p class="suave">${esc(m.descricao)}</p></span>
        <span class="materia-acao">Acessar disciplina <span aria-hidden="true">→</span></span>
        ${rodape}
      </a>`,
    )
  }
  const seq = sequenciaDeDias()
  const resumoCartoes = await resumoDeHoje()
  const nEpisodios = await contarEpisodios()
  let situacao = null
  try {
    situacao = await situacaoDoPlano(p)
  } catch {
    /* o plano nunca pode impedir a tela inicial de abrir */
  }
  const preparo = calcularPreparo(idsDosBlocos, p.respostas)
  const meta = proximaMeta({
    aulas: aulasDoCurso,
    lidos: p.lidos,
    respondidas: preparo.respondidas,
    simulados: p.simulados,
    preparo,
    hrefContinuar: atividade?.href || hrefContinuar,
  })
  const cartoesHoje = resumoCartoes ? resumoCartoes.hoje : 0
  const href = atividade?.href || hrefContinuar
  const numero = (icone, rota, valor, texto) =>
    `<a class="card card-link ini-num ${icone}" href="${rota}"><span class="in-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${ICONES_NUMERO[icone]}</svg></span><span class="in-txt"><strong>${valor}</strong><small>${texto}</small></span></a>`
  raiz.innerHTML = `
    <section class="ini-faixa">
      ${window.matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData ? '' : '<video class="if-video" autoplay muted loop playsinline preload="metadata" poster="/img/faixa-rodovia.webp" aria-hidden="true" tabindex="-1"><source src="/__l5e/assets-v1/3721891d-51b2-4b78-b730-1b98fe5711e5/provax-rodovia-loop.mp4" type="video/mp4" /></video>'}
      <p class="if-kicker"><span aria-hidden="true"></span>Seu painel de preparação</p>
      <p class="inicio-data">${dataDeHoje()}</p>
      <h2>${saudacao()} Vamos estudar?</h2>
      <p class="if-frase">Sua preparação para a PRF, um bloco por vez.</p>
      ${atividade ? `<a class="if-botao" href="${atividade.href}">${atividade.botao} <span aria-hidden="true">→</span></a>` : ''}
    </section>
    <div class="ini-numeros">
      ${numero('feitas', '#/estatisticas', milhar(feitas), 'questões respondidas')}
      ${numero('acerto', '#/estatisticas', preparo.respondidas >= 10 ? preparo.acerto + '%' : '—', 'taxa de acerto')}
      ${numero('revisoes', '#/revisao', erros, erros === 1 ? 'revisão pendente' : 'revisões pendentes')}
      ${numero('seguidos', '#/estatisticas', seq, seq === 1 ? 'dia seguido' : 'dias seguidos')}
    </div>
    <div class="ini-meio">
      ${cartaoAtividade(atividade)}
      ${rotinaDeHoje({ p, situacao, erros, href })}
    </div>
    ${cartoesDePreparo(preparo, meta, diasAte(lerPlano()?.prova))}
    <section class="disciplinas-secao" aria-labelledby="t-disciplinas">
      <div class="secao-topo"><h2 class="secao" id="t-disciplinas">Suas disciplinas</h2><span class="secao-nota">${cards.length} ${cards.length === 1 ? 'disciplina' : 'disciplinas'} no curso</span></div>
      <div class="ini-curso">
        <div class="curso-faixas" role="group" aria-label="Seu curso">${cards.join('')}</div>
        ${cartaoDia()}
      </div>
    </section>
    ${faixaTeste()}
    ${quadrosDeFerramentas({ nEpisodios, cartoesHoje })}
    ${temSessao() ? '' : `<a class="card card-link destaque" href="#/conta">
      <h3>Salve seu progresso</h3>
      <p class="suave">Crie uma conta grátis e estude em qualquer aparelho, sem perder suas respostas, flashcards e simulados.</p>
    </a>`}`
  const video = raiz.querySelector('.if-video')
  if (video) {
    video.muted = true
    video.addEventListener('playing', () => video.classList.add('tocando'))
    video.addEventListener('error', () => video.classList.remove('tocando'))
    video.play()?.catch(() => video.classList.remove('tocando'))
  }
}

const normaliza = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

/** Explicação do curso para o aluno: como se divide, o que há em cada aula e bloco e o que significam os sinais. */
function comoFunciona({ modulos, aulas, blocos, ordem, aberta }) {
  return `
    <details class="card como-funciona" ${aberta ? 'open' : ''}>
      <summary>Como o curso funciona</summary>
      <div class="cf">
        <h3>O método: 4 passos em cada aula</h3>
        <ol>
          <li><strong>Ouça:</strong> o podcast da aula dá a visão geral em poucos minutos.</li>
          <li><strong>Estude:</strong> blocos curtos, um de cada vez. Leia com atenção uma vez; não precisa reler tudo.</li>
          <li><strong>Treine:</strong> responda as questões do bloco e o simulado da aula. Tentar lembrar a resposta, mesmo errando, fixa mais do que reler.</li>
          <li><strong>Revise:</strong> o que você erra volta em 1, 3, 7, 15, 30, 60 e 120 dias. Os flashcards também voltam em intervalos cada vez maiores, até cerca de 6 meses.</li>
        </ol>
        <p class="mini">Treinar com questões e revisar em intervalos são as duas técnicas de estudo que a pesquisa em educação mais apoia.</p>
        <h3>Como o curso é dividido</h3>
        <ul>
          <li><strong>${modulos} módulos:</strong> os grandes temas. O Módulo 5, das resoluções do CONTRAN, é separado por assunto.</li>
          <li><strong>${aulas} aulas:</strong> cada módulo tem várias aulas.</li>
          <li><strong>${blocos} blocos:</strong> cada aula é dividida em partes curtas, para você estudar uma de cada vez.</li>
        </ul>
        <h3>Por onde começar</h3>
        <p>Siga os módulos 1 a 4 na ordem. No módulo 5, escolha pelo assunto. A etiqueta “próximo passo” mostra onde você está.</p>
        <p class="mini">${esc(ordem)}</p>
        <h3>Dentro de uma aula</h3>
        <p>Você encontra o resumo, o podcast (quase todas as aulas têm), a lista de blocos e, no fim, a <strong>Revisão final</strong>, com as pegadinhas e o simulado da aula.</p>
        <h3>Dentro de um bloco, nesta ordem</h3>
        <ol>
          <li><strong>Na prática:</strong> a explicação em linguagem simples.</li>
          <li><strong>Texto de lei:</strong> o artigo como está na norma.</li>
          <li><strong>Quadro-resumo:</strong> o essencial em tópicos.</li>
          <li><strong>Macete:</strong> um jeito de guardar.</li>
          <li><strong>Pegadinhas:</strong> o que a banca costuma trocar.</li>
          <li><strong>Exercícios:</strong> questões com gabarito comentado.</li>
        </ol>
        <h3>O que significam os sinais</h3>
        <ul>
          <li><strong>Cai muito, Cai bastante, Cai menos:</strong> a prioridade de cada bloco.</li>
          <li><strong>Peso de 1 a 5:</strong> quanto o assunto da aula costuma ser cobrado. É uma estimativa: 5 é o mais cobrado.</li>
          <li><strong>Questões nos blocos:</strong> contam no progresso da aula. As que aparecem como “no simulado” só caem nos simulados.</li>
        </ul>
        <h3>Para não esquecer</h3>
        <p>A questão que você erra vai para a <strong>Revisão</strong>. A cada acerto no dia marcado, ela volta mais tarde: em 1, 3, 7, 15, 30, 60 e 120 dias. No oitavo acerto seguido, ela sai da revisão. Os <strong>flashcards</strong> nunca saem: voltam em intervalos cada vez maiores, até cerca de 6 meses. Se você informou a data da prova no plano, nada volta depois dela.</p>
      </div>
    </details>`
}

const ICO_METODO = {
  ouvir: ICONES.podcast,
  estudar: ICONES.livro,
  treinar: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  revisar: '<path d="M3 12a9 9 0 0 1 15.5-6.2L21 8M21 3v5h-5M21 12a9 9 0 0 1-15.5 6.2L3 16M3 21v-5h5"/>',
}
const ICO_SVG = (corpo, t = 22) => `<svg viewBox="0 0 24 24" width="${t}" height="${t}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${corpo}</svg>`

/** O método do curso em 4 passos, sempre à vista: é a mesma ordem que cada aula segue. */
function metodo() {
  const passo = (n, icone, nome, texto) =>
    `<li class="mp"><span class="mp-ico" aria-hidden="true">${ICO_SVG(ICO_METODO[icone])}<b>${n}</b></span><span class="mp-txt"><strong>${nome}</strong><span class="suave">${texto}</span></span></li>`
  return `
    <section class="metodo" aria-labelledby="t-metodo">
      <h2 class="secao" id="t-metodo">Como estudar cada aula</h2>
      <ol class="metodo-passos">
        ${passo(1, 'ouvir', 'Ouça', 'O podcast dá a visão geral, em poucos minutos.')}
        ${passo(2, 'estudar', 'Estude', 'Blocos curtos: explicação simples, texto de lei e macete.')}
        ${passo(3, 'treinar', 'Treine', 'Questões em cada bloco e o simulado da aula no fim.')}
        ${passo(4, 'revisar', 'Revise', 'O que você erra volta em 1, 3, 7, 15, 30, 60 e 120 dias. Os flashcards também voltam em intervalos cada vez maiores.')}
      </ol>
    </section>`
}

/** "Módulo 1 — Regras da pista" vira { rotulo: "Módulo 1", nome: "Regras da pista" }. */
function partesDoModulo(titulo) {
  const m = /^(Módulo\s+\d+)\s*[—–-]\s*(.+)$/.exec(titulo)
  return m ? { rotulo: m[1], nome: m[2] } : { rotulo: '', nome: titulo }
}

export async function telaMateria(raiz, id) {
  const materia = await carregarMateria(id)
  const p = progresso()
  const indice = await carregarIndice(id)
  const prontas = new Set(materia.aulas.map((a) => a.id))
  // aulas que têm podcast (o 1º passo do método); sem o índice do podcast, a lista abre do mesmo jeito
  let comPodcast = new Set()
  try {
    const eps = await carregarEpisodios(materia.pasta)
    comPodcast = new Set(materia.aulas.filter((a) => episodiosDaAula(eps, a.id).length).map((a) => a.id))
  } catch {
    /* sem podcast: nenhuma aula mostra o sinal */
  }
  // peso da aula na prova, de 1 a 5 (5 é o assunto mais cobrado)
  const seloPeso = (n) => `<span class="peso-num peso-${n}" title="Peso na prova: ${n} de 5"><span class="so-leitor">peso na prova </span><span aria-hidden="true">Peso </span><b>${n}</b><span aria-hidden="true">/5</span><span class="so-leitor"> de 5</span></span>`

  // próximo passo: primeira aula pronta que ainda não terminou (todas as questões dos blocos feitas).
  // As questões que só caem nos simulados aparecem à parte e não travam a aula em menos de 100%.
  const progressoAula = (aulaId) => {
    const todas = idsDaAula(indice, aulaId)
    const treino = idsDeTreino(indice, aulaId)
    const respondidas = todas.filter((qid) => p.respostas[qid])
    return {
      total: treino.length,
      feitas: treino.filter((qid) => p.respostas[qid]).length,
      soSimulado: todas.length - treino.length,
      respondidas: respondidas.length,
      acertos: respondidas.filter((qid) => p.respostas[qid].ok).length,
    }
  }
  const concluida = (aulaId) => {
    const pr = progressoAula(aulaId)
    return pr.total > 0 && pr.feitas >= pr.total
  }
  const proxima = materia.aulas.map((a) => a.id).find((aid) => !concluida(aid))
  const totalAulas = materia.modulos.reduce((s, m) => s + m.aulas.length, 0)
  const aulasConcluidas = materia.aulas.filter((a) => concluida(a.id)).length

  const itemAula = (a) => {
    const busca = normaliza(`aula ${a.numero} ${a.titulo} ${indice.aulas[a.id]?.busca || ''}`)
    if (!prontas.has(a.id)) {
      return `<div class="aula-item aula-linha breve" aria-disabled="true" data-busca="${esc(busca)}">
        <span class="al-num">${a.numero}</span>
        <span class="al-corpo"><span class="al-titulo">${esc(a.titulo)}</span><span class="al-meta">Em breve · ${seloPeso(a.peso)}</span></span>
      </div>`
    }
    const pr = progressoAula(a.id)
    const feita = concluida(a.id)
    const travada = COBRANCA && !temAcesso() && !aulaGratis(a.id)
    const nBlocos = indice.aulas[a.id]?.blocos.length || 0
    const etiqueta = a.id === proxima ? '<span class="tag-prox">próximo passo</span>' : feita ? '<span class="tag-prox tag-feita">feita</span>' : ''
    const meta = [
      comPodcast.has(a.id) ? `<span class="al-pod">${ICO_SVG(ICO_METODO.ouvir, 14)}Podcast</span>` : '',
      `${nBlocos} ${nBlocos === 1 ? 'bloco' : 'blocos'}`,
      `${pr.feitas}/${pr.total} questões`,
      pr.respondidas ? `${pct(pr.acertos, pr.respondidas)}% de acerto` : '',
    ].filter(Boolean)
    return `<a class="aula-item aula-linha${a.id === proxima ? ' proxima' : ''}${feita ? ' feita' : ''}${travada ? ' travada' : ''}" href="#/aula/${id}/${a.id}" data-busca="${esc(busca)}">
      <span class="al-num"><span class="al-n">${a.numero}</span><svg class="al-ok" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg></span>
      <span class="al-corpo">
        <span class="al-titulo">${esc(a.titulo)}${etiqueta ? ` ${etiqueta}` : ''}${travada ? ' <span class="tag-prox tag-assinatura">assinatura</span>' : ''}</span>
        <span class="al-meta">${meta.join('<i aria-hidden="true">·</i>')}<i aria-hidden="true">·</i>${seloPeso(a.peso)}</span>
        ${pr.feitas && !feita ? barra(pr.feitas, pr.total, 'Progresso da aula') : ''}
      </span>
    </a>`
  }

  const modulos = materia.modulos
    .map((m) => {
      let corpo
      if (m.grupos?.length) {
        const porId = new Map(m.aulas.map((a) => [a.id, a]))
        corpo = m.grupos
          .map((g, gi) => {
            const aulas = g.aulas.map((aid) => porId.get(aid)).filter(Boolean)
            const feitas = aulas.reduce((s, a) => s + progressoAula(a.id).feitas, 0)
            const total = aulas.reduce((s, a) => s + progressoAula(a.id).total, 0)
            const abre = aulas.some((a) => a.id === proxima)
            return `<details class="grupo" ${abre ? 'open' : ''}>
              <summary>${iconeGrupo(gi) ? `<span class="grupo-ico" aria-hidden="true">${iconeGrupo(gi)}</span>` : ''}<span class="grupo-txt"><span class="grupo-nome">${esc(g.titulo)}</span><span class="mini">${aulas.length} aulas · ${pct(feitas, total)}% feito</span></span></summary>
              <div class="aulas-lista">${aulas.map(itemAula).join('')}</div>
            </details>`
          })
          .join('')
      } else {
        corpo = `<div class="aulas-lista">${m.aulas.map(itemAula).join('')}</div>`
      }
      const { rotulo, nome } = partesDoModulo(m.titulo)
      const nFeitas = m.aulas.filter((a) => prontas.has(a.id) && concluida(a.id)).length
      return `<section class="modulo">
        <header class="modulo-cab">
          <h3 class="modulo-titulo">${rotulo ? `<span class="modulo-rotulo">${esc(rotulo)}</span><span class="so-leitor">, </span><span aria-hidden="true"> · </span>` : ''}${esc(nome)}</h3>
          <p class="modulo-obj">${esc(m.objetivo)}</p>
          <div class="modulo-prog"><span>${nFeitas} de ${m.aulas.length} ${m.aulas.length === 1 ? 'aula' : 'aulas'}</span>${barra(nFeitas, m.aulas.length, 'Aulas concluídas do módulo')}</div>
        </header>
        ${corpo}
      </section>`
    })
    .join('')

  const totalBlocos = Object.values(indice.aulas).reduce((s, a) => s + a.blocos.length, 0)

  raiz.innerHTML = `
    <a class="voltar" href="#/">‹ Início</a>
    <h2 class="titulo-materia">${esc(materia.nome)}</h2>
    <div class="trilha-resumo">
      <p class="tr-linha"><span><strong>${aulasConcluidas}</strong> de ${materia.aulas.length} aulas concluídas${materia.aulas.length < totalAulas ? ` · ${totalAulas - materia.aulas.length} em breve` : ''}</span><span class="tr-pct">${pct(aulasConcluidas, materia.aulas.length)}%</span></p>
      ${barra(aulasConcluidas, materia.aulas.length, 'Aulas concluídas')}
      <p class="mini">Siga os módulos 1 a 4 na ordem. No módulo 5, escolha pelo assunto.</p>
    </div>
    ${avisoAssinatura('A Aula 1 é grátis. As demais aulas fazem parte da assinatura.')}
    <div class="mat-grade">
      <div class="mat-lado">
        ${metodo()}
        ${comoFunciona({ modulos: materia.modulos.length, aulas: materia.aulas.length, blocos: totalBlocos, ordem: materia.trilhaNota, aberta: false })}
        <a class="card card-link destaque" href="#/radar/${id}">
          <h3>Radar da prova</h3>
          <p class="suave">Edital, assuntos que mais caem e pegadinhas.</p>
        </a>
      </div>
      <div class="mat-lista">
        <h2 class="secao">Aulas</h2>
        <input id="busca" class="busca" type="search" placeholder="Buscar aula, resolução ou assunto (ex.: 882, cinto, ATV)" aria-label="Buscar aula" autocomplete="off" />
        <p id="busca-vazia" class="mini" hidden>Nenhuma aula encontrada. Tente outra palavra ou só o número da resolução.</p>
        <div id="trilha">${modulos}</div>
      </div>
    </div>`

  // busca: filtra as aulas e abre os grupos que tiverem resultado
  const campo = raiz.querySelector('#busca')
  const trilha = raiz.querySelector('#trilha')
  const aplicar = () => {
    const palavras = normaliza(campo.value).split(/\s+/).filter(Boolean)
    const itens = [...trilha.querySelectorAll('.aula-item')]
    let achou = 0
    itens.forEach((el) => {
      const ok = !palavras.length || palavras.every((w) => el.dataset.busca.includes(w))
      el.hidden = !ok
      if (ok) achou += 1
    })
    trilha.querySelectorAll('details.grupo').forEach((d) => {
      const tem = [...d.querySelectorAll('.aula-item')].some((el) => !el.hidden)
      d.hidden = !tem
      if (palavras.length && tem) d.open = true
    })
    trilha.querySelectorAll('.modulo').forEach((m) => (m.hidden = !!palavras.length && ![...m.querySelectorAll('.aula-item')].some((el) => !el.hidden)))
    raiz.querySelector('#busca-vazia').hidden = !palavras.length || achou > 0
  }
  campo.addEventListener('input', aplicar)
}
