import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../database/base.entity.js';

/** Tipos de Conversa que existem: o Canal público e o Canal privado (ADR 0024). */
export type ConversationKind = 'public_channel' | 'private_channel';

/** Canal público, Canal privado e Conversa direta numa tabela só (ADR 0024). */
@Entity('conversations')
export class Conversation extends BaseEntity {
  /** O `CHECK` com os tipos existentes é escrito à mão na migração. */
  @Column({ type: 'text' })
  kind: ConversationKind;

  /** Obrigatório em Canal; único entre os Canais (índice único parcial, na migração). */
  @Column({ type: 'text', nullable: true })
  name: string | null;

  @Column({ type: 'text', nullable: true })
  topic: string | null;

  /**
   * Quem criou o Canal pelo produto; os Canais do comando ficam sem. A chave estrangeira
   * (`ON DELETE SET NULL`) e o índice único parcial com `client_id` são escritos à mão na migração.
   */
  @Column({ type: 'uuid', nullable: true })
  createdBy: string | null;

  /** Gerado no cliente; único por criador, para a criação não duplicar o Canal. */
  @Column({ type: 'uuid', nullable: true })
  clientId: string | null;
}
