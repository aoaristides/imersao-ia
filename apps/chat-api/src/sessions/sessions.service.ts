import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomBytes, randomUUIDv7 } from 'node:crypto';
import { LessThanOrEqual, MoreThan, Repository } from 'typeorm';
import { normalizeEmail } from '../common/normalize-email.js';
import type { Env } from '../config/env.schema.js';
import { LoginAttemptsService } from '../login-attempts/login-attempts.service.js';
import { PasswordHasher } from '../people/password-hasher.js';
import { PeopleService } from '../people/people.service.js';
import { Person } from '../people/person.entity.js';
import { InvalidCredentialsError } from './invalid-credentials.error.js';
import { Session } from './session.entity.js';
import { UnauthenticatedError } from './unauthenticated.error.js';

const DAY_IN_MS = 24 * 60 * 60 * 1000;

/** Intervalo de renovação da Sessão (LLD, "Valores e configuração"): constante, sem variável de ambiente. */
const SESSION_RENEWAL_INTERVAL_MS = DAY_IN_MS;

/** A Pessoa como a Sessão a mostra ao cliente. */
export interface SessionPerson {
  id: string;
  name: string;
  email: string;
}

/** A Sessão verificada: o id dela e a Pessoa. */
export interface AuthenticatedSession {
  sessionId: string;
  person: SessionPerson;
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
  private readonly logger = new Logger(SessionsService.name);
  private readonly endedListeners = new Set<(sessionId: string) => void>();

  constructor(
    @InjectRepository(Session) private readonly sessions: Repository<Session>,
    @Inject(PeopleService) private readonly people: PeopleService,
    @Inject(PasswordHasher) private readonly passwords: PasswordHasher,
    @Inject(ConfigService) private readonly config: ConfigService<Env, true>,
    @Inject(LoginAttemptsService)
    private readonly loginAttempts: LoginAttemptsService,
  ) {}

  async login(email: string, password: string): Promise<LoginResult> {
    const normalizedEmail = normalizeEmail(email);
    // Conta antes de verificar: tentativas simultâneas não verificam mais senhas que o limite.
    const attempt = await this.loginAttempts.reserve(normalizedEmail);

    const person = await this.people.findByEmail(normalizedEmail);
    if (!person) {
      await this.passwords.verifyAgainstDummy(password);
      await this.loginAttempts.recordFailure(normalizedEmail, attempt);
      throw new InvalidCredentialsError();
    }
    if (!(await this.passwords.verify(person.passwordHash, password))) {
      await this.loginAttempts.recordFailure(normalizedEmail, attempt);
      throw new InvalidCredentialsError();
    }
    const token = randomBytes(32).toString('base64url');
    if (!(await this.insertIfPasswordUnchanged(person, token))) {
      // A senha foi redefinida enquanto esta era verificada: vale como senha errada.
      await this.loginAttempts.recordFailure(normalizedEmail, attempt);
      throw new InvalidCredentialsError();
    }
    await this.loginAttempts.confirmSuccess(normalizedEmail);

    return { token, person: this.toSessionPerson(person) };
  }

  /**
   * Grava a Sessão só se o hash verificado ainda é o da Pessoa (LLD, "Sessão e login"). O
   * `FOR SHARE` faz a gravação esperar uma redefinição em andamento e conferir a linha de novo
   * no commit dela; com o hash trocado, nada é gravado. Devolve se gravou.
   */
  private async insertIfPasswordUnchanged(
    person: Person,
    token: string,
  ): Promise<boolean> {
    const now = new Date();
    const ttlDays = this.config.get('SESSION_TTL_DAYS', { infer: true });
    const rows = await this.sessions.query<{ id: string }[]>(
      `INSERT INTO sessions (id, person_id, token_hash, expires_at, last_used_at)
       SELECT $1, people.id, $3, $4, $5
         FROM people
        WHERE people.id = $2 AND people.password_hash = $6
          FOR SHARE
       RETURNING id`,
      [
        randomUUIDv7(),
        person.id,
        hashToken(token),
        new Date(now.getTime() + ttlDays * DAY_IN_MS),
        now,
        person.passwordHash,
      ],
    );
    return rows.length > 0;
  }

