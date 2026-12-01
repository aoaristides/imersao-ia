import type { INestApplication } from '@nestjs/common';
import type { AddressInfo } from 'node:net';
import { createTestApp, type CreateTestAppOptions } from './create-test-app.js';

export interface ListeningTestApp {
  app: INestApplication;
  /** Endereço base do servidor, como `http://127.0.0.1:41233`. */
  url: string;
}

/**
 * Sobe a aplicação ouvindo em `127.0.0.1`, numa porta livre escolhida pelo sistema, para os
 * testes que precisam de conexão de verdade (WebSocket). Feche com `app.close()`.
 */
export async function listenTestApp(
  options: CreateTestAppOptions = {},
): Promise<ListeningTestApp> {
  const app = await createTestApp(options);
  await app.listen(0, '127.0.0.1');
  const { port } = app.getHttpServer().address() as AddressInfo;
  return { app, url: `http://127.0.0.1:${port}` };
}
