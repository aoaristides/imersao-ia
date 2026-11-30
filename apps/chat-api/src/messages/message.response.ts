import type { Message } from './message.entity.js';

/** A Mensagem como a API a mostra (campos em `snake_case`). */
export interface MessageResponse {
  id: string;
  conversation_id: string;
  client_id: string;
  author: { id: string; name: string };
  body: string;
  created_at: string;
}

export function toMessageResponse(
  message: Message,
  author: { id: string; name: string },
): MessageResponse {
  return {
    id: message.id,
    conversation_id: message.conversationId,
    client_id: message.clientId,
    author: { id: author.id, name: author.name },
    body: message.body,
    created_at: message.createdAt.toISOString(),
  };
}
