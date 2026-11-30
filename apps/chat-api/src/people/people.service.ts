import { TransactionHost } from '@nestjs-cls/transactional';
import type { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { Inject, Injectable } from '@nestjs/common';
import { In } from 'typeorm';
import { normalizeEmail } from '../common/normalize-email.js';
import { EmailAlreadyRegisteredError } from './email-already-registered.error.js';
import { PasswordHasher } from './password-hasher.js';
import { Person } from './person.entity.js';

export interface CreatePersonInput {
  email: string;
  name: string;
  password: string;
}

/** Pessoas do workspace: criação com o e-mail normalizado e a senha em Argon2id, e leitura. */
@Injectable()
export class PeopleService {
  constructor(
    @Inject(TransactionHost)
    private readonly txHost: TransactionHost<TransactionalAdapterTypeOrm>,
    @Inject(PasswordHasher) private readonly passwords: PasswordHasher,
  ) {}

  /** Repository da Pessoa na transação em curso, ou na conexão comum quando não há. */
  private get people() {
    return this.txHost.tx.getRepository(Person);
  }

  async create(input: CreatePersonInput): Promise<Person> {
    const email = normalizeEmail(input.email);
    if (await this.findByEmail(email)) {
      throw new EmailAlreadyRegisteredError();
    }

    const person = this.people.create({
      email,
      name: input.name,
      passwordHash: await this.passwords.hash(input.password),
    });
    return this.people.save(person);
  }

  findByEmail(email: string): Promise<Person | null> {
    return this.people.findOneBy({ email: normalizeEmail(email) });
  }

  findById(id: string): Promise<Person | null> {
    return this.people.findOneBy({ id });
  }

  /** Os ids de todas as Pessoas. */
  async listIds(): Promise<string[]> {
    const people = await this.people.find({ select: { id: true } });
    return people.map((person) => person.id);
  }

  findByIds(ids: string[]): Promise<Person[]> {
    return ids.length === 0 ? Promise.resolve([]) : this.people.findBy({ id: In(ids) });
  }
}
