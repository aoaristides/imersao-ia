import { DomainError } from '../common/errors/domain.error.js';
import type { ErrorCode } from '../common/errors/error-code.js';

/** Nenhum Canal público tem o nome pedido (comando de canais). */
export class ChannelNotFoundError extends DomainError {
  readonly code: ErrorCode = 'conversation_not_found';

  constructor(name: string) {
    super(`Canal não encontrado: ${name}.`);
  }
}
