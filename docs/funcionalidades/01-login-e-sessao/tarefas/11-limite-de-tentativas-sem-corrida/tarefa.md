# 11: Limite de tentativas sem corrida

**Status:** em andamento

**O que construir:** o limite de tentativas de login passa a valer também com tentativas
simultâneas. Hoje a conferência do bloqueio, a verificação da senha e a contagem da falha são
passos separados: uma rajada de tentativas passa toda pela conferência e verifica mais senhas do
que o limite, e um acerto no meio dela apaga o bloqueio que as outras gravaram (achado da revisão
da F01). A tentativa passa a ser contada antes da verificação, num upsert só, e um acerto não apaga
um bloqueio em vigor. Referências:
- LLD, "Estados e regras" → "Limite de tentativas";
- ADR 0023, que não muda;
- tarefa 08 (Limite de tentativas de login), que esta corrige sem descongelar o plano dela.

**Decisões consumidas de outras tarefas:**
- A tabela `login_attempts`, o `LoginAttemptsService` e o erro `too_many_login_attempts`: 08.
- A base dos testes e2e e os atalhos de tempo (`aging-routes`): 01 e 06.

**Bloqueada por:** 10 (Caminho de volta sem caractere de controle)

- [ ] **CA1** · 10 tentativas simultâneas com senha errada para o mesmo e-mail verificam a senha
  no máximo 5 vezes (5 respostas 401 e 5 respostas 429), e depois delas a senha certa recebe 429.
- [ ] **CA2** · Um login certo não apaga um bloqueio em vigor: se o bloqueio entrou enquanto a
  senha era verificada, a resposta é `too_many_login_attempts` e o bloqueio continua.
- [ ] **CA3** · Os testes existentes do limite continuam passando, inclusive a senha certa depois
  de 4 falhas, que entra, e a senha certa depois de vencido o bloqueio, que entra.
- [ ] **CA4** · O LLD, "Limite de tentativas", registra a contagem antes da verificação, a recusa
  da tentativa acima do limite e o acerto que não apaga bloqueio.
- [ ] **CA5** · A verificação completa da API passa no contêiner.
