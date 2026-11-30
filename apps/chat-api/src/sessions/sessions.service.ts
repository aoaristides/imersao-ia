import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomBytes } from 'node:crypto';
import { Repository } from 'typeorm';
import { normalizeEmail } from '../common/normalize-email.js';
import type { Env } from '../config/env.schema.js';
import { PasswordHasher } from '../people/password-hasher.js';
import { PeopleService } from '../people/people.service.js';
import { InvalidCredentialsError } from './invalid-credentials.error.js';
import { Session } from './session.entity.js';
import { UnauthenticatedError } from './unauthenticated.error.js';

const DAY_IN_MS = 24 * 60 * 60 * 1000;

/** A Pessoa como a Sessão a mostra ao cliente. */
export interface SessionPerson {
  id: string;
  name: string;
  email: string;
}

export interface LoginResult {
  token: string;
  person: SessionPerson;
}

/** SHA-256 do token, em hexadecimal: o que o banco guarda no lugar do token. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** Entrar e verificar a Sessão (LLD, "Estados e regras", "Sessão e login"). */
@Injectable()
export class SessionsService {
  constructor(
    @InjectRepository(Session) private readonly sessions: Repository<Session>,
    @Inject(PeopleService) private readonly people: PeopleService,
    @Inject(PasswordHasher) private readonly passwords: PasswordHasher,
    @Inject(ConfigService) private readonly config: ConfigService<Env, true>,
  ) {}

  async login(email: string, password: string): Promise<LoginResult> {
    const person = await this.people.findByEmail(normalizeEmail(email));
    if (!person) {
      await this.passwords.verifyAgainstDummy(password);
      throw new InvalidCredentialsError();
    }
    if (!(await this.passwords.verify(person.passwordHash, password))) {
      throw new InvalidCredentialsError();
    }

    const token = randomBytes(32).toString('base64url');
    const now = new Date();
    const ttlDays = this.config.get('SESSION_TTL_DAYS', { infer: true });
    await this.sessions.save(
      this.sessions.create({
        personId: person.id,
        tokenHash: hashToken(token),
        expiresAt: new Date(now.getTime() + ttlDays * DAY_IN_MS),
        lastUsedAt: now,
      }),
    );

    return { token, person: this.toSessionPerson(person) };
  }

  /** Devolve a Pessoa da Sessão. Token desconhecido ou Sessão vencida é `unauthenticated`. */
  async authenticate(token: string): Promise<SessionPerson> {
    const session = await this.sessions.findOneBy({
      tokenHash: hashToken(token),
    });
    if (!session) {
      throw new UnauthenticatedError();
    }
    if (session.expiresAt.getTime() <= Date.now()) {
      await this.sessions.delete({ id: session.id });
      throw new UnauthenticatedError();
    }

    const person = await this.people.findById(session.personId);
    if (!person) {
      throw new UnauthenticatedError();
    }
    return this.toSessionPerson(person);
  }

  private toSessionPerson(person: SessionPerson): SessionPerson {
    return { id: person.id, name: person.name, email: person.email };
  }
}
