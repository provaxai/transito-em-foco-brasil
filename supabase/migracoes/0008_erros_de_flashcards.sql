-- "Achou um erro neste flashcard?": os avisos de flashcard usam o código do cartão (c001, f818, l355) no lugar do código da questão.
-- Só amplia o formato aceito em questao_id; o resto da tabela e as regras de acesso continuam como estavam.
alter table public.erros_reportados drop constraint if exists erros_reportados_questao_id_check;
alter table public.erros_reportados
  add constraint erros_reportados_questao_id_check
  check (questao_id ~ '^(a[0-9]{1,3}-[a-z][0-9]{1,4}|[cfl][0-9]{3,4})$');
