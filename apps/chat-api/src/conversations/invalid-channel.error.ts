import { DomainError } from '../common/errors/domain.error.js';
import type { ErrorCode } from '../common/errors/error-code.js';

/** Nome ou Tópico de Canal recusado, ou nome que já existe. A mensagem diz o motivo. */
export class InvalidChannelError extends DomainError {
  readonly code: ErrorCode = 'validation_failed';
}
