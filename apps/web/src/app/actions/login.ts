"use server";

import { redirect } from "next/navigation";
import { login, logout } from "@/app/services/chat-api";
import { getSessionToken, setSessionCookie } from "@/app/services/session-cookie";
import { safeReturnPath } from "@/app/utils/return-path";
import { type LoginFieldErrors, validateLogin } from "@/app/utils/login-validation";

export type LoginState =
  | { status: "idle"; email: string }
  | { status: "invalid_input"; email: string; fieldErrors: LoginFieldErrors }
  | { status: "invalid_credentials"; email: string }
  | { status: "too_many_attempts"; email: string }
  | { status: "failure"; email: string };

/** Server Action de "Entrar": valida, chama a API pelo service e grava o cookie de sessão. */
export async function loginAction(_previous: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");

  // A mesma validação do formulário; com erro, a API nem é chamada.
  const fieldErrors = validateLogin({ email, password });
  if (Object.keys(fieldErrors).length > 0) {
    return { status: "invalid_input", email, fieldErrors };
  }

  const previousToken = await getSessionToken();
  const result = await login(email, password);
  if (result.status === "ok") {
    // Encerra a Sessão do cookie anterior, de melhor esforço: o resultado não muda o login
    // (LLD, "Sessão e login", "Entrar").
    if (previousToken && previousToken !== result.token) {
      await logout(previousToken);
    }
    await setSessionCookie(result.token);
    redirect(safeReturnPath(String(formData.get("para") ?? "")));
  }
  return { status: result.status, email };
}