  /**
   * Redefine a senha e revoga todas as Sessões da Pessoa numa transação só, nessa ordem; o hash é
   * calculado antes, para o Argon2 não segurar a trava. Devolve quantas Sessões revogou.
   */
  async resetPassword(personId: string, password: string): Promise<number> {
    const passwordHash = await this.passwords.hash(password);
    return this.sessions.manager.transaction(async (manager) => {
      await manager.update(Person, { id: personId }, { passwordHash });
      const result = await manager.delete(Session, { personId });
      return result.affected ?? 0;
    });
  }

  /** Devolve a Pessoa da Sessão. Token desconhecido ou Sessão vencida é `unauthenticated`. */
  async authenticate(token: string): Promise<AuthenticatedSession> {
    const session = await this.sessions.findOneBy({
      tokenHash: hashToken(token),
    });
    if (!session) {
      throw new UnauthenticatedError();
    }
    const now = new Date();
    if (session.expiresAt.getTime() <= now.getTime()) {
      await this.sessions.delete({ id: session.id });
      throw new UnauthenticatedError();
    }

    const person = await this.people.findById(session.personId);
    if (!person) {
      throw new UnauthenticatedError();
    }
    await this.renewIfDue(session.id, now);
    return { sessionId: session.id, person: this.toSessionPerson(person) };
  }

  /**
   * Diz se a Sessão ainda existe e não venceu, sem renová-la nem tocar na Pessoa. É a conferência
   * leve de quem já autenticou a Sessão e só precisa saber se ela acabou desde então.
   */
  isActive(sessionId: string): Promise<boolean> {
    return this.sessions.existsBy({
      id: sessionId,
      expiresAt: MoreThan(new Date()),
    });
  }

  /**
   * Sai: apaga a Sessão apresentada e avisa os ouvintes de que ela acabou. As outras Sessões da
   * Pessoa continuam valendo.
   */
  async logout(sessionId: string): Promise<void> {
    await this.sessions.delete({ id: sessionId });
    for (const listener of this.endedListeners) {
      try {
        listener(sessionId);
      } catch (error) {
        // O sair já valeu: um ouvinte com defeito não desfaz a resposta nem para os outros.
        this.logger.error('Falha ao avisar que a Sessão acabou.', error);
      }
    }
  }

  /**
   * Assina o aviso de que uma Sessão acabou pelo sair (`logout`). O tempo real o usa para
   * desconectar os sockets dela; o módulo dele importa este, então o aviso evita o ciclo inverso.
   * Devolve a função que cancela a assinatura.
   */
  onSessionEnded(listener: (sessionId: string) => void): () => void {
    this.endedListeners.add(listener);
    return () => {
      this.endedListeners.delete(listener);
    };
  }

  /** Apaga todas as Sessões da Pessoa e devolve quantas eram. */
  async revokeAll(personId: string): Promise<number> {
    const result = await this.sessions.delete({ personId });
    return result.affected ?? 0;
  }

  /** Apaga as Sessões vencidas e devolve quantas eram. */
  async purgeExpired(): Promise<number> {
    const result = await this.sessions.delete({
      expiresAt: LessThanOrEqual(new Date()),
    });
    return result.affected ?? 0;
  }

  /**
   * Renova a validade só quando passou o intervalo de renovação desde o último uso. O
   * `UPDATE` é condicional: abas que verificam ao mesmo tempo geram no máximo uma escrita útil.
   */
  private async renewIfDue(sessionId: string, now: Date): Promise<void> {
    const ttlDays = this.config.get('SESSION_TTL_DAYS', { infer: true });
    await this.sessions.update(
      {
        id: sessionId,
        lastUsedAt: LessThanOrEqual(
          new Date(now.getTime() - SESSION_RENEWAL_INTERVAL_MS),
        ),
      },
      {
        expiresAt: new Date(now.getTime() + ttlDays * DAY_IN_MS),
        lastUsedAt: now,
      },
    );
  }

  private toSessionPerson(person: SessionPerson): SessionPerson {
    return { id: person.id, name: person.name, email: person.email };
  }
}
