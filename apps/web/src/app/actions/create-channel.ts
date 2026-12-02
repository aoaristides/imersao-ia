"use server";

import { type Conversation, createChannel } from "@/app/services/chat-api";
import { getSessionToken } from "@/app/services/session-cookie";
import { isValidChannelName, normalizeChannelNameInput, normalizeTopicInput } from "@/app/utils/channel-name";

export type CreateChannelInput = { name: string; topic: string; clientId: string; isPrivate: boolean };

export type CreateChannelActionResult =
  | { kind: "ok"; conversation: Conversation }
  | { kind: "name_taken" }
  | { kind: "invalid" }
  | { kind: "unauthenticated" }
  | { kind: "failure" };

/**
 * Server Action de criar um Canal, público ou privado (`isPrivate`): ajusta o nome e o Tópico pelas mesmas funções da tela e
 * chama a API pelo service. O `client_id` nasce no cliente, uma vez por diálogo aberto, e a nova
 * tentativa depois de uma falha o reenvia, para a API não criar dois Canais.
 */
export async function createChannelAction(input: CreateChannelInput): Promise<CreateChannelActionResult> {
  const name = normalizeChannelNameInput(String(input.name ?? ""));
  if (!isValidChannelName(name)) {
    return { kind: "invalid" };
  }
  const topic = normalizeTopicInput(String(input.topic ?? "")).trim();

  const token = await getSessionToken();
  if (!token) {
    return { kind: "unauthenticated" };
  }
  const result = await createChannel(token, {
    name,
    topic,
    clientId: String(input.clientId),
    isPrivate: input.isPrivate === true,
  });
  return result.status === "ok" ? { kind: "ok", conversation: result.conversation } : { kind: result.status };
}
