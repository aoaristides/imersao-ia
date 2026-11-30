# Validação visual da F01-T07

O menu do avatar aberto, em 1440 × 900, no Chromium do contêiner `e2e`, ao lado do frame "Casca /
Menu do usuário / Disponível" (25:25749) do Figma.

| Estado | Web, claro | Figma, claro | Web, escuro | Figma, escuro |
| --- | --- | --- | --- | --- |
| Menu aberto | ![](capturas/menu-aberto-claro.png) | ![](capturas/figma-menu-aberto-claro.png) | ![](capturas/menu-aberto-escuro.png) | ![](capturas/figma-menu-aberto-escuro.png) |

## Diferenças encontradas

- **Itens do menu.** O frame tem a linha de presença, "Definir como ausente", "Perfil", "Editar
  perfil" e "Ativar notificações do navegador"; a F01 tem só o cabeçalho, sem presença, e "Sair do
  Full Cycle" (spec da F01, "Menu do avatar"). Intencional.
- **"Início" ativo.** O frame mostra o tile do item ativo em `sidebar-field`; o Rail desta tarefa segue como na T03 (sem o tile). Fora do escopo do menu; ajuste do Rail fica para quando ele crescer.
- **Captura no meio da animação.** A primeira captura pegou o `pop-in` do menu e saiu translúcida;
  refeita depois dos 200 ms da animação.
- **Posição.** O menu abre à direita do avatar, alinhado pela base, como no frame (Radix com
  `side="right"` e `align="end"`).
- **Separador.** O frame separa o cabeçalho dos itens com um filete; a implementação mantém o filete
  (`DropdownMenuSeparator`, `my-2`).
- **Capturas da web.** Regravadas com o Playwright na implementação, em 1440 × 900; o tema escuro é
  o `data-theme="dark"` na raiz.
