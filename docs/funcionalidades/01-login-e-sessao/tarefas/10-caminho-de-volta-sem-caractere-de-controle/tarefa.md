# 10: Caminho de volta sem caractere de controle

**Status:** em andamento

**O que construir:** o caminho de volta (`?para=`) deixa de aceitar caractere de controle. Hoje
`/<TAB>/outro-site` passa pela checagem da 05 e o parser de URL o transforma em `//outro-site`,
levando a Pessoa para outro site depois de entrar ou pela rota `GET /api/session/expired` (open
redirect, achado da revisão da F01). A rota também deixa de montar o endereço de destino pelos
cabeçalhos `Host` e `X-Forwarded-Proto`. Referências:
- LLD, "Cliente" → "Voltar para onde ia";
- tarefa 05 (Voltar para onde ia), que esta corrige sem descongelar o plano dela.

**Decisões consumidas de outras tarefas:**
- `safeReturnPath`, `loginPathFor` e a rota `GET /api/session/expired`: 05 e 09.
- As fixtures do Playwright: 03.

**Bloqueada por:** 09 (Falha ao verificar a Sessão)

- [ ] **CA1** · Depois de entrar com `?para=` contendo caractere de controle (`/%09/outro-site`,
  `/%0A/outro-site`), a Pessoa cai na Home.
- [ ] **CA2** · `GET /api/session/expired?para=/%09/outro-site` com Sessão válida leva a `/` do
  próprio chat, nunca a outro host.
- [ ] **CA3** · A rota `GET /api/session/expired` responde com `Location` relativo, sem ler
  `Host` nem `X-Forwarded-Proto`.
- [ ] **CA4** · O LLD registra a regra do caractere de controle em "Voltar para onde ia".
- [ ] **CA5** · `lint`, `tsc`, `build` e o Playwright da web passam no contêiner.
