import { DomainError } from '../common/errors/domain.error.js';
import type { ErrorCode } from '../common/errors/error-code.js';

/** Algum id do pedido não é de nenhuma Pessoa: o pedido inteiro é recusado, sem gravar nada. */
export class UnknownPeopleError extends DomainError {
  readonly code: ErrorCode = 'validation_failed';

  constructor() {
    super('Algum id não é de uma Pessoa.');
  }
}
