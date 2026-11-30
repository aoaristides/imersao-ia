import { DomainError } from '../common/errors/domain.error.js';
import type { ErrorCode } from '../common/errors/error-code.js';

/** O e-mail está bloqueado por tentativas demais; `retryAfterSeconds` é o que falta do bloqueio. */
export class TooManyLoginAttemptsError extends DomainError {
  readonly code: ErrorCode = 'too_many_login_attempts';

  constructor(readonly retryAfterSeconds: number) {
    super(
      'Tentativas de entrar demais. Aguarde alguns minutos e tente de novo.',
    );
  }
}
