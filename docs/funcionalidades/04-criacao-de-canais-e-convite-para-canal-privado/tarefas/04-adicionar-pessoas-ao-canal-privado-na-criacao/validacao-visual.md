# Validação visual da F04-T04

Capturas da web em 1440 × 900, no Chromium do contêiner `e2e`, nos dois temas (o escuro é o
`data-theme="dark"` na raiz), ao lado das capturas dos frames "Diálogos / Adicionar pessoas" do
Figma (arquivo `slack`, página Telas, seção "Diálogos da casca", modo Dark da coleção Semantic):
Escolhidas, Ninguém encontrado, Enviando e Falha ao adicionar. As capturas `figma-*` são dos
frames; as demais, desta implementação.

**Limite desta validação.** O servidor MCP do Figma recusa o arquivo `slack` nesta sessão, então o
CA1 não foi reverificado, e a comparação é feita com as capturas `figma-*` que já estavam na pasta
e com os tokens do `docs/design-system.md`, e não com um `get_screenshot` novo. Não há frame do
Figma no tema claro: a página Telas está no modo Dark, e o passo usa só tokens semânticos.

Os dados da web vêm de um teste descartável: um Canal privado recém-criado, cinco Pessoas de teste
com uma marca única no nome (nenhuma conta real), duas escolhidas e a busca pela marca. O
Enviando foi capturado com a adição presa pelo `page.route`, e a Falha ao adicionar, com ela
abortada.

| Estado | Web, claro | Web, escuro | Figma, escuro |
| --- | --- | --- | --- |
| Escolhidas | ![](capturas/escolhidas-claro.png) | ![](capturas/escolhidas-escuro.png) | ![](capturas/figma-escolhidas-escuro.png) |
| Ninguém encontrado | ![](capturas/ninguem-encontrado-claro.png) | ![](capturas/ninguem-encontrado-escuro.png) | ![](capturas/figma-ninguem-encontrado-escuro.png) |
| Enviando | ![](capturas/enviando-claro.png) | ![](capturas/enviando-escuro.png) | ![](capturas/figma-enviando-escuro.png) |
| Falha ao adicionar | ![](capturas/falha-ao-adicionar-claro.png) | ![](capturas/falha-ao-adicionar-escuro.png) | ![](capturas/figma-falha-ao-adicionar-escuro.png) |

## O que bate

- O Dialog do design system, com o título "Adicionar pessoas ao #nome", a descrição "Só quem está no
  canal vê as mensagens dele." em `fg-muted` e o X no canto.
- A busca com a lupa à esquerda e o foco nela ao abrir.
- As escolhidas em pílulas pequenas acima dos resultados, cada uma com o X de tirar.
- As linhas de Pessoa com o avatar de 36 px e o nome em `body/bold`.
- O vazio "Ninguém encontrado com esse nome." em `fg-muted`, sem pílulas nem lista.
- O rodapé com Pular (secondary) e Adicionar (primary), este com o Spinner no Enviando.
- A falha em `danger-fg`, entre a lista e os botões.

## Diferenças encontradas

- **A segunda linha do PersonRow** (`@usuário · cargo`) e a bolinha de presença do frame não
  aparecem: o `@usuário` entra com a F05, o cargo e a presença com outras funcionalidades, e a
  busca desta tarefa devolve só `id` e `name`.
- **O título longo quebra em duas linhas** com o nome do Canal de teste (`e2e-…` com 12
  caracteres); o frame usa um nome curto.
- **Fundo das pílulas.** [hipótese] O frame usa um fundo um pouco mais escuro que o `surface-inset`
  que a web usa; não foi possível ler o token do frame com o Figma recusado.
- **Adicionar desabilitado sem escolhidas.** No Ninguém encontrado o botão aparece apagado, porque
  não há ninguém escolhido; o frame o mostra ativo. A web segue a regra do CA6 (confirmar exige
  pelo menos uma Pessoa, como a API).
- **O X nativo do campo de busca** (`type="search"`) foi escondido por CSS, para não competir com o
  X das pílulas.
- **Sem o Figma claro**, como acima.
