# Plano da F01-T11: Limite de tentativas sem corrida

Tarefa: [tarefa.md](tarefa.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** teste HTTP

**Cenário:** Dado um e-mail com conta e sem tentativas, quando chegam ao mesmo tempo 10
`POST /v1/sessions` com senha errada, então 5 respondem 401 `invalid_credentials` e 5 respondem 429
`too_many_login_attempts`; depois, a senha certa recebe 429.

**Teste previsto:** e2e da API, `test/login-attempts.e2e-spec.ts`, "verifica no máximo 5 senhas
numa rajada de 10 falhas simultâneas". Cada 401 só sai depois de verificar a senha, e o 429 da
tentativa acima do limite sai antes; contar as respostas prova o número de verificações.

### CA2

**Marca:** teste de integração (pela aplicação de teste)

**Cenário:** Dado um e-mail com uma tentativa contada e, enquanto a senha dela é verificada, um
bloqueio em vigor gravado por outra tentativa, quando o login certo confirma o acerto, então recebe
`TooManyLoginAttemptsError` e a linha com o bloqueio continua.

**Teste previsto:** e2e da API, `test/login-attempts.e2e-spec.ts`, "o acerto não apaga um bloqueio
que entrou durante a verificação". O teste pega o `LoginAttemptsService` da aplicação de teste,
conta a tentativa, grava o bloqueio pelo `aging-routes` e chama a confirmação do acerto; a corrida
real não é reproduzível por HTTP de forma determinística.

### CA3

**Marca:** testes existentes

**Cenário:** `test/login-attempts.e2e-spec.ts` e `test/sessions.e2e-spec.ts` passam sem mudança.

### CA4

**Marca:** revisão humana

**Cenário:** O `docs/lld.md`, "Limite de tentativas", traz as três regras novas e o diagrama de
estados continua valendo.

### CA5

**Marca:** verificação

**Cenário:** A "Verificação completa" do `apps/chat-api/AGENTS.md` passa no contêiner.

## Contrato

### POST /v1/sessions · alterada

Mesmas respostas. Muda só quando o 429 sai: também para a tentativa acima de `tentativas de login`
dentro da janela, antes de verificar a senha, com o tempo que falta da janela no `Retry-After`; e
para o acerto que encontra um bloqueio gravado durante a verificação.

## Decisões

- **Reserva atômica, e não lock por e-mail.** Um `pg_advisory_xact_lock` prenderia uma conexão do
  pool durante o Argon2, e uma rajada num e-mail esgotaria o pool da API. O upsert que conta a
  tentativa devolve o número dela, e o Postgres serializa as tentativas do mesmo e-mail pela trava
  de linha só durante o `UPDATE`.
- **A tentativa conta antes de verificar, e o acerto apaga a contagem.** O efeito para quem acerta
  é o mesmo de hoje; uma tentativa que falha por erro inesperado depois de contada fica contada.
- **Bloqueio vencido recomeça a contagem.** Na reserva, a contagem volta a 1 quando a janela venceu
  ou quando havia um bloqueio já vencido, para a senha certa entrar logo depois do bloqueio.
- **A falha de número `tentativas de login` grava o bloqueio** por `UPDATE` condicional na linha;
  se um acerto simultâneo já apagou a linha, não há o que bloquear.
- **`Retry-After` da tentativa acima do limite:** o tempo que falta da janela, calculado no banco,
  com mínimo de 1 s; não há bloqueio gravado ainda para dar o tempo dele.

## Arquivos e interfaces

- `apps/chat-api/src/login-attempts/login-attempts.service.ts`: `reserve(email)` (conta e devolve
  o número, ou lança `TooManyLoginAttemptsError`), `recordFailure(email, attempt)` (bloqueia na de
  número `tentativas de login`) e `confirmSuccess(email)` (apaga sem bloqueio em vigor, ou lança
  `TooManyLoginAttemptsError`). Saem `assertNotBlocked` e `clear`.
- `apps/chat-api/src/sessions/sessions.service.ts`: `login` usa os três.
- `apps/chat-api/test/login-attempts.e2e-spec.ts`: os dois testes novos.

## Testes existentes que mudam

Nenhum.

## Mudança de dados

Nenhuma: a tabela `login_attempts` fica como está.

## Documentos atualizados

- `docs/lld.md`, "Estados e regras" → "Limite de tentativas" (no commit de plano).
