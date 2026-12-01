import type { ConversationPayload } from 'chat-events';
import type { Conversation } from './conversation.entity.js';

/**
 * A Conversa como a API a mostra (campos em `snake_case`). O dono do formato é o pacote
 * `chat-events`, que o WebSocket também usa: o `tsc` acusa se a API divergir dele.
 */
export type ConversationResponse = ConversationPayload;

export function toConversationResponse(
  conversation: Conversation,
  memberCount: number,
): ConversationResponse {
  return {
    id: conversation.id,
    kind: conversation.kind,
    name: conversation.name,
    topic: conversation.topic,
    member_count: memberCount,
  };
}
