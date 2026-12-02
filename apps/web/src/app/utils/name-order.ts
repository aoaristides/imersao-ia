const collator = new Intl.Collator("pt-BR", { sensitivity: "base" });

/**
 * Ordem alfabética dos nomes das listas (spec da F04, "Ordem alfabética"): a mesma da API, para o
 * Canal inserido pelo evento cair onde a API o poria ao recarregar. Acento e maiúscula ficam junto
 * da letra base; no empate, a comparação simples dos textos mantém a ordem estável. Esta é a cópia
 * da web; a da API fica em `apps/chat-api/src/conversations/name-order.ts`.
 */
export function compareConversationNames(first: string | null, second: string | null): number {
  const a = first ?? "";
  const b = second ?? "";
  const byCollation = collator.compare(a, b);
  if (byCollation !== 0) {
    return byCollation;
  }
  if (a === b) {
    return 0;
  }
  return a < b ? -1 : 1;
}
