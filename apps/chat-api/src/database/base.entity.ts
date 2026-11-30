import { randomUUIDv7 } from 'node:crypto';
import {
  BeforeInsert,
  CreateDateColumn,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';

/**
 * Base das entidades do Banco do chat: id UUID v7 gerado na aplicação e datas em UTC.
 * Uma inserção que não passa pelo `save` (`insert`, QueryBuilder) não dispara o
 * `@BeforeInsert`: nela, informe o id com `randomUUIDv7()`.
 */
export abstract class BaseEntity {
  @PrimaryColumn({ type: 'uuid' })
  id: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;

  @BeforeInsert()
  generateId(): void {
    if (!this.id) {
      this.id = randomUUIDv7();
    }
  }
}
