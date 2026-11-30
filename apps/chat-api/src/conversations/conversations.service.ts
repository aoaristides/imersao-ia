import { TransactionHost, Transactional } from '@nestjs-cls/transactional';
import type { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { Inject, Injectable } from '@nestjs/common';
import { randomUUIDv7 } from 'node:crypto';
import { isUUID } from 'class-validator';
import { PeopleService } from '../people/people.service.js';
import { parseChannelName, parseTopic } from './channel-name.js';
import { ConversationMember } from './conversation-member.entity.js';
import { ConversationNotFoundError } from './conversation-not-found.error.js';
import { Conversation } from './conversation.entity.js';
import { InvalidChannelError } from './invalid-channel.error.js';
import { takePublicMembershipLock } from './public-membership-lock.js';

const MEMBERS_PER_INSERT = 1000;

/** Um Canal criado e quantas Pessoas entraram nele. */
export interface CreatedChannel {
  conversation: Conversation;
  memberCount: number;
}

/** Conversas e participação (spec da F02, "Conversas e participação"). */
@Injectable()
export class ConversationsService {
  constructor(
    @Inject(TransactionHost)
    private readonly txHost: TransactionHost<TransactionalAdapterTypeOrm>,
    @Inject(PeopleService) private readonly people: PeopleService,
  ) {}

  /** As Conversas de que a Pessoa é Membro, em ordem alfabética do nome. */
  listForMember(personId: string): Promise<Conversation[]> {
    return this.txHost.tx
      .getRepository(Conversation)
      .createQueryBuilder('conversation')
      .innerJoin(
        ConversationMember,
        'member',
        'member.conversation_id = conversation.id AND member.person_id = :personId',
        { personId },
      )
      .orderBy('conversation.name', 'ASC')
      .getMany();
  }

  /**
   * "Conversa da qual a Pessoa é Membro": a Conversa, ou `conversation_not_found` para id
   * malformado, inexistente ou sem participação. Toda rota e todo service que recebe um id de
   * Conversa passa por aqui.
   */
  async getForMember(
    conversationId: string,
    personId: string,
  ): Promise<Conversation> {
    if (!isUUID(conversationId)) {
      throw new ConversationNotFoundError();
    }
    const conversation = await this.txHost.tx
      .getRepository(Conversation)
      .createQueryBuilder('conversation')
      .innerJoin(
        ConversationMember,
        'member',
        'member.conversation_id = conversation.id AND member.person_id = :personId',
        { personId },
      )
      .where('conversation.id = :conversationId', { conversationId })
      .getOne();
    if (!conversation) {
      throw new ConversationNotFoundError();
    }
    return conversation;
  }

  /**
   * Cria o Canal público com a participação de todas as Pessoas, numa transação que começa
   * tomando a trava de participação. Recusa nome inválido, Tópico inválido e nome repetido.
   */
  @Transactional()
  async createPublicChannel(
    rawName: string,
    rawTopic = '',
  ): Promise<CreatedChannel> {
    const name = parseChannelName(rawName);
    if (!name.valid) {
      throw new InvalidChannelError(name.reason);
    }
    const topic = parseTopic(rawTopic);
    if (!topic.valid) {
      throw new InvalidChannelError(topic.reason);
    }

    await takePublicMembershipLock(this.txHost.tx);
    const conversations = this.txHost.tx.getRepository(Conversation);
    if (await conversations.existsBy({ name: name.value })) {
      throw new InvalidChannelError(`Já existe um Canal com o nome ${name.value}.`);
    }
    const conversation = await conversations.save(
      conversations.create({
        kind: 'public_channel',
        name: name.value,
        topic: topic.value,
      }),
    );

    const personIds = await this.people.listIds();
    const members = this.txHost.tx.getRepository(ConversationMember);
    for (let start = 0; start < personIds.length; start += MEMBERS_PER_INSERT) {
      await members
        .createQueryBuilder()
        .insert()
        .values(
          personIds.slice(start, start + MEMBERS_PER_INSERT).map((personId) => ({
            id: randomUUIDv7(),
            conversationId: conversation.id,
            personId,
          })),
        )
        .orIgnore()
        .execute();
    }
    return { conversation, memberCount: personIds.length };
  }
}
