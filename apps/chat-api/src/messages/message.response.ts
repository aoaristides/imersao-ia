import type { MessagePayload } from 'chat-events';
import type { Message } from './message.entity.js';

/**
 * A Mensagem como a API a mostra (campos em `snake_case`). O dono do formato é o pacote
 * `chat-events`, que o WebSocket também usa: o `tsc` acusa se a API divergir dele.
 */
export type MessageResponse = MessagePayload;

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
