import { Module, ValidationPipe } from '@nestjs/common';
import { APP_FILTER, APP_PIPE } from '@nestjs/core';
import { ProblemDetailsFilter } from './common/errors/problem-details.filter.js';
import { AppConfigModule } from './config/config.module.js';
import { ChannelCreationModule } from './conversations/channel-creation.module.js';
import { ConversationsModule } from './conversations/conversations.module.js';
import { DatabaseModule } from './database/database.module.js';
import { MembershipsModule } from './memberships/memberships.module.js';
import { MessagesModule } from './messages/messages.module.js';
import { PeopleModule } from './people/people.module.js';
import { RealtimeModule } from './realtime/realtime.module.js';
import { SessionsModule } from './sessions/sessions.module.js';

@Module({
  imports: [
    AppConfigModule,
    DatabaseModule,
    PeopleModule,
    SessionsModule,
    ConversationsModule,
    ChannelCreationModule,
    MembershipsModule,
    MessagesModule,
    RealtimeModule,
  ],
  providers: [
    // Registrados aqui, e não no main.ts, para valerem também nos testes.
    { provide: APP_FILTER, useClass: ProblemDetailsFilter },
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({ whitelist: true, transform: true }),
    },
  ],
})
export class AppModule {}
