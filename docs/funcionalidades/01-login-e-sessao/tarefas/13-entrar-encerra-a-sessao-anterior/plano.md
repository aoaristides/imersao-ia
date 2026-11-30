# Plano da F01-T13: Entrar encerra a Sessão anterior

Tarefa: [tarefa.md](tarefa.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** teste no Playwright

**Cenário:** Dado uma Pessoa com uma Sessão válida, cujo cookie está no navegador enquanto a tela
"Entrar" mostra o formulário, quando ela entra de novo, então vai para a Home, o cookie passa a
ser outro, e a Pessoa tem só uma Sessão no banco.

**Teste previsto:** Playwright, `e2e/login/entrar-encerra-a-sessao-anterior.spec.ts`, "entrar com
o cookie de uma Sessão válida encerra a anterior". O Arrange entra pela fixture `loggedInPage`,
guarda o cookie, limpa os cookies, abre `/entrar` e devolve o cookie guardado; assim o formulário
aparece com a Sessão antiga no navegador. A contagem usa `countSessionsOf` do
`e2e/support/database.ts`.

### CA2

**Marca:** teste no Playwright

**Cenário:** Dado o cookie de um token que a API não reconhece no navegador, com o formulário
aberto, quando a Pessoa entra, então vai para a Home (a API responde 401 ao encerramento, e o
login não depende dele).

**Teste previsto:** Playwright, mesmo arquivo, "entrar segue quando o encerramento da anterior não
é confirmado".

### CA3

**Marca:** revisão humana

**Cenário:** O `docs/lld.md`, "Sessão e login" → "Entrar", traz a regra.

### CA4

**Marca:** verificação

**Cenário:** A "Verificação completa" do `apps/web/AGENTS.md` passa no contêiner.

## Contrato

Sem mudança na API: o BFF reusa `DELETE /v1/sessions/current`, mandando o token anterior no
cookie.

## Decisões

- **No BFF, e não na API.** A Server Action já tem o cookie anterior e a rota de sair já existe;
  passar o token anterior ao `POST /v1/sessions` mudaria o contrato da API para o mesmo efeito.
- **Depois do login, e de melhor esforço.** O encerramento roda só com o login confirmado, para
  uma senha errada não derrubar a Sessão de quem está no navegador, e só quando o token anterior é
  diferente do novo. Uma falha (rede, 5xx, 401) não muda o resultado do login: a Sessão anterior
  fica como hoje, até vencer ou ser revogada.

## Arquivos e interfaces

- `apps/web/src/app/actions/login.ts`: lê o token anterior com `getSessionToken()` antes de gravar
  o cookie novo e, com o login confirmado, chama `logout(tokenAnterior)` ignorando o resultado.
- `apps/web/e2e/login/entrar-encerra-a-sessao-anterior.spec.ts`: novo.

## Testes existentes que mudam

Nenhum.

## Mudança de dados

Nenhuma.

## Documentos atualizados

- `docs/lld.md`, "Sessão e login" → "Entrar" (no commit de plano).
