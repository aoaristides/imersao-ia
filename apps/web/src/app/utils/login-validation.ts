export type LoginFieldErrors = {
  email?: string;
  password?: string;
};

export const INVALID_EMAIL_MESSAGE = "Informe um e-mail válido, como nome@empresa.com.";
export const EMPTY_PASSWORD_MESSAGE = "Informe sua senha.";

/** Tamanho máximo do e-mail que a API do chat aceita. */
const MAX_EMAIL_LENGTH = 254;
/** Forma `algo@algo.algo`, sem espaços: a mesma exigência mínima do formulário e do servidor. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;

/**
 * Valida os campos de "Entrar". É a única regra de validação: o formulário a chama antes de enviar
 * e o Server Action a chama de novo. Devolve as mensagens por campo; sem erro, o objeto vem vazio.
 */
export function validateLogin(input: { email: string; password: string }): LoginFieldErrors {
  const errors: LoginFieldErrors = {};
  const email = input.email.trim();
  if (email.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(email)) {
    errors.email = INVALID_EMAIL_MESSAGE;
  }
  if (!input.password) {
    errors.password = EMPTY_PASSWORD_MESSAGE;
  }
  return errors;
}
