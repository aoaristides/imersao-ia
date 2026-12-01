import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PeopleModule } from '../people/people.module.js';
import { RealtimeModule } from '../realtime/realtime.module.js';
import { SessionsModule } from '../sessions/sessions.module.js';
import { ChannelCreationService } from './channel-creation.service.js';
import { ConversationMember } from './conversation-member.entity.js';
import { Conversation } from './conversation.entity.js';
import { ConversationsController } from './conversations.controller.js';
import { ConversationsService } from './conversations.service.js';

// O forFeature registra as entidades no `autoLoadEntities`; o acesso é pelo TransactionHost.
// O tempo real depende das Conversas (a abertura confere a participação) e a criação de Canal
// publica pelo tempo real: os dois módulos se importam por `forwardRef`.
@Module({
  imports: [
    TypeOrmModule.forFeature([Conversation, ConversationMember]),
    PeopleModule,
    SessionsModule,
    forwardRef(() => RealtimeModule),
  ],
  controllers: [ConversationsController],
  providers: [ConversationsService, ChannelCreationService],
  exports: [ConversationsService],
})
export class ConversationsModule {}
