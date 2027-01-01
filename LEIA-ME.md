# Arena Strike 3D online

## 1. Banco de dados (contas e pontos)
Em console.upstash.com crie um banco Redis gratuito e copie UPSTASH_REDIS_REST_URL e UPSTASH_REDIS_REST_TOKEN.
Sem isso, no Render gratuito as contas são APAGADAS quando o servidor dorme.

## 2. Servidor e jogo (um só endereço, com HTTPS)
1. Envie o conteúdo desta pasta para um repositório no GitHub.
2. Em render.com: New > Web Service > escolha o repositório.
3. Language Node, Build Command `npm install`, Start Command `npm start`, plano Free.
4. Em Environment, adicione UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN e SECRET (texto longo inventado por você).
5. Abra o endereço .onrender.com no Chrome do Android e toque em ⋮ > Instalar app.
O plano Free dorme após 15 minutos sem uso; acordar leva cerca de 1 minuto.
Se já instalou a versão antiga (GitHub Pages), desinstale.

## 3. Voz fora do mesmo Wi-Fi (TURN)
Em redes móveis a voz pode falhar só com STUN. Crie uma conta num serviço TURN com plano gratuito (ex.: Metered) e coloque em ICE_SERVERS o JSON:
[{"urls":"stun:stun.l.google.com:19302"},{"urls":"turn:ENDERECO:443","username":"USUARIO","credential":"SENHA"}]

## Testes entre celulares
Crie uma conta em cada aparelho. Sala: mesmo nome, senha, mapa e modo. Ranqueada: 4 contas para 2v2, 8 para 4v4. Ative o microfone (só o time ouve).

## Limites
Os tiros são calculados no celular: um jogador com o jogo modificado pode trapacear. Os pontos só valem se a maioria dos jogadores enviar o mesmo placar; se muitos saírem, a partida não conta. Recuperação de senha: veja a seção abaixo.

## Contas e ranking
Cada conta começa com 1000 pontos (patente Ouro I). Ranking mundial: botão Ranqueada > Ranking mundial. Sair: Estatísticas > Sair da conta. O SECRET no Render é obrigatório: sem ele, todos precisam entrar de novo quando o servidor reinicia.

## Vincular Gmail e "Esqueci a senha"
1. Entre em script.google.com > Novo projeto, cole o arquivo gmail-script.gs e troque a CHAVE.
2. Implantar > Nova implantação > App da Web. Executar como: Eu. Quem pode acessar: Qualquer pessoa. Autorize e copie o endereço que termina em /exec.
3. No Render > Environment, adicione MAIL_URL (o endereço /exec) e MAIL_KEY (a mesma chave).
No jogo: Configurações > Conta > Vincular Gmail. Depois, na tela de login: Esqueci a senha > Enviar código.
