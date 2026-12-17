// Textos aprovados em 14/12/2026. Não prometer aprovação nem mudar preço sem combinar.
const APP = 'https://app.provaxai.com.br'
const marca = (passo: number) => `utm_source=email&utm_medium=sequencia&utm_campaign=e${passo}`
const aula1 = (p: number) => `${APP}/?${marca(p)}#/aula/legislacao-transito/aula-01`
const teste7 = (p: number) => `${APP}/?${marca(p)}#/teste`
const planos = (p: number) => `https://www.provaxai.com.br/transito/?${marca(p)}#planos`

type Bloco = { p: string } | { lista: string[] } | { tabela: [string, string][] } | { botao: [string, string] }
type Email = { assunto: string; previa: string; blocos: Bloco[] }

export function email(passo: number, fezTeste: boolean): Email {
  if (passo === 1) {
    return {
      assunto: 'O que fazer com os itens que você errou',
      previa: 'A Aula 1 é grátis e trata do que caiu no seu teste.',
      blocos: [
        { p: 'Oi!' },
        { p: 'Você fez o teste de Legislação de Trânsito. Os itens dele são da Aula 1, que está aberta para você, sem cartão.' },
        { p: 'Um jeito simples de começar:' },
        { lista: ['Ouça o podcast da aula (cerca de 6 minutos).', 'Estude um tópico por vez.', 'Responda as questões logo depois de cada um.'] },
        { botao: ['Abrir a Aula 1 grátis', aula1(1)] },
        { p: 'Bons estudos,\nEquipe Prova X' },
      ],
    }
  }
  if (passo === 2) {
    return {
      assunto: '“Todas as praias são vias terrestres”: certo ou errado?',
      previa: 'Uma palavra muda o gabarito.',
      blocos: [
        { p: 'Oi!' },
        { p: 'Errado. Pelo art. 2º do CTB, são consideradas vias terrestres as praias abertas à circulação pública. Quando o item diz “todas” e tira essa condição, ele fica errado.' },
        { p: 'Fica a dica para a prova: ao ver “todas”, “somente”, “sempre” ou “independentemente”, volte ao texto da lei e procure a condição que sumiu.' },
        { p: 'Na Aula 1 você treina esse tipo de troca.' },
        { botao: ['Treinar na Aula 1', aula1(2)] },
        { p: 'Equipe Prova X' },
      ],
    }
  }
  if (passo === 3) {
    // quem já começou os 7 dias não recebe o convite de novo
    const convite: Bloco[] = fezTeste
      ? [{ botao: ['Continuar estudando', aula1(3)] }]
      : [
          { p: 'Quer estudar além da Aula 1? Você pode liberar 7 dias de tudo, grátis, sem cartão e sem cobrança automática. É preciso criar uma senha e confirmar o e-mail.' },
          { botao: ['Liberar meus 7 dias grátis', teste7(3)] },
        ]
    return {
      assunto: 'Velocidade sem placa: os 4 números das vias urbanas',
      previa: '80, 60, 40 e 30. Saiba qual é de qual.',
      blocos: [
        { p: 'Oi!' },
        { p: 'Onde não há sinalização, o art. 61 do CTB fixa estes limites nas vias urbanas:' },
        { tabela: [['Trânsito rápido', '80 km/h'], ['Arterial', '60 km/h'], ['Coletora', '40 km/h'], ['Local', '30 km/h']] },
        { p: 'Tente repetir a tabela de cabeça amanhã, antes de olhar.' },
        ...convite,
        { p: 'Equipe Prova X' },
      ],
    }
  }
  return {
    assunto: 'Como não esquecer o que você já estudou',
    previa: 'Revisar o erro em dias marcados.',
    blocos: [
      { p: 'Oi!' },
      { p: 'Ler uma vez não basta. No Prova X, a questão que você erra volta para revisão em intervalos crescentes: 1, 3, 7, 15, 30, 60 e 120 dias.' },
      { p: 'Se quiser seguir com o curso completo de Legislação de Trânsito:' },
      { lista: ['R$ 67,00, pagamento único, com 1 ano de acesso', 'sem mensalidade e sem renovação automática', '7 dias de garantia'] },
      { botao: ['Ver o que está incluído', planos(4)] },
      { p: 'Se ainda não for a hora, tudo bem: a Aula 1, a questão do dia e a tabela de infrações continuam grátis.' },
      { p: 'Equipe Prova X' },
    ],
  }
}

const RODAPE = 'Você está recebendo porque pediu avisos do Prova X no resultado do teste ou no cadastro. Não prometemos aprovação.'

export function montar(e: Email, linkSair: string): { html: string; text: string } {
  const h: string[] = []
  const t: string[] = []
  for (const b of e.blocos) {
    if ('p' in b) {
      h.push(`<p style="margin:0 0 14px">${b.p.replace(/\n/g, '<br>')}</p>`)
      t.push(b.p)
    } else if ('lista' in b) {
      h.push(`<ul style="margin:0 0 14px;padding-left:20px">${b.lista.map((i) => `<li style="margin:0 0 6px">${i}</li>`).join('')}</ul>`)
      t.push(b.lista.map((i) => `- ${i}`).join('\n'))
    } else if ('tabela' in b) {
      h.push(`<table role="presentation" style="border-collapse:collapse;width:100%;margin:0 0 14px">${b.tabela
        .map(([via, v]) => `<tr><td style="padding:8px 10px;border:1px solid #d5deee">${via}</td><td style="padding:8px 10px;border:1px solid #d5deee;font-weight:bold">${v}</td></tr>`)
        .join('')}</table>`)
      t.push(b.tabela.map(([via, v]) => `${via}: ${v}`).join('\n'))
    } else {
      const [rotulo, url] = b.botao
      h.push(`<p style="margin:20px 0"><a href="${url.replace(/&/g, '&amp;')}" style="display:inline-block;background:#f5b70a;color:#0b1a36;font-weight:bold;text-decoration:none;padding:13px 22px;border-radius:28px">${rotulo} →</a></p>`)
      t.push(`${rotulo}: ${url}`)
    }
  }
  const html = `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#f3f6fb;font-family:Arial,Helvetica,sans-serif;color:#1b2740">
<div style="display:none;max-height:0;overflow:hidden">${e.previa}</div>
<div style="max-width:520px;margin:0 auto;padding:16px">
<div style="background:#102a55;color:#fff;border-bottom:3px solid #f5b70a;border-radius:12px 12px 0 0;padding:16px 22px;font-size:20px;font-weight:bold">Prova X</div>
<div style="background:#fff;border-radius:0 0 12px 12px;padding:22px;font-size:16px;line-height:1.55">${h.join('')}</div>
<p style="font-size:12px;line-height:1.5;color:#5d6b86;padding:0 6px">${RODAPE}<br><a href="${linkSair}" style="color:#5d6b86">Parar de receber</a></p>
</div></body></html>`
  return { html, text: `${t.join('\n\n')}\n\n--\n${RODAPE}\nParar de receber: ${linkSair}\n` }
}
