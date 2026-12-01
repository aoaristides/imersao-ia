import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from './config/env.schema.js';
import { ChatIoAdapter } from './realtime/chat-io.adapter.js';

export const API_PREFIX = 'v1';

/** Configuração da aplicação HTTP compartilhada entre o `main.ts` e os testes. */
export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix(API_PREFIX);
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  app.useWebSocketAdapter(
    new ChatIoAdapter(app, config.get('WEB_ORIGIN', { infer: true })),
  );
}
