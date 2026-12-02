import { DomainError } from '../common/errors/domain.error.js';
import type { ErrorCode } from '../common/errors/error-code.js';

/** Nenhuma Pessoa tem o e-mail pedido (comando de canais). */
export class PersonNotFoundError extends DomainError {
  readonly code: ErrorCode = 'validation_failed';

  constructor(email: string) {
    super(`Não existe Pessoa com o e-mail ${email}.`);
  }
}
