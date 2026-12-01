import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Inject } from '@nestjs/common';
import type { ConversationOpenAck } from 'chat-events';
import { ConversationNotFoundError } from '../conversations/conversation-not-found.error.js';
import { ConversationsService } from '../conversations/conversations.service.js';
import { SocketAuthMiddleware } from './socket-auth.middleware.js';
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
export class RealtimeGateway implements OnGatewayInit, OnGatewayConnection {
  @WebSocketServer() server: RealtimeServer;

  constructor(
    @Inject(SocketAuthMiddleware)
    private readonly auth: SocketAuthMiddleware,
    @Inject(ConversationsService)
    private readonly conversations: ConversationsService,
  ) {}

  afterInit(server: RealtimeServer): void {
    server.use((socket, next) => {
      void this.auth.handle(socket, next);
    });
  }

  /**
   * O socket entra na sala da Pessoa (todas as abas) e na da Sessão (esta aba), e só então recebe
   * o `sync`: a sala já está ativa quando o cliente é mandado recarregar. Sem Redis, o cursor é
   * nulo e o `reset` é sempre verdadeiro (a tarefa 07 passa o cursor e restringe o `reset`).
   */
  async handleConnection(client: RealtimeSocket): Promise<void> {
    await client.join([
      personRoom(client.data.person.id),
      sessionRoom(client.data.sessionId),
    ]);
    client.emit('sync', { cursor: null, reset: true });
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
    try {
      await this.conversations.getForMember(
        conversationId,
        client.data.person.id,
      );
    } catch (error) {
      if (error instanceof ConversationNotFoundError) {
        return { ok: false, code: 'conversation_not_found' };
      }
      throw error;
    }

    const previousId = client.data.conversationId;
    if (previousId !== undefined && previousId !== conversationId) {
      await client.leave(conversationRoom(previousId));
    }
    await client.join(conversationRoom(conversationId));
    client.data.conversationId = conversationId;
    return { ok: true };
  }

  /** A aba sai da sala da Conversa, se estava nela. */
  @SubscribeMessage('conversation.close')
  async closeConversation(
    @ConnectedSocket() client: RealtimeSocket,
    @MessageBody() payload: unknown,
  ): Promise<void> {
    const conversationId = conversationIdOf(payload);
    if (
      conversationId !== undefined &&
      client.data.conversationId === conversationId
    ) {
      await client.leave(conversationRoom(conversationId));
      client.data.conversationId = undefined;
    }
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
