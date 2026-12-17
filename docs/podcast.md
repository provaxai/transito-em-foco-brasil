# Podcast das aulas

Um episódio (conversa de 5 a 8 minutos, Ana e Pedro) por aula, só com o que já está na aula: macetes, pegadinhas e números.

## Como o aluno ouve
- **Dentro da aula:** cartão "Ouça esta aula" logo abaixo do resumo. **Tela Podcast** (`#/podcast`, atalho em "Ferramentas de preparação"): lista de todos os episódios.
- O episódio **continua tocando quando o aluno troca de tela** (mini-player sobre a barra de baixo). Controles: tocar/pausar, voltar 15 s, avançar 30 s, velocidade (1×, 1,25×, 1,5×, 1,75×, 2×), barra de posição e controles da tela de bloqueio (Media Session).
- Lembra onde o aluno parou (por episódio) e a velocidade escolhida.
- **Episódio da Aula 1: grátis** (amostra, igual à aula). **Os outros: só para assinantes.** Sem assinatura, a tela Podcast mostra o cartão trancado com "Ver planos".
- O app baixa o arquivo inteiro e toca a partir da memória (blob): funciona no Safari do iPhone e deixa avançar/voltar livremente. O episódio pago fica guardado no aparelho (mesmo cache das aulas pagas: some ao sair da conta ou se a assinatura acabar), então o que já foi ouvido toca sem internet.

## Segurança (mesma regra das aulas pagas)
- Build com cobrança ligada (`scripts/proteger-conteudo.mjs`): os MP3 de aula paga saem de `dist/podcast/` e vão para `dist/conteudo-pago/podcast/`, pasta que o Worker **nunca** entrega direto (404).
- O Worker entrega `/api/podcast?m=<matéria>&a=aula-NN[a-z].mp3` só com sessão válida de assinante (função `acesso_ativo` do Supabase). Testes: `node scripts/assinatura/teste-conteudo-web.mjs` (inclui 9 casos do podcast).

## Como produzir e publicar episódios
1. Roteiro: `podcast/roteiros/aula-NN.json` (ver `aula-01.json`). Aula grande pode ter partes: `aula-12a.json`, `aula-12b.json`... (conferidas contra `aula-12.json`).
2. Conferir números: `node scripts/podcast/conferir.mjs podcast/roteiros/aula-NN.json` (todo número falado precisa existir na aula).
3. Gerar o áudio (ElevenLabs; chave em `Desktop\ProvaX\API eleven pod cast.txt`, nunca no repositório): `env -u NODE_TLS_REJECT_UNAUTHORIZED node scripts/podcast/gerar.mjs podcast/roteiros/aula-NN.json` (3 aulas por comando; `--estimar` só conta os caracteres). Saída: `podcast/saida/aula-NN.mp3` (ignorada pelo git).
4. Publicar no projeto: `node scripts/podcast/publicar-episodios.mjs` (copia os MP3 para `public/podcast/<matéria>/` e refaz `public/conteudo/<matéria>/podcast.json`).
5. `git add public/podcast public/conteudo podcast/roteiros` + commit + push. Suba a `VERSAO` do `public/sw.js` se mudar o app.
- Se a lei mudar e a aula for atualizada, refaça o roteiro e o áudio daquela aula (a `versao` no `podcast.json` muda sozinha e os aparelhos baixam a nova).
- Custo medido: ~0,4 crédito da ElevenLabs por caractere; ~770 caracteres por minuto de áudio.
