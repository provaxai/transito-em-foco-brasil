-- Estrutura do Prova X (copiada do banco antigo em 13/11/2026 e aplicada no banco novo `prova-x-app`).
-- Conferido: impressão digital idêntica entre o banco antigo e o novo (46 itens: colunas, regras, índices, gatilho, funções e permissões, RLS e permissões das tabelas).

-- Quem tem acesso pago (preenchida pela função hotmart-webhook)
create table public.assinaturas (
  email text primary key check (email = lower(email)),
  status text not null default 'ativa' check (status in ('ativa', 'cancelada', 'encerrada')),
  valida_ate timestamptz not null,
  plano text,
  transacao text,
  assinante_hotmart text,
  atualizado_em timestamptz not null default now()
);

-- Histórico dos avisos da Hotmart
create table public.hotmart_eventos (
  id bigint generated always as identity primary key,
  recebido_em timestamptz not null default now(),
  evento text not null,
  email text,
  transacao text,
  resultado text
);
create index hotmart_eventos_recebido_em_idx on public.hotmart_eventos (recebido_em desc);

-- Progresso de estudo de cada aluno logado
create table public.progresso (
  user_id uuid primary key references auth.users (id) on delete cascade,
  dados jsonb not null default '{}'::jsonb,
  atualizado_em timestamptz not null default now(),
  constraint progresso_tamanho check (octet_length(dados::text) < 2000000)
);

-- Funções
create or replace function public.marca_atualizacao()
returns trigger
language plpgsql
set search_path to ''
as $function$
begin
  new.atualizado_em = now();
  return new;
end;
$function$;

create or replace function public.acesso_ativo()
returns jsonb
language sql
stable
security definer
set search_path to 'public', 'auth'
as $function$
  select coalesce(
    (
      select jsonb_build_object('ativo', true, 'status', a.status, 'plano', a.plano, 'valida_ate', a.valida_ate)
      from public.assinaturas a
      join auth.users u on lower(u.email) = a.email
      where u.id = (select auth.uid())
        and u.email_confirmed_at is not null
        and a.status in ('ativa', 'cancelada')
        and a.valida_ate > now()
      limit 1
    ),
    jsonb_build_object('ativo', false)
  );
$function$;

-- Gatilho
create trigger progresso_marca_atualizacao
  before update on public.progresso
  for each row execute function public.marca_atualizacao();

-- Segurança por linha (RLS)
alter table public.assinaturas enable row level security;
alter table public.hotmart_eventos enable row level security;
alter table public.progresso enable row level security;

create policy "ler o proprio progresso" on public.progresso as permissive for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "criar o proprio progresso" on public.progresso as permissive for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "atualizar o proprio progresso" on public.progresso as permissive for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "apagar o proprio progresso" on public.progresso as permissive for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Quem pode executar acesso_ativo(): só quem está logado e o servidor (como no banco antigo)
revoke execute on function public.acesso_ativo() from public, anon;
grant execute on function public.acesso_ativo() to authenticated, service_role;
