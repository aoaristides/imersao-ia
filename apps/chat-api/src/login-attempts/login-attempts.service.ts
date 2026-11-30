import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUIDv7 } from 'node:crypto';
import { Repository } from 'typeorm';
import { LoginAttempt } from './login-attempt.entity.js';
import { TooManyLoginAttemptsError } from './too-many-login-attempts.error.js';

/** Tentativas de login: falhas que bloqueiam o e-mail (LLD, "Valores e configuração"). */
const MAX_LOGIN_ATTEMPTS = 5;
/** Janela de tentativas de login, em segundos: 15 min. */
const LOGIN_ATTEMPTS_WINDOW_SECONDS = 15 * 60;
/** Bloqueio do login, em segundos: 15 min. */
const LOGIN_BLOCK_SECONDS = 15 * 60;

/** `a***@dominio.com`: o log não leva o e-mail completo. */
function maskEmail(email: string): string {
  const [local, domain = ''] = email.split('@');
  return `${local.slice(0, 1)}***@${domain}`;
}

/**
 * Limite de tentativas de login por e-mail normalizado (ADR 0023). O relógio é o `now()` do
 * banco, nas duas pontas, e o incremento é um upsert atômico.
 */
@Injectable()
export class LoginAttemptsService {
  private readonly logger = new Logger(LoginAttemptsService.name);

  constructor(
    @InjectRepository(LoginAttempt)
    private readonly attempts: Repository<LoginAttempt>,
  ) {}

  /** Lança `TooManyLoginAttemptsError` se o e-mail está bloqueado. Não conta nem estende o bloqueio. */
  async assertNotBlocked(email: string): Promise<void> {
    const rows = await this.attempts.query<{ retry_after: string }[]>(
      `SELECT CEIL(EXTRACT(EPOCH FROM (blocked_until - now())))::int AS retry_after
         FROM login_attempts
        WHERE email = $1 AND blocked_until > now()`,
      [email],
    );
    if (rows.length === 0) {
      return;
    }

    this.logger.warn(`Tentativa de login bloqueada para ${maskEmail(email)}`);
    throw new TooManyLoginAttemptsError(Number(rows[0].retry_after));
  }

  /**
   * Conta uma falha. Falha depois de vencida a janela recomeça a contagem em 1; a de número
   * `MAX_LOGIN_ATTEMPTS` dentro da janela bloqueia o e-mail. Uma falha que corre com um bloqueio
   * já em vigor não muda nada (o `WHERE`), e assim não o estende.
   */
  async recordFailure(email: string): Promise<void> {
    await this.attempts.query(
      `INSERT INTO login_attempts (id, email, failed_count, first_failed_at, blocked_until)
       VALUES ($1, $2, 1, now(), CASE WHEN 1 >= $4::int THEN now() + make_interval(secs => $5::double precision) END)
       ON CONFLICT (email) DO UPDATE SET
         failed_count = CASE WHEN login_attempts.first_failed_at <= now() - make_interval(secs => $3::double precision)
                             THEN 1 ELSE login_attempts.failed_count + 1 END,
         first_failed_at = CASE WHEN login_attempts.first_failed_at <= now() - make_interval(secs => $3::double precision)
                                THEN now() ELSE login_attempts.first_failed_at END,
         blocked_until = CASE WHEN login_attempts.first_failed_at > now() - make_interval(secs => $3::double precision)
                                   AND login_attempts.failed_count + 1 >= $4::int
                              THEN now() + make_interval(secs => $5::double precision) END,
         updated_at = now()
       WHERE login_attempts.blocked_until IS NULL OR login_attempts.blocked_until <= now()`,
      [
        randomUUIDv7(),
        email,
        LOGIN_ATTEMPTS_WINDOW_SECONDS,
        MAX_LOGIN_ATTEMPTS,
        LOGIN_BLOCK_SECONDS,
      ],
    );
  }

  /** Um login certo apaga a contagem do e-mail. */
  async clear(email: string): Promise<void> {
    await this.attempts.delete({ email });
  }
}
