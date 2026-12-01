import { DomainError } from '../common/errors/domain.error.js';
import type { ErrorCode } from '../common/errors/error-code.js';

/** O Canal pedido é público: só o Canal privado tem participação editável (comando de canais). */
export class ChannelNotPrivateError extends DomainError {
  readonly code: ErrorCode = 'validation_failed';

  constructor(name: string) {
    super(`O Canal #${name} é público: só se remove Membro de Canal privado.`);
  }
}
