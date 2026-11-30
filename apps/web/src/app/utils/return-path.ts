/** Cabeçalho que o proxy preenche com o caminho pedido (com a busca), para o layout logado ler. */
export const REQUESTED_PATH_HEADER = "x-fc-path";

/** Caractere de controle em qualquer posição: o parser de URL apaga TAB e quebra de linha. */
const CONTROL_CHARACTER = /[\u0000-\u001F\u007F]/;

/**
 * Diz se o valor é um caminho do próprio chat: relativo, começando com `/` e sem `/` ou `\` logo
 * depois, porque o navegador trata `/\outro-site` como `//outro-site`, e sem caractere de
 * controle, porque `/<TAB>/outro-site` vira `//outro-site` (LLD, "Voltar para onde ia").
 */
export function isSafeReturnPath(value: string | null | undefined): value is string {
  return typeof value === "string" && /^\/(?![/\\])/.test(value) && !CONTROL_CHARACTER.test(value);
}

/** O caminho para onde ir depois de entrar: o pedido, se for seguro, ou a Home. */
export function safeReturnPath(value: string | null | undefined): string {
  return isSafeReturnPath(value) ? value : "/";
}

/** O endereço de "Entrar" que leva o caminho pedido; sem caminho seguro, o de "Entrar" puro. */
export function loginPathFor(returnPath: string | null | undefined): string {
  return isSafeReturnPath(returnPath) && returnPath !== "/"
    ? `/entrar?para=${encodeURIComponent(returnPath)}`
    : "/entrar";
}

/** O endereço da rota que apaga a Sessão recusada e leva a "Entrar" com o caminho pedido. */
export function sessionExpiredPathFor(returnPath: string | null | undefined): string {
  return isSafeReturnPath(returnPath) && returnPath !== "/"
    ? `/api/session/expired?para=${encodeURIComponent(returnPath)}`
    : "/api/session/expired";
}
