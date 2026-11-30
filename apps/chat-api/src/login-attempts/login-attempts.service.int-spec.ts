import { Test, type TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { uniqueEmail } from '../../test/support/unique-email.js';
import { AppConfigModule } from '../config/config.module.js';
import { DatabaseModule } from '../database/database.module.js';
import { LoginAttemptsModule } from './login-attempts.module.js';
import { LoginAttemptsService } from './login-attempts.service.js';
import { TooManyLoginAttemptsError } from './too-many-login-attempts.error.js';

const MINUTE_IN_MS = 60 * 1000;

describe('LoginAttemptsService', () => {
  let moduleRef: TestingModule;
  let attempts: LoginAttemptsService;
  let dataSource: DataSource;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [AppConfigModule, DatabaseModule, LoginAttemptsModule],
    }).compile();
    await moduleRef.init();
    attempts = moduleRef.get(LoginAttemptsService);
    dataSource = moduleRef.get(DataSource);
  });

  afterAll(async () => {
    await moduleRef.close();
  });

  function findBlockedUntil(email: string) {
    return dataSource
      .query<{ blocked_until: Date | null }[]>(
        'SELECT blocked_until FROM login_attempts WHERE email = $1',
        [email],
      )
      .then((rows) => rows[0]?.blocked_until ?? null);
  }

  it('o acerto não apaga um bloqueio que entrou durante a verificação', async () => {
    const email = uniqueEmail();
    await attempts.reserve(email);
    await dataSource.query(
      'UPDATE login_attempts SET blocked_until = $1 WHERE email = $2',
      [new Date(Date.now() + 10 * MINUTE_IN_MS), email],
    );

    const confirming = attempts.confirmSuccess(email);

    await expect(confirming).rejects.toBeInstanceOf(TooManyLoginAttemptsError);
    expect(await findBlockedUntil(email)).not.toBeNull();
  });
});
