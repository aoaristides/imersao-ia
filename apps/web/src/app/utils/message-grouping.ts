import { dayKey } from "@/app/utils/day-label";

/** Intervalo da forma compacta: 5 min (LLD, "Valores e configuração"). */
export const COMPACT_INTERVAL_MS = 5 * 60 * 1000;

/** O que a forma compacta precisa de uma Mensagem: serve às gravadas e às pendentes. */
export type GroupableMessage = { author: { id: string }; createdAt: string };

/**
 * A Mensagem é compacta (sem nome nem avatar) quando é do mesmo autor da anterior, no mesmo dia do
 * fuso e dentro do intervalo, que inclui o limite. A primeira da lista é sempre completa.
 */
export function isCompact(
  previous: GroupableMessage | undefined,
  current: GroupableMessage,
  timeZone: string,
): boolean {
  if (!previous || previous.author.id !== current.author.id) {
    return false;
  }
  const elapsed = new Date(current.createdAt).getTime() - new Date(previous.createdAt).getTime();
  return (
    elapsed <= COMPACT_INTERVAL_MS &&
    dayKey(previous.createdAt, timeZone) === dayKey(current.createdAt, timeZone)
  );
}
