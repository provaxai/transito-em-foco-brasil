-- "Achou um erro nesta questão?": avisos que os alunos mandam pelo app. Guarda só o código da questão, a mensagem, o e-mail
-- (opcional, só se a pessoa quiser resposta) e se ela está sem conta, com conta grátis ou assinante. Sem IP e sem id de usuário.
create table public.erros_reportados (
  id bigint generated always as identity primary key,
  criado timestamptz not null default now(),
  questao_id text not null check (questao_id ~ '^a[0-9]{1,3}-[a-z][0-9]{1,4}$'),
  mensagem text not null check (char_length(mensagem) between 5 and 600),
  contato text check (contato is null or char_length(contato) <= 120),
  acesso text not null check (acesso in ('sem_conta','gratis','assinante')),
  conferido boolean not null default false
);
create index erros_reportados_criado_idx on public.erros_reportados (criado);
create index erros_reportados_questao_idx on public.erros_reportados (questao_id);

alter table public.erros_reportados enable row level security;
-- quem usa o app só consegue ACRESCENTAR um aviso válido; ninguém de fora lê, altera ou apaga (o dono lê pelo painel do Supabase)
revoke all on public.erros_reportados from anon, authenticated;
grant insert on public.erros_reportados to anon, authenticated;
create policy "app_reporta_erro" on public.erros_reportados
  for insert to anon, authenticated
  with check (acesso in ('sem_conta','gratis','assinante') and conferido = false);
