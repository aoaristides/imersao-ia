import type { INestApplication, Type } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/app.setup.js';

export interface CreateTestAppOptions {
  /** Controllers extras, para testes da própria base (como uma rota que falha). */
  controllers?: Type[];
}

/** Sobe a aplicação inteira, a mesma do `main.ts`, contra o chat_test. Feche com `app.close()`. */
export async function createTestApp(
  options: CreateTestAppOptions = {},
): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
    controllers: options.controllers ?? [],
  }).compile();

  const app = moduleRef.createNestApplication();
  configureApp(app);
  await app.init();
  return app;
}
