import { randomUUIDv7 } from 'node:crypto';
import { TransactionHost } from '@nestjs-cls/transactional';
import type { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConversationsService } from '../conversations/conversations.service.js';
import { PeopleService } from '../people/people.service.js';
import { RealtimePublisher } from '../realtime/realtime.publisher.js';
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

/** A Mensagem gravada e se foi gravada por esta chamada (e não por um envio anterior). */
export interface SentMessage {
  message: MessageResponse;
  created: boolean;
}

/** Histórico e envio de Mensagens; os dois passam pela conferência de acesso. */
@Injectable()
export class MessagesService {
  private readonly logger = new Logger(MessagesService.name);

  constructor(
    @Inject(RealtimePublisher) private readonly publisher: RealtimePublisher,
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
  async record(
    conversationId: string,
    author: { id: string; name: string },
    input: SendMessageInput,
  ): Promise<SentMessage> {
    await this.conversations.getForMember(conversationId, author.id);

    const messages = this.txHost.tx.getRepository(Message);
    // Fora do `save`, o `@BeforeInsert` não roda: o id UUID v7 vem daqui.
    // O `RETURNING` só traz linha quando o insert gravou: no conflito ignorado vem vazio, e é isso
    // que diz, sem corrida, se esta chamada gravou a Mensagem agora.
    const inserted = await messages
      .createQueryBuilder()
      .insert()
      .values({
        id: randomUUIDv7(),
        conversationId,
        authorId: author.id,
        clientId: input.clientId,
        body: input.body,
      })
      .returning('id')
      .orIgnore()
      .execute();
    const created = (inserted.raw as unknown[]).length > 0;

    const message = await this.findStored(author.id, input.clientId);
    if (message.conversationId !== conversationId) {
      throw new ClientIdInOtherConversationError();
    }
    return { message: toMessageResponse(message, author), created };
  }

  /**
   * O envio da Pessoa: grava pelo `record` (cada instrução é confirmada ao terminar, sem transação
   * em volta) e só depois publica `message.created` para os Membros, e só se a Mensagem foi gravada
   * agora: o reenvio do mesmo `client_id` não publica. A publicação não derruba o envio: a
   * Mensagem já está gravada, então uma falha ao ler os Membros ou emitir só vai para o log (a
   * perda do evento é aceita, spec da F03, "Perda aceita").
   */
  async sendMessage(
    conversationId: string,
    author: { id: string; name: string },
    input: SendMessageInput,
  ): Promise<MessageResponse> {
    const { message, created } = await this.record(
      conversationId,
      author,
      input,
    );
    if (created) {
      // Sem `await`: a Mensagem já está gravada, e um Redis lento (prazo de 2 s por operação) não
      // pode prender a resposta do envio. `publishCreated` registra a própria falha.
      void this.publishCreated(message);
    }
    return message;
  }

  private async publishCreated(message: MessageResponse): Promise<void> {
    try {
      const memberIds = await this.conversations.listMemberIds(
        message.conversation_id,
      );
      await this.publisher.messageCreated(memberIds, message);
    } catch (error) {
      this.logger.error(
        `Falha ao publicar message.created da Mensagem ${message.id}.`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  /** A Mensagem que o autor já gravou com esse `client_id`. */
  private findStored(authorId: string, clientId: string): Promise<Message> {
    return this.txHost.tx
      .getRepository(Message)
      .findOneByOrFail({ authorId, clientId });
  }
}
