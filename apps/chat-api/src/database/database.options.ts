import type { DataSourceOptions } from 'typeorm';
import { SnakeNamingStrategy } from 'typeorm-naming-strategies';

/**
 * Opções do TypeORM comuns à aplicação e à CLI de migrações. As migrações não rodam
 * na subida da aplicação: `synchronize` fica desligado e o schema é dono das migrações.
 */
export function buildDataSourceOptions(databaseUrl: string): DataSourceOptions {
  return {
    type: 'postgres',
    url: databaseUrl,
    namingStrategy: new SnakeNamingStrategy(),
    synchronize: false,
  };
}
