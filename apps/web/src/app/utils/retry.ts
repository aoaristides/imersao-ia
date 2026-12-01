type RetryOptions = {
  /** Quantas tentativas extras depois da primeira. */
  retries: number;
  /** Espera, em ms, antes da tentativa extra de número `attempt` (começa em 0). */
  delayMs: (attempt: number) => number;
  /** Espera de verdade; os testes trocam por uma que não espera. */
  wait?: (ms: number) => Promise<void>;
  /** Devolve `true` quando o resultado não interessa mais (a tela saiu): as tentativas param. */
  isCancelled?: () => boolean;
};

const realWait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Roda a tarefa e, se ela falhar, tenta de novo até `retries` vezes, esperando `delayMs` antes de
 * cada tentativa. A última falha sobe; uma tarefa cancelada para sem lançar erro e devolve `undefined`.
 */
export async function retryWithBackoff<T>(task: () => Promise<T>, options: RetryOptions): Promise<T | undefined> {
  const wait = options.wait ?? realWait;
  for (let attempt = 0; ; attempt++) {
    try {
      return await task();
    } catch (error) {
      if (attempt >= options.retries) {
        throw error;
      }
      await wait(options.delayMs(attempt));
      if (options.isCancelled?.()) {
        return undefined;
      }
    }
  }
}
