import { Module } from '@nestjs/common';
import { SessionsModule } from '../sessions/sessions.module.js';
import { RealtimeGateway } from './realtime.gateway.js';
import { SocketAuthMiddleware } from './socket-auth.middleware.js';

@Module({
  imports: [SessionsModule],
  providers: [RealtimeGateway, SocketAuthMiddleware],
  exports: [RealtimeGateway],
})
export class RealtimeModule {}
