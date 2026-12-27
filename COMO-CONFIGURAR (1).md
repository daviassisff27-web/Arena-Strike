# Contas do Arena Strike
1. Envie esta pasta a um repositório no GitHub e crie um **Web Service novo** no Render (não substitua um serviço existente). Start: `npm start`.
2. Variáveis de ambiente no Render (nunca no código):
   - `UPSTASH_REDIS_REST_URL` e `UPSTASH_REDIS_REST_TOKEN` (painel do Upstash)
   - `GOOGLE_CLIENT_ID`: Google Cloud Console → APIs e serviços → Credenciais → ID do cliente OAuth (Aplicativo da Web). Em "Origens JavaScript autorizadas", coloque o endereço do Render.
   - Recuperação de senha (opcional): `RESEND_API_KEY`, `MAIL_FROM` (domínio verificado no Resend) e `APP_URL` (endereço do Render, sem barra no fim)
Sem uma variável opcional, o botão correspondente não aparece.
