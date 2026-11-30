import { DataSource } from 'typeorm';
import { loadEnv } from '../config/env.schema.js';
import { buildDataSourceOptions } from './database.options.js';

/** DataSource da CLI de migrações (`pnpm migration:*`), que roda fora do Nest. */
export default new DataSource({
  ...buildDataSourceOptions(loadEnv().DATABASE_URL),
  entities: ['src/**/*.entity.ts'],
  migrations: ['migrations/*.ts'],
});
