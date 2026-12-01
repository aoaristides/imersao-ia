const BASE_DELAY_MS = 1000;
const MAX_DELAY_MS = 5000;
const JITTER = 0.5;

/**
 * Espera antes de chamar `connect()` de novo depois de um handshake recusado por outro motivo que
 * a Sessão: cresce de 1 s a 5 s com a tentativa, com aleatoriedade, como a reconexão padrão do
 * cliente do Socket.IO. `random` devolve um número em [0, 1).
 */
export function reconnectDelayMs(attempt: number, random: () => number = Math.random): number {
  const exponential = Math.min(BASE_DELAY_MS * 2 ** attempt, MAX_DELAY_MS);
  const jitter = (random() * 2 - 1) * JITTER * exponential;
  return Math.min(Math.max(exponential + jitter, BASE_DELAY_MS), MAX_DELAY_MS);
}
