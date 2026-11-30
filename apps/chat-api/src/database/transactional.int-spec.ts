import { TransactionHost, Transactional } from '@nestjs-cls/transactional';
import type { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { Inject, Injectable, Module } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { ClsService } from 'nestjs-cls';
import { DataSource } from 'typeorm';
import { uniqueEmail } from '../../test/support/unique-email.js';
import { AppConfigModule } from '../config/config.module.js';
import { PeopleModule } from '../people/people.module.js';
import { PeopleService } from '../people/people.service.js';
import { DatabaseModule } from './database.module.js';

/** Service de teste de um módulo diferente do de Pessoas: grava pelo TransactionHost. */
@Injectable()
class AttemptNotesService {
  constructor(
    @Inject(TransactionHost)
    private readonly txHost: TransactionHost<TransactionalAdapterTypeOrm>,
  ) {}

  async write(email: string): Promise<void> {
    await this.txHost.tx.query(
      `INSERT INTO login_attempts (id, email, failed_count, first_failed_at)
       VALUES (gen_random_uuid(), $1, 1, now())`,
      [email],
    );
  }
}

@Module({ providers: [AttemptNotesService], exports: [AttemptNotesService] })
class AttemptNotesModule {}

/** Orquestra as duas gravações numa transação só. */
@Injectable()
class SignUpService {
  constructor(
    @Inject(PeopleService) private readonly people: PeopleService,
    @Inject(AttemptNotesService) private readonly notes: AttemptNotesService,
  ) {}

  @Transactional()
  async signUp(email: string, shouldFail: boolean): Promise<void> {
    await this.people.create({ email, name: 'Ana', password: 'senha-123456' });
    await this.notes.write(email);
    if (shouldFail) {
      throw new Error('falha na segunda gravação');
    }
  }
}

@Module({
  imports: [PeopleModule, AttemptNotesModule],
  providers: [SignUpService],
})
class SignUpModule {}

describe('Transactional', () => {
  let moduleRef: TestingModule;
  let signUp: SignUpService;
  let cls: ClsService;
  let dataSource: DataSource;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [AppConfigModule, DatabaseModule, SignUpModule],
    }).compile();
    await moduleRef.init();
    signUp = moduleRef.get(SignUpService);
    cls = moduleRef.get(ClsService);
    dataSource = moduleRef.get(DataSource);
  });

  afterAll(async () => {
    await moduleRef.close();
  });

  async function countRows(email: string): Promise<[number, number]> {
    const people = await dataSource.query<unknown[]>(
      'SELECT 1 FROM people WHERE email = $1',
      [email],
    );
    const attempts = await dataSource.query<unknown[]>(
      'SELECT 1 FROM login_attempts WHERE email = $1',
      [email],
    );
    return [people.length, attempts.length];
  }

  it('desfaz as gravações de dois módulos quando a operação falha', async () => {
    const email = uniqueEmail();

    await expect(cls.run(() => signUp.signUp(email, true))).rejects.toThrow(
      'falha na segunda gravação',
    );

    expect(await countRows(email)).toEqual([0, 0]);
  });

  it('grava as duas quando a operação termina', async () => {
    const email = uniqueEmail();

    await cls.run(() => signUp.signUp(email, false));

    expect(await countRows(email)).toEqual([1, 1]);
  });
});
