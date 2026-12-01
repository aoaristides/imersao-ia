import type { LoggerService } from '@nestjs/common';
import { createClient } from 'redis';

/** Prazo de cada operação no Redis (spec da F03, "Redis fora ou travado"). */
export const COMMAND_DEADLINE_MS = 2_000;

/** Quanto a subida da API espera a primeira conexão antes de seguir sem o Redis. */
export const CONNECT_WAIT_MS = 2_000;

/** Espera entre as tentativas de reconectar, crescente até o teto. */
function reconnectDelay(retries: number): number {
  return Math.min(100 * 2 ** retries, 3_000);
}

/**
 * A conexão da API com o Redis, com a forma crua dos comandos: o resto do código monta o comando
 * (`['XADD', ...]`) e lê a resposta. Cada operação tem o prazo `COMMAND_DEADLINE_MS`, e com o Redis
 * fora ela falha na hora, sem esperar a reconexão (`disableOfflineQueue`).
 */
export interface RedisConnection {
  /** Um comando. Falha com o erro do Redis, da conexão ou do prazo. */
  command(args: string[]): Promise<unknown>;
  /** Vários comandos enviados juntos (pipeline). Falha se qualquer um falhar. */
  commands(list: string[][]): Promise<unknown[]>;
  /** Espera a conexão ficar pronta por até `ms`, sem falhar se não ficar. */
  waitUntilReady(ms: number): Promise<void>;
  close(): void;
}

class DeadlineError extends Error {
  constructor() {
    super(`O Redis não respondeu em ${COMMAND_DEADLINE_MS} ms.`);
  }
}

/** Falha com `DeadlineError` se a operação não terminar em `COMMAND_DEADLINE_MS`. */
export function withDeadline<T>(operation: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new DeadlineError()), COMMAND_DEADLINE_MS);
  });
  return Promise.race([operation, deadline]).finally(() => clearTimeout(timer));
}

/**
 * Cria a conexão e começa a conectar sem esperar. O cliente reconecta sozinho, sem limite de
 * tentativas; o log registra a queda uma vez, e não a cada tentativa.
 */
export function createRedisClient(
  url: string,
  logger: LoggerService,
): RedisConnection {
  const client = createClient({
    url,
    disableOfflineQueue: true,
    socket: { reconnectStrategy: reconnectDelay },
  });
  let isDownLogged = false;
  client.on('error', (error: Error) => {
    if (!isDownLogged) {
      isDownLogged = true;
      logger.warn?.(`Conexão com o Redis com problema: ${error.message}`);
    }
  });
  client.on('ready', () => {
    isDownLogged = false;
  });
  client.connect().catch((error: Error) => {
    logger.warn?.(`Não foi possível conectar ao Redis: ${error.message}`);
  });

  return {
    command: (args) => withDeadline(client.sendCommand(args)),
    commands: (list) =>
      withDeadline(Promise.all(list.map((args) => client.sendCommand(args)))),
    async waitUntilReady(ms) {
      const until = Date.now() + ms;
      while (!client.isReady && Date.now() < until) {
        await new Promise((resolve) => setTimeout(resolve, 25));
      }
    },
    close: () => client.destroy(),
  };
}
