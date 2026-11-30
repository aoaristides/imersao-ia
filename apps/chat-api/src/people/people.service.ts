import { Inject, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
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
    @InjectRepository(Person) private readonly people: Repository<Person>,
    @Inject(PasswordHasher) private readonly passwords: PasswordHasher,
  ) {}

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

  /** Troca o hash da senha da Pessoa pelo da senha nova. */
  async changePassword(personId: string, password: string): Promise<void> {
    await this.people.update(
      { id: personId },
      { passwordHash: await this.passwords.hash(password) },
    );
  }

  findByEmail(email: string): Promise<Person | null> {
    return this.people.findOneBy({ email: normalizeEmail(email) });
  }

  findById(id: string): Promise<Person | null> {
    return this.people.findOneBy({ id });
  }
}
