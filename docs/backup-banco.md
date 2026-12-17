# Backup do banco (Supabase `prova-x-transito`)

**Por que:** o plano grátis do Supabase não guarda cópias que você possa baixar, e o banco tem dados que não se recriam (assinaturas pagas, progresso dos alunos). Faça uma cópia **antes** de qualquer mudança grande (por exemplo, mexer na integração antiga da Vercel) e **antes do lançamento**. O banco é pequeno (cerca de 27 MB), então é rápido.

O projeto está em: https://supabase.com/dashboard/project/lcojdyrlvsmyehtqrpqp (organização "Prova X").

## O que existe no banco
- `assinaturas`: quem tem acesso pago (e-mail, plano, validade, código da transação da Hotmart).
- `hotmart_eventos`: histórico dos avisos que a Hotmart mandou.
- `progresso`: o progresso de estudo de cada aluno logado.
- Contas de login (Authentication > Users): e-mails dos alunos.

## Jeito 1: sem instalar nada (suficiente enquanto há poucos alunos)
1. Abra o painel do projeto, vá em **Table Editor**.
2. Para cada tabela (`assinaturas`, `hotmart_eventos`, `progresso`): abra a tabela, clique em **Export** (ou nos três pontinhos) e escolha **Download as CSV**.
3. Em **Authentication > Users**, anote ou exporte a lista de e-mails (o painel tem a opção de baixar a lista, quando disponível).
4. Guarde os arquivos numa pasta fora do projeto, com a data no nome (por exemplo `backup-2026-11-12`), e uma cópia na nuvem sua.

Limite: isso guarda os **dados**, mas não as senhas das contas (elas não saem por esse caminho). Se o banco se perdesse, os alunos teriam de criar a conta de novo com o mesmo e-mail, e a assinatura (que está em `assinaturas`) volta a liberar o acesso.

## Jeito 2: cópia completa pelo terminal
Serve para ter tudo (tabelas, funções, regras de segurança e contas). Precisa da **senha do banco** (Project Settings > Database > Reset database password) e do programa Supabase CLI com Docker.
```bash
npx supabase db dump --db-url "postgresql://postgres:SENHA@db.lcojdyrlvsmyehtqrpqp.supabase.co:5432/postgres" -f backup-estrutura.sql
npx supabase db dump --db-url "postgresql://postgres:SENHA@db.lcojdyrlvsmyehtqrpqp.supabase.co:5432/postgres" --data-only -f backup-dados.sql
```
Troque `SENHA` pela senha do banco. **Não cole essa senha em conversa com ninguém.** Depois do backup, apague a senha do histórico do terminal.

## Também guarde fora do Supabase
- Os textos dos e-mails do app: `scripts/conta/emails/` (já estão no repositório).
- A função da Hotmart: `supabase/funcoes/hotmart-webhook/` (já está no repositório).
- O segredo `HOTMART_HOTTOK`: **só você tem**; guarde num gerenciador de senhas.

## Quando refazer
Antes do lançamento, e a cada mudança grande. Depois de passar para o plano **Pro**, o Supabase passa a fazer cópias diárias automáticas (confira em Database > Backups).
