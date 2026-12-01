import { DomainError } from '../common/errors/domain.error.js';
import type { ErrorCode } from '../common/errors/error-code.js';

/**
 * A Pessoa é o último Membro do Canal privado: sem Membros, ninguém poderia adicionar Pessoas e o
 * nome ficaria preso (comando de canais).
 */
export class LastMemberError extends DomainError {
  readonly code: ErrorCode = 'validation_failed';

  constructor(channelName: string) {
    super(
      `#${channelName} ficaria sem Membros: a última Pessoa de um Canal privado não pode ser removida.`,
    );
  }
}
