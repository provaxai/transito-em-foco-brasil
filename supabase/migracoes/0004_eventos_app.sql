-- Medição de uso do app, sem identificar ninguém: só o tipo do evento, o nome da tela ou da aula, um número (por exemplo, acertos)
-- e se a pessoa está sem conta, com conta grátis ou assinante. Sem nome, e-mail, id de usuário ou IP.
create table public.eventos_app (
  id bigint generated always as identity primary key,
  criado timestamptz not null default now(),
  evento text not null check (evento in (
    'app_aberto','tela','aula','bloco_concluido','paywall','assinar_clicou','resposta','dia_concluido','treino_concluido',
    'simulado_concluido','caderno_guardou','caderno_anotou','compartilhou','podcast_tocou','app_instalado','login'
  )),
  detalhe text check (detalhe is null or detalhe ~ '^[a-z0-9-]{1,30}$'),
  valor smallint check (valor is null or (valor between 0 and 1000)),
  acesso text not null check (acesso in ('sem_conta','gratis','assinante'))
);
create index eventos_app_criado_idx on public.eventos_app (criado);
create index eventos_app_evento_idx on public.eventos_app (evento, detalhe);

alter table public.eventos_app enable row level security;
-- quem usa o app só consegue ACRESCENTAR um evento válido; ninguém de fora lê, altera ou apaga
revoke all on public.eventos_app from anon, authenticated;
grant insert on public.eventos_app to anon, authenticated;
create policy "app_registra_evento" on public.eventos_app
  for insert to anon, authenticated
  with check (evento in (
    'app_aberto','tela','aula','bloco_concluido','paywall','assinar_clicou','resposta','dia_concluido','treino_concluido',
    'simulado_concluido','caderno_guardou','caderno_anotou','compartilhou','podcast_tocou','app_instalado','login'
  ));
