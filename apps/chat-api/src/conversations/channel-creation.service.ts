import { Inject, Injectable, Logger } from '@nestjs/common';
import { RealtimePublisher } from '../realtime/realtime.publisher.js';
import {
  toConversationResponse,
  type ConversationResponse,
} from './conversation.response.js';
import {
  ConversationsService,
  type CreateChannelInput,
} from './conversations.service.js';

/**
 * A criação de Canal pelo produto, de ponta a ponta: grava pelo `createChannel` (a transação) e só
 * depois publica `conversation.member_added` para os Membros que o Canal tem, e só se o Canal foi
 * criado agora: o reenvio do mesmo `client_id` não publica. Fica fora do `ConversationsService`
 * porque o módulo de tempo real já depende dele (a abertura da Conversa confere a participação).
 */
@Injectable()
export class ChannelCreationService {
  private readonly logger = new Logger(ChannelCreationService.name);

  constructor(
    @Inject(ConversationsService)
    private readonly conversations: ConversationsService,
    @Inject(RealtimePublisher) private readonly publisher: RealtimePublisher,
  ) {}

  /**
   * Cria o Canal para a Pessoa e devolve a Conversa. A publicação sai fora da resposta e não a
   * derruba: o Canal já está gravado, então uma falha ao ler os Membros ou emitir só vai para o log
   * (a perda do evento é aceita, spec da F03, "Perda aceita").
   */
  async createChannelAndPublish(
    creatorId: string,
    input: CreateChannelInput,
  ): Promise<ConversationResponse> {
    const { conversation, memberCount, created } =
      await this.conversations.createChannel(creatorId, input);
    const response = toConversationResponse(conversation, memberCount);
    if (created) {
      void this.publishCreated(response);
    }
    return response;
  }

  private async publishCreated(
    conversation: ConversationResponse,
  ): Promise<void> {
    try {
      const memberIds = await this.conversations.listMemberIds(conversation.id);
      await this.publisher.memberAdded(conversation, memberIds);
    } catch (error) {
      this.logger.error(
        `Falha ao publicar conversation.member_added do Canal ${conversation.id}.`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}
