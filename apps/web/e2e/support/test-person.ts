/** Senha conhecida das Pessoas de teste e o hash Argon2id dela, fixo para a fixture não hashear. */
export const TEST_PASSWORD = "senha-de-teste-123";
export const TEST_PASSWORD_HASH =
  "$argon2id$v=19$m=19456,t=2,p=1$C+Y0LZktemJYZun9I84iJA$XL5RkPh2yOj5ErviHsFom/QNJsVB52E3joXoh3dcl0Q";
export const TEST_PERSON_NAME = "Ana Souza";

/** Nome do cookie de sessão, o mesmo do ambiente de desenvolvimento (`compose.yaml`). */
export const SESSION_COOKIE_NAME = process.env.SESSION_COOKIE_NAME ?? "fc_session";
