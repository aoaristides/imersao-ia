import { DomainError } from '../common/errors/domain.error.js';
import type { ErrorCode } from '../common/errors/error-code.js';

/** O autor já usou este `client_id` em outra Conversa: o reenvio vale só na mesma Conversa. */
export class ClientIdInOtherConversationError extends DomainError {
  readonly code: ErrorCode = 'validation_failed';

  constructor() {
    super('Este identificador de mensagem já foi usado em outra conversa.');
  }
}
