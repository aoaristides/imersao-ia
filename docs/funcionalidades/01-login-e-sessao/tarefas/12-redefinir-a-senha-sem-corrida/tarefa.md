# 12: Redefinir a senha sem corrida

**Status:** em andamento

**O que construir:** redefinir a senha passa a revogar de fato todas as Sessões da Pessoa, também
as de um login com a senha antiga que corre ao mesmo tempo. Hoje o comando revoga as Sessões e só
depois troca a senha, em duas escritas, e o login grava a Sessão sem conferir se a senha que ele
verificou ainda é a atual: um login que leu o hash antigo grava uma Sessão que sobrevive à
redefinição, justamente no caso de credencial comprometida (achado da revisão da F01). Referências:
- LLD, "Estados e regras" → "Sessão e login" ("Entrar", "Sair e revogar");
- spec da F01, "Comando de contas";
- tarefas 03 e 06, que esta corrige sem descongelar os planos delas.

**Decisões consumidas de outras tarefas:**
- `SessionsService.login`, a tabela `sessions` e o `PasswordHasher`: 03.
- O comando de contas e a operação `reset-password`: 06.

**Bloqueada por:** 11 (Limite de tentativas sem corrida)

- [ ] **CA1** · Um login com a senha antiga que corre com a redefinição recebe
  `invalid_credentials` e não grava Sessão: a gravação espera a redefinição em andamento e confere
  de novo o hash.
- [ ] **CA2** · O `reset-password` troca a senha e revoga as Sessões numa transação só; uma Sessão
  gravada antes da redefinição é revogada, e os testes existentes do comando continuam passando.
- [ ] **CA3** · O LLD, "Sessão e login", registra a gravação condicional da Sessão e a redefinição
  atômica.
- [ ] **CA4** · A verificação completa da API passa no contêiner.
