# 13: Entrar encerra a Sessão anterior

**Status:** em andamento

**O que construir:** quem entra num navegador que ainda tem o cookie de uma Sessão fica só com a
Sessão nova: a anterior é encerrada no servidor. Hoje o login grava o cookie novo por cima do
antigo e a Sessão antiga continua valendo até vencer, e quem tiver uma cópia daquele cookie segue
logado (achado da revisão da F01). Isso acontece, por exemplo, quando a verificação da Sessão
falhou e a tela "Entrar" foi mostrada sem apagar o cookie (09), num login por outra aba ou com o
cookie de outra Pessoa no mesmo navegador. Referências:
- LLD, "Estados e regras" → "Sessão e login" ("Entrar") e "Cliente";
- tarefas 03, 07 e 09, que esta complementa sem descongelar os planos delas.

**Decisões consumidas de outras tarefas:**
- A Server Action de entrar e o cookie de sessão: 03.
- `DELETE /v1/sessions/current` e o `logout` do service da web: 07.
- As fixtures do Playwright e o `e2e/support/database.ts`: 03 e 06.

**Bloqueada por:** 12 (Redefinir a senha sem corrida)

- [ ] **CA1** · Quem entra com o cookie de uma Sessão válida no navegador fica com a Sessão nova, e
  a anterior é apagada no servidor.
- [ ] **CA2** · Quando o encerramento da Sessão anterior não é confirmado pela API, o login segue e
  a Pessoa cai no destino.
- [ ] **CA3** · O LLD, "Sessão e login" → "Entrar", registra o encerramento da Sessão anterior, de
  melhor esforço.
- [ ] **CA4** · A verificação completa da web passa no contêiner.
