import type { ClientToServerEvents, ServerToClientEvents } from 'chat-events';
import type { Server, Socket } from 'socket.io';
import type { SessionPerson } from '../sessions/sessions.service.js';

/** O que o handshake grava em `socket.data`: a Sessão e a Pessoa verificadas. */
export interface SocketData {
  sessionId: string;
  person: SessionPerson;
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

/** Sala com a aba de uma Sessão. */
export function sessionRoom(sessionId: string): string {
  return `session:${sessionId}`;
}
