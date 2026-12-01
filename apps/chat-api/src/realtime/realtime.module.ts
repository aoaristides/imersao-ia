import { forwardRef, Module } from '@nestjs/common';
import { ConversationsModule } from '../conversations/conversations.module.js';
import { RedisModule } from '../redis/redis.module.js';
import { SessionsModule } from '../sessions/sessions.module.js';
import { EventsStore } from './events.store.js';
import { RealtimeGateway } from './realtime.gateway.js';
import { RealtimePublisher } from './realtime.publisher.js';
import { SocketAuthMiddleware } from './socket-auth.middleware.js';

@Module({
  imports: [SessionsModule, forwardRef(() => ConversationsModule), RedisModule],
  providers: [
    RealtimeGateway,
    RealtimePublisher,
    SocketAuthMiddleware,
    EventsStore,
  ],
  exports: [RealtimeGateway, RealtimePublisher],
})
export class RealtimeModule {}
