import { Module } from '@nestjs/common';
import { RealtimeModule } from '../realtime/realtime.module.js';
import { SessionsModule } from '../sessions/sessions.module.js';
import { ChannelCreationController } from './channel-creation.controller.js';
import { ChannelCreationService } from './channel-creation.service.js';
import { ConversationsModule } from './conversations.module.js';

/**
 * Orquestra a criação de Canal: grava pelas Conversas e publica pelo tempo real. Fica num módulo
 * à parte porque o tempo real já depende das Conversas (a abertura confere a participação), e o
 * contrário fecharia um ciclo entre os dois; é o mesmo desenho do `MessagesModule`.
 */
@Module({
  imports: [ConversationsModule, RealtimeModule, SessionsModule],
  controllers: [ChannelCreationController],
  providers: [ChannelCreationService],
})
export class ChannelCreationModule {}
