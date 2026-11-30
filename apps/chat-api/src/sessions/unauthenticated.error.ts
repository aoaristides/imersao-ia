import { DomainError } from '../common/errors/domain.error.js';
import type { ErrorCode } from '../common/errors/error-code.js';

/** Cookie ausente, token desconhecido ou Sessão vencida: os casos não se distinguem. */
export class UnauthenticatedError extends DomainError {
  readonly code: ErrorCode = 'unauthenticated';

  constructor() {
    super('A sessão não existe ou não vale mais.');
  }
}
