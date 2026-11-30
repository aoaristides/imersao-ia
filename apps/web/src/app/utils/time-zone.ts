import { DEFAULT_TIME_ZONE } from "@/app/utils/format-time";

/** Cookie do fuso IANA do navegador (LLD, "Cookies do cliente"). */
export const TIME_ZONE_COOKIE = "fc_tz";

type TimeZoneSyncInput = {
  /** O fuso do navegador, ou vazio se o navegador não informa. */
  browser: string | undefined;
  /** O fuso com que o servidor renderizou. */
  server: string;
  /** O valor atual do cookie de fuso, se houver. */
  cookie: string | undefined;
};

/**
 * Diz se o cliente deve regravar o cookie de fuso e renderizar a rota de novo (LLD, "Cookies do
 * cliente"). Não regrava quando o cookie já tem o fuso do navegador: o servidor recusou aquele
 * fuso, e renderizar de novo daria no mesmo, sem parar.
 */
export function shouldResyncTimeZone({ browser, server, cookie }: TimeZoneSyncInput): boolean {
  return Boolean(browser) && browser !== server && cookie !== browser;
}

/** O valor do cookie de fuso num `document.cookie`, decodificado. */
export function readTimeZoneCookie(cookieHeader: string): string | undefined {
  const entry = cookieHeader
    .split("; ")
    .find((part) => part.startsWith(`${TIME_ZONE_COOKIE}=`));
  return entry ? decodeURIComponent(entry.slice(TIME_ZONE_COOKIE.length + 1)) : undefined;
}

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
