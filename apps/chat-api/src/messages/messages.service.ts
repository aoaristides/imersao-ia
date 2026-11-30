import { TransactionHost } from '@nestjs-cls/transactional';
import type { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { Inject, Injectable } from '@nestjs/common';
import { ConversationsService } from '../conversations/conversations.service.js';
import { PeopleService } from '../people/people.service.js';
import { Message } from './message.entity.js';
import { toMessageResponse, type MessageResponse } from './message.response.js';

/** Tamanho da página do histórico (LLD, "Valores e configuração"). */
export const DEFAULT_PAGE_SIZE = 50;

export interface MessagePage {
  messages: MessageResponse[];
  hasMore: boolean;
}

export interface SendMessageInput {
  clientId: string;
  body: string;
}

/** Histórico e envio de Mensagens; os dois passam pela conferência de acesso. */
@Injectable()
export class MessagesService {
  constructor(
    @Inject(TransactionHost)
    private readonly txHost: TransactionHost<TransactionalAdapterTypeOrm>,
    @Inject(ConversationsService)
    private readonly conversations: ConversationsService,
    @Inject(PeopleService) private readonly people: PeopleService,
  ) {}

  /** A página mais recente do histórico, em ordem cronológica. */
  async listLatest(
    conversationId: string,
    personId: string,
  ): Promise<MessagePage> {
    await this.conversations.getForMember(conversationId, personId);

    const newestFirst = await this.txHost.tx.getRepository(Message).find({
      where: { conversationId },
      order: { id: 'DESC' },
      take: DEFAULT_PAGE_SIZE + 1,
    });
    const hasMore = newestFirst.length > DEFAULT_PAGE_SIZE;
    const page = newestFirst.slice(0, DEFAULT_PAGE_SIZE).reverse();

    const authors = await this.people.findByIds([
      ...new Set(page.map((message) => message.authorId)),
    ]);
    const authorById = new Map(authors.map((author) => [author.id, author]));
    return {
      messages: page.map((message) =>
        toMessageResponse(message, authorById.get(message.authorId)!),
      ),
      hasMore,
    };
  }

  /** Grava a Mensagem da Pessoa na Conversa. */
  async send(
    conversationId: string,
    author: { id: string; name: string },
    input: SendMessageInput,
  ): Promise<MessageResponse> {
    await this.conversations.getForMember(conversationId, author.id);

    const messages = this.txHost.tx.getRepository(Message);
    const message = await messages.save(
      messages.create({
        conversationId,
        authorId: author.id,
        clientId: input.clientId,
        body: input.body,
      }),
    );
    return toMessageResponse(message, author);
  }
}
