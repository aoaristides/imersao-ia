# Validação visual da F04-T05

Capturas da web em 1440 × 900, no Chromium do contêiner `e2e`, nos dois temas (o escuro é o
`data-theme="dark"` na raiz), ao lado das capturas dos frames do Figma (arquivo `slack`, página
Telas, modo Dark da coleção Semantic): "Conversa / Sobreposições / Membros do canal" (23:17033), a
variante de Canal privado e "Diálogos / Adicionar pessoas / Pela lista de Membros". As capturas
`figma-*` são dos frames; as demais, desta implementação.

**Limite desta validação.** O servidor MCP do Figma recusa o arquivo `slack` nesta sessão, então o
CA1 não foi verificado e continua desmarcado. As capturas `figma-membros-privado-escuro.png` e
`figma-adicionar-pela-lista-escuro.png` (que já estavam na pasta, do commit inicial) mostram a
variante de Canal privado e o passo pela lista, e os nós `122:34362` e `122:34746` citados
historicamente apontam para esses frames: o indício é que eles existem, mas isso não foi verificado
no Figma agora. A comparação é feita com essas capturas e com os tokens do `docs/design-system.md`,
e não com um `get_screenshot` novo. Não há frame no tema claro: a página Telas está no modo Dark e
a tela usa só tokens semânticos.

Os dados vêm de um teste descartável (apagado depois): quatro Pessoas de teste com uma marca única
no nome (nenhuma conta real) num Canal privado e num público, sem Mensagens, e uma quinta Pessoa de
teste para a busca do passo.

| Estado | Web, claro | Web, escuro | Figma, escuro |
| --- | --- | --- | --- |
| Cabeçalho do Canal privado | ![](capturas/cabecalho-privado-claro.png) | ![](capturas/cabecalho-privado-escuro.png) | — |
| Cabeçalho do Canal público | ![](capturas/cabecalho-publico-claro.png) | ![](capturas/cabecalho-publico-escuro.png) | — |
| Membros do Canal privado | ![](capturas/membros-privado-claro.png) | ![](capturas/membros-privado-escuro.png) | ![](capturas/figma-membros-privado-escuro.png) |
| Membros do Canal público | ![](capturas/membros-publico-claro.png) | ![](capturas/membros-publico-escuro.png) | ![](capturas/figma-membros-publico-escuro.png) |
| Adicionar pela lista de Membros | ![](capturas/adicionar-pela-lista-claro.png) | ![](capturas/adicionar-pela-lista-escuro.png) | ![](capturas/figma-adicionar-pela-lista-escuro.png) |

## O que bate

- O botão do cabeçalho, à direita, com o ícone de Pessoas e a quantidade, como no frame do Canal.
- "Membros de #nome" com o PersonRow de 36 px, "(você)" em `fg-muted` ao lado da Pessoa da Sessão
  e, só no Canal privado, o botão primary "Adicionar pessoas" no rodapé.
- O passo aberto pela lista é o mesmo da criação (F04-T04), com "Voltar" no lugar de "Pular".

## Diferenças encontradas

- **A segunda linha do PersonRow** (`@usuário · cargo`) e a bolinha de presença não aparecem: o
  `@usuário` entra com a F05 e o cargo e a presença com outras funcionalidades.
- **O frame de Membros não mostra descrição** abaixo do título; a web a mantém só para o leitor de
  tela (`isDescriptionHidden` no `DialogContent`).
- **O título longo** do Canal de teste (`e2e-…`) ocupa mais largura que o nome curto do frame.
- **Cabeçalho ao fundo do frame do Canal privado.** [hipótese] ainda mostra o `#` do frame de
  origem; o cadeado do cabeçalho foi validado na F04-T02.
- **Fundo das pílulas e demais tokens do passo.** [hipótese] Como na F04-T04, o frame usa um fundo
  um pouco mais escuro que o `surface-inset` da web; não foi possível ler o token com o Figma
  recusado.
- **Sem o Figma claro**, como acima.
