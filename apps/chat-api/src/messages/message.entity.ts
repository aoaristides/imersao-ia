import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../database/base.entity.js';

/** Mensagem de texto numa Conversa. O `id` UUID v7 dá a ordem. */
@Entity('messages')
export class Message extends BaseEntity {
  @Column({ type: 'uuid' })
  conversationId: string;

  @Column({ type: 'uuid' })
  authorId: string;

  /** Gerado no cliente; único por autor, para o envio não duplicar. */
  @Column({ type: 'uuid' })
  clientId: string;

  /** O `CHECK` de 1 a 4000 caracteres é escrito à mão na migração. */
  @Column({ type: 'text' })
  body: string;
}
