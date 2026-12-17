-- Tira permissões que as tabelas não precisam (defesa em camadas: as regras de linha, RLS, já bloqueiam, isto é o segundo cadeado).
-- assinaturas e hotmart_eventos: só a função do servidor (service_role) e a função acesso_ativo() (SECURITY DEFINER) mexem nelas.
revoke all on public.assinaturas from anon, authenticated;
revoke all on public.hotmart_eventos from anon, authenticated;
-- progresso: quem está logado lê e grava só a própria linha (as regras de linha garantem); anônimo não faz nada.
revoke all on public.progresso from anon;
revoke truncate, trigger, references on public.progresso from authenticated;
