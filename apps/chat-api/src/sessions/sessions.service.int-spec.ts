import { Test, type TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { uniqueEmail } from '../../test/support/unique-email.js';
import { AppConfigModule } from '../config/config.module.js';
import { DatabaseModule } from '../database/database.module.js';
import { PasswordHasher } from '../people/password-hasher.js';
import { PeopleService } from '../people/people.service.js';
import { InvalidCredentialsError } from './invalid-credentials.error.js';
import { SessionsModule } from './sessions.module.js';
import { SessionsService } from './sessions.service.js';

const OLD_PASSWORD = 'senha-antiga-123';
const NEW_PASSWORD = 'senha-nova-456';
const LOCK_WAIT_TIMEOUT_MS = 5000;
const POLL_INTERVAL_MS = 20;

describe('SessionsService', () => {
  let moduleRef: TestingModule;
  let sessions: SessionsService;
  let people: PeopleService;
  let passwords: PasswordHasher;
  let dataSource: DataSource;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [AppConfigModule, DatabaseModule, SessionsModule],
    }).compile();
    await moduleRef.init();
    sessions = moduleRef.get(SessionsService);
    people = moduleRef.get(PeopleService);
    passwords = moduleRef.get(PasswordHasher);
    dataSource = moduleRef.get(DataSource);
  });

  afterAll(async () => {
    await moduleRef.close();
  });

  async function countSessions(personId: string): Promise<number> {
    const rows = await dataSource.query<{ count: string }[]>(
      'SELECT count(*) FROM sessions WHERE person_id = $1',
      [personId],
    );
    return Number(rows[0].count);
  }

  /** Espera a gravação da Sessão ficar parada na trava da linha da Pessoa. */
  async function waitForSessionInsertOnLock(): Promise<void> {
    const deadline = Date.now() + LOCK_WAIT_TIMEOUT_MS;
    while (Date.now() < deadline) {
      const rows = await dataSource.query<unknown[]>(
        `SELECT 1 FROM pg_stat_activity
          WHERE wait_event_type = 'Lock' AND query LIKE 'INSERT INTO sessions%'`,
      );
      if (rows.length > 0) {
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
    }
    throw new Error('A gravação da Sessão não chegou a esperar a trava');
  }

  it('o login com a senha antiga que corre com a redefinição não grava Sessão', async () => {
    const email = uniqueEmail();
    const person = await people.create({ email, name: 'Ana Souza', password: OLD_PASSWORD });
    const newHash = await passwords.hash(NEW_PASSWORD);
    const reset = dataSource.createQueryRunner();
    await reset.connect();
    await reset.startTransaction();
    await reset.query('UPDATE people SET password_hash = $1 WHERE id = $2', [
      newHash,
      person.id,
    ]);

    const outcome = sessions.login(email, OLD_PASSWORD).then(
      () => null,
      (error: unknown) => error,
    );
    await waitForSessionInsertOnLock();
    await reset.query('DELETE FROM sessions WHERE person_id = $1', [person.id]);
    await reset.commitTransaction();
    await reset.release();

    expect(await outcome).toBeInstanceOf(InvalidCredentialsError);
    expect(await countSessions(person.id)).toBe(0);
  });
});
