-- Três eventos novos no funil do teste da página de vendas:
--   teste_resultado_visto  o resultado apareceu na tela
--   lead_enviado           o e-mail deixado no resultado foi gravado (registrar_lead)
--   aula1_iniciada         a Aula 1 abriu no app, vinda do resultado do teste
alter table public.eventos_landing drop constraint eventos_landing_evento_check;
alter table public.eventos_landing add constraint eventos_landing_evento_check
  check (evento in ('teste_visto','teste_comecou','teste_terminou','teste_clicou_aula1','teste_clicou_planos','podcast_tocou','teste_resultado_visto','lead_enviado','aula1_iniciada'));

drop policy visitante_registra_evento on public.eventos_landing;
create policy visitante_registra_evento on public.eventos_landing
  for insert to anon
  with check (evento in ('teste_visto','teste_comecou','teste_terminou','teste_clicou_aula1','teste_clicou_planos','podcast_tocou','teste_resultado_visto','lead_enviado','aula1_iniciada'));
