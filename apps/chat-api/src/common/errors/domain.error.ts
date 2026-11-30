import type { ErrorCode } from './error-code.js';

/**
 * Base dos erros de domínio: carrega o `code` estável do contrato e uma mensagem sem
 * detalhes internos, que vai para o `detail` da resposta. Não conhece o status HTTP.
 */
export abstract class DomainError extends Error {
  abstract readonly code: ErrorCode;

  /** Segundos até valer tentar de novo: o filter os põe no cabeçalho `Retry-After`. */
  readonly retryAfterSeconds?: number;
}
