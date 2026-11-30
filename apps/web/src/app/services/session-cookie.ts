import { cookies } from "next/headers";
import { env } from "@/app/config/env";

/** Validade do cookie de sessão: 400 dias, o teto do Chrome (LLD, "Valores e configuração"). */
export const SESSION_COOKIE_MAX_AGE_SECONDS = 400 * 24 * 60 * 60;

/** Atributos do cookie de sessão (LLD, "Segurança"). */
export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: env.SESSION_COOKIE_SECURE,
    sameSite: "lax" as const,
    path: "/",
    domain: env.SESSION_COOKIE_DOMAIN,
  };
}

/** O token da Sessão, se o navegador mandou o cookie. */
export async function getSessionToken(): Promise<string | undefined> {
  return (await cookies()).get(env.SESSION_COOKIE_NAME)?.value;
}

/** Grava o cookie de sessão. Só vale em Server Action ou Route Handler. */
export async function setSessionCookie(token: string): Promise<void> {
  (await cookies()).set(env.SESSION_COOKIE_NAME, token, {
    ...sessionCookieOptions(),
    maxAge: SESSION_COOKIE_MAX_AGE_SECONDS,
  });
}

/** Apaga o cookie de sessão, com os mesmos atributos com que foi gravado. */
export async function clearSessionCookie(): Promise<void> {
  (await cookies()).set(env.SESSION_COOKIE_NAME, "", { ...sessionCookieOptions(), maxAge: 0 });
}
