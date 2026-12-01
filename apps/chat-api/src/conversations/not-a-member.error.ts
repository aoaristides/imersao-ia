import { DomainError } from '../common/errors/domain.error.js';
import type { ErrorCode } from '../common/errors/error-code.js';

/** A Pessoa não é Membro do Canal (comando de canais). */
export class NotAMemberError extends DomainError {
  readonly code: ErrorCode = 'validation_failed';

  constructor(email: string, channelName: string) {
    super(`${email} não é Membro de #${channelName}.`);
  }
}
