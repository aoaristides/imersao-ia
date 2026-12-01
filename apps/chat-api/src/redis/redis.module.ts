import {
  Inject,
  Logger,
  Module,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.schema.js';
import {
  CONNECT_WAIT_MS,
  createRedisClient,
  type RedisConnection,
} from './redis-client.js';
import { REDIS_CLIENT } from './redis.tokens.js';

/**
 * Conexão da API com o Redis (LLD, "Estrutura do código", "Cliente do Redis na API do chat").
 * A API sobe mesmo com o Redis fora: a conexão espera só o `CONNECT_WAIT_MS` e segue, e o cliente
 * reconecta em segundo plano.
 */
@Module({
  providers: [
    {
      provide: REDIS_CLIENT,
      inject: [ConfigService],
      useFactory: async (
        config: ConfigService<Env, true>,
      ): Promise<RedisConnection> => {
        const client = createRedisClient(
          config.get('REDIS_URL', { infer: true }),
          new Logger('Redis'),
        );
        await client.waitUntilReady(CONNECT_WAIT_MS);
        return client;
      },
    },
  ],
  exports: [REDIS_CLIENT],
})
export class RedisModule implements OnApplicationShutdown {
  constructor(
    @Inject(REDIS_CLIENT) private readonly connection: RedisConnection,
  ) {}

  onApplicationShutdown(): void {
    this.connection.close();
  }
}
