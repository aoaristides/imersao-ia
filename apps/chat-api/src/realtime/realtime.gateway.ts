import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Inject, Logger, type OnModuleDestroy } from '@nestjs/common';
import type { ConversationOpenAck } from 'chat-events';
import { ConversationNotFoundError } from '../conversations/conversation-not-found.error.js';
import { ConversationsService } from '../conversations/conversations.service.js';
import { SessionsService } from '../sessions/sessions.service.js';
import { UnauthenticatedError } from '../sessions/unauthenticated.error.js';
import { EventsStore, parseCursor } from './events.store.js';
import { SESSION_RECHECK_INTERVAL_MS } from './realtime-values.js';
import { SocketAuthMiddleware } from './socket-auth.middleware.js';
import { emitStoredEvent } from './stored-event.js';
import {
  conversationRoom,
  personRoom,
  sessionRoom,
  type RealtimeServer,
  type RealtimeSocket,
} from './realtime.types.js';

/** O `conversation_id` da carga de um evento da aba, ou `undefined` se a carga não o traz em texto. */
function conversationIdOf(payload: unknown): string | undefined {
  if (typeof payload !== 'object' || payload === null) {
    return undefined;
  }
  const id = (payload as { conversation_id?: unknown }).conversation_id;
  return typeof id === 'string' ? id : undefined;
}

/**
 * Gateway do Socket.IO, no mesmo servidor da API. As opções do servidor (transporte, origem) vêm
 * do `ChatIoAdapter`. Além da conexão, cuida da abertura da Conversa e do repasse do "digitando",
 * que passa só entre as abas da sala da Conversa, sem banco e sem Redis.
 */
