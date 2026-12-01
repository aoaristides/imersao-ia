import type { ClientToServerEvents, ServerToClientEvents } from 'chat-events';
import type { Server, Socket } from 'socket.io';
import type { SessionPerson } from '../sessions/sessions.service.js';

/** O que o handshake grava em `socket.data`: a Sessão e a Pessoa verificadas. */
export interface SocketData {
  sessionId: string;
  /** O token do cookie, para a reconferência verificar a Sessão de novo. Nunca vai ao cliente. */
  token: string;
  person: SessionPerson;
  /** A Conversa que esta aba abriu (`conversation.open`), a única em cuja sala ela está. */
  conversationId?: string;
  /**
   * A Conversa do último `conversation.open` ainda em conferência. Vale o pedido mais novo: um
   * pedido que termina depois de outro ter chegado não põe o socket na sala.
   */
  requestedConversationId?: string;
}

export type RealtimeServer = Server<
  ClientToServerEvents,
  ServerToClientEvents,
  Record<string, never>,
  SocketData
>;

export type RealtimeSocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  Record<string, never>,
  SocketData
>;

/** Sala com todas as abas da Pessoa. */
export function personRoom(personId: string): string {
  return `person:${personId}`;
}

/** Sala das abas que abriram a Conversa: só ela recebe o "digitando". */
export function conversationRoom(conversationId: string): string {
  return `conversation:${conversationId}`;
}

/** Sala com a aba de uma Sessão. */
export function sessionRoom(sessionId: string): string {
  return `session:${sessionId}`;
}
