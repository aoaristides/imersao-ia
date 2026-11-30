import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../database/base.entity.js';

/** Falhas de login de um e-mail normalizado (LLD, "Limite de tentativas"). Sem linha, o e-mail está livre. */
@Entity('login_attempts')
export class LoginAttempt extends BaseEntity {
  /** Normalizado, inclusive de e-mails sem conta. */
  @Column({ type: 'text', unique: true })
  email: string;

  /** Falhas dentro da janela. */
  @Column({ type: 'integer' })
  failedCount: number;

  /** Início da janela de tentativas. */
  @Column({ type: 'timestamptz' })
  firstFailedAt: Date;

  /** Fim do bloqueio; nulo fora dele. */
  @Column({ type: 'timestamptz', nullable: true })
  blockedUntil: Date | null;
}
