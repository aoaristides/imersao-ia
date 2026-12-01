// Contrato dos eventos do WebSocket (spec da F03, "Eventos"). Só tipos: o pacote não tem código de
// execução. Os campos ficam em `snake_case`, como no REST.

/** A Mensagem como a API do chat a mostra, no REST e nos eventos. */
export interface MessagePayload {
  id: string;
  conversation_id: string;
  client_id: string;
  author: { id: string; name: string };
  body: string;
  created_at: string;
}

/** Os tipos de Conversa que existem: o Canal público e o Canal privado. */
export type ConversationKind = "public_channel" | "private_channel";

/** A Conversa como a API do chat a mostra, no REST e nos eventos. */
export interface ConversationPayload {
  id: string;
  kind: ConversationKind;
  name: string | null;
  topic: string | null;
  member_count: number;
}

/**
 * `conversation.member_added`: Membros entraram na Conversa. `person_ids` são as Pessoas que
 * entraram agora; `event_id` é o cursor, ausente se o Redis falhou.
 */
export interface ConversationMemberAddedEvent {
  event_id?: string;
  conversation: ConversationPayload;
  person_ids: string[];
}

/** Quem está digitando, como as outras abas recebem. */
export interface TypingPerson {
  id: string;
  name: string;
}

/** Resposta de `conversation.open`: `ok` ou a Conversa que a Pessoa não pode abrir. */
export type ConversationOpenAck = { ok: true } | { ok: false; code: "conversation_not_found" };

/** `message.created`: `event_id` é o cursor, ausente se o Redis falhou. */
export interface MessageCreatedEvent {
  event_id?: string;
  message: MessagePayload;
}

/**
 * `sync`: o cursor atual da Pessoa (`<época>:<id>`, com `<época>:0-0` para o stream vazio; nulo só
 * com o Redis fora) e se o cliente deve recarregar tudo (`reset`).
 */
export interface SyncEvent {
  cursor: string | null;
  reset: boolean;
}

/** `typing.start` e `typing.stop` enviados pela aba. */
export interface TypingFromClient {
  conversation_id: string;
}

/** `typing.start` e `typing.stop` repassados às outras abas. */
export interface TypingToClients {
  conversation_id: string;
  person: TypingPerson;
}

/** Carga do `auth` do handshake. */
export interface HandshakeAuth {
  cursor?: string;
}

/** Eventos da API para a aba. */
export interface ServerToClientEvents {
  "message.created": (event: MessageCreatedEvent) => void;
  "conversation.member_added": (event: ConversationMemberAddedEvent) => void;
  sync: (event: SyncEvent) => void;
  "session.ended": () => void;
  "typing.start": (event: TypingToClients) => void;
  "typing.stop": (event: TypingToClients) => void;
}

/** Eventos da aba para a API. */
export interface ClientToServerEvents {
  "conversation.open": (
    payload: { conversation_id: string },
    ack: (response: ConversationOpenAck) => void,
  ) => void;
  "conversation.close": (payload: { conversation_id: string }) => void;
  "typing.start": (payload: TypingFromClient) => void;
  "typing.stop": (payload: TypingFromClient) => void;
}
