# Erro de sessão e "Tentar de novo" (CA2, CA3 e CA4)

Verificação do agente com o `playwright-cli`, no contêiner `e2e` (Chromium), em 2026-11-30, com a
Pessoa de desenvolvimento `dev-t09@teste.local`. Para a API do chat "parar", o agente congela o
processo dela (`kill -STOP`); a verificação do layout espera o tempo limite de 5 s e falha. O
`kill -CONT` a retoma.

## 1. API parada numa tela logada

1. Entrar pelo formulário com a API de pé.
2. Congelar o processo da API do chat.
3. Abrir `http://localhost:3000/?aba=teste`.

Resultado ([snapshot](erro-de-sessao-1-api-parada.yml)):

- "Não foi possível verificar sua sessão", com "Confira sua conexão e tente de novo." e o botão
  "Tentar de novo", em tela cheia, sem o Rail nem a Sidebar.
- A URL continua `/?aba=teste`, e o cookie `fc_session` continua no navegador (`cookie-list`).

![API parada](erro-de-sessao-1-api-parada.png)

## 2. API de volta e "Tentar de novo"

1. Retomar a API do chat e esperar ela responder.
2. Clicar em "Tentar de novo".

Resultado ([snapshot](erro-de-sessao-2-tentar-de-novo.yml)): o shell da Home aparece (Rail com
"Menu de Pessoa Dev", Sidebar e o Main), e a URL continua `/?aba=teste`.

![Tentar de novo](erro-de-sessao-2-tentar-de-novo.png)

## 3. Sessão revogada antes de "Tentar de novo"

1. Entrar de novo, congelar a API e abrir `/`: a tela de erro aparece.
2. Revogar as Sessões da Pessoa (`pnpm accounts revoke-sessions dev-t09@teste.local`) e retomar a
   API.
3. Clicar em "Tentar de novo".

Resultado ([snapshot](erro-de-sessao-3-sessao-revogada.yml)): a Pessoa vai para `/entrar`, pelo
caminho normal do 401.

![Sessão revogada](erro-de-sessao-3-sessao-revogada.png)

## Observações

- O `goto` do `playwright-cli` não volta enquanto a página espera o servidor; a navegação com a API
  congelada foi feita por `eval "location.href = ..."`.
- O Next em modo de desenvolvimento serve a tela de erro depois de 5 s (o tempo limite do service
  HTTP); durante esse tempo aparece "Carregando o app" (capturas em `validacao-visual.md`).
