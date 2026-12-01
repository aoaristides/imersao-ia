# Roteiro manual da F04-T05

Cobre a nota do Lighthouse, que os testes automáticos não leem (spec da F04, "Decisões de teste").
A checagem do axe, sem violações, já roda no Playwright para o diálogo "Criar canal", o passo
"Adicionar pessoas" e a lista de Membros.

**Situação:** a nota foi medida pelo agente que implementou a tarefa, pelo método snapshot do
Lighthouse (abaixo), com nota 100 nos três estados. **Desvio:** a spec e o plano pedem que o
roteiro seja rodado "por uma pessoa", no Chrome da máquina; a medição do agente não o substitui por
si só. O desvio fica pendente da aprovação do usuário, e os passos de "Para repetir à mão" seguem
valendo para uma pessoa repeti-los.

## Medição do Lighthouse (feita pelo agente)

| Item | Valor |
| --- | --- |
| Data | 2026-12-01 |
| Lighthouse | 12.8.2 (`lighthouse@12`, instalado fora do repositório, no `/tmp` do contêiner `e2e`) |
| Modo | snapshot da API de user flow (`snapshot` do Lighthouse), desktop, só Acessibilidade |
| Navegador | Chromium do Playwright, sem interface, com a porta de depuração 9222, 1440 × 900 |
| Páginas | `http://localhost:3000/conversas/<id>` de um Canal privado `e2e-`, a Pessoa de teste logada |

| Estado auditado | Nota | Auditorias | Captura do relatório |
| --- | --- | --- | --- |
| Diálogo "Criar canal" aberto | **100** | 22 aprovadas, nenhuma reprovada | [capturas/lighthouse-criar-canal.png](capturas/lighthouse-criar-canal.png) |
| Passo "Adicionar pessoas", com uma escolhida e um resultado | **100** | 24 aprovadas, nenhuma reprovada | [capturas/lighthouse-adicionar-pessoas.png](capturas/lighthouse-adicionar-pessoas.png) |
| Lista de Membros do Canal privado | **100** | 23 aprovadas, nenhuma reprovada | [capturas/lighthouse-lista-de-membros.png](capturas/lighthouse-lista-de-membros.png) |

O relatório do modo snapshot mostra "N/N", que é a nota 100 em auditorias. Em todas, `color-contrast`,
`aria-dialog-name`, `button-name`, `aria-hidden-focus`, `target-size` e `heading-order` passaram. O
relatório HTML não fica na pasta (só Markdown e imagem).

Como foi feito: um teste temporário do Playwright (apagado depois) abriu o Chromium com a porta
9222, entrou com a Pessoa de teste, abriu cada estado e, pelo `puppeteer-core` que vem com o
Lighthouse, ligou-se ao navegador pela porta e rodou o `snapshot` na página aberta. O modo de
navegação recarregaria a página e fecharia o diálogo, e por isso foi usado o snapshot.

## Para repetir à mão (por uma pessoa)

1. Criar duas contas pelo comando de contas (`apps/chat-api/AGENTS.md`, "Comandos") e entrar com a
   primeira no Chrome.
2. **Diálogo "Criar canal":** na barra lateral, "Adicionar canal"; com o diálogo aberto, rodar o
   Lighthouse (só Accessibility, modo Desktop). Esperado: 100.
3. **Passo "Adicionar pessoas":** preencher o nome, ligar "Tornar privado", criar, buscar a segunda
   conta pelo nome e escolhê-la; rodar o Lighthouse. Esperado: 100.
4. **Lista de Membros:** adicionar e, no Canal aberto, clicar no botão de Membros do cabeçalho;
   rodar o Lighthouse. Esperado: 100.

## Resultado

| Tela | Nota | Quem rodou e quando |
| --- | --- | --- |
| Diálogo "Criar canal" | 100 | Agente, 2026-12-01 |
| Passo "Adicionar pessoas" | 100 | Agente, 2026-12-01 |
| Lista de Membros | 100 | Agente, 2026-12-01 |

Rodada por uma pessoa, no Chrome: a preencher (pendente da aprovação do desvio).
