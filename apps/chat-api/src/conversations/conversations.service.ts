import { TransactionHost, Transactional } from '@nestjs-cls/transactional';
import type { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { Inject, Injectable } from '@nestjs/common';
import { randomUUIDv7 } from 'node:crypto';
import { isUUID } from 'class-validator';
import { normalizeEmail } from '../common/normalize-email.js';
import {
  PeopleService,
  type CreatePersonInput,
} from '../people/people.service.js';
import type { Person } from '../people/person.entity.js';
import { parseChannelName, parseTopic } from './channel-name.js';
import { ChannelNameTakenError } from './channel-name-taken.error.js';
import { ChannelNotFoundError } from './channel-not-found.error.js';
import { ChannelNotPrivateError } from './channel-not-private.error.js';
import { ConversationMember } from './conversation-member.entity.js';
import { LastMemberError } from './last-member.error.js';
import { NotAMemberError } from './not-a-member.error.js';
import { PersonNotFoundError } from './person-not-found.error.js';
import { ConversationNotFoundError } from './conversation-not-found.error.js';
import { Conversation } from './conversation.entity.js';
import { InvalidChannelError } from './invalid-channel.error.js';
import { MembersNotEditableError } from './members-not-editable.error.js';
import { UnknownPeopleError } from './unknown-people.error.js';
import { compareConversationNames } from './name-order.js';
import { takePublicMembershipLock } from './public-membership-lock.js';

const MEMBERS_PER_INSERT = 1000;

/** A Conversa e a quantidade de Membros dela. */
export interface ConversationWithCount {
  conversation: Conversation;
  memberCount: number;
}

/** Os tipos de Canal que a Pessoa cria pelo produto. */
export type ChannelKind = 'public_channel' | 'private_channel';

/** De onde vem o Canal: o privado sempre tem quem o criou; o público, só quando vem do produto. */
type NewChannelOrigin =
  | { kind: 'public_channel'; createdBy?: string; clientId?: string }
  | { kind: 'private_channel'; createdBy: string; clientId?: string };

/** O que a Pessoa informa para criar um Canal pelo produto. */
export interface CreateChannelInput {
  kind: ChannelKind;
  name: string;
  topic?: string;
  clientId: string;
}

/** Um Canal criado e quantas Pessoas entraram nele. */
export interface CreatedChannel {
  conversation: Conversation;
  memberCount: number;
}

/** O resultado de adicionar Pessoas ao Canal: quem entrou agora e quantos Membros o Canal tem. */
export interface AddedMembers {
  conversation: Conversation;
  addedPersonIds: string[];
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

  /**
   * As Conversas de que a Pessoa é Membro, com a quantidade de Membros, em ordem alfabética do
   * nome pelo `Intl.Collator('pt-BR')` (e não pela collation do banco).
   */
  async listForMember(personId: string): Promise<ConversationWithCount[]> {
    const conversations = await this.txHost.tx
      .getRepository(Conversation)
      .createQueryBuilder('conversation')
      .innerJoin(
        ConversationMember,
        'member',
        'member.conversation_id = conversation.id AND member.person_id = :personId',
        { personId },
      )
      .getMany();
    const counts = await this.countMembers(
      conversations.map((conversation) => conversation.id),
    );
    return conversations
      .sort((a, b) => compareConversationNames(a.name, b.name))
      .map((conversation) => ({
        conversation,
        memberCount: counts.get(conversation.id) ?? 0,
      }));
  }

  /** A Conversa de que a Pessoa é Membro (`getForMember`), com a quantidade de Membros. */
  async getDetailsForMember(
    conversationId: string,
    personId: string,
  ): Promise<ConversationWithCount> {
    const conversation = await this.getForMember(conversationId, personId);
    const counts = await this.countMembers([conversation.id]);
    return { conversation, memberCount: counts.get(conversation.id) ?? 0 };
  }

  /**
   * Os Membros da Conversa de que a Pessoa é Membro (`getForMember`), com `id` e `name`, em ordem
   * alfabética do nome pelo `Intl.Collator('pt-BR')`, a mesma das outras listas por nome.
   */
  async listMembers(
    conversationId: string,
    personId: string,
  ): Promise<Pick<Person, 'id' | 'name'>[]> {
    const conversation = await this.getForMember(conversationId, personId);
    const memberIds = await this.listMemberIds(conversation.id);
    const people = await this.people.findByIds(memberIds);
    return people
      .map((member) => ({ id: member.id, name: member.name }))
      .sort((a, b) => compareConversationNames(a.name, b.name));
  }

  /** A quantidade de Membros de cada Conversa, numa consulta agrupada pelos ids. */
  async countMembers(conversationIds: string[]): Promise<Map<string, number>> {
    if (conversationIds.length === 0) {
      return new Map();
    }
    const rows = await this.txHost.tx
      .getRepository(ConversationMember)
      .createQueryBuilder('member')
      .select('member.conversation_id', 'conversation_id')
      .addSelect('count(*)', 'member_count')
      .where('member.conversation_id IN (:...conversationIds)', {
        conversationIds,
      })
      .groupBy('member.conversation_id')
      .getRawMany<{ conversation_id: string; member_count: string }>();
    return new Map(
      rows.map((row) => [row.conversation_id, Number(row.member_count)]),
    );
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
    await takePublicMembershipLock(this.txHost.tx);
    return this.insertChannel(rawName, rawTopic, { kind: 'public_channel' });
  }

  /**
   * Cria o Canal, público ou privado, pelo produto, para a Pessoa, na ordem da spec da F04
   * ("Conversas"), sob a trava de participação: 1) o `client_id` já usado por ela devolve o Canal
   * já criado, sem gravar nada e ignorando tipo, nome e Tópico; 2) nome e Tópico pela regra da F02;
   * 3) nome repetido entre todos os Canais, públicos e privados, é `channel_name_taken`; 4) grava
   * o Canal e a participação: de todas as Pessoas no público, só de quem o criou no privado.
   * `created` diz se o Canal foi criado agora.
   */
  @Transactional()
  async createChannel(
    creatorId: string,
    input: CreateChannelInput,
  ): Promise<CreatedChannel & { created: boolean }> {
    await takePublicMembershipLock(this.txHost.tx);
    const existing = await this.txHost.tx
      .getRepository(Conversation)
      .findOneBy({ createdBy: creatorId, clientId: input.clientId });
    if (existing) {
      const counts = await this.countMembers([existing.id]);
      return {
        conversation: existing,
        memberCount: counts.get(existing.id) ?? 0,
        created: false,
      };
    }
    const channel = await this.insertChannel(input.name, input.topic ?? '', {
      kind: input.kind,
      createdBy: creatorId,
      clientId: input.clientId,
    });
    return { ...channel, created: true };
  }

  /**
   * O núcleo da criação do Canal; quem chama já tomou a trava de participação. O Canal público
   * inclui todas as Pessoas; o privado, só quem o criou, e por isso exige `createdBy`.
   */
  private async insertChannel(
    rawName: string,
    rawTopic: string,
    origin: NewChannelOrigin,
  ): Promise<CreatedChannel> {
    const name = parseChannelName(rawName);
    if (!name.valid) {
      throw new InvalidChannelError(name.reason);
    }
    const topic = parseTopic(rawTopic);
    if (!topic.valid) {
      throw new InvalidChannelError(topic.reason);
    }

    const conversations = this.txHost.tx.getRepository(Conversation);
    if (await conversations.existsBy({ name: name.value })) {
      throw new ChannelNameTakenError(name.value);
    }
    const conversation = await conversations.save(
      conversations.create({
        kind: origin.kind,
        name: name.value,
        topic: topic.value,
        createdBy: origin.createdBy ?? null,
        clientId: origin.clientId ?? null,
      }),
    );

    const personIds =
      origin.kind === 'private_channel'
        ? [origin.createdBy]
        : await this.people.listIds();
    await this.insertMembers(
      personIds.map((personId) => ({
        conversationId: conversation.id,
        personId,
      })),
    );
    return { conversation, memberCount: personIds.length };
  }

  /**
   * Cria a conta e inclui a Pessoa em todos os Canais públicos, numa transação que começa tomando a
   * mesma trava de participação do `createPublicChannel`: uma conta e um Canal criados ao mesmo
   * tempo não deixam a Pessoa fora do Canal. Falhar na participação desfaz a criação da Pessoa.
   */
  @Transactional()
  async createPersonInPublicChannels(
    input: CreatePersonInput,
  ): Promise<Person> {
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
      .getRawMany<{
        name: string;
        topic: string | null;
        member_count: string;
      }>();
    return rows.map((row) => ({
      name: row.name,
      topic: row.topic,
      memberCount: Number(row.member_count),
    }));
  }

  /**
   * Adiciona Pessoas ao Canal privado de que `actorId` é Membro (spec da F04, "Conversas"): confere
   * a participação (`conversation_not_found`), depois o tipo (`members_not_editable`) e por fim
   * que todo id é de uma Pessoa (`validation_failed`, sem gravar nada). A gravação tolera quem já
   * é Membro, e só as Pessoas adicionadas agora voltam em `addedPersonIds`.
   */
  @Transactional()
  async addMembers(
    actorId: string,
    conversationId: string,
    personIds: string[],
  ): Promise<AddedMembers> {
    const conversation = await this.getForMember(conversationId, actorId);
    if (conversation.kind !== 'private_channel') {
      throw new MembersNotEditableError();
    }
    const ids = [...new Set(personIds.map((id) => id.toLowerCase()))];
    const found = await this.people.findByIds(ids);
    if (found.length !== ids.length) {
      throw new UnknownPeopleError();
    }
    const addedPersonIds = await this.insertMembers(
      ids.map((personId) => ({ conversationId, personId })),
    );
    const counts = await this.countMembers([conversationId]);
    return {
      conversation,
      addedPersonIds,
      memberCount: counts.get(conversationId) ?? 0,
    };
  }

  /**
   * Remove a Pessoa do Canal privado de nome `rawName` (comando de canais; spec da F04): apaga a
   * participação e não publica evento. Recusa Canal inexistente, Canal público, e-mail sem conta,
   * Pessoa que não é Membro e o último Membro, sem mudar nada. A linha do Canal fica travada na
   * transação, para duas remoções ao mesmo tempo não esvaziarem o Canal.
   */
  @Transactional()
  async removeMember(
    rawName: string,
    email: string,
  ): Promise<{ conversation: Conversation; person: Person }> {
    const name = rawName.normalize('NFC');
    const conversation = await this.txHost.tx
      .getRepository(Conversation)
      .findOne({ where: { name }, lock: { mode: 'for_no_key_update' } });
    if (!conversation) {
      throw new ChannelNotFoundError(name);
    }
    if (conversation.kind !== 'private_channel') {
      throw new ChannelNotPrivateError(name);
    }
    const person = await this.people.findByEmail(email);
    if (!person) {
      throw new PersonNotFoundError(normalizeEmail(email));
    }

    const members = this.txHost.tx.getRepository(ConversationMember);
    const membership = await members.findOneBy({
      conversationId: conversation.id,
      personId: person.id,
    });
    if (!membership) {
      throw new NotAMemberError(person.email, name);
    }
    if ((await members.countBy({ conversationId: conversation.id })) === 1) {
      throw new LastMemberError(name);
    }
    await members.delete({ id: membership.id });
    return { conversation, person };
  }

  /**
   * Insere as participações em lotes, tolerando as que já existem, e devolve só as Pessoas cuja
   * participação foi gravada agora.
   */
  private async insertMembers(
    members: { conversationId: string; personId: string }[],
  ): Promise<string[]> {
    const repository = this.txHost.tx.getRepository(ConversationMember);
    const inserted: string[] = [];
    for (let start = 0; start < members.length; start += MEMBERS_PER_INSERT) {
      const result = await repository
        .createQueryBuilder()
        .insert()
        .values(
          members
            .slice(start, start + MEMBERS_PER_INSERT)
            .map((member) => ({ id: randomUUIDv7(), ...member })),
        )
        .orIgnore()
        .returning('person_id')
        .execute();
      for (const row of result.raw as { person_id: string }[]) {
        inserted.push(row.person_id);
      }
    }
    return inserted;
  }
}