@WebSocketGateway()
export class RealtimeGateway
  implements OnGatewayInit, OnGatewayConnection, OnModuleDestroy
{
  @WebSocketServer() server: RealtimeServer;

  private readonly logger = new Logger(RealtimeGateway.name);
  private recheckTimer: ReturnType<typeof setInterval> | undefined;
  private isRechecking = false;
  private stopListeningToEndedSessions: (() => void) | undefined;

  constructor(
    @Inject(SocketAuthMiddleware)
    private readonly auth: SocketAuthMiddleware,
    @Inject(ConversationsService)
    private readonly conversations: ConversationsService,
    @Inject(SessionsService)
    private readonly sessions: SessionsService,
    @Inject(EventsStore) private readonly events: EventsStore,
  ) {}

  afterInit(server: RealtimeServer): void {
    server.use((socket, next) => {
      void this.auth.handle(socket, next);
    });
    // O sair avisa na hora; a revogação e o vencimento, que acontecem fora deste processo, só
    // aparecem na reconferência periódica.
    this.stopListeningToEndedSessions = this.sessions.onSessionEnded(
      (sessionId) => this.endSession(sessionId),
    );
    this.recheckTimer = setInterval(() => {
      void this.recheckSessions();
    }, SESSION_RECHECK_INTERVAL_MS);
    // O timer não segura o processo aberto no encerramento.
    this.recheckTimer.unref();
  }

  onModuleDestroy(): void {
    clearInterval(this.recheckTimer);
    this.stopListeningToEndedSessions?.();
  }

  /** A Sessão acabou (sair): avisa e desconecta os sockets da sala dela, e só os dela. */
  private endSession(sessionId: string): void {
    const room = sessionRoom(sessionId);
    this.server.to(room).emit('session.ended');
    this.server.in(room).disconnectSockets(true);
  }

  /**
   * Reconfere a Sessão dos sockets conectados, uma vez por Sessão, pelo mesmo `authenticate` do
   * REST (que também a renova, no máximo uma vez por intervalo de renovação). Com a Sessão
   * vencida ou revogada, emite `session.ended` e desconecta os sockets dela. Uma falha da
   * infraestrutura (o banco fora) não derruba ninguém: os sockets ficam e a próxima volta tenta
   * de novo. Chamado pelo timer; os testes o chamam direto.
   */
  async recheckSessions(): Promise<void> {
    if (this.isRechecking) {
      return;
    }
    this.isRechecking = true;
    try {
      const tokens = new Map<string, string>();
      for (const socket of this.server.sockets.sockets.values()) {
        tokens.set(socket.data.sessionId, socket.data.token);
      }
      for (const [sessionId, token] of tokens) {
        try {
          await this.sessions.authenticate(token);
        } catch (error) {
          if (error instanceof UnauthenticatedError) {
            this.endSession(sessionId);
          } else {
            this.logger.error('Falha ao reconferir a Sessão.', error);
          }
        }
      }
      await this.recheckMemberships();
    } finally {
      this.isRechecking = false;
    }
  }

  /**
   * Reconfere a participação de cada socket que está na sala de uma Conversa. Quem deixou de ser
   * Membro (removido pelo comando de canais, que não publica evento) sai da sala, e os outros dela
   * recebem o `typing.stop`: a Pessoa removida deixa de receber e de repassar o "digitando" em até
   * um intervalo de reconferência. A consulta fica aqui, e não no repasse do "digitando", que não
   * vai ao banco a cada aviso. Uma falha da infraestrutura deixa o socket onde está até a próxima volta.
   */
  private async recheckMemberships(): Promise<void> {
    for (const socket of this.server.sockets.sockets.values()) {
      const conversationId = socket.data.conversationId;
      if (conversationId === undefined || !socket.connected) {
        continue;
      }
      try {
        await this.conversations.getForMember(
          conversationId,
          socket.data.person.id,
        );
      } catch (error) {
        if (!(error instanceof ConversationNotFoundError)) {
          this.logger.error('Falha ao reconferir a participação.', error);
          continue;
        }
        if (socket.data.conversationId === conversationId) {
          socket.data.conversationId = undefined;
          if (socket.data.requestedConversationId === conversationId) {
            socket.data.requestedConversationId = undefined;
          }
          await this.leaveRoom(socket, conversationId);
        }
      }
    }
  }

  /**
   * O socket entra na sala da Pessoa (todas as abas) e na da Sessão (esta aba), e só então recebe
   * os eventos reenviados e o `sync`: a sala já está ativa quando o cliente é mandado recarregar, e
   * a ordem é sempre salas, reenvio, `sync` (spec da F03, "Eventos por Pessoa e reconexão").
   */
  async handleConnection(client: RealtimeSocket): Promise<void> {
    await client.join([
      personRoom(client.data.person.id),
      sessionRoom(client.data.sessionId),
    ]);
    // Um sair entre a autenticação do handshake e o `join` acima não alcançou este socket. Só
    // agora a sala garante que o aviso chega, então a Sessão é conferida de novo.
    if (!(await this.sessions.isActive(client.data.sessionId))) {
      client.emit('session.ended');
      client.disconnect(true);
      return;
    }
    await this.recover(client);
  }

  /**
   * Reenvia os eventos depois do cursor que a aba mandou no `auth`, em ordem, e emite o `sync`.
   * `reset` é verdadeiro sem cursor (primeira conexão da aba), com o cursor perdido ou com um
   * cursor anterior a um evento que a Pessoa perdeu por falha do Redis (de qualquer aba). Com o Redis fora, o `sync` leva cursor nulo e
   * `reset` verdadeiro.
   */
  private async recover(client: RealtimeSocket): Promise<void> {
    const personId = client.data.person.id;
    const cursor = parseCursor(
      (client.handshake.auth as { cursor?: unknown } | undefined)?.cursor,
    );
    try {
      if (cursor === undefined) {
        const current = await this.events.currentCursor(personId);
        client.emit('sync', { cursor: current, reset: true });
        return;
      }
      const read = await this.events.readSince(personId, cursor);
      const reset = read.lost;
      if (!reset) {
        for (const { eventId, event } of read.events) {
          emitStoredEvent(client, event, eventId);
        }
      }
      client.emit('sync', { cursor: read.cursor, reset });
    } catch (error) {
      this.logger.error(
        'Falha ao ler os eventos da Pessoa no Redis; a aba vai recarregar.',
        error instanceof Error ? error.stack : String(error),
      );
      client.emit('sync', { cursor: null, reset: true });
    }
  }

  /**
   * A aba abre a Conversa: confere a participação ("Conversa da qual a Pessoa é Membro") e põe o
   * socket na sala dela, saindo da que tinha aberto antes. Quem não é Membro, ou manda um id
   * malformado, recebe `conversation_not_found` e fica onde estava.
   */
  @SubscribeMessage('conversation.open')
  async openConversation(
    @ConnectedSocket() client: RealtimeSocket,
    @MessageBody() payload: unknown,
  ): Promise<ConversationOpenAck> {
    const conversationId = conversationIdOf(payload);
    if (conversationId === undefined) {
      return { ok: false, code: 'conversation_not_found' };
    }
    client.data.requestedConversationId = conversationId;
    try {
      await this.conversations.getForMember(
        conversationId,
        client.data.person.id,
      );
    } catch (error) {
      if (client.data.requestedConversationId === conversationId) {
        client.data.requestedConversationId = client.data.conversationId;
      }
      if (error instanceof ConversationNotFoundError) {
        return { ok: false, code: 'conversation_not_found' };
      }
      throw error;
    }

    // Um pedido mais novo (ou um `close`) chegou durante a conferência: este não entra na sala.
    if (client.data.requestedConversationId !== conversationId) {
      return { ok: true };
    }
    const previousId = client.data.conversationId;
    client.data.conversationId = conversationId;
    if (previousId !== undefined && previousId !== conversationId) {
      await this.leaveRoom(client, previousId);
    }
    await client.join(conversationRoom(conversationId));
    return { ok: true };
  }

  /** A aba sai da sala da Conversa, se estava nela, ou cancela a abertura ainda em conferência. */
  @SubscribeMessage('conversation.close')
  async closeConversation(
    @ConnectedSocket() client: RealtimeSocket,
    @MessageBody() payload: unknown,
  ): Promise<void> {
    const conversationId = conversationIdOf(payload);
    if (conversationId === undefined) {
      return;
    }
    if (client.data.requestedConversationId === conversationId) {
      client.data.requestedConversationId = undefined;
    }
    if (client.data.conversationId === conversationId) {
      client.data.conversationId = undefined;
      await this.leaveRoom(client, conversationId);
    }
  }

  /**
   * A aba sai da sala da Conversa (`conversation.close` ou abrir outra) e isso conta como aviso de
   * que parou: a API o repassa aos outros da sala, menos às abas da própria Pessoa.
   */
  private async leaveRoom(
    client: RealtimeSocket,
    conversationId: string,
  ): Promise<void> {
    await client.leave(conversationRoom(conversationId));
    const { id, name } = client.data.person;
    this.server
      .to(conversationRoom(conversationId))
      .except(personRoom(id))
      .emit('typing.stop', {
        conversation_id: conversationId,
        person: { id, name },
      });
  }

  @SubscribeMessage('typing.start')
  relayTypingStart(
    @ConnectedSocket() client: RealtimeSocket,
    @MessageBody() payload: unknown,
  ): void {
    this.relayTyping(client, 'typing.start', payload);
  }

  @SubscribeMessage('typing.stop')
  relayTypingStop(
    @ConnectedSocket() client: RealtimeSocket,
    @MessageBody() payload: unknown,
  ): void {
    this.relayTyping(client, 'typing.stop', payload);
  }

  /**
   * Repassa o aviso à sala da Conversa, menos as abas da própria Pessoa. Só vale de um socket que
   * está na sala (a participação foi conferida no `conversation.open`); os de fora são descartados,
   * sem consultar o banco a cada aviso.
   */
  private relayTyping(
    client: RealtimeSocket,
    event: 'typing.start' | 'typing.stop',
    payload: unknown,
  ): void {
    const conversationId = conversationIdOf(payload);
    if (
      conversationId === undefined ||
      !client.rooms.has(conversationRoom(conversationId))
    ) {
      return;
    }
    const { id, name } = client.data.person;
    this.server
      .to(conversationRoom(conversationId))
      .except(personRoom(id))
      .emit(event, { conversation_id: conversationId, person: { id, name } });
  }
}
