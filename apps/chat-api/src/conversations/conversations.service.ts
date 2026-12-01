import { TransactionHost, Transactional } from '@nestjs-cls/transactional';
import type { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { Inject, Injectable } from '@nestjs/common';
import { randomUUIDv7 } from 'node:crypto';
import { isUUID } from 'class-validator';
import { PeopleService, type CreatePersonInput } from '../people/people.service.js';
import type { Person } from '../people/person.entity.js';
import { parseChannelName, parseTopic } from './channel-name.js';
import { ChannelNotFoundError } from './channel-not-found.error.js';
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

/** Um Canal público na listagem do comando de canais. */
export interface ListedChannel {
  name: string;
  topic: string | null;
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

  /** Os ids de todos os Membros da Conversa, numa consulta só. */
  async listMemberIds(conversationId: string): Promise<string[]> {
    const members = await this.txHost.tx
      .getRepository(ConversationMember)
      .find({ select: { personId: true }, where: { conversationId } });
    return members.map((member) => member.personId);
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
    await this.insertMembers(
      personIds.map((personId) => ({ conversationId: conversation.id, personId })),
    );
    return { conversation, memberCount: personIds.length };
  }

  /**
   * Cria a conta e inclui a Pessoa em todos os Canais públicos, numa transação que começa tomando a
   * mesma trava de participação do `createPublicChannel`: uma conta e um Canal criados ao mesmo
   * tempo não deixam a Pessoa fora do Canal. Falhar na participação desfaz a criação da Pessoa.
   */
  @Transactional()
  async createPersonInPublicChannels(input: CreatePersonInput): Promise<Person> {
    await takePublicMembershipLock(this.txHost.tx);
    const person = await this.people.create(input);
    await this.joinPublicChannels(person.id);
    return person;
  }

  /** Grava a participação da Pessoa em todos os Canais públicos; tolera a que já existe. */
  async joinPublicChannels(personId: string): Promise<void> {
    const channels = await this.txHost.tx.getRepository(Conversation).find({
      select: { id: true },
      where: { kind: 'public_channel' },
    });
    await this.insertMembers(
      channels.map((channel) => ({ conversationId: channel.id, personId })),
    );
  }

  /**
   * Troca o Tópico do Canal público de nome `rawName`, pela mesma regra do `create`; o Tópico vazio
   * apaga o Tópico. Nome que não existe é recusado.
   */
  @Transactional()
  async setPublicChannelTopic(
    rawName: string,
    rawTopic: string,
  ): Promise<Conversation> {
    const name = rawName.normalize('NFC');
    const topic = parseTopic(rawTopic);
    if (!topic.valid) {
      throw new InvalidChannelError(topic.reason);
    }
    const conversations = this.txHost.tx.getRepository(Conversation);
    const conversation = await conversations.findOneBy({
      kind: 'public_channel',
      name,
    });
    if (!conversation) {
      throw new ChannelNotFoundError(name);
    }
    conversation.topic = topic.value;
    return conversations.save(conversation);
  }

  /** Os Canais públicos em ordem alfabética, com o Tópico e o número de Membros. */
  async listPublicChannels(): Promise<ListedChannel[]> {
    const rows = await this.txHost.tx
      .getRepository(Conversation)
      .createQueryBuilder('conversation')
      .leftJoin(
        ConversationMember,
        'member',
        'member.conversation_id = conversation.id',
      )
      .select('conversation.name', 'name')
      .addSelect('conversation.topic', 'topic')
      .addSelect('count(member.id)', 'member_count')
      .where("conversation.kind = 'public_channel'")
      .groupBy('conversation.id')
      .orderBy('conversation.name', 'ASC')
      .getRawMany<{ name: string; topic: string | null; member_count: string }>();
    return rows.map((row) => ({
      name: row.name,
      topic: row.topic,
      memberCount: Number(row.member_count),
    }));
  }

  /** Insere as participações em lotes, tolerando as que já existem. */
  private async insertMembers(
    members: { conversationId: string; personId: string }[],
  ): Promise<void> {
    const repository = this.txHost.tx.getRepository(ConversationMember);
    for (let start = 0; start < members.length; start += MEMBERS_PER_INSERT) {
      await repository
        .createQueryBuilder()
        .insert()
        .values(
          members
            .slice(start, start + MEMBERS_PER_INSERT)
            .map((member) => ({ id: randomUUIDv7(), ...member })),
        )
        .orIgnore()
        .execute();
    }
  }
}
