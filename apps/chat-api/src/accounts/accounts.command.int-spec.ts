import { Test, type TestingModule } from '@nestjs/testing';
import { verify } from '@node-rs/argon2';
import { randomBytes, randomUUID } from 'node:crypto';
import { ClsService } from 'nestjs-cls';
import { DataSource } from 'typeorm';
import { vi } from 'vitest';
import { uniqueChannelName } from '../../test/support/unique-channel-name.js';
import { uniqueEmail } from '../../test/support/unique-email.js';
import { ConversationsService } from '../conversations/conversations.service.js';
import { PUBLIC_MEMBERSHIP_LOCK_KEY } from '../conversations/public-membership-lock.js';
import { PeopleService } from '../people/people.service.js';
import { SessionsService } from '../sessions/sessions.service.js';
import { AccountsCommand, type CommandOutput } from './accounts.command.js';
import { AccountsModule } from './accounts.module.js';
import type { PasswordPrompt } from './password-prompt.js';

const PASSWORD = 'senha-de-teste-123';
const DAY_IN_MS = 24 * 60 * 60 * 1000;

describe('AccountsCommand', () => {
  let moduleRef: TestingModule;
  let command: AccountsCommand;
  let messages: string[];

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [AccountsModule],
    }).compile();
    await moduleRef.init();
  });

  beforeEach(() => {
    messages = [];
    const prompt: PasswordPrompt = { readPassword: async () => PASSWORD };
    const output: CommandOutput = {
      info: (message) => messages.push(message),
      error: (message) => messages.push(message),
    };
    command = new AccountsCommand(
      moduleRef.get(PeopleService),
      moduleRef.get(ConversationsService),
      moduleRef.get(SessionsService),
      prompt,
      output,
    );
  });

  afterAll(async () => {
    await moduleRef.close();
  });

  function findPeople(email: string) {
    return moduleRef
      .get(DataSource)
      .query<{ email: string; password_hash: string }[]>(
        'SELECT email, password_hash FROM people WHERE email = $1',
        [email],
      );
  }

  it('cria a Pessoa com o e-mail normalizado e a senha em Argon2id', async () => {
    const email = uniqueEmail('Ana');

    const code = await command.run([
      'create',
      `  ${email.toUpperCase()} `,
      'Ana Souza',
    ]);

    const people = await findPeople(email);
    expect(code).toBe(0);
    expect(people).toHaveLength(1);
    expect(people[0].password_hash).toMatch(/^\$argon2id\$/);
    expect(await verify(people[0].password_hash, PASSWORD)).toBe(true);
  });

  it('recusa um e-mail que já existe', async () => {
    const email = uniqueEmail();
    await command.run(['create', email, 'Ana Souza']);
    messages = [];

    const code = await command.run(['create', email, 'Outra Ana']);

    expect(code).toBe(1);
    expect(messages.join(' ')).toContain('Já existe');
    expect(await findPeople(email)).toHaveLength(1);
  });

  describe('create e a participação nos Canais públicos', () => {
    function runInCls<T>(run: () => Promise<T>): Promise<T> {
      return moduleRef.get(ClsService).run(run);
    }

    function channelsOf(email: string): Promise<{ name: string }[]> {
      return moduleRef.get(DataSource).query(
        `SELECT c.name FROM conversation_members m
           JOIN conversations c ON c.id = m.conversation_id
           JOIN people p ON p.id = m.person_id
          WHERE p.email = $1 AND c.kind = 'public_channel'`,
        [email],
      );
    }

    async function createChannels(count: number): Promise<string[]> {
      const names = Array.from({ length: count }, () => uniqueChannelName());
      for (const name of names) {
        await runInCls(() =>
          moduleRef.get(ConversationsService).createPublicChannel(name),
        );
      }
      return names;
    }

    it('a conta nova é Membro de todos os Canais públicos que existiam antes dela', async () => {
      const names = await createChannels(2);
      const email = uniqueEmail();

      const code = await runInCls(() =>
        command.run(['create', email, 'Ana Souza']),
      );

      const total = await moduleRef
        .get(DataSource)
        .query<{ total: string }[]>(
          "SELECT count(*) AS total FROM conversations WHERE kind = 'public_channel'",
        );
      const joined = (await channelsOf(email)).map((row) => row.name);
      expect(code).toBe(0);
      expect(joined).toEqual(expect.arrayContaining(names));
      expect(joined).toHaveLength(Number(total[0].total));
    });

    it('a conta nova não entra nos Canais privados', async () => {
      const creator = await moduleRef.get(PeopleService).create({
        email: uniqueEmail(),
        name: 'Beto Lima',
        password: PASSWORD,
      });
      const { conversation } = await runInCls(() =>
        moduleRef.get(ConversationsService).createChannel(creator.id, {
          kind: 'private_channel',
          name: uniqueChannelName('privado'),
          clientId: randomUUID(),
        }),
      );
      const email = uniqueEmail();

      const code = await runInCls(() =>
        command.run(['create', email, 'Ana Souza']),
      );

      const members = await moduleRef
        .get(DataSource)
        .query<{ person_id: string }[]>(
          'SELECT person_id FROM conversation_members WHERE conversation_id = $1',
          [conversation.id],
        );
      expect(code).toBe(0);
      expect(members.map((member) => member.person_id)).toEqual([creator.id]);
    });

    it('uma falha ao gravar a participação desfaz a criação da Pessoa', async () => {
      await createChannels(1);
      const email = uniqueEmail();
      const failure = vi
        .spyOn(moduleRef.get(ConversationsService), 'joinPublicChannels')
        .mockRejectedValueOnce(new Error('falha ao gravar a participação'));

      await expect(
        runInCls(() => command.run(['create', email, 'Ana Souza'])),
      ).rejects.toThrow('falha ao gravar a participação');

      failure.mockRestore();
      expect(await findPeople(email)).toHaveLength(0);
    });

    it('espera a trava de participação tomada por outra transação ser solta', async () => {
      const email = uniqueEmail();
      const holder = moduleRef.get(DataSource).createQueryRunner();
      await holder.connect();
      await holder.startTransaction();
      await holder.query('SELECT pg_advisory_xact_lock($1)', [
        PUBLIC_MEMBERSHIP_LOCK_KEY,
      ]);
      let isFinished = false;

      const creation = runInCls(() =>
        command.run(['create', email, 'Ana Souza']),
      ).finally(() => {
        isFinished = true;
      });
      await new Promise((resolve) => setTimeout(resolve, 500));
      const waitedForLock =
        !isFinished && (await findPeople(email)).length === 0;
      await holder.rollbackTransaction();
      await holder.release();

      expect(waitedForLock).toBe(true);
      expect(await creation).toBe(0);
      expect(await findPeople(email)).toHaveLength(1);
    });
  });

  describe('operações de Sessão e senha', () => {
    async function createPersonWithSessions(count: number) {
      const email = uniqueEmail();
      const person = await moduleRef
        .get(PeopleService)
        .create({ email, name: 'Ana Souza', password: 'senha-antiga-123' });
      for (let i = 0; i < count; i++) {
        await insertSession(person.id, new Date(Date.now() + DAY_IN_MS));
      }
      return person;
    }

    function insertSession(personId: string, expiresAt: Date) {
      return moduleRef
        .get(DataSource)
        .query(
          'INSERT INTO sessions (id, person_id, token_hash, expires_at, last_used_at) VALUES (gen_random_uuid(), $1, $2, $3, now())',
          [personId, randomBytes(16).toString('hex'), expiresAt],
        );
    }

    function countSessions(personId: string): Promise<number> {
      return moduleRef
        .get(DataSource)
        .query<{ total: string }[]>(
          'SELECT count(*) AS total FROM sessions WHERE person_id = $1',
          [personId],
        )
        .then((rows) => Number(rows[0].total));
    }

    it('revoke-sessions apaga todas as Sessões da Pessoa', async () => {
      const person = await createPersonWithSessions(2);

      const code = await command.run(['revoke-sessions', person.email]);

      expect(code).toBe(0);
      expect(await countSessions(person.id)).toBe(0);
    });

    it('reset-password troca a senha e revoga as Sessões da Pessoa', async () => {
      const person = await createPersonWithSessions(1);

      const code = await command.run(['reset-password', person.email]);

      const [row] = await findPeople(person.email);
      expect(code).toBe(0);
      expect(await verify(row.password_hash, PASSWORD)).toBe(true);
      expect(await verify(row.password_hash, 'senha-antiga-123')).toBe(false);
      expect(await countSessions(person.id)).toBe(0);
    });

    it('purge-expired-sessions apaga só as Sessões vencidas', async () => {
      const person = await createPersonWithSessions(1);
      await insertSession(person.id, new Date(Date.now() - 1000));

      const code = await command.run(['purge-expired-sessions']);

      expect(code).toBe(0);
      expect(await countSessions(person.id)).toBe(1);
    });

    it.each(['revoke-sessions', 'reset-password'])(
      'recusa operação com e-mail sem conta: %s',
      async (operation) => {
        const code = await command.run([operation, uniqueEmail()]);

        expect(code).toBe(1);
        expect(messages.join(' ')).toContain('Não existe Pessoa');
      },
    );
  });
});
