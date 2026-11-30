import { Test, type TestingModule } from '@nestjs/testing';
import { verify } from '@node-rs/argon2';
import { DataSource } from 'typeorm';
import { uniqueEmail } from '../../test/support/unique-email.js';
import { PeopleService } from '../people/people.service.js';
import { AccountsCommand, type CommandOutput } from './accounts.command.js';
import { AccountsModule } from './accounts.module.js';
import type { PasswordPrompt } from './password-prompt.js';

const PASSWORD = 'senha-de-teste-123';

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
    command = new AccountsCommand(moduleRef.get(PeopleService), prompt, output);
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
});
