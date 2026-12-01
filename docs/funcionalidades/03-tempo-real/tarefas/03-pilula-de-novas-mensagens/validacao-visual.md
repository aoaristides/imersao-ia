# Validação visual da F03-T03

Capturas da web em 1440 × 900, no Chromium do contêiner `e2e`, ao lado da captura do frame
"Conversa / Lista / Novas mensagens abaixo" (21:9308, pílula 21:9309) do Figma (arquivo `slack`,
página Telas, no modo Dark da coleção Semantic). O tema escuro da web é o `data-theme="dark"` na
raiz.

Os dados da web vêm de um teste: um Canal `e2e-` com 40 Mensagens, a lista levada a 300 px do fim
e uma Mensagem enviada pela outra Pessoa, que faz a pílula aparecer. Os valores abaixo foram lidos
do elemento no navegador (`getComputedStyle`).

| Estado | Web, claro | Web, escuro | Figma, escuro |
| --- | --- | --- | --- |
| Pílula "Novas mensagens" | ![](capturas/pilula-claro.png) | ![](capturas/pilula-escuro.png) | ![](capturas/figma-novas-mensagens-abaixo-escuro.png) |

## O que bate

- Fundo `primary` (`rgb(0, 122, 90)`) e texto `on-primary` (branco) nos dois temas, como no
  Figma, onde a pílula é verde sobre o fundo escuro.
- Texto `small` (13 px) em negrito, ícone de seta para baixo à esquerda, 28 px de altura, `px-3`
  (12 px), `gap-2` (8 px), raio `pill` (999 px), sombra `elevation-2` (a do tema: preta a 12 % no
  claro e a 40 % no escuro).
- Posição: centralizada na largura da Conversa, sobre o fim da lista, a poucos px acima da caixa de
  mensagem (`y` 761 a 789 na web; 764 a 792 no Figma).

## Diferenças encontradas

- **Sem o frame claro do Figma.** O MCP do Figma deste ambiente recusa o acesso ao arquivo `slack`
  (exige permissão de edição até para leitura), e o frame de 21:9308 só existe aqui como a captura
  escura herdada do histórico, ao lado. A comparação no tema claro foi feita contra os tokens do
  `docs/design-system.md`: a pílula usa só `primary` e `on-primary`, iguais nos dois temas
  ("Tema escuro"), e a web, de fato, não muda de cor do claro para o escuro. Isso não substitui a
  captura clara do Figma: quem revisa deve conferi-la quando o acesso existir.
- **Largura.** A pílula da web tem 160 px; a do Figma, cerca de 152 px (medida na captura, 808 a
  960 px). Atribuí a diferença ao ícone (14 px na web), mas isso é uma hipótese não
  verificada: o frame não foi inspecionável para confirmar o tamanho do ícone nem a largura exata.
- **O conteúdo da lista difere.** O frame mostra Mensagens de exemplo de várias Pessoas; a web, as
  Mensagens de teste. O ícone de ajuda de Membros e os itens da barra lateral de outras
  funcionalidades ficam de fora, como nas validações da F02.
- **Foco na caixa de mensagem.** O teste preencheu a caixa para enviar, por isso a web aparece com
  o anel de foco nela, que o frame não tem.
