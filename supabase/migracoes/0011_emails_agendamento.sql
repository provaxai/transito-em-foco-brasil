-- Liga a sequência de e-mails (ver 0010) e restringe aos contatos que vieram do teste da landing.
-- Para pausar o envio: update public.email_config set ligado = false;
create extension if not exists pg_net;
create extension if not exists pg_cron;
create or replace function public.emails_pendentes(p_limite int default 30)
returns table (lead_id bigint, email text, codigo uuid, passo int, fez_teste boolean)
language sql stable security definer set search_path to 'public'
as $$
  select l.id, l.email, l.codigo, coalesce(e.feitos, 0) + 1, l.teste_em is not null
  from public.leads l
  left join lateral (select max(v.passo)::int as feitos, max(v.enviado_em) as ultimo from public.email_envios v where v.lead_id = l.id) e on true
  where l.aceite_marketing and l.saiu_em is null and coalesce(e.feitos, 0) < 4
    and now() >= l.aceite_em + (array[interval '1 hour', interval '2 days', interval '4 days', interval '6 days'])[coalesce(e.feitos, 0) + 1]
    and (e.ultimo is null or e.ultimo < now() - interval '44 hours')
    and not exists (select 1 from public.assinaturas a where a.email = l.email and a.status in ('ativa', 'cancelada') and a.valida_ate > now())
    -- quem já tinha conta quando deixou o contato veio do cadastro no app: os textos falam do teste da landing
    and not exists (select 1 from auth.users u where lower(u.email) = l.email and u.created_at <= l.criado + interval '5 minutes')
  order by l.aceite_em
  limit least(greatest(p_limite, 0), 40);
$$;
revoke all on function public.emails_pendentes(int) from public, anon, authenticated;
grant execute on function public.emails_pendentes(int) to service_role;
-- a cada hora, das 9h às 20h de Brasília (12h-23h UTC)
select cron.schedule('emails-leads', '0 12-23 * * *', $cron$
  select net.http_post(
    url := 'https://lcojdyrlvsmyehtqrpqp.supabase.co/functions/v1/emails-leads',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-chave', (select chave::text from public.email_config)),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000)
$cron$);
update public.email_config set ligado = true;
