import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../database/base.entity.js';

/** Participação de uma Pessoa numa Conversa. Toda participação é gravada, inclusive a de Canal público. */
@Entity('conversation_members')
export class ConversationMember extends BaseEntity {
  @Column({ type: 'uuid' })
  conversationId: string;

  @Column({ type: 'uuid' })
  personId: string;
}
