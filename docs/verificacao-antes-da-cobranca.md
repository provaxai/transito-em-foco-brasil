# Verificação antes de ligar a cobrança

Feita em 08/11/2026, com a cobrança ainda **desligada**. Só li e testei: não mexi em pagamento, na Hotmart, em contas nem em dados de alunos.
O passo a passo para ligar continua em `ligar-cobranca.md`. Este arquivo mostra **o que já foi conferido** e **o que ainda depende de você**.

## O que está conferido e funcionando

**Endereços (produção)**
- `app.provaxai.com.br` abre o app. `http` vira `https` sozinho.
- `provaxai.com.br` vai para `www`, e `www` abre a página de vendas (`/prf/`).
- Manifesto, service worker, ícones, imagem de compartilhamento: todos respondem (200). Uma página que não existe devolve 404.

**Proteção do conteúdo pago** (simulei a cobrança ligada, só no meu computador)
- Com `VITE_COBRANCA=1`, o build **tira 55 arquivos pagos** da pasta que vai ao ar. Ficam só a Aula 1, a busca e 20 cartões de amostra.
- Os arquivos públicos que sobram (`indice.json`, `radar-dados.json`) têm só títulos, resumos e estatísticas. Nenhuma questão, gabarito nem comentário.
- Testes automáticos do acesso e do webhook (`scripts/assinatura/`): **todos passaram**.

**Banco de dados (Supabase)**
- Um visitante com a chave pública do app vê as 3 tabelas **vazias** e **não consegue gravar** (testei uma gravação em `assinaturas`: bloqueada).
- O webhook da Hotmart responde **401** para token errado e para pedido sem token. `excluir-conta` e `acesso_ativo` exigem login.
- A função `acesso_ativo()` só devolve a assinatura de **quem está logado** e exige e-mail confirmado. O aviso amarelo do Supabase sobre ela é o uso esperado.
- Cada aluno só lê, grava e apaga o próprio progresso.

**Página de vendas (celular e computador)**
- Sem erro na página, sem imagem quebrada, sem rolagem lateral, 1 título principal, todas as imagens com texto alternativo, botões com nome.
- Título, descrição e imagem de compartilhamento presentes.
- Os 3 links de compra da Hotmart respondem (200) e cada plano aponta para o link certo.
- Preços (R$ 19,90 mensal / R$ 97,00 anual, 12x de R$ 10,03 com acréscimo), garantia de 7 dias e as contas da página ("R$ 8,08 por mês", "menos de R$ 0,70 por dia") batem com o app.

**App**
- Abre e mostra blocos já visitados **sem internet**.
- Tela inicial: os 15 links abrem sem erro.

**Melhoria feita nesta verificação**
- Cabeçalhos de segurança no site (`nosniff`, política de referência e de permissões do navegador).

## O que eu NÃO consegui conferir

- **Compra de verdade e reembolso.** Só você pode fazer (passo 5 do guia). É o teste mais importante.
- **E-mail de confirmação chegando.** Não criei conta de teste para não disparar e-mail real. Você disse que a confirmação já está ligada no Supabase; vale conferir com um cadastro seu.
- **Opção "Confirm email" no Supabase.** Não tenho como ler essa configuração daqui.
- **Tela da Hotmart.** Não verifiquei o texto de nenhum e-mail ou nota que a Hotmart envia ao aluno, nem o que aparece sobre o produtor.

## O que ainda depende de você (nesta ordem)

1. **Hotmart:** trocar a foto do perfil (ainda mostra o rosto) e a imagem do produto (`kit-de-marca/2-icones-do-app/icone-quadrado-1024.png`).
2. ~~**Hotmart:** atualizar o link da aula~~ **Feito em 08/11/2026:** o botão "Abrir o Prova X" da aula "Como acessar o Prova X" agora aponta para `https://app.provaxai.com.br/` (conferido depois de salvar).
3. **Registro.br:** **decidido em 09/11/2026 — manter como está por enquanto.** A consulta pública mostra só "Fernando Mendes", que é parte do nome (sem o sobrenome usado no dia a dia), e nenhum CPF, e-mail, endereço ou telefone. Se mudar de ideia, o roteiro de troca de domínio está em `trocar-dominio.md`. Conferido também: o repositório do GitHub é privado (visitantes veem 404).
4. **Termos, privacidade e reembolso:** o texto é um rascunho. Mande para um advogado antes de divulgar.
5. **Hospedagem:** já migrada para a Cloudflare (grátis, permite uso comercial); não precisa do plano Pro da Vercel, que foi desligada. Na hora de lançar, a cobrança liga com `VITE_COBRANCA=1` nas variáveis de build do Worker `prova-x` (ver `ligar-cobranca.md`). **Supabase:** subir para o plano Pro antes de ter alunos pagantes.
6. **Compra de teste** com o plano mais barato, criar a conta com o mesmo e-mail, conferir que as aulas abrem, pedir o reembolso e conferir que o acesso fecha.
7. **(feito em 14/11/2026)** tirar o `noindex` da página de vendas (a linha `robots` em `public/prf/index.html`), senão ela não aparece no Google.

## Recomendações (não bloqueiam, mas pense nelas)

- **Supabase no plano grátis:** projetos grátis são pausados depois de uma semana sem uso e não têm cópias de segurança diárias. Com alunos pagando, considere o plano Pro do Supabase. Isso também libera a **proteção contra senhas vazadas**, que hoje aparece desligada no aviso de segurança.
- **E-mails:** o plano grátis do Resend limita o envio por dia (cerca de 100). Confira em `resend.com/emails` se a confirmação de cadastro está chegando. Se as vendas crescerem, suba o plano.
- **Política de conteúdo (CSP):** não adicionei porque o site usa pequenos scripts dentro da página e fontes do Google. Dá para fazer depois com cuidado, para não quebrar nada.
- **Suporte:** o único canal é `contato@provaxai.com.br` (a Cloudflare repassa para `contato.provaxai@gmail.com`; testado em 12/11/2026). As respostas saem do Gmail, sem o "responder como" pelo Resend. Combine com você mesmo um prazo de resposta e escreva-o na página de vendas.
- **Quem compra com e-mail diferente** do da conta não é liberado sozinho (ver "Pontos de atenção" em `ligar-cobranca.md`). Tenha um jeito rápido de ajustar à mão a tabela `assinaturas`.
