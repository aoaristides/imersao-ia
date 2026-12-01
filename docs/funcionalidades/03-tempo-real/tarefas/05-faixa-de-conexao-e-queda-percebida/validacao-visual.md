# Validação visual da F03-T05

Capturas da web em 1440 × 900, no Chromium do contêiner `e2e`, ao lado da captura do frame
"Casca / Banner de reconexão" (25:31291) do Figma (arquivo `slack`, página Telas, no modo Dark da
coleção Semantic). O tema escuro da web é o `data-theme="dark"` na raiz.

As capturas da web são desta implementação, refeitas nesta tarefa: um Canal de teste vazio, com o
navegador posto offline pelo `context.setOffline` até a faixa aparecer (depois dos 3 s). Os valores
abaixo foram lidos do elemento no navegador (`getComputedStyle` e `getBoundingClientRect`).

| Estado | Web, claro | Web, escuro | Figma, escuro |
| --- | --- | --- | --- |
| Faixa de conexão | ![](capturas/faixa-claro.png) | ![](capturas/faixa-escuro.png) | ![](capturas/figma-banner-de-reconexao-escuro.png) |

## O que bate

- **Posição e tamanho.** A faixa ocupa a largura toda no topo (x 0, y 0, 1440 × 26 px), e o Rail, a
  barra lateral e a Conversa começam em y 26, como no frame.
- **Cores.** Fundo `rgb(236, 178, 46)` (`#ecb22e`, `warning`) e texto `rgb(29, 28, 29)` (`#1d1c1d`,
  `on-warning`), os valores do `docs/design-system.md`. Os dois são iguais nos dois temas, como o
  documento prevê, e as medições do claro e do escuro deram o mesmo resultado.
- **Texto.** 13 px, linha de 18 px, peso 700 (`small` em negrito), centralizado, "Sem conexão em
  tempo real. Reconectando…".
- **Ícone.** `WifiOff` de 16 px à esquerda do texto, com 8 px entre os dois.

## Diferenças encontradas

- **Sem o frame claro do Figma.** O MCP do Figma deste ambiente recusa o acesso ao arquivo `slack`:
  o frame só existe aqui como a captura escura que já estava na pasta. O tema claro foi comparado
  com os tokens do `docs/design-system.md`, não com uma captura do Figma; quem revisa deve conferi-lo
  quando o acesso existir. O Figma também não foi inspecionado: o tamanho e o peso do texto do frame
  não puderam ser medidos, só o que a captura mostra.
- **Reticências.** O frame parece ter "...", três pontos; a web mostra o caractere "…", como mandam
  o PRD e a spec. Hipótese não verificada: o frame usar o caractere de três pontos por limitação da
  captura.
- **Ícone e posição do texto.** No frame, o texto começa uns 10 px mais à direita que na web.
  Hipótese não verificada: o ícone do frame ser mais largo ou ter outra margem que os 16 px e os
  8 px do plano.
- **O conteúdo da Conversa difere:** o frame mostra Mensagens, a barra lateral completa e o botão de
  Membros; a web, um Canal de teste vazio e só o que existe nesta etapa. A caixa de mensagem da web
  aparece com o anel de foco porque a captura vem do teste, em que ela está focada.
