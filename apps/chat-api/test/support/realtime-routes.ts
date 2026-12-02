import { ConfigService } from '@nestjs/config';
import type {
  ClientToServerEvents,
  ConversationMemberAddedEvent,
  ConversationOpenAck,
  MessageCreatedEvent,
  ServerToClientEvents,
  SyncEvent,
  TypingToClients,
} from 'chat-events';
import { io, type Socket } from 'socket.io-client';
import type { Env } from '../../src/config/env.schema.js';
import { ConversationsService } from '../../src/conversations/conversations.service.js';
import { RealtimeGateway } from '../../src/realtime/realtime.gateway.js';
import { personRoom } from '../../src/realtime/realtime.types.js';
import { SocketAuthMiddleware } from '../../src/realtime/socket-auth.middleware.js';
import { authRoutes } from './auth-routes.js';
import type { ListeningTestApp } from './listen-test-app.js';

export type TestClientSocket = Socket<
  ServerToClientEvents,
  ClientToServerEvents
>;

/** Um "digitando" recebido: o evento e a carga. */
export type TypingReceived = TypingToClients & {
  type: 'typing.start' | 'typing.stop';
};

export interface ConnectOptions {
  /** Token da Sessão, mandado no cookie. Sem ele, o cookie não vai. */
  token?: string;
  /** Origem do upgrade. Padrão: `WEB_ORIGIN`. `null` não manda o cabeçalho `Origin`. */
  origin?: string | null;
  /** Cursor da reconexão, mandado no `auth` do handshake. */
  cursor?: string;
}

