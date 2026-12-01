const collator = new Intl.Collator('pt-BR', { sensitivity: 'base' });

/**
 * Ordem alfabética dos nomes nas listas (spec da F04, "Ordem alfabética"): a do `Intl.Collator` do
 * pt-BR, que põe acento e maiúscula junto da letra base, e não a da collation do banco. No empate
 * (`abelha` e `Abelha`), a comparação simples dos textos mantém a ordem estável.
 */
export function compareConversationNames(
  first: string | null,
  second: string | null,
): number {
  const a = first ?? '';
  const b = second ?? '';
  const byCollation = collator.compare(a, b);
  if (byCollation !== 0) {
    return byCollation;
  }
  if (a === b) {
    return 0;
  }
  return a < b ? -1 : 1;
}
