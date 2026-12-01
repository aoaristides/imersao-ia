/** Códigos estáveis de erro, em `snake_case`. Um código novo entra aqui e em `ERROR_STATUS`. */
export type ErrorCode =
  | 'validation_failed'
  | 'invalid_credentials'
  | 'unauthenticated'
  | 'too_many_login_attempts'
  | 'email_already_registered'
  | 'conversation_not_found'
  | 'channel_name_taken'
  | 'members_not_editable'
  | 'not_found'
  | 'payload_too_large'
  | 'request_rejected'
  | 'internal_error';

/**
 * Status HTTP de cada código. `request_rejected` é o recuo para os outros 4xx
 * que mantêm o status original da exceção.
 */
export const ERROR_STATUS: Record<ErrorCode, number> = {
  validation_failed: 400,
  invalid_credentials: 401,
  unauthenticated: 401,
  too_many_login_attempts: 429,
  email_already_registered: 409,
  conversation_not_found: 404,
  channel_name_taken: 409,
  members_not_editable: 409,
  not_found: 404,
  payload_too_large: 413,
  request_rejected: 400,
  internal_error: 500,
};
