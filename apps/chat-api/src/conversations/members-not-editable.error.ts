import { DomainError } from '../common/errors/domain.error.js';
import type { ErrorCode } from '../common/errors/error-code.js';

/** Só o Canal privado aceita adicionar Pessoas: o público já tem todas, e a Conversa direta não é Canal. */
export class MembersNotEditableError extends DomainError {
  readonly code: ErrorCode = 'members_not_editable';

  constructor() {
    super('Só é possível adicionar Pessoas a um Canal privado.');
  }
}
