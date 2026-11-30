# Plano da F02-T10: Envio e cache sem efeitos colaterais

Tarefa: [tarefa.md](tarefa.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** teste HTTP

**Cenário:** Dado uma Pessoa Membro de dois Canais públicos, A e B, que já enviou uma Mensagem em
A com `client_id` X, quando envia em B com o mesmo X, então recebe 400 `validation_failed`, e B
continua sem Mensagens.

**Teste previsto:** e2e da API, no arquivo e2e das Mensagens, "recusa o client_id já usado pelo
autor em outra Conversa".

### CA2

**Marca:** teste de unidade

**Cenário:** `shouldResyncTimeZone({ browser, server, cookie })` devolve `true` quando o navegador
difere do servidor e o cookie ainda não tem o fuso do navegador; `false` quando são iguais, quando
o navegador não informa fuso e quando o cookie já tem o fuso do navegador (o caso do laço).

**Teste previsto:** Vitest, `src/app/utils/time-zone.test.ts`.

### CA3

**Marca:** teste no Playwright

**Cenário:** Dado uma Pessoa em dois Canais, com a resposta do envio atrasada no navegador, quando
ela envia uma Mensagem no primeiro Canal, abre o segundo antes da resposta, outra Pessoa grava uma
Mensagem no primeiro Canal e a Pessoa volta a ele depois da resposta, então vê as duas Mensagens.

**Teste previsto:** Playwright, `e2e/conversa/envio-depois-de-sair-da-conversa.spec.ts`. O atraso
é um `page.route` que segura o POST da Server Action (cabeçalho `next-action`); a Mensagem da
outra Pessoa é gravada pelo apoio de banco dos testes.

### CA4

**Marca:** verificação

**Cenário:** As "Verificações completas" de `apps/chat-api/AGENTS.md` e `apps/web/AGENTS.md` passam
no contêiner.

## Contrato

### POST /v1/conversations/:id/messages · alterada

Mesmas respostas da spec. O `validation_failed` (400) passa a valer também para o `client_id` que
o autor já usou em outra Conversa.

## Decisões

- **`validation_failed`, e não um código novo.** O erro já está no contrato da rota, e o caso é
  uma entrada inválida do cliente; um 409 pediria código e tratamento novos sem ganho para a web,
  que gera um `client_id` novo a cada Mensagem.
- **Fuso: decidir pelo cookie, numa função pura.** O laço só existe quando o cookie já tem o fuso
  do navegador e o servidor renderizou outro; nessa condição o cliente para. Sem `sessionStorage`
  nem contador.
- **Envio depois de sair: não chamar o `onSent` desmontado.** O hook guarda se está montado; a
  Mensagem já está gravada e volta com a primeira página do servidor. Descartado fazer o
  `appendMessage` ignorar o cache vazio: o SWR deixa o cache vazio enquanto usa o `fallbackData`, e
  as Mensagens enviadas na primeira visita deixariam de aparecer.

## Arquivos e interfaces

- `apps/chat-api/src/messages/messages.service.ts`: `send` lança o erro de validação quando a
  Mensagem achada é de outra Conversa.
- `apps/web/src/app/utils/time-zone.ts`: `shouldResyncTimeZone`, e o `TimeZoneSync` passa a usá-la.
- `apps/web/src/app/hooks/use-pending-messages.ts`: guarda de montado em volta do `onSent`.
- Os três testes acima.

## Testes existentes que mudam

Nenhum.

## Mudança de dados

Nenhuma.

## Documentos atualizados

- `docs/lld.md`, "Concorrência e idempotência" e "Cookies do cliente" (no commit de plano).
- `docs/funcionalidades/02-mensagens-em-canal-publico/spec.md`, "Envio repetido" (no commit de
  plano).
