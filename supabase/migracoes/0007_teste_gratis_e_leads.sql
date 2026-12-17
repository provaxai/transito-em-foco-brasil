-- Teste grátis de 7 dias (libera tudo, sem cartão) e lista de contatos (leads) com consentimento.
--
-- Como funciona:
--  1. A pessoa preenche nome + e-mail (+ WhatsApp opcional) e cria a conta. O app chama registrar_lead (sem login) para guardar o contato.
--  2. Depois de confirmar o e-mail, o app chama iniciar_teste (com login). Isso grava a linha em "testes" com validade de 7 dias.
--  3. acesso_ativo() passa a devolver ativo=true com status 'teste' durante os 7 dias. O servidor (Worker) só olha "ativo === true",
--     então o conteúdo pago abre sem nenhuma outra mudança. Quem assina de verdade continua passando pela mesma regra de antes.
--  4. No dia 8 volta para o grátis (Aula 1, questão do dia, tabela de infrações) e o teste não pode ser repetido pelo mesmo e-mail.
-- Cada pessoa tem um teste só (por e-mail). Excluir a conta apaga o teste junto (LGPD).

-- ---------------------------------------------------------------- contatos
create table public.leads (
  id bigint generated always as identity primary key,
  criado timestamptz not null default now(),
  email text not null unique check (email = lower(email) and char_length(email) <= 160 and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  nome text check (nome is null or char_length(nome) between 1 and 80),
  whatsapp text check (whatsapp is null or whatsapp ~ '^[0-9]{10,13}$'),
  aceite_marketing boolean not null default false, -- marcou a caixinha de receber avisos e novidades
  aceite_em timestamptz,                           -- quando marcou (prova do consentimento, LGPD)
  origem text check (origem is null or origem ~ '^[a-z0-9-]{1,30}$'),
  teste_em timestamptz                             -- quando o teste de 7 dias começou
);
alter table public.leads enable row level security;
revoke all on public.leads from anon, authenticated; -- ninguém de fora lê nem altera: só pelas funções abaixo e pelo painel

create or replace function public.registrar_lead(
  p_email text, p_nome text default null, p_whatsapp text default null, p_marketing boolean default false, p_origem text default null
) returns void
language plpgsql security definer set search_path to 'public'
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_nome text := nullif(left(btrim(coalesce(p_nome, '')), 80), '');
  v_zap text := nullif(regexp_replace(coalesce(p_whatsapp, ''), '[^0-9]', '', 'g'), '');
  v_origem text := nullif(lower(btrim(coalesce(p_origem, ''))), '');
begin
  if v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' or char_length(v_email) > 160 then
    raise exception 'e-mail invalido' using errcode = '22023';
  end if;
  if v_zap is not null and v_zap !~ '^[0-9]{10,13}$' then v_zap := null; end if;
  if v_origem is not null and v_origem !~ '^[a-z0-9-]{1,30}$' then v_origem := null; end if;
  insert into public.leads (email, nome, whatsapp, aceite_marketing, aceite_em, origem)
  values (v_email, v_nome, v_zap, coalesce(p_marketing, false), case when p_marketing then now() end, v_origem)
  on conflict (email) do update set
    nome = coalesce(excluded.nome, public.leads.nome),
    whatsapp = coalesce(excluded.whatsapp, public.leads.whatsapp),
    aceite_marketing = excluded.aceite_marketing,
    aceite_em = case when excluded.aceite_marketing then coalesce(public.leads.aceite_em, now()) else null end,
    origem = coalesce(public.leads.origem, excluded.origem);
end;
$$;
revoke all on function public.registrar_lead(text, text, text, boolean, text) from public;
grant execute on function public.registrar_lead(text, text, text, boolean, text) to anon, authenticated;

-- ---------------------------------------------------------------- teste de 7 dias
create table public.testes (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  iniciado timestamptz not null default now(),
  valida_ate timestamptz not null
);
alter table public.testes enable row level security;
revoke all on public.testes from anon, authenticated;

-- acesso_ativo: assinatura (como antes) -> teste ativo -> grátis (com a informação de que o teste está disponível ou já acabou)
create or replace function public.acesso_ativo()
returns jsonb
language sql stable security definer set search_path to 'public', 'auth'
as $$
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
    (
      select jsonb_build_object('ativo', true, 'status', 'teste', 'plano', 'teste', 'valida_ate', t.valida_ate, 'teste', true)
      from public.testes t
      join auth.users u on u.id = t.user_id
      where t.user_id = (select auth.uid())
        and u.email_confirmed_at is not null
        and t.valida_ate > now()
    ),
    (
      select jsonb_build_object(
        'ativo', false,
        'teste_disponivel', not exists (select 1 from public.testes t where t.email = lower(u.email))
                            and not exists (select 1 from public.assinaturas a where a.email = lower(u.email)),
        'teste_encerrado', exists (select 1 from public.testes t where t.email = lower(u.email))
      )
      from auth.users u
      where u.id = (select auth.uid()) and u.email_confirmed_at is not null
    ),
    jsonb_build_object('ativo', false)
  );
$$;

create or replace function public.iniciar_teste()
returns jsonb
language plpgsql security definer set search_path to 'public', 'auth'
as $$
declare
  v_id uuid := (select auth.uid());
  v_email text;
begin
  if v_id is null then
    raise exception 'sem sessao' using errcode = '28000';
  end if;
  select lower(u.email) into v_email from auth.users u where u.id = v_id and u.email_confirmed_at is not null;
  if v_email is null then
    raise exception 'e-mail nao confirmado' using errcode = '42501';
  end if;
  if coalesce((public.acesso_ativo() ->> 'teste_disponivel')::boolean, false) then
    insert into public.testes (user_id, email, valida_ate) values (v_id, v_email, now() + interval '7 days') on conflict do nothing;
    update public.leads set teste_em = now() where email = v_email and teste_em is null;
  end if;
  return public.acesso_ativo();
end;
$$;
revoke all on function public.iniciar_teste() from public, anon;
grant execute on function public.iniciar_teste() to authenticated, service_role;

-- ---------------------------------------------------------------- medição: novos eventos e o rótulo "teste"
alter table public.eventos_app drop constraint eventos_app_evento_check;
alter table public.eventos_app add constraint eventos_app_evento_check check (evento in (
  'app_aberto','tela','aula','bloco_concluido','paywall','assinar_clicou','resposta','dia_concluido','treino_concluido',
  'simulado_concluido','caderno_guardou','caderno_anotou','compartilhou','podcast_tocou','app_instalado','login',
  'teste_oferta','teste_cadastro','teste_iniciado'
));
alter table public.eventos_app drop constraint eventos_app_acesso_check;
alter table public.eventos_app add constraint eventos_app_acesso_check check (acesso in ('sem_conta','gratis','assinante','teste'));
alter policy "app_registra_evento" on public.eventos_app with check (evento in (
  'app_aberto','tela','aula','bloco_concluido','paywall','assinar_clicou','resposta','dia_concluido','treino_concluido',
  'simulado_concluido','caderno_guardou','caderno_anotou','compartilhou','podcast_tocou','app_instalado','login',
  'teste_oferta','teste_cadastro','teste_iniciado'
));

alter table public.erros_reportados drop constraint erros_reportados_acesso_check;
alter table public.erros_reportados add constraint erros_reportados_acesso_check check (acesso in ('sem_conta','gratis','assinante','teste'));
alter policy "app_reporta_erro" on public.erros_reportados with check (acesso in ('sem_conta','gratis','assinante','teste') and conferido = false);
