import type { ConversationMemberAddedEvent } from "chat-events";
import type { Conversation } from "@/app/services/chat-api";
import { compareConversationNames } from "@/app/utils/name-order";

/** O `conversation.member_added` na forma do web: a Conversa em `camelCase`. */
export type ConversationAdded = { conversation: Conversation; personIds: string[] };

/** O evento do WebSocket (`snake_case`) na forma do web. */
export function conversationAddedFromEvent(event: ConversationMemberAddedEvent): ConversationAdded {
  const { conversation } = event;
  return {
    conversation: {
      id: conversation.id,
      kind: conversation.kind,
      name: conversation.name,
      topic: conversation.topic,
      memberCount: conversation.member_count,
    },
    personIds: event.person_ids,
  };
}

/**
 * Reaplica, em ordem, os eventos que chegaram enquanto a lista era lida de novo: a leitura pode
 * ter sido feita antes deles, e sem isto o resultado a apagaria o que o evento já mostrou.
 */
export function replayConversationsAdded(
  list: Conversation[],
  events: ConversationAdded[],
  personId: string,
): Conversation[] {
  return events.reduce((current, event) => applyConversationAdded(current, event, personId), list);
}

/**
 * Aplica `conversation.member_added` à lista de Conversas da barra lateral (spec da F04, "Lista de
 * Conversas no cliente"). Com a Pessoa da aba em `personIds`, a Conversa entra na ordem alfabética
 * da API (um id que já está na lista não se repete, e só atualiza o `memberCount`); sem ela, só o
 * `memberCount` de uma Conversa que está na lista muda, e uma Conversa fora da lista não entra.
 * O `memberCount` nunca diminui: com adições simultâneas, o evento mais antigo pode chegar depois
 * do mais novo, e Membros não saem nesta funcionalidade, então vale o maior entre a lista e o evento.
 */
export function applyConversationAdded(
  list: Conversation[],
  { conversation, personIds }: ConversationAdded,
  personId: string,
): Conversation[] {
  const isInList = list.some((item) => item.id === conversation.id);
  if (isInList) {
    return list.map((item) =>
      item.id === conversation.id
        ? { ...item, memberCount: Math.max(item.memberCount, conversation.memberCount) }
        : item,
    );
  }
  if (!personIds.includes(personId)) {
    return list;
  }
  const position = list.findIndex((item) => compareConversationNames(item.name, conversation.name) > 0);
  return position === -1
    ? [...list, conversation]
    : [...list.slice(0, position), conversation, ...list.slice(position)];
}
