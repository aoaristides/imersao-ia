import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../database/base.entity.js';

/** Sessão de uma Pessoa num navegador. O token em si nunca é gravado, só o SHA-256 dele. */
@Entity('sessions')
export class Session extends BaseEntity {
  /** Índice para revogar todas as Sessões de uma Pessoa. */
  @Index()
  @Column({ type: 'uuid' })
  personId: string;

  /** Alvo pelo nome da entidade, para não importar o módulo de Pessoas só por causa da chave. */
  @ManyToOne('Person', { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'person_id' })
  person?: unknown;

  /** SHA-256 do token, em hexadecimal. */
  @Column({ type: 'text', unique: true })
  tokenHash: string;

  @Column({ type: 'timestamptz' })
  expiresAt: Date;

  @Column({ type: 'timestamptz' })
  lastUsedAt: Date;
}
