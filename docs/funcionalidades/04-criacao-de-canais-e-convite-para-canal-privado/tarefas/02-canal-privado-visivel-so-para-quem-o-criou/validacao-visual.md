# Validação visual da F04-T02

Capturas da web em 1440 × 900, no Chromium do contêiner `e2e`, com as animações desligadas, nos
dois temas (o escuro é o `data-theme="dark"` na raiz), ao lado das capturas dos frames do Figma
(arquivo `slack`, modo Dark): "Diálogos / Criar canal / Padrão" (26:24488) e "Conversa / Estrutura
/ Canal privado" (21:3570).

Os dados da web vêm de um teste: uma Pessoa de teste com dois Canais públicos e um privado (o
`diretoria`), todos sem Mensagens.

## Limite desta validação

O MCP do Figma deste ambiente recusa o arquivo `slack`, então esta validação **não foi feita com o
Figma ao vivo**: a comparação é com as capturas `figma-*` que já estavam na pasta, com os tokens do
`docs/design-system.md` e com a leitura da tela. O CA1 (o nome do Canal aberto no cabeçalho do
frame "Conversa / Estrutura / Canal privado") exige editar o Figma e **continua desmarcado**.

## Capturas

| Estado | Web, claro | Web, escuro | Figma, escuro |
| --- | --- | --- | --- |
| Diálogo, "Tornar privado" desligado | ![](capturas/dialogo-publico-claro.png) | ![](capturas/dialogo-publico-escuro.png) | ![](capturas/figma-dialogo-padrao-escuro.png) |
| Diálogo, "Tornar privado" ligado | ![](capturas/dialogo-privado-claro.png) | ![](capturas/dialogo-privado-escuro.png) | — |
| Conversa de um Canal privado | ![](capturas/canal-privado-claro.png) | ![](capturas/canal-privado-escuro.png) | ![](capturas/figma-canal-privado-escuro.png) |

## O que bate

- "Tornar privado" em `body/bold`, a descrição em `small` e `fg-muted`, e o Switch à direita da
  linha, alinhado ao centro vertical do texto, como no frame.
- O Switch desligado em cinza (`border-strong`) e ligado em verde (`primary`), com o polegar em
  `on-primary`, nos dois temas.
- O cadeado no lugar do `#` na SidebarRow do Canal privado (também ativa, em azul) e no
  ConversationHeader, com os Canais públicos e o privado juntos em ordem alfabética.

## Hipóteses e diferenças

- **[suposição] Tamanho do Switch (40 × 24, polegar de 20).** Vem da medição registrada na versão
  anterior desta validação, que não pôde ser refeita aqui; a conferência com o frame fica para
  quando o Figma estiver acessível. Pela captura `figma-dialogo-padrao-escuro.png`, a proporção
  confere a olho.
- **O Switch ligado não tem frame.** A cor segue o design system (`primary` ligado).
- **O cadeado também no começo do Canal** (ConversationIntro): o frame não mostra o começo do
  Canal; a web usa o mesmo ChannelIcon do cabeçalho.
- **O botão de Membros e a quantidade no cabeçalho** ficam de fora: entram com a F04-T05.
- **O conteúdo e as outras seções da barra lateral** (Mensagens diretas, Agentes) diferem, como nas
  validações anteriores, porque não existem ainda.
- **O nome do Canal no cabeçalho** da web traz o prefixo `e2e-` e o sufixo aleatório dos testes;
  no frame é `diretoria`.
