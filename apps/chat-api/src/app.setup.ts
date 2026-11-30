import type { INestApplication } from '@nestjs/common';

export const API_PREFIX = 'v1';

/** Configuração da aplicação HTTP compartilhada entre o `main.ts` e os testes. */
export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix(API_PREFIX);
}
