# Como ligar a cobrança (Hotmart + assinatura mensal)

Hoje o app está **aberto para todo mundo**, porque a cobrança vem desligada de fábrica. Este roteiro liga a cobrança quando você estiver pronto.
O que já está pronto no código: bloqueio das aulas 2 a 54, tela de assinatura, liberação automática pela Hotmart, cópia para estudar sem internet só para quem assina, e o corte do acesso quando a assinatura acaba ou é reembolsada.

## O que cada parte faz

- **Hotmart** cobra o aluno e avisa o app (aviso automático, o "webhook") a cada compra, cancelamento ou reembolso.
- **Supabase** guarda quem tem assinatura (tabela `assinaturas`, pelo e-mail da compra). A função `hotmart-webhook` recebe os avisos da Hotmart.
- **Cloudflare (Worker `prova-x`)** entrega as aulas pagas só para quem tem assinatura ativa (`worker/index.js`, regra em `api/_conteudo-web.js`). Com a cobrança ligada, as aulas pagas **saem** dos arquivos públicos do site e ficam numa pasta que só o Worker lê.
- O aluno precisa criar a conta no app **com o mesmo e-mail da compra** e confirmar o e-mail.

## Passo a passo (nesta ordem)

### 1. Hotmart: criar o produto (você faz)
1. Produto do tipo **assinatura (cobrança recorrente)**, com 2 planos. Ponha no nome de cada plano a palavra **Mensal** ou **Anual** (o Trimestral saiu da venda em 27/11/2026 e o Semestral em 30/11/2026; o sistema ainda reconhece o nome se existir assinante antigo) (o app usa o nome para saber quanto tempo vale o pagamento quando o aviso não traz a data).
   - Mensal R$ 19,90 · Anual R$ 97,00 (parcelado em até 12x de R$ 10,03, total R$ 120,36, **juros por conta do cliente**; recuperador de assinaturas desligado). Oferta atual do anual: `off=1csmgwwq`.
2. Garantia de **7 dias**.
3. (Já feito) Os links de pagamento dos 3 planos já estão no app (`src/nucleo/config.js`). Se você mudar um preço ou criar outro plano na Hotmart, atualize os links e os preços lá.
4. Ferramentas > **Webhook (API e notificações)** > **Registrar webhook**:
   - Versão **2.0.0**.
   - URL: `https://lcojdyrlvsmyehtqrpqp.supabase.co/functions/v1/hotmart-webhook`
   - Eventos: compra aprovada, compra completa, reembolso, chargeback, cancelamento de assinatura, troca de plano, atualização da data de cobrança (e, se quiser, compra atrasada).
5. Copie o **token (hottok)** da Hotmart (aparece na área de Webhook ou em credenciais de desenvolvedor). **Não mande o token para ninguém, nem para mim.**

### 2. Supabase: guardar o token (você faz)
Abra https://supabase.com/dashboard/project/lcojdyrlvsmyehtqrpqp/functions/secrets e crie o segredo `HOTMART_HOTTOK` com o token do passo 1.5. (Opcional: `HOTMART_PRODUTO_ID` com o número do produto, para ignorar avisos de outros produtos.)
Enquanto o segredo não existir, a função recusa todos os avisos. Isso é proposital.

### 3. Supabase: exigir confirmação de e-mail (você faz) ← importante
Em https://supabase.com/dashboard/project/lcojdyrlvsmyehtqrpqp/auth/providers (Email), **ligue "Confirm email"**. Sem isso, alguém poderia criar conta com o e-mail de outra pessoa e usar a assinatura dela. O app já só libera quem confirmou o e-mail, mas a confirmação precisa estar ligada para valer.

### 4. Cloudflare: ligar a cobrança (eu faço, com o seu "pode")
A hospedagem é na Cloudflare (plano grátis, que permite uso comercial). Detalhes em `cloudflare.md`.
1. No painel da Cloudflare, no Worker `prova-x`, em Configurações > Build > Variáveis, confira que existem:
   - `VITE_COBRANCA` = `1`
   - `PROTEGER_DESTINO` = `cloudflare`
2. Faça um novo build (Implantações > Tentar de novo, ou qualquer envio ao GitHub). Daí em diante o site passa a proteger o conteúdo.
3. Teste como visitante sem conta: aula paga dá 404 direto e 401 em `/api/conteudo`.

### 5. Teste com uma compra de verdade (você e eu)
1. Compre o plano mais barato com um e-mail seu, ou use o modo de teste da Hotmart.
2. Crie a conta no app com **esse e-mail**, confirme o e-mail e toque em **"Já assinei: atualizar meu acesso"** (tela Assinar).
3. As aulas devem abrir. Eu consigo conferir no banco que o aviso chegou (tabela `hotmart_eventos`).
4. Peça o reembolso dessa compra pela página `refund.hotmart.com`. Primeiro a Hotmart só avisa o **cancelamento da assinatura** (o acesso continua até a data paga). O acesso fecha quando a Hotmart **confirma** o reembolso e manda o aviso `PURCHASE_REFUNDED`, o que pode levar alguns dias.

### 6. Antes de divulgar
Termos de uso, Política de Privacidade e política de reembolso publicados (rascunho para um advogado revisar), e texto de venda sem exagero ("questões inéditas conferidas com o texto da lei").

## Para desligar a cobrança
Apague `VITE_COBRANCA` nas variáveis de build do Worker `prova-x` na Cloudflare e faça um novo build: o app volta a ficar aberto, com todas as aulas.

## Como o app decide quanto tempo vale cada pagamento
- Se o aviso da Hotmart traz a data da próxima cobrança, o acesso vale até essa data **mais 3 dias de tolerância**.
- Se não traz, vale 33 dias (mensal), 185 (semestral) ou 370 (anual), conforme o nome do plano.
- Cancelamento: o aluno continua até o fim do período que já pagou. Reembolso ou contestação do cartão: o acesso fecha quando o aviso de reembolso ou de contestação chega da Hotmart.

## Pontos de atenção
- O aluno que comprar com um e-mail diferente do da conta do app não é liberado automaticamente. Ele deve falar com o suporte, e o acesso é ajustado à mão na tabela `assinaturas`.
- Quem já tem a cópia das aulas no celular só continua vendo enquanto a assinatura estiver ativa; ao vencer, o app apaga a cópia assim que conseguir confirmar online.
- Quem é assinante e fica muito tempo sem internet continua com acesso até a data de vencimento guardada.
- O conteúdo é texto de lei e explicações que o aluno lê na tela. Nenhum bloqueio impede alguém de copiar o que está vendo: o objetivo é separar quem paga de quem não paga, não impedir cópia.
