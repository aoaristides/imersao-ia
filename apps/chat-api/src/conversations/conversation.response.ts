import type { Conversation } from './conversation.entity.js';

/** A Conversa como a API a mostra (campos em `snake_case`). */
export interface ConversationResponse {
  id: string;
  kind: string;
  name: string | null;
  topic: string | null;
}

export function toConversationResponse(
  conversation: Conversation,
): ConversationResponse {
  return {
    id: conversation.id,
    kind: conversation.kind,
    name: conversation.name,
    topic: conversation.topic,
  };
}
