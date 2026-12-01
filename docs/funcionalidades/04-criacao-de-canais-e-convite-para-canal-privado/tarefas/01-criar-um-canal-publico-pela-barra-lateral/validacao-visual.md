# Validação visual da F04-T01

Capturas da web em 1440 × 900, no Chromium do contêiner `e2e`, nos temas claro e escuro, ao lado
das capturas dos frames "Diálogos / Criar canal" do Figma (arquivo `slack`, página Telas, seção
"Diálogos da casca", modo Dark da coleção Semantic): Padrão, Erro no nome, Enviando e Falha ao
criar. O tema escuro da web é o `data-theme="dark"` na raiz.

As capturas da web são desta implementação, feitas nesta tarefa por um teste temporário do
Playwright (apagado depois), com uma Pessoa de teste e dois Canais `e2e-` na barra lateral. O
estado Enviando foi capturado com a criação presa pelo `page.route` (o pedido nunca chega à API), e
a Falha ao criar, com ela abortada. Cada captura espera 450 ms depois da abertura, para a animação
`pop-in` e as transições de cor assentarem. Os valores abaixo foram lidos do elemento no navegador
(`getComputedStyle` e `getBoundingClientRect`).

As capturas `figma-*` são as que já estavam na pasta, vindas do Figma. O MCP do Figma deste
ambiente recusa o acesso ao arquivo `slack`, então nesta tarefa o Figma não foi inspecionado nem
os frames foram conferidos de novo.

| Estado | Web, claro | Web, escuro | Figma, escuro |
| --- | --- | --- | --- |
| Padrão | ![](capturas/padrao-claro.png) | ![](capturas/padrao-escuro.png) | ![](capturas/figma-padrao-escuro.png) |
| Erro no nome | ![](capturas/erro-no-nome-claro.png) | ![](capturas/erro-no-nome-escuro.png) | ![](capturas/figma-erro-no-nome-escuro.png) |
| Enviando | ![](capturas/enviando-claro.png) | ![](capturas/enviando-escuro.png) | ![](capturas/figma-enviando-escuro.png) |
| Falha ao criar | ![](capturas/falha-ao-criar-claro.png) | ![](capturas/falha-ao-criar-escuro.png) | ![](capturas/figma-falha-ao-criar-escuro.png) |

## O que bate

- **Posição e largura.** O diálogo tem 512 px de largura (o máximo do design system) e está
  centrado: x 464 a 976, como na captura do Figma (330 a 694 em 1024 px, ou 464 a 976 em 1440).
- **Superfície.** `rounded-card` (8 px), `shadow-3` e fundo `surface-raised`: `rgb(255, 255, 255)` no
  claro e `rgb(34, 37, 41)` (`#222529`) no escuro, os valores do `docs/design-system.md`.
- **Título e apoio.** "Criar canal" em 18 px, linha de 24, peso 900 (`title/black`); "Canais
  organizam a conversa por assunto, projeto ou time." em 13 px, linha de 18 (`small`), em `fg-muted`.
- **Campos.** Rótulos "Nome" e "Tópico (opcional)", com "(opcional)" em peso normal e `fg-muted`;
  campos de 36 px de altura, raio de 4 px, e o `#` fixo à esquerda do nome.
- **Dica e erro.** A dica "Minúsculas, sem espaços. Ex.: planejamento-q4" some no Erro no nome, que
  mostra "Já existe um canal chamado #nome." em `danger-fg` abaixo do campo, com a borda do campo
  em `rgb(224, 30, 90)` (`danger`), como no frame.
- **Falha ao criar.** "Não foi possível criar o canal. Tente de novo." em `danger-fg`, acima dos
  botões, com o nome e o Tópico preenchidos.
- **Botões.** Cancelar (`secondary`) e Criar canal (`primary`, `rgb(0, 122, 90)`), alinhados à
  direita; no Enviando, o Spinner no lugar do ícone, o texto mantido e o botão esmaecido.
- **Os dois temas.** O diálogo troca só pelos tokens, sem `dark:`, e as duas capturas têm o mesmo
  layout (512 × 312 px no Padrão e no Erro no nome, 512 × 346 px na Falha ao criar).

## Diferenças encontradas

- **O Switch "Tornar privado" não existe.** O frame traz o Switch e a descrição "Só pessoas
  convidadas veem e participam de um canal privado."; esta tarefa só cria Canal público, e o Switch
  entra na tarefa 02 (plano da tarefa). Por isso o diálogo tem 312 px de altura, e não os cerca de
  390 px do frame.
- **O botão "Criar canal" começa desabilitado.** No Padrão, com o nome vazio, ele aparece com 50% de
  opacidade (`opacity` 0.5 medido), e o frame o mostra habilitado. É a decisão do plano: não há o
  que criar sem nome. O frame de Enviando também mostra o Cancelar normal; na web o Cancelar fica
  desabilitado enquanto o pedido está em andamento, para o diálogo não fechar com a criação no ar.
- **O X de fechar vem depois do conteúdo no DOM.** Visualmente ele está no canto superior direito,
  como no frame, mas é o último na ordem do Tab, para o foco abrir no campo do nome (o primeiro
  focável do Radix seria o X).
- **Estado Padrão sem Canal aberto igual ao do frame.** O frame mostra um Canal com Mensagens e a
  barra lateral completa (Mensagens diretas, Agentes, o botão de Membros); a web mostra só o que
  existe nesta etapa: Canais de teste, e a Conversa vazia ao fundo. A captura é de uma Pessoa nova,
  que abre o primeiro Canal da lista.
- **Hipóteses não verificadas.**
  - A cor do texto "(opcional)" do frame parece um cinza mais claro que o `fg-muted` do código; não
    foi medida no Figma por causa do acesso recusado.
  - O frame de Falha ao criar foi lido só pela captura: o texto, a posição acima dos botões e a cor
    batem, mas as medidas finas (margens) não foram conferidas.
- **Recuo do texto do nome.** As capturas foram feitas com o recuo de 28 px (fora da escala do
  design system); depois da revisão, o campo usa `pl-8` (32 px) e o diálogo se centraliza com
  `inset-x-4` e `mx-auto`, sem valor arbitrário (as capturas não foram refeitas, e o diálogo mantém
  512 px). Na captura do Figma, o texto do nome começa a cerca de 36 px da borda do campo (medido na
  imagem, sem acesso ao Figma): `pl-8` é o passo da escala mais próximo sem passar dele, e o texto
  da web fica uns 4 px antes do frame. O `#` fica a 12 px da borda, contra uns 14 px no frame.
- **Tecla morta e cursor.** A composição (tecla morta, IME) e o cursor no meio do nome foram
  provados pelo Playwright com eventos de composição pelo CDP (`Input.imeSetComposition`). Com um
  teclado real (ABNT no macOS: ´ e depois `a`), a conferência manual continua útil: digitar `´` + `a`
  no campo Nome deve mostrar `á`, sem apagar o acento no meio.
- **Estados de interação** (hover, foco e desabilitado) foram conferidos nas medidas: o foco do campo
  é a borda `focus` (`rgb(29, 155, 209)`) com o anel, o erro usa `danger`, e o hover do primário
  `primary-hover` (`rgb(0, 107, 79)` no claro e `rgb(20, 133, 103)` no escuro).
- **Barra lateral.** A SidebarAction "Adicionar canal" (`+` e o texto, `h-7`, `rounded-item`)
  aparece no fim da seção "Canais", como no frame. Não foi medida contra o Figma.
