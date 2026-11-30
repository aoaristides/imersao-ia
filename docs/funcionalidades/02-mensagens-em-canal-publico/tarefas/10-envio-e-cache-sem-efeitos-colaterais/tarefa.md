# 10: Envio e cache sem efeitos colaterais

**Status:** em andamento

**O que construir:** três correções achadas na revisão da F02, sem comportamento novo de produto:
- o reenvio de um `client_id` só vale na mesma Conversa; em outra, a API recusa em vez de devolver
  a Mensagem da primeira;
- a sincronização do fuso não renderiza a rota sem parar quando o servidor não aceita o fuso do
  navegador;
- um envio que termina depois de a Pessoa sair da Conversa não deixa o histórico velho no cache.

Referências:
- spec da F02, "Mensagens" ("Envio repetido") e "Cliente";
- LLD, "Conceitos transversais de implementação" → "Concorrência e idempotência" e "Cliente" →
  "Cookies do cliente";
- tarefas 02, 04 e 05, que esta corrige sem descongelar os planos delas.

**Decisões consumidas de outras tarefas:**
- O envio idempotente por `client_id` e a rota `POST /v1/conversations/:id/messages`: 02 e 05.
- O `TimeZoneSync` e o cookie de fuso: 04.
- A fila de envio (`usePendingMessages`) e o cache do histórico (`useMessageHistory`): 03 e 05.

**Bloqueada por:** 09 (Comando de canais e conta nova nos canais)

- [ ] **CA1** · O mesmo `client_id` reenviado pelo mesmo autor em outra Conversa recebe 400
  `validation_failed`, e nada é gravado nela.
- [ ] **CA2** · Com o cookie já no fuso do navegador e o servidor renderizando outro fuso, o
  cliente não regrava o cookie nem renderiza a rota de novo.
- [ ] **CA3** · Um envio cuja resposta chega depois de a Pessoa abrir outro Canal não deixa o
  histórico velho: ao voltar, ela vê a própria Mensagem e as que chegaram nesse intervalo.
- [ ] **CA4** · A verificação completa da API e da web passa no contêiner.
