-- Sequência de 4 e-mails para quem deixou o contato e marcou a caixinha.
-- Nasce DESLIGADA: email_config.ligado = false. Para ligar: update public.email_config set ligado = true;
-- O envio é feito pela função supabase/funcoes/emails-leads (Resend, segredo RESEND_API_KEY).

alter table public.leads add column if not exists codigo uuid not null default gen_random_uuid(); -- vai no link "Parar de receber"
alter table public.leads add column if not exists saiu_em timestamptz;
create unique index if not exists leads_codigo_idx on public.leads (codigo);

create table public.email_config (
  id boolean primary key default true check (id),
  ligado boolean not null default false,
  chave uuid not null default gen_random_uuid() -- só o agendador e o painel conhecem
);
insert into public.email_config default values;
alter table public.email_config enable row level security;
revoke all on public.email_config from anon, authenticated;

create table public.email_envios (
  lead_id bigint not null references public.leads (id) on delete cascade,
  passo smallint not null check (passo between 1 and 4),
  enviado_em timestamptz not null default now(),
  primary key (lead_id, passo)
);
alter table public.email_envios enable row level security;
revoke all on public.email_envios from anon, authenticated;

-- Quem recebe o quê agora: 1 e-mail por pessoa por vez; passo 1 uma hora depois do aceite, depois dias 3, 5 e 7.
-- Ficam de fora quem não marcou a caixinha, quem saiu e quem já assina.
create or replace function public.emails_pendentes(p_limite int default 30)
returns table (lead_id bigint, email text, codigo uuid, passo int, fez_teste boolean)
language sql stable security definer set search_path to 'public'
as $$
  select l.id, l.email, l.codigo, coalesce(e.feitos, 0) + 1, l.teste_em is not null
  from public.leads l
  left join lateral (
    select max(v.passo)::int as feitos, max(v.enviado_em) as ultimo from public.email_envios v where v.lead_id = l.id
  ) e on true
  where l.aceite_marketing
    and l.saiu_em is null
    and coalesce(e.feitos, 0) < 4
    and now() >= l.aceite_em + (array[interval '1 hour', interval '2 days', interval '4 days', interval '6 days'])[coalesce(e.feitos, 0) + 1]
    and (e.ultimo is null or e.ultimo < now() - interval '44 hours')
    and not exists (
      select 1 from public.assinaturas a
      where a.email = l.email and a.status in ('ativa', 'cancelada') and a.valida_ate > now()
    )
  order by l.aceite_em
  limit least(greatest(p_limite, 0), 40);
$$;
revoke all on function public.emails_pendentes(int) from public, anon, authenticated;
grant execute on function public.emails_pendentes(int) to service_role;

-- "Parar de receber": quem tem o código do próprio e-mail sai da lista.
create or replace function public.sair_da_lista(p_codigo uuid)
returns void
language sql security definer set search_path to 'public'
as $$
  update public.leads set saiu_em = coalesce(saiu_em, now()), aceite_marketing = false where codigo = p_codigo;
$$;
revoke all on function public.sair_da_lista(uuid) from public;
grant execute on function public.sair_da_lista(uuid) to anon, authenticated, service_role;
