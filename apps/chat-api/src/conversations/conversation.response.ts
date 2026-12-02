import type { Conversation } from './conversation.entity.js';

/** A Conversa como a API a mostra (campos em `snake_case`). */
export interface ConversationResponse {
  id: string;
  kind: string;
  name: string | null;
  topic: string | null;
  member_count: number;
}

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
