import { Module } from '@nestjs/common';
import { ConversationsModule } from '../conversations/conversations.module.js';
import { SessionsModule } from '../sessions/sessions.module.js';
import { RealtimeGateway } from './realtime.gateway.js';
import { RealtimePublisher } from './realtime.publisher.js';
import { SocketAuthMiddleware } from './socket-auth.middleware.js';

@Module({
  imports: [SessionsModule, ConversationsModule],
  providers: [RealtimeGateway, RealtimePublisher, SocketAuthMiddleware],
  exports: [RealtimeGateway, RealtimePublisher],
})
export class RealtimeModule {}
