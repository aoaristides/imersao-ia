import { DomainError } from '../common/errors/domain.error.js';
import type { ErrorCode } from '../common/errors/error-code.js';

/** Já existe um Canal, público ou privado, com o nome. A mensagem traz o nome normalizado. */
export class ChannelNameTakenError extends DomainError {
  readonly code: ErrorCode = 'channel_name_taken';

  constructor(name: string) {
    super(`Já existe um canal chamado #${name}.`);
  }
}
