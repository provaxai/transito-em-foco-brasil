# Migração para um banco Supabase novo (fora da Vercel)

**Por quê:** o banco atual (`prova-x-transito`, ref `epshgwolhifclduaibax`) nasceu pela loja da Vercel. Ele já foi transferido para a organização "Prova X" (cobrança direta do Supabase), mas a Vercel ainda guarda um registro dele e a tela de apagar a integração lista esse banco como "será apagado". Não há garantia de que apagar a integração não afete o projeto. Criar um banco novo, limpo, fora da Vercel resolve de vez. Melhor fazer **antes** de ter alunos pagantes.

**Decisão do Fernando (13/11/2026):** "pode" para a migração. Os passos que mexem em produção (trocar o app, trocar o endereço da Hotmart, apagar a integração da Vercel) pedem um novo "pode" depois dos testes.

## Estado em 13/11/2026
- Backup dos dados feito: `Desktop\ProvaX\2-backups-banco\2026-11-12\` (assinaturas, hotmart_eventos, progresso).
- Organização nova criada no Supabase: **Prova X** (plano grátis). O banco antigo está nela.
- **Bloqueio:** o conector do Supabase do Claude só enxerga a organização antiga (`toledodigital01- projetos`). Para eu criar e mexer no banco novo, o Fernando precisa **desconectar e conectar de novo** o Supabase nos conectores do Claude, **marcando a organização "Prova X"** na tela de permissão do Supabase, e depois abrir uma **sessão nova** do Claude (a sessão aberta guarda o acesso antigo).

## ANDAMENTO (atualizado em 13/11/2026)
- Conector Supabase reautorizado (enxerga a org "Prova X").
- **Passo 1 feito:** banco novo `prova-x-app` criado na org "Prova X", sa-east-1, plano grátis. Ref `lcojdyrlvsmyehtqrpqp`, endereço `https://lcojdyrlvsmyehtqrpqp.supabase.co`, chave pública `sb_publishable_wm5Y8eFatqwfssYKtiLuBw_xzQtRCz0` (pública por natureza, igual ao padrão do app).
- **Passos 2 e 3 feitos:** estrutura aplicada (`supabase/migracoes/0001_estrutura_inicial.sql`). Conferido: impressão digital idêntica entre antigo e novo (46 itens).
- **Passo 5 parcial:** as DUAS funções foram publicadas no novo, idênticas ao antigo (hash do pacote igual): `hotmart-webhook` (sem verificação de login) e `excluir-conta` (com login). A `excluir-conta` só existia no painel e agora também está em `supabase/funcoes/excluir-conta/`. FALTA o segredo `HOTMART_HOTTOK` (e opcional `HOTMART_PRODUTO_ID`) no banco novo: só o Fernando coloca.
- **Passo 6 parcial:** `assinaturas` (2) e `hotmart_eventos` (9) copiadas. **Refazer essa cópia no momento da troca** (passo 8), porque o banco antigo ainda recebe avisos da Hotmart (por exemplo, o reembolso de teste). `progresso` fica para depois (os `user_id` mudam).
- **Segredo `HOTMART_HOTTOK` colocado pelo Fernando no banco novo e conferido** (a função agora responde 401 "token inválido" a quem não tem o token certo).
- **Passo 4 em andamento (login no banco novo):** feitos Site URL `https://app.provaxai.com.br` e Redirect URLs `https://app.provaxai.com.br/**` e `https://www.provaxai.com.br/**`; "Confirm email" já ligado (igual ao antigo), cadastro permitido, anônimo e vínculo manual desligados. FALTA o SMTP: o Supabase só deixa editar os textos dos e-mails depois de ligar SMTP próprio. Dados do antigo: remetente `nao-responder@provaxai.com.br`, nome "Prova X · PRF" (o antigo tinha "Prova X ·  AI - PRF"), host do Resend, porta 465, usuário `resend`, senha = chave nova do Resend (o Fernando cria e cola; não passa por conversa). Depois de ligar o SMTP: colar os textos de `scripts/conta/emails/` (assuntos: "Prova X · PRF: confirme o seu e-mail" e "Prova X · PRF: crie uma nova senha"; já têm a linha de suporte `contato@provaxai.com.br`).
- **Passo 4 concluído (13/11/2026):** SMTP do Resend ligado no banco novo (chave nova criada e colada pelo Fernando; remetente `nao-responder@provaxai.com.br`, nome "Prova X · PRF", porta 465, usuário `resend`) e os dois textos de e-mail personalizados salvos (assuntos "Prova X · PRF: confirme o seu e-mail" e "Prova X · PRF: crie uma nova senha").
- **Passo 7 concluído (13/11/2026), sem trocar o app:** cadastro com conta de teste (`contato@provaxai.com.br`), e-mail de confirmação enviado e confirmado em cerca de 1,5 min; login; `acesso_ativo()` devolveu ativo=true para a conta com assinatura de teste; gravar e ler o próprio progresso (201); gravar progresso de outra pessoa negado (403); ler `assinaturas` e `hotmart_eventos` logado vem vazio (RLS); `acesso_ativo()` sem login negado (401); `excluir-conta` apagou a conta (200) e o progresso foi junto; login depois disso falha (400). Conta e assinatura de teste removidas; banco novo ficou com 0 contas, 2 assinaturas e 9 avisos. NÃO testado ainda: um aviso real/de teste da Hotmart no banco novo (só no passo 8, quando o endereço do webhook na Hotmart for trocado).
- **Passo 8 concluído (13/11/2026, com "pode" do Fernando):** dados antigo e novo conferidos idênticos (2 assinaturas, 9 avisos); URL e chave pública trocadas em `nuvem.js`, `_conteudo-web.js`, `_conteudo.js`; testes e build ok; publicado (commit `9924c8a`), site no ar sem o endereço antigo. Fernando trocou o endereço do webhook na Hotmart e os 7 eventos de teste (16:44 BRT) chegaram no banco NOVO (ids 10–16, mesmos resultados do banco antigo); o banco antigo não recebeu nenhum aviso novo.
- **Falta:** passo 9 (Fernando recriar a conta fmtoledo.silva@gmail.com e conferir acesso; manter o banco antigo parado alguns dias) e 10 (apagar integração Vercel e banco antigo, pede novo "pode"). O reembolso de teste HP0646069420 agora será visto no banco novo.
- (resto do passo 4, para referência)  confirmação de e-mail ligada, SMTP do Resend (precisa de chave nova do Resend, criada pelo Fernando), textos dos e-mails (`scripts/conta/emails/`), Site URL e Redirect URLs.
- Depois: passo 7 (testes sem trocar o app), passo 8 (trocar os 3 pontos do código e o endereço na Hotmart; pede "pode"), 9 e 10.

