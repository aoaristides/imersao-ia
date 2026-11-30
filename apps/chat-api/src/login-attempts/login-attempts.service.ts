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

/**
 * A contagem recomeça quando a janela venceu ou quando havia um bloqueio já vencido. O parâmetro
 * `$3` é a janela, em segundos; o trecho só usa constantes e colunas, nunca entrada.
 */
const RESTARTS = `(login_attempts.first_failed_at <= now() - make_interval(secs => $3::double precision)
                   OR login_attempts.blocked_until IS NOT NULL)`;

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

  /**
   * Conta a tentativa antes da verificação da senha e devolve o número dela na janela. O upsert
   * serializa as tentativas do mesmo e-mail pela trava de linha, então tentativas simultâneas
   * recebem números diferentes. Com a janela vencida, ou com um bloqueio já vencido, a contagem
   * recomeça em 1.
   *
   * Lança `TooManyLoginAttemptsError` sem contar quando há bloqueio em vigor (o `WHERE` impede o
   * `UPDATE`, e assim o bloqueio não se estende), e depois de contar quando a tentativa passa de
   * `MAX_LOGIN_ATTEMPTS`, com o tempo que falta da janela.
   */
  async reserve(email: string): Promise<number> {
    const rows = await this.attempts.query<
      { failed_count: number; window_retry_after: number }[]
    >(
      `INSERT INTO login_attempts (id, email, failed_count, first_failed_at, blocked_until)
       VALUES ($1, $2, 1, now(), NULL)
       ON CONFLICT (email) DO UPDATE SET
         failed_count = CASE WHEN ${RESTARTS} THEN 1 ELSE login_attempts.failed_count + 1 END,
         first_failed_at = CASE WHEN ${RESTARTS} THEN now() ELSE login_attempts.first_failed_at END,
         blocked_until = NULL,
         updated_at = now()
       WHERE login_attempts.blocked_until IS NULL OR login_attempts.blocked_until <= now()
       RETURNING failed_count,
                 GREATEST(1, CEIL(EXTRACT(EPOCH FROM (
                   first_failed_at + make_interval(secs => $3::double precision) - now()))))::int
                   AS window_retry_after`,
      [randomUUIDv7(), email, LOGIN_ATTEMPTS_WINDOW_SECONDS],
    );
    if (rows.length === 0) {
      await this.throwIfBlocked(email);
      // O bloqueio venceu entre o `UPDATE` e a leitura: a próxima tentativa recomeça a contagem.
      return this.reserve(email);
    }

    const attempt = Number(rows[0].failed_count);
    if (attempt > MAX_LOGIN_ATTEMPTS) {
      this.logger.warn(`Tentativa de login bloqueada para ${maskEmail(email)}`);
      throw new TooManyLoginAttemptsError(Number(rows[0].window_retry_after));
    }
    return attempt;
  }

  /**
   * Registra que a tentativa contada falhou. A de número `MAX_LOGIN_ATTEMPTS` bloqueia o e-mail;
   * se um acerto simultâneo já apagou a linha, não há o que bloquear.
   */
  async recordFailure(email: string, attempt: number): Promise<void> {
    if (attempt < MAX_LOGIN_ATTEMPTS) {
      return;
    }
    await this.attempts.query(
      `UPDATE login_attempts
          SET blocked_until = now() + make_interval(secs => $2::double precision), updated_at = now()
        WHERE email = $1 AND (blocked_until IS NULL OR blocked_until <= now())`,
      [email, LOGIN_BLOCK_SECONDS],
    );
  }

  /**
   * Um login certo apaga a contagem do e-mail, mas não um bloqueio em vigor: se o bloqueio entrou
   * enquanto a senha era verificada, lança `TooManyLoginAttemptsError` e a linha fica.
   */
  async confirmSuccess(email: string): Promise<void> {
    await this.attempts.query(
      `DELETE FROM login_attempts
        WHERE email = $1 AND (blocked_until IS NULL OR blocked_until <= now())`,
      [email],
    );
    await this.throwIfBlocked(email);
  }

  /** Lança `TooManyLoginAttemptsError` se o e-mail está bloqueado, com o tempo que falta do bloqueio. */
  private async throwIfBlocked(email: string): Promise<void> {
    const rows = await this.attempts.query<{ retry_after: number }[]>(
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
}
