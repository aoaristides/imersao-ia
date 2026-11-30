import { Module } from '@nestjs/common';
import { AppConfigModule } from '../config/config.module.js';
import { DatabaseModule } from '../database/database.module.js';
import { PeopleModule } from '../people/people.module.js';

/** Contexto do comando de contas: configuração, banco e Pessoas, sem HTTP. */
@Module({
  imports: [AppConfigModule, DatabaseModule, PeopleModule],
})
export class AccountsModule {}
