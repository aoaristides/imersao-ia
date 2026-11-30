import { randomUUIDv7 } from 'node:crypto';
import { TransactionHost } from '@nestjs-cls/transactional';
import type { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { Inject, Injectable } from '@nestjs/common';
import { ConversationsService } from '../conversations/conversations.service.js';
import { PeopleService } from '../people/people.service.js';
import { LessThan } from 'typeorm';
import { ClientIdInOtherConversationError } from './client-id-in-other-conversation.error.js';
import { Message } from './message.entity.js';
import { DEFAULT_PAGE_SIZE } from './page-size.js';
import { toMessageResponse, type MessageResponse } from './message.response.js';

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

  /**
   * Uma página do histórico, em ordem cronológica: as Mensagens anteriores a `before` (o id da
   * mais antiga já recebida) ou, sem ele, as mais recentes. `hasMore` diz se há Mensagens ainda
   * mais antigas.
   */
  async listPage(
    conversationId: string,
    personId: string,
    options: { before?: string; limit?: number } = {},
  ): Promise<MessagePage> {
    await this.conversations.getForMember(conversationId, personId);
    const limit = options.limit ?? DEFAULT_PAGE_SIZE;

    const newestFirst = await this.txHost.tx.getRepository(Message).find({
      where: {
        conversationId,
        ...(options.before ? { id: LessThan(options.before) } : {}),
      },
      order: { id: 'DESC' },
      take: limit + 1,
    });
    const hasMore = newestFirst.length > limit;
    const page = newestFirst.slice(0, limit).reverse();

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

  /**
   * Grava a Mensagem da Pessoa na Conversa. O mesmo `client_id` do mesmo autor devolve a Mensagem
   * já gravada, sem gravar outra (o texto do reenvio é ignorado): a inserção ignora o conflito na
   * unicidade (`author_id`, `client_id`), e dois envios simultâneos gravam uma linha só. O mesmo
   * `client_id` em outra Conversa é recusado, sem gravar (LLD, "Concorrência e idempotência").
   */
  async send(
    conversationId: string,
    author: { id: string; name: string },
    input: SendMessageInput,
  ): Promise<MessageResponse> {
    await this.conversations.getForMember(conversationId, author.id);

    const messages = this.txHost.tx.getRepository(Message);
    // Fora do `save`, o `@BeforeInsert` não roda: o id UUID v7 vem daqui.
    await messages
      .createQueryBuilder()
      .insert()
      .values({
        id: randomUUIDv7(),
        conversationId,
        authorId: author.id,
        clientId: input.clientId,
        body: input.body,
      })
      .orIgnore()
      .execute();

    const message = await this.findStored(author.id, input.clientId);
    if (message.conversationId !== conversationId) {
      throw new ClientIdInOtherConversationError();
    }
    return toMessageResponse(message, author);
  }

  /** A Mensagem que o autor já gravou com esse `client_id`. */
  private findStored(authorId: string, clientId: string): Promise<Message> {
    return this.txHost.tx
      .getRepository(Message)
      .findOneByOrFail({ authorId, clientId });
  }
}
