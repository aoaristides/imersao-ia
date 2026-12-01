import type { MessagePayload } from "chat-events";
import { cache } from "react";
import { env } from "@/app/config/env";
import { initials } from "@/app/utils/initials";
import { messageFromPayload } from "@/app/utils/message-event";

/** Tempo limite de cada chamada à API do chat. */
const REQUEST_TIMEOUT_MS = 5000;

export type SessionPerson = { id: string; name: string; email: string };

export type LoginResult =
  | { status: "ok"; token: string; person: SessionPerson }
  | { status: "invalid_credentials" }
  | { status: "too_many_attempts" }
  | { status: "failure" };

export type CurrentPersonResult =
  | { status: "ok"; person: SessionPerson }
  | { status: "unauthenticated" }
  | { status: "failure" };

/** Chamada à API do chat. Falha de rede, tempo esgotado ou erro inesperado viram `failure`. */
async function request(path: string, init: RequestInit): Promise<Response | null> {
  try {
    return await fetch(`${env.CHAT_API_URL}${path}`, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    return null;
  }
}

/** Entra com e-mail e senha: `POST /v1/sessions`. */
export async function login(email: string, password: string): Promise<LoginResult> {
  const response = await request("/v1/sessions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

  if (response?.status === 201) {
    const body = (await response.json()) as { token: string; person: SessionPerson };
    return { status: "ok", token: body.token, person: body.person };
  }
  if (response?.status === 401) {
    return { status: "invalid_credentials" };
  }
  if (response?.status === 429) {
    return { status: "too_many_attempts" };
  }
  return { status: "failure" };
}

/**
 * Verifica a Sessão: `GET /v1/sessions/current`, repassando o cookie como o navegador o mandou.
 * Memorizada por requisição (`cache` do React): o layout e a página leem a Pessoa numa chamada só.
 */
export const getCurrentPerson = cache(async function getCurrentPerson(
  sessionToken: string,
): Promise<CurrentPersonResult> {
  const response = await request("/v1/sessions/current", {
    headers: { Cookie: `${env.SESSION_COOKIE_NAME}=${sessionToken}` },
  });

  if (response?.status === 200) {
    const body = (await response.json()) as { person: SessionPerson };
    return { status: "ok", person: body.person };
  }
  if (response?.status === 401) {
    return { status: "unauthenticated" };
  }
  return { status: "failure" };
});

/** Sai: `DELETE /v1/sessions/current`. Devolve `false` se a API não confirmou (a Sessão pode já ter acabado). */
export async function logout(sessionToken: string): Promise<boolean> {
  const response = await request("/v1/sessions/current", {
    method: "DELETE",
    headers: { Cookie: `${env.SESSION_COOKIE_NAME}=${sessionToken}` },
  });
  return response?.status === 204;
}

/** Os tipos de Conversa que a web mostra: o Canal público e o Canal privado. */
export type ConversationKind = "public_channel" | "private_channel";

export type Conversation = {
  id: string;
  kind: ConversationKind;
  name: string | null;
  topic: string | null;
  memberCount: number;
};

/** A Conversa como a API a mostra (`snake_case`). */
type ApiConversation = {
  id: string;
  kind: ConversationKind;
  name: string | null;
  topic: string | null;
  member_count: number;
};

function toConversation(conversation: ApiConversation): Conversation {
  return {
    id: conversation.id,
    kind: conversation.kind,
    name: conversation.name,
    topic: conversation.topic,
    memberCount: conversation.member_count,
  };
}

export type MessageAuthor = { id: string; name: string; initials: string };

/** Mensagem gravada, com o autor e as iniciais dele calculadas no servidor. */
export type Message = {
  id: string;
  conversationId: string;
  clientId: string;
  author: MessageAuthor;
  body: string;
  createdAt: string;
};

export type MessagePage = { messages: Message[]; hasMore: boolean };

export type ListConversationsResult =
  | { status: "ok"; conversations: Conversation[] }
  | { status: "unauthenticated" }
  | { status: "failure" };

export type GetConversationResult =
  | { status: "ok"; conversation: Conversation }
  | { status: "unauthenticated" }
  | { status: "not_found" }
  | { status: "failure" };

export type ListLatestMessagesResult =
  | { status: "ok"; page: MessagePage }
  | { status: "unauthenticated" }
  | { status: "not_found" }
  | { status: "failure" };

export type SendMessageResult =
  | { status: "ok"; message: Message }
  | { status: "invalid" }
  | { status: "unauthenticated" }
  | { status: "not_found" }
  | { status: "failure" };

/** A Mensagem como a API a mostra; o dono do formato é o pacote `chat-events`. */
type ApiMessage = MessagePayload;

function toMessage(message: ApiMessage): Message {
  return messageFromPayload(message);
}

function authHeaders(sessionToken: string): Record<string, string> {
  return { Cookie: `${env.SESSION_COOKIE_NAME}=${sessionToken}` };
}

/** As Conversas de que a Pessoa é Membro: `GET /v1/conversations`. */
export async function listConversations(sessionToken: string): Promise<ListConversationsResult> {
  const response = await request("/v1/conversations", { headers: authHeaders(sessionToken) });

  if (response?.status === 200) {
    const body = (await response.json()) as { conversations: ApiConversation[] };
    return { status: "ok", conversations: body.conversations.map(toConversation) };
  }
  return response?.status === 401 ? { status: "unauthenticated" } : { status: "failure" };
}

/** Uma Conversa: `GET /v1/conversations/:id`. */
export async function getConversation(
  sessionToken: string,
  conversationId: string,
): Promise<GetConversationResult> {
  const response = await request(`/v1/conversations/${encodeURIComponent(conversationId)}`, {
    headers: authHeaders(sessionToken),
  });

  if (response?.status === 200) {
    const body = (await response.json()) as { conversation: ApiConversation };
    return { status: "ok", conversation: toConversation(body.conversation) };
  }
  if (response?.status === 404) {
    return { status: "not_found" };
  }
  return response?.status === 401 ? { status: "unauthenticated" } : { status: "failure" };
}

export type CreateChannelResult =
  | { status: "ok"; conversation: Conversation }
  | { status: "name_taken" }
  | { status: "invalid" }
  | { status: "unauthenticated" }
  | { status: "failure" };

/**
 * Cria um Canal, público ou privado: `POST /v1/conversations`. O `client_id` vem do cliente: o
 * reenvio dele devolve o Canal já criado, e não outro.
 */
export async function createChannel(
  sessionToken: string,
  input: { name: string; topic: string; clientId: string; isPrivate: boolean },
): Promise<CreateChannelResult> {
  const response = await request("/v1/conversations", {
    method: "POST",
    headers: { ...authHeaders(sessionToken), "Content-Type": "application/json" },
    body: JSON.stringify({
      kind: input.isPrivate ? "private_channel" : "public_channel",
      name: input.name,
      topic: input.topic,
      client_id: input.clientId,
    }),
  });

  if (response?.status === 201) {
    const body = (await response.json()) as { conversation: ApiConversation };
    return { status: "ok", conversation: toConversation(body.conversation) };
  }
  if (response?.status === 409) {
    return { status: "name_taken" };
  }
  if (response?.status === 400) {
    return { status: "invalid" };
  }
  return response?.status === 401 ? { status: "unauthenticated" } : { status: "failure" };
}

/** Uma Pessoa na busca: o nome e as iniciais, calculadas no servidor como as do autor da Mensagem. */
export type PersonOption = { id: string; name: string; initials: string };

export type SearchPeopleResult =
  | { status: "ok"; people: PersonOption[] }
  | { status: "invalid" }
  | { status: "unauthenticated" }
  | { status: "not_found" }
  | { status: "failure" };

/**
 * Busca Pessoas pelo nome que ainda não são Membros da Conversa `notMemberOf`: `GET /v1/people`.
 * Quem busca precisa ser Membro dela, senão a API responde 404.
 */
export async function searchPeople(
  sessionToken: string,
  options: { q: string; notMemberOf: string },
): Promise<SearchPeopleResult> {
  const query = new URLSearchParams({ q: options.q, not_member_of: options.notMemberOf });
  const response = await request(`/v1/people?${query.toString()}`, { headers: authHeaders(sessionToken) });

  if (response?.status === 200) {
    const body = (await response.json()) as { people: { id: string; name: string }[] };
    return {
      status: "ok",
      people: body.people.map((person) => ({ id: person.id, name: person.name, initials: initials(person.name) })),
    };
  }
  if (response?.status === 400) {
    return { status: "invalid" };
  }
  if (response?.status === 404) {
    return { status: "not_found" };
  }
  return response?.status === 401 ? { status: "unauthenticated" } : { status: "failure" };
}

export type ListMembersResult =
  | { status: "ok"; members: PersonOption[] }
  | { status: "unauthenticated" }
  | { status: "not_found" }
  | { status: "failure" };

/** Os Membros da Conversa, em ordem alfabética: `GET /v1/conversations/:id/members`. */
export async function listMembers(sessionToken: string, conversationId: string): Promise<ListMembersResult> {
  const response = await request(`/v1/conversations/${encodeURIComponent(conversationId)}/members`, {
    headers: authHeaders(sessionToken),
  });

  if (response?.status === 200) {
    const body = (await response.json()) as { members: { id: string; name: string }[] };
    return {
      status: "ok",
      members: body.members.map((member) => ({ id: member.id, name: member.name, initials: initials(member.name) })),
    };
  }
  if (response?.status === 404) {
    return { status: "not_found" };
  }
  return response?.status === 401 ? { status: "unauthenticated" } : { status: "failure" };
}

export type AddMembersResult =
  | { status: "ok"; addedPersonIds: string[]; memberCount: number }
  | { status: "invalid" }
  | { status: "not_editable" }
  | { status: "not_found" }
  | { status: "unauthenticated" }
  | { status: "failure" };

/** Adiciona Pessoas ao Canal privado: `POST /v1/conversations/:id/members`. */
export async function addMembers(
  sessionToken: string,
  conversationId: string,
  personIds: string[],
): Promise<AddMembersResult> {
  const response = await request(`/v1/conversations/${encodeURIComponent(conversationId)}/members`, {
    method: "POST",
    headers: { ...authHeaders(sessionToken), "Content-Type": "application/json" },
    body: JSON.stringify({ person_ids: personIds }),
  });

  if (response?.status === 200) {
    const body = (await response.json()) as { added_person_ids: string[]; member_count: number };
    return { status: "ok", addedPersonIds: body.added_person_ids, memberCount: body.member_count };
  }
  if (response?.status === 400) {
    return { status: "invalid" };
  }
  if (response?.status === 404) {
    return { status: "not_found" };
  }
  if (response?.status === 409) {
    return { status: "not_editable" };
  }
  return response?.status === 401 ? { status: "unauthenticated" } : { status: "failure" };
}

/**
 * Uma página do histórico: `GET /v1/conversations/:id/messages`. Sem `before`, a mais recente; com
 * ele, as Mensagens anteriores à Mensagem de id `before`.
 */
export async function listMessages(
  sessionToken: string,
  conversationId: string,
  options: { before?: string } = {},
): Promise<ListLatestMessagesResult> {
  const query = options.before ? `?before=${encodeURIComponent(options.before)}` : "";
  const response = await request(
    `/v1/conversations/${encodeURIComponent(conversationId)}/messages${query}`,
    { headers: authHeaders(sessionToken) },
  );

  if (response?.status === 200) {
    const body = (await response.json()) as { messages: ApiMessage[]; has_more: boolean };
    return { status: "ok", page: { messages: body.messages.map(toMessage), hasMore: body.has_more } };
  }
  if (response?.status === 404) {
    return { status: "not_found" };
  }
  return response?.status === 401 ? { status: "unauthenticated" } : { status: "failure" };
}

/** Envia uma Mensagem: `POST /v1/conversations/:id/messages`. */
export async function sendMessage(
  sessionToken: string,
  conversationId: string,
  clientId: string,
  body: string,
): Promise<SendMessageResult> {
  const response = await request(
    `/v1/conversations/${encodeURIComponent(conversationId)}/messages`,
    {
      method: "POST",
      headers: { ...authHeaders(sessionToken), "Content-Type": "application/json" },
      body: JSON.stringify({ client_id: clientId, body }),
    },
  );

  if (response?.status === 201) {
    const result = (await response.json()) as { message: ApiMessage };
    return { status: "ok", message: toMessage(result.message) };
  }
  if (response?.status === 400) {
    return { status: "invalid" };
  }
  if (response?.status === 404) {
    return { status: "not_found" };
  }
  return response?.status === 401 ? { status: "unauthenticated" } : { status: "failure" };
}

/** A página mais recente do histórico. */
export function listLatestMessages(
  sessionToken: string,
  conversationId: string,
): Promise<ListLatestMessagesResult> {
  return listMessages(sessionToken, conversationId);
}
