# Hospedar na Cloudflare (grátis, com uso comercial permitido)

**Por quê:** o plano grátis da Vercel (Hobby) só permite uso pessoal e não comercial (termos de uso e "fair use" da Vercel). Cobrar assinatura exige o plano Pro (cerca de US$ 20 por mês) ou outra hospedagem. A Cloudflare permite uso comercial no plano grátis.

**O que já está pronto no código (feito e testado em 11/11/2026):**
- `wrangler.jsonc`: diz à Cloudflare onde está o site (`dist`) e que só 3 tipos de endereço passam pelo código (`/`, `/api/*`, `/conteudo-pago/*`). O resto é entregue direto.
- `worker/index.js`: `/api/conteudo` entrega a aula paga só a quem tem assinatura (mesma regra da Vercel, em `api/_conteudo-web.js`); `/conteudo-pago/*` é a pasta das aulas pagas e **nunca abre direto** (sempre 404); `/` no endereço `www.` vai para `/prf/`.
- `scripts/proteger-conteudo.mjs`: no build da Cloudflare (`WORKERS_CI=1`, que a própria Cloudflare define, ou `PROTEGER_DESTINO=cloudflare`) e com `VITE_COBRANCA=1`, move os 55 arquivos pagos para `dist/conteudo-pago/` em vez de apagá-los.
- `public/_headers` (mesmos cabeçalhos do `vercel.json`) e `public/404.html` (página inexistente devolve 404).
- Testes: `node scripts/assinatura/teste-conteudo-web.mjs` (12 casos) e a bateria no motor local da Cloudflare (visitante sem conta recebe 404 nas aulas pagas e 401 na função; a função lê a pasta protegida por dentro).
- (A versão da Vercel existiu até 12/11/2026 e foi removida.)

## O que o Fernando faz (eu guio, tela por tela)

### 1. Conta
Já criada (entrada com o Google). Endereço do painel: `dash.cloudflare.com`.

### 2. Criar o projeto a partir do GitHub
1. **Workers & Pages** > **Create application** > **Import a repository** (ou "Connect to Git").
2. Autorizar o GitHub e escolher **só** o repositório `toledigital01-del/prova-x-legislacao-transito` (é privado).
3. Nome do projeto: `prova-x`. Ramo de produção: `main`.
4. **Build command:** `npm run build`. **Deploy command:** deixar o padrão (`npx wrangler deploy`).
5. **Variáveis do build** (Build variables): `VITE_COBRANCA` = `1` e `PROTEGER_DESTINO` = `cloudflare`.
6. Salvar e esperar o primeiro deploy. A Cloudflare dá um endereço de teste do tipo `prova-x.<algo>.workers.dev`.

### 3. Testar no endereço de teste (o domínio de verdade ainda não é tocado)
- Visitante sem conta: `/conteudo/legislacao-transito/aula-02.json` e `/conteudo-pago/legislacao-transito/aula-02.json` devem dar **404**; `/api/conteudo?m=legislacao-transito&a=aula-02.json` deve dar **401**.
- Aula 1 e página de vendas (`/prf/`) abrem normalmente.
- Conta com assinatura ativa: as aulas 2 a 54 abrem no app. Sem assinatura: ficam fechadas.

### 4. Domínio (só depois de tudo passar)
O domínio personalizado de um Worker exige que o **DNS do domínio esteja na Cloudflare** ("zona ativa"). Hoje o `provaxai.com.br` está no Registro.br. Duas formas:
- **Mudar os servidores de nomes do `provaxai.com.br` para a Cloudflare** (grátis; a Cloudflare importa os registros que já existem; muda no painel do Registro.br).
- **Ou comprar o domínio novo fora do `.br`** no Cloudflare Registrar (plano em `trocar-dominio.md`, que também esconde o nome do titular). O DNS já nasce na Cloudflare.

Depois: no Worker, **Settings > Domains & Routes > Add > Custom Domain** para `app.<domínio>` e `www.<domínio>`. O `www.` abre `/prf/` (regra em `worker/index.js`), e o `app.` abre o app.
Atenção: um Custom Domain só atende o endereço exato; o domínio sem prefixo precisa de redirecionamento próprio, se for usado.

### 5. Depois de apontar o domínio
- Conferir `app.` e `www.`; o cadastro com e-mail de confirmação; a compra teste e o reembolso (ver `ligar-cobranca.md`).
- A Vercel foi desligada em 12/11/2026 (ver "Estado final"). Não há mais volta para ela: se a Cloudflare der problema, o caminho é outra hospedagem de arquivos estáticos com função (o código do Worker está em `worker/` e `api/_conteudo-web.js`).

## Estado final (feito em 12/11/2026)
- `provaxai.com.br` está na Cloudflare (plano grátis). Servidores de nomes no Registro.br: `gabriella.ns.cloudflare.com` e `tosana.ns.cloudflare.com`. DNSSEC não estava ligado.
- `app.` e `www.` são "Custom Domains" do Worker `prova-x`. O `www.` abre `/prf/`.
- O domínio sem prefixo (`provaxai.com.br`) tem um registro A de reserva (`192.0.2.1`, com proxy) e uma regra de redirecionamento (Regras > Redirecionamento, "Raiz para www", 301 para `https://www.provaxai.com.br`, mantém caminho e consulta; vale para http e https).
- O e-mail (MX, SPF, DKIM, DMARC do Resend/SES) foi copiado para a Cloudflare sem mudança.
- Testes feitos no domínio novo: visitante sem conta recebe 404 nas aulas pagas e 401 em `/api/conteudo`; aula 1, app e `/prf/` abrem.
- Worker antigo `prova-x-legislacao-transito` apagado. Token de build dedicado só para o `prova-x`; app do GitHub da Cloudflare limitado ao repositório `prova-x-legislacao-transito`.

- **Vercel:** o projeto `prova-x-legislacao-transito` foi apagado na Vercel e o código da função (`vercel.json`, `api/conteudo.js`) saiu do repositório. O banco foi transferido da organização gerenciada pela Vercel para a organização **Prova X** do Supabase (cobrança direta do Supabase).
- **E-mail de suporte:** `contato@provaxai.com.br`, repassado pela Cloudflare (Email Routing) para `contato.provaxai@gmail.com`. O envio dos e-mails do app (confirmar cadastro, nova senha) continua pelo Resend.
- **Supabase:** projeto `prova-x-app` (ref `lcojdyrlvsmyehtqrpqp`, criado fora da Vercel em 13/11/2026), organização "Prova X", plano grátis. Antes de ter alunos pagantes, subir para o Pro, para o banco não pausar por inatividade.

## Limites do plano grátis (para ficar atento)
- Pedidos que passam pelo código (`/api/conteudo`, página inicial no `www.`): 100 mil por dia. Os arquivos estáticos (app, aulas grátis, imagens) não contam.
- O texto do plano pode mudar; confira em `developers.cloudflare.com/workers/platform/pricing/`.

## Observação sobre o Pages
A Cloudflare diz que o Pages continua suportado, mas que o investimento futuro está nos Workers; por isso o projeto usa Workers com arquivos estáticos.
