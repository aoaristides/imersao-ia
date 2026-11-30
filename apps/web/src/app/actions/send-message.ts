"use server";

import { type Message, sendMessage } from "@/app/services/chat-api";
import { getSessionToken } from "@/app/services/session-cookie";
import { canSendText, normalizeMessageText } from "@/app/utils/message-text";

export type SendMessageInput = { conversationId: string; clientId: string; body: string };

export type SendMessageActionResult =
  | { kind: "ok"; message: Message }
  | { kind: "invalid" }
  | { kind: "not_found" }
  | { kind: "unauthenticated" }
  | { kind: "failure" };

/**
 * Server Action de enviar: valida o texto como a API (sem as pontas, não vazio, até 4000 pontos
 * de código) e chama a API pelo service. O `client_id` vem do cliente, para o reenvio não duplicar.
 */
export async function sendMessageAction(input: SendMessageInput): Promise<SendMessageActionResult> {
  const body = normalizeMessageText(String(input.body ?? ""));
  if (!canSendText(body)) {
    return { kind: "invalid" };
  }

  const token = await getSessionToken();
  if (!token) {
    return { kind: "unauthenticated" };
  }
  const result = await sendMessage(
    token,
    String(input.conversationId),
    String(input.clientId),
    body,
  );
  return result.status === "ok" ? { kind: "ok", message: result.message } : { kind: result.status };
}
