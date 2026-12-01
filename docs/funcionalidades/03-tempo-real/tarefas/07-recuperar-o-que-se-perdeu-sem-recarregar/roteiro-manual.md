# Roteiro manual da F03-T07

Feito por uma pessoa, no Chrome da máquina, com o ambiente de desenvolvimento de pé (`AGENTS.md` da
raiz, "Subir e derrubar"). Cobre o que os testes automáticos não alcançam: a nota do Lighthouse e
uma queda de verdade da rede e do computador (spec da F03, "Decisões de teste").

**Situação:** o passo 1 (Lighthouse) foi medido pelo agente que implementou a tarefa, com nota 100
(resultado abaixo). Os passos 2 e 3 estão a rodar por uma pessoa: o agente não tem como desligar o
Wi-Fi nem suspender o computador.

## Medição do Lighthouse (passo 1, feita pelo agente)

| Item | Valor |
| --- | --- |
| Data | 2026-12-01 |
| Lighthouse | 12.8.2 (`lighthouse@12`, instalado no contêiner `e2e`) |
| Modo | snapshot da API de user flow (`snapshot` do Lighthouse), desktop, só Acessibilidade |
| Navegador | Chromium do Playwright, sem interface, com a porta de depuração 9222 |
| Página | `http://localhost:3000/conversas/<id>` de um Canal `e2e-`, com 40 Mensagens, a Pessoa de teste logada |
| Estado auditado | lista rolada para cima com a pílula "Novas mensagens" na tela, e a rede em offline com a faixa "Sem conexão em tempo real. Reconectando…" visível (as duas conferidas pelo teste antes da auditoria) |
| Nota | **100**, com 24 auditorias aprovadas e nenhuma reprovada |

Captura do relatório: [capturas/lighthouse-conversa-faixa-e-pilula.png](capturas/lighthouse-conversa-faixa-e-pilula.png)
(o relatório do modo snapshot mostra "24/24", que é a nota 100 em auditorias). As 24 auditorias
aprovadas foram as mesmas da Conversa da F02: `aria-allowed-attr`, `aria-allowed-role`,
`aria-conditional-attr`, `aria-deprecated-role`, `aria-hidden-body`, `aria-hidden-focus`,
`aria-prohibited-attr`, `aria-required-attr`, `aria-roles`, `aria-valid-attr-value`,
`aria-valid-attr`, `button-name`, `color-contrast`, `document-title`, `heading-order`,
`html-has-lang`, `html-lang-valid`, `label`, `link-name`, `list`, `listitem`, `meta-viewport`,
`tabindex` e `target-size`. Nenhuma reprovada. O relatório HTML não fica na pasta (só Markdown e
imagem).

Como foi feito: um teste temporário do Playwright (apagado depois) abriu o Chromium com a porta 9222,
entrou com a Pessoa de teste, semeou as Mensagens, rolou a lista para cima, fez a outra Pessoa
enviar uma Mensagem (a pílula aparece), pôs o contexto offline (a faixa aparece em 3 s) e chamou um
script que se ligou ao navegador pela porta 9222 (`puppeteer-core`, que vem com o Lighthouse) e rodou
`snapshot` na página aberta. O modo de navegação do Lighthouse recarregaria a página e perderia a
faixa e a pílula, e é por isso que foi usado o snapshot. O passo 1 abaixo, no Chrome da máquina,
continua válido para quem quiser repeti-lo à mão.

## Preparação

1. Criar duas contas pelo comando de contas e um Canal com as duas
   (`apps/chat-api/AGENTS.md`, "Comandos").
2. Entrar com a primeira conta no Chrome e com a segunda numa janela anônima, as duas no mesmo
   Canal, com umas 40 Mensagens enviadas para haver rolagem.

## 1. Lighthouse com a faixa e a pílula

1. Na primeira janela, rolar a lista para cima e, pela segunda, enviar uma Mensagem: a pílula
   "Novas mensagens" aparece.
2. Pelo DevTools, aba Network, pôr "Offline": em 3 s aparece a faixa "Sem conexão em tempo real.
   Reconectando…".
3. Com as duas na tela, rodar o Lighthouse, só a categoria Accessibility, modo Desktop.
   - Esperado: nota 100.
4. Voltar a rede a "No throttling".

## 2. Wi-Fi desligado

1. Com as duas janelas no Canal, desligar o Wi-Fi da máquina (ou tirar o cabo) por 1 min.
   - Esperado: a faixa aparece em até 15 s; o envio pela primeira janela mostra "Não foi possível
     enviar.".
2. Durante a queda, a outra Pessoa envia uma Mensagem pela segunda janela, que não depende da rede
   desligada se estiver em outro aparelho. Num mesmo computador a segunda janela também cai: nesse
   caso envie de outro aparelho ou de um celular na rede móvel.
3. Religar a rede.
   - Esperado: a faixa some, o socket volta sozinho, a Mensagem enviada durante a queda aparece uma
     vez, sem recarregar a página, e a que falhou pode ser reenviada por "Tentar de novo" sem
     duplicar.

## 3. Computador suspenso

1. Suspender o computador por 1 min, com a segunda conta enviando uma Mensagem de outro aparelho
   durante a suspensão. A Mensagem precisa sair enquanto o computador dorme: enviar antes de
   suspender não prova a recuperação.
2. Acordar o computador.
   - Esperado: a faixa aparece enquanto reconecta e some; a Mensagem enviada durante a suspensão
     aparece uma vez, sem recarregar a página.

## Resultado

| Passo | Resultado | Quem | Data |
| --- | --- | --- | --- |
| 1. Lighthouse (nota) | 100, pelo snapshot do Lighthouse 12.8.2 (acima); repetir à mão é opcional | Agente | 2026-12-01 |
| 2. Wi-Fi desligado por 1 min | A preencher | | |
| 3. Computador suspenso por 1 min | A preencher | | |
