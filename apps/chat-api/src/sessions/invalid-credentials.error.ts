import { DomainError } from '../common/errors/domain.error.js';
import type { ErrorCode } from '../common/errors/error-code.js';

/** E-mail sem conta e senha errada são o mesmo erro, para a resposta não revelar se a conta existe. */
export class InvalidCredentialsError extends DomainError {
  readonly code: ErrorCode = 'invalid_credentials';

  constructor() {
    super('E-mail ou senha incorretos.');
  }
}
