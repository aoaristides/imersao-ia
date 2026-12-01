import type { INestApplication, Type } from '@nestjs/common';
import { Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/app.setup.js';
import { createRedisClient } from '../../src/redis/redis-client.js';
import { REDIS_CLIENT } from '../../src/redis/redis.tokens.js';

export interface CreateTestAppOptions {
  /** Controllers extras, para testes da própria base (como uma rota que falha). */
  controllers?: Type[];
  /**
   * Endereço do Redis no lugar do `TEST_REDIS_URL`. A configuração é validada uma vez, quando o
   * módulo é importado, então trocar a variável de ambiente depois não vale: o teste do Redis fora
   * aponta a conexão para uma porta fechada por aqui.
   */
  redisUrl?: string;
}

/** Sobe a aplicação inteira, a mesma do `main.ts`, contra o chat_test. Feche com `app.close()`. */
export async function createTestApp(
  options: CreateTestAppOptions = {},
): Promise<INestApplication> {
  let builder = Test.createTestingModule({
    imports: [AppModule],
    controllers: options.controllers ?? [],
  });
  const { redisUrl } = options;
  if (redisUrl) {
    builder = builder.overrideProvider(REDIS_CLIENT).useFactory({
      factory: () => createRedisClient(redisUrl, new Logger('Redis')),
    });
  }
  const moduleRef = await builder.compile();

  const app = moduleRef.createNestApplication();
  configureApp(app);
  await app.init();
  return app;
}
