# Validação visual da F01-T09

Capturas em 1440 × 900, no Chromium do contêiner `e2e`, ao lado do `get_screenshot` dos frames do
Figma. "Carregando o app" foi capturada com a API do chat congelada (`kill -STOP`), o que deixa a
verificação esperando o tempo limite; "Erro de sessão", com a API parada.

| Estado | Frame | Web, claro | Figma, claro | Web, escuro | Figma, escuro |
| --- | --- | --- | --- | --- | --- |
| Portas · Carregando o app | 19:1770 | ![](capturas/carregando-o-app-claro.png) | ![](capturas/figma-carregando-o-app-claro.png) | ![](capturas/carregando-o-app-escuro.png) | ![](capturas/figma-carregando-o-app-escuro.png) |
| Portas · Erro de sessão | 19:1793 | ![](capturas/erro-de-sessao-claro.png) | ![](capturas/figma-erro-de-sessao-claro.png) | ![](capturas/erro-de-sessao-escuro.png) | ![](capturas/figma-erro-de-sessao-escuro.png) |

## Diferenças encontradas

- **Spinner de 20 px.** O frame usa 20 px; o `Spinner` ganhou o tamanho `md` (20), o de 24 passou
  a `lg` e o `sm` (16) continua o do Button.
- **Ícone e ação no EmptyState.** O frame tem o quadro de 48 com o ícone `wifi-off` e o botão; o
  `EmptyState` já aceitava `icon` e a ação como filho, e a `SessionError` usa os dois.
- **Indicadores do Next nas capturas.** Os badges do servidor de desenvolvimento ficam ocultos
  (`nextjs-portal`) nas capturas; não fazem parte da tela.
- **Tema nas capturas.** O `data-theme="dark"` é posto na raiz antes da captura.
- **Renderização da Lato.** O título sai um pouco mais largo no Chromium do contêiner, como nas
  outras tarefas da F01.
