import { DomainError } from '../common/errors/domain.error.js';
import type { ErrorCode } from '../common/errors/error-code.js';

/** Nenhum Canal tem o nome pedido, ou não é do tipo que a operação do comando de canais aceita. */
export class ChannelNotFoundError extends DomainError {
  readonly code: ErrorCode = 'conversation_not_found';

  constructor(name: string) {
    super(`Canal não encontrado: ${name}.`);
  }
}
