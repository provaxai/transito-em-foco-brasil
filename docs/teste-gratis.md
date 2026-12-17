# Teste grátis de 7 dias e lista de contatos

Criado em 01/12/2026. Banco: migração `supabase/migracoes/0007_teste_gratis_e_leads.sql` (já aplicada no projeto `lcojdyrlvsmyehtqrpqp`).

## Como funciona
1. A Aula 1 continua aberta, sem cadastro. Ao terminar um bloco dela (e na tela "Esta aula é para assinantes"), o app oferece "7 dias de tudo, grátis".
2. O formulário (`#/teste`) pede nome, e-mail e senha. WhatsApp é opcional. Há duas caixinhas separadas: aceite dos termos (obrigatória) e receber avisos e novidades (opcional, é o consentimento de marketing).
3. O contato vai para a tabela `leads` pela função `registrar_lead` (sem login). A conta é criada no Supabase Auth.
4. Quando o e-mail é confirmado, o app chama `iniciar_teste` (sozinho se a pessoa abrir o link no mesmo aparelho; senão, pelo botão "Começar meus 7 dias" na conta). Isso grava a linha em `testes` com validade de 7 dias.
5. `acesso_ativo()` devolve `ativo: true, status: 'teste'` nesses 7 dias. O servidor só olha `ativo === true`, então todo o conteúdo pago abre sem outra mudança.
6. No dia 8 volta ao grátis (`teste_encerrado: true`). Um teste por e-mail. Quem já teve assinatura não recebe teste.

## Limites aceitos
- E-mail com `+` (nome+1@gmail.com) ou outro e-mail novo cria outro teste. A confirmação do e-mail impede e-mail falso, mas não impede essa troca.
- Excluir a conta apaga o teste e o contato (LGPD); a pessoa pode criar de novo com o mesmo e-mail.
- No teste as aulas pagas não ficam guardadas para uso sem internet (só para quem assina).
- Os avisos por e-mail/WhatsApp nos dias 1, 3, 5 e 7 ainda não são enviados: falta um serviço de envio. Hoje há o aviso dentro do app (cartão do desafio).

## Ver os números (SQL Editor do Supabase)
```sql
-- contatos novos por dia e quantos aceitaram receber avisos
select date(criado) dia, count(*) contatos, count(*) filter (where aceite_marketing) aceitaram, count(*) filter (where whatsapp is not null) com_whatsapp
from public.leads group by 1 order by 1 desc;

-- funil do teste: quem começou, quem ainda está dentro e quem já terminou
select count(*) comecaram, count(*) filter (where valida_ate > now()) em_andamento, count(*) filter (where valida_ate <= now()) terminaram from public.testes;

-- quem terminou o teste e depois assinou
select count(*) from public.testes t join public.assinaturas a on a.email = t.email where a.status in ('ativa','cancelada');

-- origem dos contatos (utm_source guardado em 'origem')
select origem, count(*) from public.leads group by 1 order by 2 desc;
```
Eventos novos em `eventos_app`: `teste_oferta` (detalhe: aula, inicio ou assinar), `teste_cadastro` (detalhe: origem) e `teste_iniciado`. O campo `acesso` ganhou o valor `teste`.

## Meta Pixel
Quando o ID do Pixel estiver preenchido, o app envia `Lead` (cadastro) e `StartTrial` (teste começou), só para quem aceitou os cookies.
