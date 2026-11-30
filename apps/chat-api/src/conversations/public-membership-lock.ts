/**
 * Chave da trava transacional (`pg_advisory_xact_lock`) que serializa a criação de um Canal
 * público e a criação de uma conta, para uma conta e um Canal criados ao mesmo tempo não deixarem
 * a Pessoa fora do Canal (LLD, "Concorrência e idempotência"). Num lugar só, para o `create` de
 * contas usar a mesma chave.
 */
export const PUBLIC_MEMBERSHIP_LOCK_KEY = 7_020_001;

/** Quem consulta o banco na transação em curso, como o `TransactionHost.tx`. */
export interface QueryRunnerLike {
  query(sql: string, parameters?: unknown[]): Promise<unknown>;
}

/** Toma a trava; ela solta no fim da transação. */
export async function takePublicMembershipLock(
  tx: QueryRunnerLike,
): Promise<void> {
  await tx.query('SELECT pg_advisory_xact_lock($1)', [
    PUBLIC_MEMBERSHIP_LOCK_KEY,
  ]);
}
