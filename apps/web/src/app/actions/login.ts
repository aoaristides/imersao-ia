"use server";

import { redirect } from "next/navigation";
import { login } from "@/app/services/chat-api";
import { setSessionCookie } from "@/app/services/session-cookie";

export type LoginState = {
  status: "idle" | "invalid_credentials" | "failure";
  /** O e-mail enviado, para o formulário não o apagar. */
  email: string;
};

/** Server Action de "Entrar": chama a API pelo service e grava o cookie de sessão. */
export async function loginAction(_previous: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  if (!email.trim() || !password) {
    return { status: "idle", email };
  }

  const result = await login(email, password);
  if (result.status === "ok") {
    await setSessionCookie(result.token);
    redirect("/");
  }
  return { status: result.status, email };
}
