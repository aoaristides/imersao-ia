import { Test, type TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { ClsService } from 'nestjs-cls';
import { DataSource } from 'typeorm';
import { uniqueChannelName } from '../../test/support/unique-channel-name.js';
import { uniqueEmail } from '../../test/support/unique-email.js';
import type { CommandOutput } from '../accounts/accounts.command.js';
import { ConversationNotFoundError } from '../conversations/conversation-not-found.error.js';
import { ConversationsService } from '../conversations/conversations.service.js';
import { PeopleService } from '../people/people.service.js';
import { ChannelsCommand } from './channels.command.js';
import { ChannelsModule } from './channels.module.js';

describe('ChannelsCommand', () => {
  let moduleRef: TestingModule;
  let command: ChannelsCommand;
  let cls: ClsService;
  let dataSource: DataSource;
  let messages: string[];

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [ChannelsModule],
    }).compile();
    await moduleRef.init();
    cls = moduleRef.get(ClsService);
    dataSource = moduleRef.get(DataSource);
  });

  beforeEach(() => {
    messages = [];
    const output: CommandOutput = {
      info: (message) => messages.push(message),
      error: (message) => messages.push(message),
    };
    command = new ChannelsCommand(moduleRef.get(ConversationsService), output);
  });

  afterAll(async () => {
    await moduleRef.close();
  });

  function run(args: string[]) {
    return cls.run(() => command.run(args));
  }

  async function countChannels(name: string): Promise<number> {
    const rows = await dataSource.query<unknown[]>(
      'SELECT 1 FROM conversations WHERE name = $1',
      [name],
    );
    return rows.length;
  }

  it('create grava o Canal com todas as Pessoas como Membros', async () => {
    const name = uniqueChannelName();
    const person = await moduleRef.get(PeopleService).create({
      email: uniqueEmail(),
      name: 'Ana Souza',
      password: 'senha-de-teste-123',
    });

    const code = await run(['create', name, 'Avisos do time']);

    const members = await dataSource.query<{ person_id: string }[]>(
      `SELECT m.person_id FROM conversation_members m
         JOIN conversations c ON c.id = m.conversation_id
        WHERE c.name = $1 AND c.topic = 'Avisos do time'`,
      [name],
    );
    const missing = await dataSource.query<unknown[]>(
      `SELECT 1 FROM people p, conversations c
        WHERE c.name = $1 AND p.created_at < c.created_at - interval '1 second'
          AND NOT EXISTS (SELECT 1 FROM conversation_members m
                           WHERE m.conversation_id = c.id AND m.person_id = p.id)`,
      [name],
    );
    expect(code).toBe(0);
    expect(missing).toHaveLength(0);
    expect(members.map((member) => member.person_id)).toContain(person.id);
  });

  it('create recusa nome repetido', async () => {
    const name = uniqueChannelName();
    await run(['create', name]);
    messages = [];

    const code = await run(['create', name]);

    expect(code).toBe(1);
    expect(messages.join(' ')).toContain('Já existe');
    expect(await countChannels(name)).toBe(1);
  });

  it('create recusa nome inválido', async () => {
    const code = await run(['create', 'Nome Inválido']);

    expect(code).toBe(1);
    expect(messages.join(' ')).toContain('Canal');
    expect(await countChannels('Nome Inválido')).toBe(0);
  });

  it('create recusa Tópico com quebra de linha sem gravar o Canal', async () => {
    const name = uniqueChannelName();

    const code = await run(['create', name, 'linha 1\nlinha 2']);

    expect(code).toBe(1);
    expect(await countChannels(name)).toBe(0);
  });

  async function topicOf(name: string): Promise<string | null> {
    const rows = await dataSource.query<{ topic: string | null }[]>(
      'SELECT topic FROM conversations WHERE name = $1',
      [name],
    );
    return rows[0].topic;
  }

  it('set-topic troca o Tópico do Canal pela mesma regra do create', async () => {
    const name = uniqueChannelName();
    await run(['create', name, 'Tópico antigo']);

    const code = await run(['set-topic', name, '  Tópico novo  ']);

    expect(code).toBe(0);
    expect(await topicOf(name)).toBe('Tópico novo');
  });

  it('set-topic com o Tópico vazio apaga o Tópico', async () => {
    const name = uniqueChannelName();
    await run(['create', name, 'Tópico antigo']);

    const code = await run(['set-topic', name, '']);

    expect(code).toBe(0);
    expect(await topicOf(name)).toBeNull();
  });

  it('set-topic recusa um nome que não existe, com mensagem', async () => {
    const name = uniqueChannelName();

    const code = await run(['set-topic', name, 'Qualquer']);

    expect(code).toBe(1);
    expect(messages).toContain(`Canal não encontrado: ${name}.`);
  });

  it('set-topic recusa Tópico com quebra de linha sem gravar', async () => {
    const name = uniqueChannelName();
    await run(['create', name, 'Tópico antigo']);

    const code = await run(['set-topic', name, 'linha 1\nlinha 2']);

    expect(code).toBe(1);
    expect(await topicOf(name)).toBe('Tópico antigo');
  });

  it('list mostra o Canal com o número de Membros e o Tópico, em ordem alfabética', async () => {
    const first = uniqueChannelName('aaa');
    const second = uniqueChannelName('aaa');
    await run(['create', first, 'Avisos']);
    await run(['create', second]);
    const [{ total }] = await dataSource.query<{ total: string }[]>(
      'SELECT count(*) AS total FROM conversation_members m JOIN conversations c ON c.id = m.conversation_id WHERE c.name = $1',
      [first],
    );
    messages = [];

    const code = await run(['list']);

    const ordered = await dataSource.query<{ name: string }[]>(
      "SELECT name FROM conversations WHERE kind = 'public_channel' ORDER BY name",
    );
    const lines = messages.filter((line) => line.startsWith('#'));
    expect(code).toBe(0);
    expect(lines).toContain(`#${first} (${total} Membros) Avisos`);
    expect(lines).toContain(`#${second} (${total} Membros)`);
    expect(lines.map((line) => line.slice(1).split(' ')[0])).toEqual(
      ordered.map((row) => row.name),
    );
  });

  async function createPrivateChannel(): Promise<string> {
    const name = uniqueChannelName('privado');
    const creator = await moduleRef.get(PeopleService).create({
      email: uniqueEmail(),
      name: 'Beto Lima',
      password: 'senha-de-teste-123',
    });
    await cls.run(() =>
      moduleRef.get(ConversationsService).createChannel(creator.id, {
        kind: 'private_channel',
        name,
        clientId: randomUUID(),
      }),
    );
    messages = [];
    return name;
  }

  it('list não mostra o Canal privado', async () => {
    const name = await createPrivateChannel();

    const code = await run(['list']);

    expect(code).toBe(0);
    expect(messages.filter((line) => line.includes(name))).toEqual([]);
  });

  it('set-topic não acha o Canal privado', async () => {
    const name = await createPrivateChannel();

    const code = await run(['set-topic', name, 'Novo']);

    expect(code).toBe(1);
    expect(messages).toEqual([`Canal não encontrado: ${name}.`]);
  });

  async function createPerson(name: string) {
    return moduleRef.get(PeopleService).create({
      email: uniqueEmail(),
      name,
      password: 'senha-de-teste-123',
    });
  }

  async function createPrivateChannelWithTwoMembers() {
    const creator = await createPerson('Beto Lima');
    const second = await createPerson('Carla Dias');
    const name = uniqueChannelName('privado');
    const service = moduleRef.get(ConversationsService);
    const { conversation } = await cls.run(() =>
      service.createChannel(creator.id, {
        kind: 'private_channel',
        name,
        clientId: randomUUID(),
      }),
    );
    await cls.run(() =>
      service.addMembers(creator.id, conversation.id, [second.id]),
    );
    messages = [];
    return { name, conversationId: conversation.id, creator, second };
  }

  async function countMembersOf(conversationId: string): Promise<number> {
    const rows = await dataSource.query<unknown[]>(
      'SELECT 1 FROM conversation_members WHERE conversation_id = $1',
      [conversationId],
    );
    return rows.length;
  }

  /** O resultado da conferência de participação do service: a Conversa, ou o erro que ele lança. */
  function lookupMembership(
    conversationId: string,
    personId: string,
  ): Promise<unknown> {
    return cls
      .run(() =>
        moduleRef
          .get(ConversationsService)
          .getForMember(conversationId, personId),
      )
      .catch((error: unknown) => error);
  }

  it('remove-member apaga a participação da Pessoa no Canal privado', async () => {
    const { name, conversationId, creator, second } =
      await createPrivateChannelWithTwoMembers();

    const code = await run(['remove-member', name, second.email]);

    const removedLookup = await lookupMembership(conversationId, second.id);
    const creatorLookup = await lookupMembership(conversationId, creator.id);
    expect(code).toBe(0);
    expect(messages).toEqual([`Carla Dias saiu de #${name}.`]);
    expect(removedLookup).toBeInstanceOf(ConversationNotFoundError);
    expect(creatorLookup).toMatchObject({ id: conversationId });
    expect(await countMembersOf(conversationId)).toBe(1);
  });

  it('remove-member aceita o e-mail com outras maiúsculas e espaços', async () => {
    const { name, conversationId, creator, second } =
      await createPrivateChannelWithTwoMembers();

    const code = await run([
      'remove-member',
      name,
      `  ${second.email.toUpperCase()} `,
    ]);

    const removedLookup = await lookupMembership(conversationId, second.id);
    const creatorLookup = await lookupMembership(conversationId, creator.id);
    expect(code).toBe(0);
    expect(messages).toEqual([`Carla Dias saiu de #${name}.`]);
    expect(removedLookup).toBeInstanceOf(ConversationNotFoundError);
    expect(creatorLookup).toMatchObject({ id: conversationId });
  });

  interface RefusalScenario {
    privateName: string;
    publicName: string;
    conversationId: string;
    publicConversationId: string;
    creatorEmail: string;
    outsiderEmail: string;
  }

  /** Um Canal privado só com quem o criou, um Canal público e uma Pessoa fora do privado. */
  async function createRefusalScenario(): Promise<RefusalScenario> {
    const { name, conversationId, creator, second } =
      await createPrivateChannelWithTwoMembers();
    await dataSource.query(
      'DELETE FROM conversation_members WHERE conversation_id = $1 AND person_id = $2',
      [conversationId, second.id],
    );
    const publicName = uniqueChannelName();
    await run(['create', publicName]);
    const [{ id: publicConversationId }] = await dataSource.query<
      { id: string }[]
    >('SELECT id FROM conversations WHERE name = $1', [publicName]);
    messages = [];
    return {
      privateName: name,
      publicName,
      conversationId,
      publicConversationId,
      creatorEmail: creator.email,
      outsiderEmail: second.email,
    };
  }

  it.each([
    {
      reason: 'um Canal que não existe',
      target: (s: RefusalScenario) => [
        `inexistente-${s.privateName}`,
        s.creatorEmail,
      ],
      message: (channel: string) => `Canal não encontrado: ${channel}.`,
    },
    {
      reason: 'um Canal público',
      target: (s: RefusalScenario) => [s.publicName, s.creatorEmail],
      message: (channel: string) =>
        `O Canal #${channel} é público: só se remove Membro de Canal privado.`,
    },
    {
      reason: 'um e-mail sem conta',
      target: (s: RefusalScenario) => [s.privateName, 'sem-conta@exemplo.test'],
      message: (_channel: string, email: string) =>
        `Não existe Pessoa com o e-mail ${email}.`,
    },
    {
      reason: 'uma Pessoa que não é Membro',
      target: (s: RefusalScenario) => [s.privateName, s.outsiderEmail],
      message: (channel: string, email: string) =>
        `${email} não é Membro de #${channel}.`,
    },
    {
      reason: 'o último Membro do Canal',
      target: (s: RefusalScenario) => [s.privateName, s.creatorEmail],
      message: (channel: string) =>
        `#${channel} ficaria sem Membros: a última Pessoa de um Canal privado não pode ser removida.`,
    },
  ])('remove-member recusa $reason', async ({ target, message }) => {
    const scenario = await createRefusalScenario();
    const [channel, email] = target(scenario);
    const publicMembersBefore = await countMembersOf(
      scenario.publicConversationId,
    );

    const code = await run(['remove-member', channel, email]);

    expect(code).toBe(1);
    expect(messages).toEqual([message(channel, email)]);
    expect(await countMembersOf(scenario.conversationId)).toBe(1);
    expect(await countMembersOf(scenario.publicConversationId)).toBe(
      publicMembersBefore,
    );
  });

  it.each([
    { reason: 'sem argumentos', args: ['remove-member'] },
    { reason: 'só com o nome', args: ['remove-member', 'privado-x'] },
    {
      reason: 'com argumento sobrando',
      args: ['remove-member', 'privado-x', 'a@b.com', 'c'],
    },
  ])('remove-member mostra o uso $reason', async ({ args }) => {
    const code = await run(args);

    expect(code).toBe(2);
    expect(messages.join(' ')).toContain('pnpm channels remove-member');
  });

  it('sai com 2 e mostra o uso para uma operação desconhecida', async () => {
    const code = await run(['apagar']);

    expect(code).toBe(2);
    expect(messages.join(' ')).toContain('pnpm channels create');
  });
});
