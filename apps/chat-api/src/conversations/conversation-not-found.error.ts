import { DomainError } from '../common/errors/domain.error.js';
import type { ErrorCode } from '../common/errors/error-code.js';

/** Conversa inexistente, sem participação ou com id malformado: os casos não se distinguem. */
export class ConversationNotFoundError extends DomainError {
  readonly code: ErrorCode = 'conversation_not_found';

  constructor() {
    super('A Conversa não foi encontrada.');
  }
}
