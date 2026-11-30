import { DomainError } from '../common/errors/domain.error.js';
import type { ErrorCode } from '../common/errors/error-code.js';

export class EmailAlreadyRegisteredError extends DomainError {
  readonly code: ErrorCode = 'email_already_registered';

  constructor() {
    super('Já existe uma Pessoa com esse e-mail.');
  }
}