## O que existe e precisa ir para o banco novo
- **Tabelas** (`public`): `assinaturas`, `hotmart_eventos`, `progresso` (a `progresso.user_id` aponta para `auth.users`).
- **Função** `acesso_ativo()` (devolve a assinatura de quem está logado; exige e-mail confirmado) e as **regras de segurança (RLS)** das tabelas. **Não estão no repositório**: extrair do banco antigo e salvar aqui como migração.
- **Função da Hotmart:** `supabase/funcoes/hotmart-webhook` (código já no repositório). Segredos: `HOTMART_HOTTOK` (só o Fernando tem), opcional `HOTMART_PRODUTO_ID`. As variáveis `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` o Supabase já injeta.
- **Login:** confirmação de e-mail ligada; envio pelo Resend (SMTP); textos dos e-mails em `scripts/conta/emails/`; Site URL e Redirect URLs (`https://app.provaxai.com.br`).
- **Código do app, 3 pontos:** `src/nucleo/nuvem.js`, `api/_conteudo-web.js`, `api/_conteudo.js` (URL do banco e chave pública `sb_publishable_...`).
- **Hotmart:** endereço do webhook `https://<ref novo>.supabase.co/functions/v1/hotmart-webhook`.

## Passo a passo
1. Criar o projeto novo na organização "Prova X", região `sa-east-1` (São Paulo). Nome sugerido: `prova-x-app`.
2. Extrair do banco antigo a estrutura (tabelas, colunas, restrições, índices, RLS, funções, gatilhos) e aplicar no novo como migração. Salvar em `supabase/migracoes/`.
3. Comparar antigo e novo tabela por tabela (colunas e regras).
4. Configurar o login no novo: confirmação de e-mail, SMTP do Resend (chave nova do Resend, criada pelo Fernando), textos, URLs.
5. Publicar a função `hotmart-webhook` no novo e criar os segredos (o `HOTMART_HOTTOK` é colado pelo Fernando).
6. Copiar os dados: `assinaturas` e `hotmart_eventos` direto. `progresso` só depois que as contas existirem (os `user_id` mudam; casar pelo e-mail).
7. Testar **sem trocar o app**: cadastro com e-mail de confirmação, login, aula paga com conta assinante, aviso de teste da Hotmart.
8. **(pede "pode")** Trocar os 3 pontos do código, enviar ao GitHub (a Cloudflare publica) e trocar o endereço do webhook no painel da Hotmart.
9. Conferir de novo (cadastro, login, aulas, reembolso simulado). Deixar o banco antigo parado, de reserva, por alguns dias.
10. **(pede "pode")** Apagar a integração Supabase na Vercel. Depois, apagar o banco antigo no Supabase.

## Consequência para quem já tem conta
As senhas não saem do banco. Quem tem conta hoje (o Fernando e contas de teste) cria a conta de novo com o **mesmo e-mail**; a assinatura copiada volta a liberar o acesso. Antes do lançamento isso quase não custa nada.

## Volta atrás
Até o passo 9, o banco antigo está intacto. Para voltar: devolver os 3 pontos do código ao endereço antigo e o endereço do webhook na Hotmart.
