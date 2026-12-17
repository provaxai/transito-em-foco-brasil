-- PROPOSTA 0013 (não aplicada). Código aleatório da visita em eventos_app, para ver o caminho de uma visita (onde trava).
-- O código nasce no navegador, fica só na aba aberta (sessionStorage) e some quando a aba fecha. Não liga a visita a pessoa, conta, e-mail ou IP.
-- Coluna opcional: eventos antigos ficam com visita nula. Nada é apagado nem alterado.
alter table public.eventos_app
  add column if not exists visita text check (visita is null or visita ~ '^[a-z0-9]{8,20}$');
create index if not exists eventos_app_visita_idx on public.eventos_app (visita) where visita is not null;
-- a política de inserção continua a mesma (só acrescentar evento válido); ninguém de fora lê.
