import { DEFAULT_TIME_ZONE } from "@/app/utils/format-time";

/** Cookie do fuso IANA do navegador (LLD, "Cookies do cliente"). */
export const TIME_ZONE_COOKIE = "fc_tz";

/** Validade do cookie de fuso: a mesma do cookie de sessão, 400 dias (LLD, "Valores e configuração"). */
export const TIME_ZONE_COOKIE_MAX_AGE_SECONDS = 400 * 24 * 60 * 60;

/** O fuso do cookie, se for um fuso IANA válido; sem cookie ou com um inválido, o `fuso padrão`. */
export function resolveTimeZone(value: string | undefined): string {
  if (!value) {
    return DEFAULT_TIME_ZONE;
  }
  try {
    new Intl.DateTimeFormat("pt-BR", { timeZone: value });
    return value;
  } catch {
    return DEFAULT_TIME_ZONE;
  }
}
