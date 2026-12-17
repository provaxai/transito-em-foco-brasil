# Trocar o domínio para esconder o nome do titular

**Por quê:** o Registro.br publica o **nome completo** de quem registra um `.br` como pessoa física (política de privacidade, item 4.5.2, e contrato, cláusula 11 "b"). Não existe opção de ocultar. Em 09/11/2026, tanto a consulta RDAP quanto o Whois de `provaxai.com.br` mostram "Fernando Mendes" como titular e contato. Não aparecem CPF, e-mail, endereço nem telefone.

**Solução:** usar para o produto um domínio **fora do `.br`**, comprado em um registrador que oculta os dados do titular (privacidade do Whois) por padrão.

## O que o Fernando faz (eu não posso: envolve conta e pagamento)
1. Escolher o domínio. Livres em 09/11/2026 nos registros oficiais: `provaxai.com` (recomendado, mantém a marca), `provaxai.net`, `provaxai.app`, `provax.app`.
2. Comprar em um registrador com **privacidade do Whois ligada** (Cloudflare Registrar, Porkbun e Namecheap oferecem). Conferir, antes de pagar, que a opção de ocultar os dados está marcada.
3. Me avisar o nome do domínio e deixar a conta do registrador logada no Chrome.

## O que o Claude faz depois (nesta ordem)
1. **DNS:** colocar o domínio novo na Cloudflare (se comprado lá, já nasce com DNS dela) e copiar os registros de e-mail (ver `cloudflare.md`).
2. **Cloudflare:** no Worker `prova-x`, adicionar `app.` e `www.` do domínio novo como Custom Domains; o `app.` abre o app, o `www.` abre `/prf/`; o domínio sem prefixo leva ao `www.` por regra de redirecionamento.
3. **Código:** trocar `provaxai.com.br` pelo domínio novo em `public/prf/index.html` (13 lugares). Publicar.
4. **Supabase:** Site URL e Redirect URLs (Authentication > URL Configuration) para o domínio novo.
5. **Resend:** adicionar o domínio novo, criar os registros de DNS (SPF, DKIM) e trocar o remetente no Supabase (SMTP). Testar um cadastro com e-mail real.
6. **Hotmart:** trocar o botão "Abrir o Prova X" da aula para `https://app.<domínio novo>/`.
7. **Conferir:** abrir os 3 endereços, as páginas legais, um cadastro com confirmação por e-mail e a página de vendas.

## Depois de tudo funcionando
- O `provaxai.com.br` vence em **01/04/2027**. Não renove, ou apague antes pelo painel do Registro.br, para o seu nome deixar de aparecer.
- Cópias antigas de consultas Whois podem existir em sites de terceiros. Como o domínio é de abril de 2026 e o produto ainda não foi divulgado, o risco é pequeno.

## Observação
Esconder o nome do domínio **não resolve** a questão legal de um servidor público federal ter uma atividade comercial (Lei 8.112/1990, art. 117, X). Isso é um assunto para o advogado ou para a comissão de ética do órgão.
