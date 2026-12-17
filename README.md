# Prova X · Legislação de Trânsito

PWA de estudo de Legislação de Trânsito (CTB e resoluções do CONTRAN) para o concurso da PRF.
HTML/JS puro com Vite. Funciona offline e pode ser instalado na tela inicial do celular.

## Rodar no computador

```bash
npm install
npm run dev        # desenvolvimento, em http://localhost:5174
npm run build      # valida o conteúdo e gera a pasta dist/
npm run preview    # testa o build (service worker só funciona no build)
```

## Como adicionar uma aula

1. Crie `public/conteudo/legislacao-transito/aula-02.json` (copie a estrutura da `aula-01.json`).
2. Registre a aula em `public/conteudo/legislacao-transito/materia.json`, na lista `aulas`.
3. Rode `npm run validar`. Ele confere campos, ids repetidos e gabaritos.

## Como adicionar uma matéria

1. Crie a pasta `public/conteudo/<id-da-materia>/` com `materia.json` e as aulas.
2. Registre em `public/conteudo/materias.json`.
3. As telas Revisão e Estatísticas ainda leem a constante `MATERIA` em `src/telas/revisao.js` e `src/telas/estatisticas.js`: com a 2ª matéria, elas passam a receber o id pela rota.

## Formato de um bloco de aula

| Campo | O que é |
|---|---|
| `lei.artigo` / `lei.texto` | Texto oficial, copiado do Planalto, sem alteração |
| `explicacao` | Explicação com voz de policial rodoviário (aceita `**negrito**`) |
| `resumo` | Quadro-resumo, lista de frases curtas |
| `macete` | Macete próprio |
| `pegadinhas` | Pegadinhas clássicas da banca |
| `incidencia` | `alta`, `media` ou `baixa` (quanto cai em prova) |
| `revisarLei` | `true` mostra a marca `[CONFERIR NA LEGISLAÇÃO ATUALIZADA]` |
| `questoes` | `tipo` `ce` (certo/errado, gabarito `C` ou `E`) ou `me` (4 ou 5 `opcoes`, gabarito `A`–`E`), com `comentario` e `dispositivo` |

## Fonte das questões

Toda questão tem `fonte`:
- `{ "origem": "inedita", "texto": "Inédita · Prova X" }` para as escritas para o app.
- `{ "origem": "prova", "texto": "PRF 2019 · Cebraspe", "conferido": true }` para questões reais. O texto precisa ter banca/órgão **e ano**. `conferido: true` indica que o gabarito foi conferido com o texto atual da lei (a lei muda: questão antiga pode ter gabarito defasado, e nesse caso ela não entra).

## Trilha e simulado

- A trilha (módulos, ordem e peso na prova) fica em `materia.json`, em `modulos`. Aula nova: troque o `status` de `breve` para `pronta` e registre o arquivo em `aulas`.
- O simulado (`src/telas/simulado.js`) sorteia questões das aulas escolhidas, esconde o gabarito até o fim e aplica a regra da Cebraspe nos itens de certo ou errado (cada errado anula um certo).

## Regra de ouro do conteúdo

Todo texto de lei vem do texto oficial (`fontes-legais/`). Explicação e macete são do autor.
Nunca copiar material de cursinho. Na dúvida sobre a redação atual: `revisarLei: true`.

## Deploy

**Cloudflare Workers (hospedagem atual):** o `wrangler.jsonc` e o `worker/index.js` já estão prontos; o passo a passo, o domínio e como voltar atrás estão em `docs/cloudflare.md`. Build: `npm run build`, saída `dist`. Os cabeçalhos (incluindo a CSP) ficam em `public/_headers`.
- **Variável obrigatória no build da Cloudflare:** `VITE_COBRANCA=1`. Sem ela o build **falha de propósito** (senão as aulas pagas ficariam abertas). Se a cobrança estiver desligada de propósito, use `COBRANCA_DESLIGADA_DE_PROPOSITO=1`.
- Depois de publicar, confira que `/conteudo/legislacao-transito/aula-02.json` dá 404.
- Se o app passar a usar outro serviço externo (fonte, analytics, API), libere o endereço dele na CSP em `public/_headers`, senão o navegador bloqueia.

**Netlify:** build `npm run build`, publish `dist` (o `netlify.toml` já está pronto).

## Conta, assinatura e banco

- Login e progresso na nuvem: Supabase (`src/nucleo/nuvem.js`, `src/nucleo/sincronia.js`). Sem login, o progresso fica no aparelho (`src/nucleo/armazenamento.js`).
- Assinatura: a Hotmart avisa a função `supabase/funcoes/hotmart-webhook`, que grava em `assinaturas`. O conteúdo pago só sai pelo Worker, depois de conferir a assinatura (`api/_conteudo-web.js`).
- Estrutura do banco: `supabase/migracoes/` (a `0005` ainda não foi aplicada). Mais detalhes em `docs/` (cobrança, backup, migração, medição).

## Cores

`src/estilos.css`, variáveis no topo. Azul e amarelo da PRF em tons aproximados; ajuste com o manual de marca oficial.

## Créditos

- Desenhos dos exercícios do TAF (`public/taf/`): [Exercise data by RepDB (repdb.co)](https://repdb.co), plano grátis com uso dentro do app e crédito obrigatório; não redistribuir o conjunto.
- Vídeos dos testes do TAF: Cebraspe, concurso PRF 2021 (só por link).
