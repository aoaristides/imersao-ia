import type { INestApplication } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { hashToken } from '../../src/sessions/sessions.service.js';

export interface SessionDates {
  lastUsedAt?: Date;
  expiresAt?: Date;
}

export interface StoredSession {
  expiresAt: Date;
  lastUsedAt: Date;
}

/** Atalhos de tempo dos testes: mexem nas datas da Sessão direto no banco, sem relógio falso. */
export function agingRoutes(app: INestApplication) {
  const dataSource = app.get(DataSource);

  return {
    /** Grava as datas dadas na Sessão do token. O que não vier fica como estava. */
    async ageSession(token: string, dates: SessionDates): Promise<void> {
      const tokenHash = hashToken(token);
      if (dates.lastUsedAt) {
        await dataSource.query(
          'UPDATE sessions SET last_used_at = $1 WHERE token_hash = $2',
          [dates.lastUsedAt, tokenHash],
        );
      }
      if (dates.expiresAt) {
        await dataSource.query(
          'UPDATE sessions SET expires_at = $1 WHERE token_hash = $2',
          [dates.expiresAt, tokenHash],
        );
      }
    },

    /** Apaga a linha da Sessão do token, como o comando de contas ao revogar (outro processo). */
    async revokeSession(token: string): Promise<void> {
      await dataSource.query('DELETE FROM sessions WHERE token_hash = $1', [
        hashToken(token),
      ]);
    },

    /** O id da Sessão do token. Falha sozinho se a linha não existe. */
    async findSessionId(token: string): Promise<string> {
      const rows = await dataSource.query<{ id: string }[]>(
        'SELECT id FROM sessions WHERE token_hash = $1',
        [hashToken(token)],
      );
      if (rows.length === 0) {
        throw new Error('A Sessão do token não existe.');
      }
      return rows[0].id;
    },

    /** Lê as datas da Sessão do token, ou `null` se a linha não existe. */
    async findSession(token: string): Promise<StoredSession | null> {
      const rows = await dataSource.query<
        { expires_at: Date; last_used_at: Date }[]
      >('SELECT expires_at, last_used_at FROM sessions WHERE token_hash = $1', [
        hashToken(token),
      ]);
      return rows.length === 0
        ? null
        : { expiresAt: rows[0].expires_at, lastUsedAt: rows[0].last_used_at };
    },

    /** Grava as datas dadas na linha de tentativas do e-mail. O que não vier fica como estava. */
    async ageLoginAttempts(
      email: string,
      dates: LoginAttemptDates,
    ): Promise<void> {
      if (dates.firstFailedAt) {
        await dataSource.query(
          'UPDATE login_attempts SET first_failed_at = $1 WHERE email = $2',
          [dates.firstFailedAt, email],
        );
      }
      if (dates.blockedUntil) {
        await dataSource.query(
          'UPDATE login_attempts SET blocked_until = $1 WHERE email = $2',
          [dates.blockedUntil, email],
        );
      }
    },

    /** Lê a linha de tentativas do e-mail, ou `null` se não existe. */
    async findLoginAttempts(
      email: string,
    ): Promise<StoredLoginAttempts | null> {
      const rows = await dataSource.query<
        {
          failed_count: number;
          first_failed_at: Date;
          blocked_until: Date | null;
        }[]
      >(
        'SELECT failed_count, first_failed_at, blocked_until FROM login_attempts WHERE email = $1',
        [email],
      );
      return rows.length === 0
        ? null
        : {
            failedCount: rows[0].failed_count,
            firstFailedAt: rows[0].first_failed_at,
            blockedUntil: rows[0].blocked_until,
          };
    },
  };
}

export interface LoginAttemptDates {
  firstFailedAt?: Date;
  blockedUntil?: Date;
}

export interface StoredLoginAttempts {
  failedCount: number;
  firstFailedAt: Date;
  blockedUntil: Date | null;
}
