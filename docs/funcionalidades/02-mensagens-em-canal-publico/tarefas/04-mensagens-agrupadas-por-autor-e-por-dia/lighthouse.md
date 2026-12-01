# Lighthouse da Conversa (F02-T04)

**Critério:** nota 100 de Acessibilidade do Lighthouse na Conversa (PRD da F02, "Todas as
histórias"). **Situação: atendido, nota 100.**

## Resultado

| Item | Valor |
| --- | --- |
| Data | 2026-12-01 |
| Lighthouse | 12.8.2, pela linha de comando (`npx lighthouse@12`), no contêiner `e2e` |
| Navegador | Chromium do Playwright do contêiner, sem interface |
| Modo | desktop (`--preset=desktop`), só a categoria Acessibilidade |
| Página | `http://localhost:3000/conversas/<id>` de um Canal `e2e-`, com a Pessoa de teste logada |
| Nota | **100** |
| Auditorias aprovadas | 24, nenhuma reprovada |

Captura do relatório: [capturas/lighthouse-conversa.png](capturas/lighthouse-conversa.png). O
relatório HTML completo saiu da pasta (só Markdown e imagem moram aqui). As 24 auditorias aprovadas
foram: `aria-allowed-attr`, `aria-allowed-role`, `aria-conditional-attr`, `aria-deprecated-role`,
`aria-hidden-body`, `aria-hidden-focus`, `aria-prohibited-attr`, `aria-required-attr`,
`aria-roles`, `aria-valid-attr-value`, `aria-valid-attr`, `button-name`, `color-contrast`,
`document-title`, `heading-order`, `html-has-lang`, `html-lang-valid`, `label`, `link-name`,
`list`, `listitem`, `meta-viewport`, `tabindex` e `target-size`.

## Como foi rodado

1. Um teste temporário do Playwright, fora do repositório, criou a Pessoa de teste e um Canal
   `e2e-` com uma Mensagem de outra Pessoa "Ontem" e, "Hoje", duas seguidas da Pessoa (a segunda
   com link) e uma da outra Pessoa. Assim aparecem os dois divisores, a forma completa e a
   compacta. O teste entrou pelo formulário e guardou os cookies da Sessão.
2. Um Chromium aberto pelo Playwright, com a porta de depuração 9222, recebeu esses cookies e
   abriu a Conversa.
3. O Lighthouse se ligou a esse navegador (`--port=9222`) e auditou a URL da Conversa. A URL final
   do relatório é a da Conversa, e não `/entrar`.

O cookie mandado por `--extra-headers` não serve: a página carrega, mas as chamadas do navegador à
API do chat saem sem ele, e a web leva a Pessoa para `/entrar`. A primeira execução, feita assim,
auditou a tela Entrar e foi descartada.

## O que também prova

`e2e/acessibilidade/conversa-sem-violacoes.spec.ts` roda o axe na Conversa, com divisor de dia, e
passa sem violações.
