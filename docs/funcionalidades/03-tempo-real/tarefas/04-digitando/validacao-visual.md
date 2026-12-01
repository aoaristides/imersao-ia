# Validação visual da F03-T04

Capturas da web em 1440 × 900, no Chromium do contêiner `e2e`, ao lado da captura do frame
"Conversa / Lista / Digitando" (21:8551) do Figma (arquivo `slack`, página Telas, no modo Dark da
coleção Semantic). O tema escuro da web é o `data-theme="dark"` na raiz.

Os dados da web vêm de um teste: um Canal `e2e-` com 40 Mensagens de duas Pessoas, e a outra Pessoa,
"Bruno Lima", escrevendo na caixa dela sem enviar. A captura é da tela da primeira Pessoa. Os
valores abaixo foram lidos do elemento no navegador (`getComputedStyle` e `getBoundingClientRect`).

| Estado | Web, claro | Web, escuro | Figma, escuro |
| --- | --- | --- | --- |
| "Fulano está digitando…" | ![](capturas/digitando-claro.png) | ![](capturas/digitando-escuro.png) | ![](capturas/figma-digitando-escuro.png) |

## O que bate

- A linha tem 20 px de altura (y 777 a 797) e termina onde a caixa de mensagem começa (y 797); o
  texto fica a 20 px da borda esquerda da Conversa (x 348), alinhado ao texto das Mensagens e à
  caixa, como no frame.
- Texto `caption/regular` (12 px, linha de 16 px, peso 400) em `fg-muted`: `rgb(97, 96, 97)` no claro
  (`#616061`) e `rgb(171, 171, 173)` no escuro (`#ababad`), os valores do `docs/design-system.md`.
- A linha ocupa o mesmo espaço com ou sem texto: o teste de ponta a ponta confere que a altura
  medida sem aviso e com aviso é a mesma.
- Sem `aria-live` na linha (checado pelo teste de ponta a ponta).

## Diferenças encontradas

- **Sem o frame claro do Figma.** O MCP do Figma deste ambiente recusa o acesso ao arquivo `slack`,
  e o frame 21:8551 só existe aqui como a captura escura que já estava na pasta. A comparação no
  tema claro foi feita contra os tokens do `docs/design-system.md`, não contra uma captura do
  Figma; quem revisa deve conferi-la quando o acesso existir.
- **Reticências.** O frame mostra "...", três pontos; a web mostra o caractere "…", como mandam o
  PRD e a spec ("Fulano está digitando…"). Não foi possível ver o texto original do frame, só a
  captura.
- **Tamanho do texto.** Na captura do Figma o texto parece um pouco menor que o da web. Hipótese não
  verificada: o frame usar outro estilo de texto que o `caption` (12 px); a captura não permite
  medir o tamanho nem o peso, e o frame não foi inspecionável.
- **Altura da caixa.** Na captura do Figma a caixa começa em y 800 e na web em y 797: a caixa da web
  tem cerca de 3 px a mais de altura. A caixa é a da F02 e não mudou nesta tarefa; a causa não foi
  investigada.
- **O conteúdo difere.** O frame mostra Mensagens e uma barra lateral completas (Canais,
  Mensagens diretas, Agentes, o botão de Membros); a web, só o que existe nesta etapa e as Mensagens
  de teste. O texto do frame ("Regina Fonseca") é de exemplo.
- **Barra lateral e foco.** A web não mostra o anel de foco na caixa (a caixa está sem foco na
  captura, como no frame); a cor da barra lateral no claro é a do tema da web, sem frame claro para
  comparar.
