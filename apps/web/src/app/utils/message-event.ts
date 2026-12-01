import type { MessagePayload } from "chat-events";
import type { Message } from "@/app/services/chat-api";
import { initials } from "@/app/utils/initials";

/**
 * A Mensagem como a API a mostra (REST e evento `message.created`) na forma do web: campos em
 * `camelCase` e as iniciais do autor. O service do BFF e o provedor de tempo real usam esta função.
 */
export function messageFromPayload(payload: MessagePayload): Message {
  return {
    id: payload.id,
    conversationId: payload.conversation_id,
    clientId: payload.client_id,
    author: {
      id: payload.author.id,
      name: payload.author.name,
      initials: initials(payload.author.name),
    },
    body: payload.body,
    createdAt: payload.created_at,
  };
}
