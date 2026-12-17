-- Contador simples da página de vendas: só o tipo do evento, a origem (ex.: instagram) e, no fim do teste, a nota. Sem nome, e-mail ou IP.
create table public.eventos_landing (
  id bigint generated always as identity primary key,
  criado timestamptz not null default now(),
  evento text not null check (evento in ('teste_visto','teste_comecou','teste_terminou','teste_clicou_aula1','teste_clicou_planos','podcast_tocou')),
  origem text check (origem is null or char_length(origem) <= 30),
  valor smallint check (valor is null or (valor between 0 and 10))
);
create index eventos_landing_criado_idx on public.eventos_landing (criado);

alter table public.eventos_landing enable row level security;
-- visitante anônimo só consegue ACRESCENTAR um evento válido; ninguém de fora lê, altera ou apaga
revoke all on public.eventos_landing from anon, authenticated;
grant insert on public.eventos_landing to anon;
create policy "visitante_registra_evento" on public.eventos_landing
  for insert to anon
  with check (evento in ('teste_visto','teste_comecou','teste_terminou','teste_clicou_aula1','teste_clicou_planos','podcast_tocou'));
