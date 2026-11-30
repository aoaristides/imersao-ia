# Validação visual da F01-T03

Capturas da web em 1440 × 900, no Chromium do contêiner `e2e`, ao lado do `get_screenshot` dos
frames do Figma (arquivo `slack`, página Telas). O tema escuro da web é o `data-theme="dark"` na
raiz; o do Figma é o modo Dark da coleção Semantic, aplicado só para a captura e removido depois.

| Estado | Frame | Web, claro | Figma, claro | Web, escuro | Figma, escuro |
| --- | --- | --- | --- | --- | --- |
| Entrar · Padrão | 19:1306 | ![](capturas/entrar-padrao-claro.png) | ![](capturas/figma-entrar-padrao-claro.png) | ![](capturas/entrar-padrao-escuro.png) | ![](capturas/figma-entrar-padrao-escuro.png) |
| Entrar · Enviando | 19:1369 | ![](capturas/entrar-enviando-claro.png) | ![](capturas/figma-entrar-enviando-claro.png) | ![](capturas/entrar-enviando-escuro.png) | ![](capturas/figma-entrar-enviando-escuro.png) |
| Entrar · Credenciais incorretas | 19:1399 | ![](capturas/entrar-credenciais-incorretas-claro.png) | ![](capturas/figma-entrar-credenciais-incorretas-claro.png) | ![](capturas/entrar-credenciais-incorretas-escuro.png) | ![](capturas/figma-entrar-credenciais-incorretas-escuro.png) |
| Home · Vazio | 19:1645 | ![](capturas/home-claro.png) | ![](capturas/figma-home-claro.png) | ![](capturas/home-escuro.png) | ![](capturas/figma-home-escuro.png) |

## Diferenças encontradas

Os frames do Figma desta tarefa são as capturas `figma-*.png` já guardadas na pasta; o acesso de
edição ao arquivo do Figma não estava disponível na implementação, então não houve nova consulta
ao MCP. As capturas da web foram refeitas com o código desta tarefa.

- **Texto do botão escuro em vez de `on-primary`.** O `tailwind-merge` não conhecia a escala de
  texto do design system e descartava o `text-on-primary` ao lado do `text-body`. Corrigido em
  `src/app/utils/cn.ts`, com a escala registrada no `extendTailwindMerge`.
- **Indicador de desenvolvimento do Next sobre a tela.** Desligado no `next.config.ts`
  (`devIndicators: false`).
- **Título de Entrar e posições.** O primeiro encaixe usava `heading` (22/28); o Figma usa
  `display` (28/34). Corrigido, e a posição de logo, título, campos e botão passou a coincidir com
  o frame (card de 448 × 408 px no padrão).
- **"FC" do Rail no tema escuro.** Usava `surface` e sumia no escuro; passou a ser o quadro branco
  fixo com texto `chrome`, como no Figma.
- **Rótulo "Início" e título do estado vazio.** Ajustados para `caption` regular e `title`
  (Figma) depois da primeira captura.
- **Anel de foco.** As capturas "Padrão" e "Credenciais incorretas" mostram o anel de foco (E-mail
  e Senha, que recebem o foco); o frame do Figma mostra só a borda azul no E-mail. É o estado de
  foco do design system ("Estados de interação"), não uma divergência.
- **Home sem Atividade, controle de tema, ponto de presença e seções da Sidebar.** Intencional:
  a spec da F01 ("BFF e telas", "Home na F01") deixa esses itens para F02, F04, F05, F08, F09 e
  F10.
- **Avatar.** No Figma, a Pessoa de exemplo tem uma inicial ("A", em `avatar-3`); na web, "Ana
  Souza" tem duas ("AS"), e a cor sai do id da Pessoa entre `avatar-1` e `avatar-6`. Sem mudança:
  é dado, e não desenho.
- **Renderização da Lato.** O Chromium do contêiner desenha a Lato com espaçamento um pouco menor
  que o Figma nos títulos. Os tamanhos, pesos e alturas de linha são os da escala; sem mudança.
- **"Início" ativo.** O frame não distingue o item ativo na cor; a web marca com
  `aria-current="page"` e mantém o visual do Figma.
