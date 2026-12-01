import { Module } from '@nestjs/common';
import { ConversationsModule } from '../conversations/conversations.module.js';
import { PeopleModule } from '../people/people.module.js';
import { RealtimeModule } from '../realtime/realtime.module.js';
import { SessionsModule } from '../sessions/sessions.module.js';
import { MembersController } from './members.controller.js';
import { MembershipsService } from './memberships.service.js';
import { PeopleController } from './people.controller.js';

/** A busca de Pessoas e a adição ao Canal privado (spec da F04, "Módulos"). */
@Module({
  imports: [ConversationsModule, PeopleModule, RealtimeModule, SessionsModule],
  controllers: [PeopleController, MembersController],
  providers: [MembershipsService],
})
export class MembershipsModule {}
