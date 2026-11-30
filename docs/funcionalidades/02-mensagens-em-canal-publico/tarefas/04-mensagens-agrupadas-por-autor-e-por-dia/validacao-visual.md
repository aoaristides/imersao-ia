# Validação visual da F02-T04

Capturas da web em 1440 × 900, no Chromium do contêiner `e2e`, ao lado das capturas dos frames
do Figma (arquivo `slack`, página Telas). O tema escuro da web é o `data-theme="dark"` na raiz. No
Figma, a página Telas está no modo Dark da coleção Semantic; a captura clara aplicou o modo Light
só a cada frame, removido depois.

Os dados da web imitam os dos frames: um Canal `e2e-` de teste (o `#geral` do Figma não existe no
banco de testes), com Mensagens de "Luiz Carlos", "Rafael Trevisani" e "Regina Fonseca" em "Ontem"
e "Hoje". Rafael escreve duas vezes com 2 minutos de diferença e Luiz também (a segunda de cada um
vira compacta); o ponteiro está sobre a última, e por isso a hora dela aparece na calha. A mesma
captura mostra a forma completa, a compacta e o divisor, e por isso aparece nas duas linhas.

| Estado | Frame | Web, claro | Figma, claro | Web, escuro | Figma, escuro |
| --- | --- | --- | --- | --- | --- |
| Mensagem · Completa (com divisor "Hoje") | 22:6386 | ![](capturas/mensagens-agrupadas-claro.png) | ![](capturas/figma-mensagem-completa-claro.png) | ![](capturas/mensagens-agrupadas-escuro.png) | ![](capturas/figma-mensagem-completa-escuro.png) |
| Mensagem · Compacta | 22:7404 | ![](capturas/mensagens-agrupadas-claro.png) | ![](capturas/figma-mensagem-compacta-claro.png) | ![](capturas/mensagens-agrupadas-escuro.png) | ![](capturas/figma-mensagem-compacta-escuro.png) |

## Diferenças encontradas

- **Começo do Canal e divisor "Ontem" no topo.** O histórico curto cabe na tela inteira, então
  aparecem o começo do Canal e o divisor do primeiro dia. O frame é um recorte de um histórico mais
  longo. O divisor e a forma compacta batem com o frame: a calha de 36 px, a hora escondida até o
  hover ou o foco, a linha com a pílula ao centro.
- **Divisor dentro do item.** O divisor fica dentro do `<li>` da primeira Mensagem do dia, e não
  num item próprio: um `<li role="presentation">` solto na lista é violação de acessibilidade.
- **Sem a linha ativa da barra lateral e sem os itens de outras funcionalidades:** os mesmos da
  validação da F02-T02 (`../02-abrir-um-canal-e-enviar-uma-mensagem/validacao-visual.md`).