export interface ConnectResult {
  socket: TestClientSocket;
  connected: boolean;
  /** Os `sync` recebidos, guardados desde antes da conexão (o servidor o emite ao conectar). */
  syncs: SyncEvent[];
  /** Os `message.created` recebidos desde antes da conexão (o reenvio da reconexão chega nela). */
  messages: MessageCreatedEvent[];
  /** Os `conversation.member_added` recebidos desde antes da conexão. */
  conversations: ConversationMemberAddedEvent[];
  /**
   * A ordem de chegada dos eventos guardados e do `sync`, desde antes da conexão. Cada evento
   * guardado leva o id da Conversa dele, para o teste olhar só os do próprio Canal (os de outros
   * arquivos de teste chegam ao vivo, a qualquer hora).
   */
  order: {
    name: 'message.created' | 'conversation.member_added' | 'sync';
    conversationId?: string;
  }[];
  /** O `connect_error` quando a conexão foi recusada. */
  error?: Error;
  /** Os `session.ended` e `disconnect` recebidos, guardados desde antes da conexão, em ordem. */
  lifecycle: ('session.ended' | 'disconnect')[];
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
  const spies: { mockRestore: () => void }[] = [];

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
        ...(options.cursor === undefined
          ? {}
          : { auth: { cursor: options.cursor } }),
      });
      sockets.push(socket);
      const syncs: SyncEvent[] = [];
      const messages: MessageCreatedEvent[] = [];
      const conversations: ConversationMemberAddedEvent[] = [];
      const order: ConnectResult['order'] = [];
      socket.on('sync', (event) => {
        syncs.push(event);
        order.push({ name: 'sync' });
      });
      socket.on('message.created', (event) => {
        messages.push(event);
        order.push({
          name: 'message.created',
          conversationId: event.message.conversation_id,
        });
      });
      socket.on('conversation.member_added', (event) => {
        conversations.push(event);
        order.push({
          name: 'conversation.member_added',
          conversationId: event.conversation.id,
        });
      });
      const lifecycle = this.collectLifecycle(socket);

      return new Promise((resolve) => {
        socket.once('connect', () =>
          resolve({
            socket,
            connected: true,
            syncs,
            messages,
            conversations,
            order,
            lifecycle,
          }),
        );
        socket.once('connect_error', (error) =>
          resolve({
            socket,
            connected: false,
            syncs,
            messages,
            conversations,
            order,
            error,
            lifecycle,
          }),
        );
      });
    },

    /**
     * Segura o handshake logo depois de a Sessão ser autenticada, antes de o socket entrar nas
     * salas, para o teste agir nessa janela (acesso interno). `authenticated` resolve quando a
     * autenticação terminou; `release()` deixa o handshake seguir. `closeAll()` desfaz a espera.
     */
    holdHandshakeAfterAuth(): {
      authenticated: Promise<void>;
      release: () => void;
    } {
      const middleware = app.get(SocketAuthMiddleware);
      const original = middleware.handle.bind(middleware);
      let release!: () => void;
      const released = new Promise<void>((resolve) => (release = resolve));
      let markAuthenticated!: () => void;
      const authenticated = new Promise<void>(
        (resolve) => (markAuthenticated = resolve),
      );
      const spy = vi
        .spyOn(middleware, 'handle')
        .mockImplementation((socket, next) =>
          original(socket, (error) => {
            markAuthenticated();
            void released.then(() => next(error));
          }),
        );
      spies.push(spy);
      return { authenticated, release };
    },

    /** Guarda os `message.created` que o socket receber daqui em diante. */
    collectMessages(socket: TestClientSocket): MessageCreatedEvent[] {
      const received: MessageCreatedEvent[] = [];
      socket.on('message.created', (event) => received.push(event));
      return received;
    },

    /** Guarda os `conversation.member_added` que o socket receber daqui em diante. */
    collectConversations(
      socket: TestClientSocket,
    ): ConversationMemberAddedEvent[] {
      const received: ConversationMemberAddedEvent[] = [];
      socket.on('conversation.member_added', (event) => received.push(event));
      return received;
    },

    /** Abre a Conversa no socket e devolve a confirmação da API. */
    openConversation(
      socket: TestClientSocket,
      conversationId: string,
    ): Promise<ConversationOpenAck> {
      return socket.emitWithAck('conversation.open', {
        conversation_id: conversationId,
      });
    },

    /** Abre a Conversa e falha sozinho se a API recusar. */
    async openConversationOrFail(
      socket: TestClientSocket,
      conversationId: string,
    ): Promise<void> {
      const ack = await this.openConversation(socket, conversationId);
      if (!ack.ok) {
        throw new Error(`Conversa recusada: ${ack.code}`);
      }
    },

    /** Guarda, em ordem, os `typing.start` e `typing.stop` que o socket receber daqui em diante. */
    collectTyping(socket: TestClientSocket): TypingReceived[] {
      const received: TypingReceived[] = [];
      socket.on('typing.start', (event) =>
        received.push({ type: 'typing.start', ...event }),
      );
      socket.on('typing.stop', (event) =>
        received.push({ type: 'typing.stop', ...event }),
      );
      return received;
    },

    /** Guarda, em ordem, os `session.ended` e `disconnect` do socket daqui em diante. */
    collectLifecycle(
      socket: TestClientSocket,
    ): ('session.ended' | 'disconnect')[] {
      const received: ('session.ended' | 'disconnect')[] = [];
      socket.on('session.ended', () => received.push('session.ended'));
      socket.on('disconnect', () => received.push('disconnect'));
      return received;
    },

    /** Guarda os cursores dos `sync` não `reset` que o socket receber daqui em diante (sentinelas). */
    collectSyncCursors(socket: TestClientSocket): (string | null)[] {
      const received: (string | null)[] = [];
      socket.on('sync', (event) => {
        if (!event.reset) received.push(event.cursor);
      });
      return received;
    },

    /** Roda a reconferência periódica das Sessões agora, em vez de esperar o intervalo (acesso interno). */
    recheckSessions(): Promise<void> {
      return app.get(RealtimeGateway).recheckSessions();
    },

    /** Conecta e falha sozinho se for recusado. */
    async connectAs(token: string, cursor?: string): Promise<TestClientSocket> {
      const result = await this.connect({ token, cursor });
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

    /**
     * Atrasa a conferência de participação da Conversa por `ms`, para o teste ordenar dois
     * `conversation.open` que terminam fora da ordem em que chegaram (acesso interno, o único
     * além do `sync`). `closeAll()` desfaz o atraso.
     */
    delayMembershipCheck(conversationId: string, ms: number): void {
      const service = app.get(ConversationsService);
      const original = service.getForMember.bind(service);
      const spy = vi
        .spyOn(service, 'getForMember')
        .mockImplementation(async (id, personId) => {
          if (id === conversationId) {
            await new Promise((resolve) => setTimeout(resolve, ms));
          }
          return original(id, personId);
        });
      spies.push(spy);
    },

    closeAll(): void {
      for (const spy of spies.splice(0)) {
        spy.mockRestore();
      }
      for (const socket of sockets.splice(0)) {
        socket.close();
      }
    },
  };
}
