"use server";

import { redirect } from "next/navigation";
import { logout } from "@/app/services/chat-api";
import { clearSessionCookie, getSessionToken } from "@/app/services/session-cookie";

/**
 * Server Action de "Sair": apaga a Sessão na API pelo service, apaga o cookie e leva a
 * "Entrar". Se a API falhar, o cookie é apagado do mesmo jeito.
 */
export async function logoutAction(): Promise<void> {
  const token = await getSessionToken();
  if (token) {
    await logout(token);
  }
  await clearSessionCookie();
  redirect("/entrar");
}
