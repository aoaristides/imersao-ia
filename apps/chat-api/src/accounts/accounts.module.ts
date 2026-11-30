import { Module } from '@nestjs/common';
import { AppConfigModule } from '../config/config.module.js';
import { ConversationsModule } from '../conversations/conversations.module.js';
import { DatabaseModule } from '../database/database.module.js';
import { PeopleModule } from '../people/people.module.js';
import { SessionsModule } from '../sessions/sessions.module.js';

/** Contexto do comando de contas: configuração, banco, Pessoas, Sessões e Conversas, sem HTTP. */
@Module({
  imports: [
    AppConfigModule,
    DatabaseModule,
    PeopleModule,
    SessionsModule,
    ConversationsModule,
  ],
})
export class AccountsModule {}
