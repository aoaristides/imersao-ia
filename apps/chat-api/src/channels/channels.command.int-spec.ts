import { Test, type TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { ClsService } from 'nestjs-cls';
import { DataSource } from 'typeorm';
import { uniqueChannelName } from '../../test/support/unique-channel-name.js';
import { uniqueEmail } from '../../test/support/unique-email.js';
import type { CommandOutput } from '../accounts/accounts.command.js';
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

  it('sai com 2 e mostra o uso para uma operação desconhecida', async () => {
    const code = await run(['apagar']);

    expect(code).toBe(2);
    expect(messages.join(' ')).toContain('pnpm channels create');
  });
});
