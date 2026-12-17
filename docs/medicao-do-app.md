# Medição de uso do app (anônima)

**O que é:** o app registra, sem identificar ninguém, onde as pessoas avançam ou desistem. Cada evento guarda só: o tipo, o nome da tela ou da aula, um número (por exemplo, acertos) e se a pessoa está **sem_conta**, **gratis** (conta grátis) ou **assinante**. Não há nome, e-mail, id de usuário nem IP. Cada tipo de evento conta **uma vez por visita**. Respeita "Não rastrear". Só conta no endereço `*.provaxai.com.br` (testes locais não entram). Código: `src/nucleo/medir.js`. Tabela: `public.eventos_app` (`supabase/migracoes/0004_eventos_app.sql`; o app só consegue acrescentar linhas, ninguém de fora lê).

**Para você não contar nos seus próprios testes:** abra uma vez, em cada aparelho seu, `https://app.provaxai.com.br/?nao-medir=1` (e `?nao-medir=0` para voltar a contar).

## Eventos
| evento | detalhe | valor | quando |
|---|---|---|---|
| app_aberto | | | abriu o app |
| tela | inicio, materia, revisao, cartoes, busca, infracoes, hoje, caderno, plano, taf, podcast, estatisticas, radar, simulado, assinar, conta | | abriu a tela (uma vez por visita) |
| aula | aula-01, aula-02… | | abriu uma aula |
| bloco_concluido | aula-NN | | terminou as questões de um bloco |
| paywall | aula-NN ou geral | | quem não assina bateu numa aula trancada |
| assinar_clicou | mensal, semestral, anual | | tocou num plano na tela de assinatura (ainda não é compra) |
| resposta | | | respondeu a primeira questão da visita |
| dia_concluido | | acertos (0–3; até 26/11/2026 eram 5 questões) | terminou a Questão do dia |
| treino_concluido | gravidade ou medida | acertos (0–10) | terminou um treino da tabela |
| simulado_concluido | | % de acerto | terminou um simulado |
| caderno_guardou / caderno_anotou | | | guardou ou anotou uma questão |
| compartilhou | compartilhado ou baixado | | usou "Compartilhar meu resultado" |
| podcast_tocou | | | tocou um episódio |
| app_instalado | | | instalou na tela inicial |
| login | | | entrou na conta |

## Consultas (rodar no SQL do Supabase, projeto prova-x-app)

Funil de quem testa de graça (visitas por etapa, nos últimos 30 dias):
```sql
select evento, coalesce(detalhe,'-') detalhe, acesso, count(*) visitas
from public.eventos_app
where criado > now() - interval '30 days'
  and (evento in ('app_aberto','resposta','paywall','assinar_clicou','login','app_instalado')
       or (evento in ('aula','bloco_concluido') and detalhe = 'aula-01'))
group by 1,2,3 order by 1,2,3;
```

O que mais é usado (telas):
```sql
select detalhe tela, count(*) visitas from public.eventos_app where evento='tela' and criado > now() - interval '30 days' group by 1 order by 2 desc;
```

Onde o grátis trava (aulas trancadas mais tentadas):
```sql
select detalhe aula, count(*) from public.eventos_app where evento='paywall' group by 1 order by 2 desc;
```

Recursos novos (Questão do dia, treinos, caderno, compartilhar):
```sql
select evento, coalesce(detalhe,'-') detalhe, count(*) visitas, round(avg(valor),1) media_valor
from public.eventos_app
where evento in ('dia_concluido','treino_concluido','simulado_concluido','caderno_guardou','caderno_anotou','compartilhou','podcast_tocou')
group by 1,2 order by 1,2;
```

Observação: como cada evento conta uma vez por visita (e não por pessoa), os números são **visitas**, não pessoas diferentes.

## Avisos de erro das questões ("Achou um erro nesta questão?")

Depois de responder uma questão, o aluno pode tocar em "Achou um erro nesta questão?" e escrever o que está errado (e, se quiser resposta, o e-mail). O aviso vai para a tabela `public.erros_reportados` (migração `0006`). Só você lê, pelo painel do Supabase.

```sql
-- avisos ainda não conferidos, mais recentes primeiro (o código da questão, ex.: a46-q092, leva à aula e ao número)
select id, criado, questao_id, mensagem, contato, acesso
from public.erros_reportados where not conferido order by criado desc;

-- depois de conferir e corrigir a questão
update public.erros_reportados set conferido = true where id = 123;
```

Para achar a questão: `a46-q092` é a questão `q092` da Aula 46 (arquivo `public/conteudo/legislacao-transito/aula-46.json`).

## Pixel da Meta (anúncios)

Está pronto, mas **desligado**: enquanto o ID estiver vazio, nada é carregado e o aviso de cookies não aparece. Para ligar:
1. Pegue o ID do Pixel no Gerenciador de Eventos da Meta (só números).
2. Preencha `META_PIXEL_ID` em `src/nucleo/config.js` (o app) e em `public/prf/pixel.js` (a página de vendas).
3. Publique. O aviso passa a aparecer uma vez, e o Pixel só liga depois do "Aceitar" (o sinal "Não rastrear" do navegador conta como recusa). O link "Cookies", no rodapé do app, reabre a escolha. A Política de Privacidade passa a falar do Pixel automaticamente.
Eventos enviados: PageView, ViewContent (abrir uma aula), Lead (terminar o teste de 2 minutos da página de vendas) e InitiateCheckout (tocar em assinar). A **compra** (Purchase) acontece na Hotmart: ligue o Pixel também no painel da Hotmart (Ferramentas > Pixel de rastreamento).


## Código por visita (migração 0013, dezembro de 2026)
Cada evento novo leva a coluna `visita`: um código aleatório que vive só na aba aberta e some ao fechar. Eventos antigos têm `visita` nula. Não identifica pessoa, conta, e-mail nem IP.

- Visitas que abriram a Aula 1: `select count(distinct visita) from eventos_app where evento='aula' and detalhe like 'aula-01%';`
- Caminho de uma visita: `select criado, evento, detalhe from eventos_app where visita = '<codigo>' order by criado;`
- Visitas que viram a oferta e não começaram o teste: compare `count(distinct visita)` de `teste_oferta` com `teste_iniciado`.
- Desfazer: `supabase/propostas/0013_reverter.sql`.
