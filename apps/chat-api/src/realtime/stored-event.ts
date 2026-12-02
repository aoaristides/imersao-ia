import type {
  ConversationMemberAddedEvent,
  ConversationPayload,
  MessageCreatedEvent,
  MessagePayload,
} from 'chat-events';

/** O evento como fica guardado no stream da Pessoa e é reenviado na reconexão. */
export type StoredEvent =
  | { type: 'message.created'; message: MessagePayload }
  | {
      type: 'conversation.member_added';
      conversation: ConversationPayload;
      person_ids: string[];
    };

/** Onde emitir: um socket ou a sala de uma Pessoa. */
interface StoredEventTarget {
  emit(event: never, ...args: never[]): unknown;
}

/**
 * Emite o evento guardado com o nome e a carga do contrato (`chat-events`), com o `event_id` (o
 * cursor) quando o Redis o deu. O socket e a sala têm o mesmo `emit` tipado por nome de evento, e o
 * `switch` escolhe o par certo de nome e carga; o `satisfies` faz o compilador conferir cada carga
 * contra o contrato.
 */
export function emitStoredEvent(
  target: StoredEventTarget,
  event: StoredEvent,
  eventId: string | undefined,
): void {
  const emit = target.emit.bind(target) as (
    name: string,
    payload: unknown,
  ) => void;
  const withId = eventId === undefined ? {} : { event_id: eventId };
  switch (event.type) {
    case 'message.created':
      emit('message.created', {
        ...withId,
        message: event.message,
      } satisfies MessageCreatedEvent);
      return;
    case 'conversation.member_added':
      emit('conversation.member_added', {
        ...withId,
        conversation: event.conversation,
        person_ids: event.person_ids,
      } satisfies ConversationMemberAddedEvent);
      return;
  }
}
