import { env } from "@/app/config/env";

/** Tempo limite de cada chamada à API do chat. */
const REQUEST_TIMEOUT_MS = 5000;

export type SessionPerson = { id: string; name: string; email: string };

export type LoginResult =
  | { status: "ok"; token: string; person: SessionPerson }
  | { status: "invalid_credentials" }
  | { status: "too_many_attempts" }
  | { status: "failure" };

export type CurrentPersonResult =
  | { status: "ok"; person: SessionPerson }
  | { status: "unauthenticated" }
  | { status: "failure" };

/** Chamada à API do chat. Falha de rede, tempo esgotado ou erro inesperado viram `failure`. */
async function request(path: string, init: RequestInit): Promise<Response | null> {
  try {
    return await fetch(`${env.CHAT_API_URL}${path}`, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    return null;
  }
}

/** Entra com e-mail e senha: `POST /v1/sessions`. */
export async function login(email: string, password: string): Promise<LoginResult> {
  const response = await request("/v1/sessions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

  if (response?.status === 201) {
    const body = (await response.json()) as { token: string; person: SessionPerson };
    return { status: "ok", token: body.token, person: body.person };
  }
  if (response?.status === 401) {
    return { status: "invalid_credentials" };
  }
  if (response?.status === 429) {
    return { status: "too_many_attempts" };
  }
  return { status: "failure" };
}

/** Verifica a Sessão: `GET /v1/sessions/current`, repassando o cookie como o navegador o mandou. */
export async function getCurrentPerson(sessionToken: string): Promise<CurrentPersonResult> {
  const response = await request("/v1/sessions/current", {
    headers: { Cookie: `${env.SESSION_COOKIE_NAME}=${sessionToken}` },
  });

  if (response?.status === 200) {
    const body = (await response.json()) as { person: SessionPerson };
    return { status: "ok", person: body.person };
  }
  if (response?.status === 401) {
    return { status: "unauthenticated" };
  }
  return { status: "failure" };
}

/** Sai: `DELETE /v1/sessions/current`. Devolve `false` se a API não confirmou (a Sessão pode já ter acabado). */
export async function logout(sessionToken: string): Promise<boolean> {
  const response = await request("/v1/sessions/current", {
    method: "DELETE",
    headers: { Cookie: `${env.SESSION_COOKIE_NAME}=${sessionToken}` },
  });
  return response?.status === 204;
}
