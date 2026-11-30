import type { INestApplication } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { createTestApp } from './support/create-test-app.js';

describe('Banco dos testes', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('a aplicação de teste usa o banco chat_test com as migrações rodadas', async () => {
    const dataSource = app.get(DataSource);

    const [row] = await dataSource.query(
      `SELECT current_database() AS database,
              to_regclass('public.migrations') IS NOT NULL AS has_migrations`,
    );

    expect(row).toEqual({ database: 'chat_test', has_migrations: true });
  });
});
