import { ConfigService } from '@nestjs/config';
import type {
  ClientToServerEvents,
  MessageCreatedEvent,
  ServerToClientEvents,
  SyncEvent,
} from 'chat-events';
import { io, type Socket } from 'socket.io-client';
import type { Env } from '../../src/config/env.schema.js';
import { RealtimeGateway } from '../../src/realtime/realtime.gateway.js';
import { personRoom } from '../../src/realtime/realtime.types.js';
import { authRoutes } from './auth-routes.js';
import type { ListeningTestApp } from './listen-test-app.js';

export type TestClientSocket = Socket<
  ServerToClientEvents,
  ClientToServerEvents
>;

export interface ConnectOptions {
  /** Token da Sessão, mandado no cookie. Sem ele, o cookie não vai. */
  token?: string;
  /** Origem do upgrade. Padrão: `WEB_ORIGIN`. `null` não manda o cabeçalho `Origin`. */
  origin?: string | null;
}

export interface ConnectResult {
  socket: TestClientSocket;
  connected: boolean;
  /** Os `sync` recebidos, guardados desde antes da conexão (o servidor o emite ao conectar). */
  syncs: SyncEvent[];
  /** O `connect_error` quando a conexão foi recusada. */
  error?: Error;
}

/**
 * Atalhos de WebSocket dos testes: conectam sockets de várias Pessoas, cada um com o cookie dela,
 * pelo transporte `websocket`, como o navegador. `closeAll()` fecha todos, para o `afterEach`.
 */
export function realtimeRoutes(listening: ListeningTestApp) {
  const { app, url } = listening;
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  const webOrigin = config.get('WEB_ORIGIN', { infer: true });
  const cookies = authRoutes(app);
  const sockets: TestClientSocket[] = [];

  return {
    /** Tenta conectar e espera o `connect` ou o `connect_error`, sem reconectar sozinho. */
    connect(options: ConnectOptions = {}): Promise<ConnectResult> {
      const headers: Record<string, string> = {};
      if (options.token) {
        headers.cookie = cookies.cookieFor(options.token);
      }
      const origin = options.origin === undefined ? webOrigin : options.origin;
      if (origin) {
        headers.origin = origin;
      }

      const socket: TestClientSocket = io(url, {
        transports: ['websocket'],
        extraHeaders: headers,
        forceNew: true,
        reconnection: false,
      });
      sockets.push(socket);
      const syncs: SyncEvent[] = [];
      socket.on('sync', (event) => syncs.push(event));

      return new Promise((resolve) => {
        socket.once('connect', () =>
          resolve({ socket, connected: true, syncs }),
        );
        socket.once('connect_error', (error) =>
          resolve({ socket, connected: false, syncs, error }),
        );
      });
    },

    /** Guarda os `message.created` que o socket receber daqui em diante. */
    collectMessages(socket: TestClientSocket): MessageCreatedEvent[] {
      const received: MessageCreatedEvent[] = [];
      socket.on('message.created', (event) => received.push(event));
      return received;
    },

    /** Conecta e falha sozinho se for recusado. */
    async connectAs(token: string): Promise<TestClientSocket> {
      const result = await this.connect({ token });
      if (!result.connected) {
        throw new Error(`Conexão recusada: ${result.error?.message}`);
      }
      return result.socket;
    },

    /** As salas em que o servidor pôs o socket (sem a sala própria dele). */
    roomsOf(socket: TestClientSocket): string[] {
      const serverSocket = app
        .get(RealtimeGateway)
        .server.sockets.sockets.get(socket.id ?? '');
      return [...(serverSocket?.rooms ?? [])].filter(
        (room) => room !== socket.id,
      );
    },

    /** Emite o evento `sync` para a sala `person:<id>`, pelo gateway (único acesso interno dos testes). */
    emitSyncToPerson(personId: string, cursor: string): void {
      app
        .get(RealtimeGateway)
        .server.to(personRoom(personId))
        .emit('sync', { cursor, reset: false });
    },

    closeAll(): void {
      for (const socket of sockets.splice(0)) {
        socket.close();
      }
    },
  };
}
