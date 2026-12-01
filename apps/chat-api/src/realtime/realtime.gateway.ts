import {
  OnGatewayConnection,
  OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Inject } from '@nestjs/common';
import { SocketAuthMiddleware } from './socket-auth.middleware.js';
import {
  personRoom,
  sessionRoom,
  type RealtimeServer,
  type RealtimeSocket,
} from './realtime.types.js';

/**
 * Gateway do Socket.IO, no mesmo servidor da API. As opções do servidor (transporte, origem) vêm
 * do `ChatIoAdapter`. As tarefas seguintes da F03 acrescentam a publicação dos eventos.
 */
@WebSocketGateway()
export class RealtimeGateway implements OnGatewayInit, OnGatewayConnection {
  @WebSocketServer() server: RealtimeServer;

  constructor(
    @Inject(SocketAuthMiddleware)
    private readonly auth: SocketAuthMiddleware,
  ) {}

  afterInit(server: RealtimeServer): void {
    server.use((socket, next) => {
      void this.auth.handle(socket, next);
    });
  }

  /** O socket entra na sala da Pessoa (todas as abas) e na da Sessão (esta aba). */
  async handleConnection(client: RealtimeSocket): Promise<void> {
    await client.join([
      personRoom(client.data.person.id),
      sessionRoom(client.data.sessionId),
    ]);
  }
}
