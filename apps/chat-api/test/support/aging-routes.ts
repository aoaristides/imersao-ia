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
  };
}
