import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { parseEnv } from './env.schema.js';

/** Configuração global: valida o ambiente na subida e a entrega tipada por injeção. */
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // As variáveis vêm do compose e, em produção, da PaaS: uma fonte só.
      ignoreEnvFile: true,
      validate: parseEnv,
    }),
  ],
})
export class AppConfigModule {}
