-- Limpeza automática dos eventos de medição (evita a tabela crescer sem limite, inclusive por abuso: o anônimo pode inserir).
-- NÃO foi aplicada ainda. Para aplicar: ligue a extensão pg_cron no painel do Supabase (Database > Extensions) e rode este arquivo no SQL Editor.
-- Guarda 180 dias (dá para comparar meses). Ajuste o número se quiser.
create extension if not exists pg_cron;

select cron.schedule(
  'limpar-eventos-antigos',
  '17 3 * * *', -- todo dia às 03:17 (UTC)
  $$
    delete from public.eventos_app where criado < now() - interval '180 days';
    delete from public.eventos_landing where criado < now() - interval '180 days';
    delete from public.hotmart_eventos where recebido_em < now() - interval '365 days';
  $$
);
