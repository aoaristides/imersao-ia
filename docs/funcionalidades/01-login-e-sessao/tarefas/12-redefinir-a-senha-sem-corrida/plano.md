# Plano da F01-T12: Redefinir a senha sem corrida

Tarefa: [tarefa.md](tarefa.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** teste de integração

**Cenário:** Dado uma Pessoa com a senha antiga e uma redefinição aberta numa transação (o hash
novo gravado, ainda sem commit), quando um login com a senha antiga chega à gravação da Sessão,
então ele espera; quando a redefinição revoga as Sessões e faz o commit, o login recebe
`InvalidCredentialsError` e a Pessoa fica sem Sessões.

**Teste previsto:** integração, `src/sessions/sessions.service.int-spec.ts`, "o login com a senha
antiga que corre com a redefinição não grava Sessão". Uma conexão própria do teste (`QueryRunner`)
segura a transação; o teste espera o login aparecer em `pg_stat_activity` com
`wait_event_type = 'Lock'` antes do commit, para a ordem ser determinística.

### CA2

**Marca:** teste de integração

**Cenário:** Dado uma Pessoa com uma Sessão, quando o `reset-password` roda, então a senha nova
vale, a antiga não, e a Pessoa fica sem Sessões.

**Teste previsto:** o existente em `src/accounts/accounts.command.int-spec.ts`, "reset-password
troca a senha e revoga as Sessões da Pessoa", sem mudança. A transação é conferida na revisão.

### CA3

**Marca:** revisão humana

**Cenário:** O `docs/lld.md`, "Sessão e login", traz a gravação condicional em "Entrar" e a
redefinição atômica em "Sair e revogar".

### CA4

**Marca:** verificação

**Cenário:** A "Verificação completa" do `apps/chat-api/AGENTS.md` passa no contêiner.

## Contrato

### POST /v1/sessions · alterada

Mesmas respostas. Um login que verificou uma senha trocada durante a verificação recebe 401
`invalid_credentials`, como qualquer senha errada, e conta como falha no limite de tentativas.

## Decisões

- **Gravação condicional, e não versão da senha.** O login grava a Sessão com
  `INSERT ... SELECT ... FROM people WHERE id = $1 AND password_hash = $2 FOR SHARE`, com o hash que
  ele verificou. O `FOR SHARE` faz a gravação esperar uma redefinição em andamento e, no commit
  dela, conferir de novo a linha da Pessoa (Read Committed, o padrão do Postgres); com o hash
  trocado, nada é gravado. Se o login travou a linha primeiro, a redefinição espera ele terminar, e
  o `DELETE` dela apaga a Sessão já gravada. Descartada a coluna de versão da senha em `people` e
  `sessions`: fecha a corrida também, mas pede migração e uma conferência a mais em toda requisição
  autenticada. Conferido no Postgres 18.6 do ambiente que o `INSERT ... SELECT ... FOR SHARE` é
  aceito.
- **Redefinição numa transação só, na ordem trocar e revogar.** O hash é calculado antes da
  transação, para o Argon2 não segurar a trava. Dentro dela, uma falha desfaz as duas escritas; o
  comentário antigo, que defendia revogar primeiro pelo caso de falha parcial, sai.
- **Dono da operação.** `SessionsService.resetPassword(personId, password)` faz as duas escritas,
  porque a regra é das Sessões ("Redefinir a senha revoga todas as Sessões") e ele já tem o
  `PasswordHasher`. `PeopleService.changePassword` sai, sem outro uso.

## Arquivos e interfaces

- `apps/chat-api/src/sessions/sessions.service.ts`: `login` grava a Sessão pela gravação
  condicional e lança `InvalidCredentialsError` (contando a falha) quando nada é gravado;
  `resetPassword(personId, password): Promise<number>` devolve quantas Sessões revogou.
- `apps/chat-api/src/accounts/accounts.command.ts`: `reset-password` usa `resetPassword`.
- `apps/chat-api/src/people/people.service.ts`: sai `changePassword`.
- `apps/chat-api/src/sessions/sessions.service.int-spec.ts`: novo.

## Testes existentes que mudam

Nenhum.

## Mudança de dados

Nenhuma.

## Documentos atualizados

- `docs/lld.md`, "Sessão e login" (no commit de plano).
