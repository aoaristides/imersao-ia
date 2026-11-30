import { Test, type TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { uniqueChannelName } from '../../test/support/unique-channel-name.js';
import { uniqueEmail } from '../../test/support/unique-email.js';
import { AppConfigModule } from '../config/config.module.js';
import { DatabaseModule } from '../database/database.module.js';
import { PeopleModule } from '../people/people.module.js';
import { PeopleService } from '../people/people.service.js';
import { ConversationsModule } from './conversations.module.js';
import { ConversationsService } from './conversations.service.js';

describe('Conversas no banco', () => {
  let moduleRef: TestingModule;
  let dataSource: DataSource;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [
        AppConfigModule,
        DatabaseModule,
        PeopleModule,
        ConversationsModule,
      ],
    }).compile();
    await moduleRef.init();
    dataSource = moduleRef.get(DataSource);
  });

  afterAll(async () => {
    await moduleRef.close();
  });

  async function insertChannel(name: string): Promise<string> {
    const id = randomUUID();
    await dataSource.query(
      `INSERT INTO conversations (id, kind, name) VALUES ($1, 'public_channel', $2)`,
      [id, name],
    );
    return id;
  }

  it('o banco recusa um Canal com nome repetido', async () => {
    const name = uniqueChannelName();
    await insertChannel(name);

    const insertion = insertChannel(name);

    await expect(insertion).rejects.toThrow(/conversations_name_key/);
  });

  it('o banco recusa uma Mensagem acima do limite', async () => {
    const people = moduleRef.get(PeopleService);
    const person = await people.create({
      email: uniqueEmail(),
      name: 'Ana',
      password: 'senha-de-teste-123',
    });
    const channelId = await insertChannel(uniqueChannelName());

    const insertion = dataSource.query(
      `INSERT INTO messages (id, conversation_id, author_id, client_id, body)
       VALUES ($1, $2, $3, $4, $5)`,
      [randomUUID(), channelId, person.id, randomUUID(), 'a'.repeat(4001)],
    );

    await expect(insertion).rejects.toThrow(/CK_messages_body_length/);
  });

  it('a Conversa só aparece para quem é Membro', async () => {
    const people = moduleRef.get(PeopleService);
    const member = await people.create({
      email: uniqueEmail(),
      name: 'Ana',
      password: 'senha-de-teste-123',
    });
    const outsider = await people.create({
      email: uniqueEmail(),
      name: 'Bia',
      password: 'senha-de-teste-123',
    });
    const channelId = await insertChannel(uniqueChannelName());
    await dataSource.query(
      'INSERT INTO conversation_members (id, conversation_id, person_id) VALUES ($1, $2, $3)',
      [randomUUID(), channelId, member.id],
    );

    const service = moduleRef.get(ConversationsService);

    await expect(service.getForMember(channelId, member.id)).resolves.toMatchObject({
      id: channelId,
    });
    await expect(service.getForMember(channelId, outsider.id)).rejects.toMatchObject({
      code: 'conversation_not_found',
    });
  });
});
