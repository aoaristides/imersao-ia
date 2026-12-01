"use client";

import type { ClientToServerEvents, ServerToClientEvents } from "chat-events";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { bindConnection, type ConnectionSocket, type RealtimeState } from "@/app/utils/realtime-connection";
import { sessionExpiredPathFor } from "@/app/utils/return-path";

export type RealtimeSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export type { RealtimeState };

type RealtimeContextValue = {
  /** Estado da conexão desta aba. */
  state: RealtimeState;
  /**
   * O socket único desta aba, tipado pelo pacote `chat-events`. Só existe no cliente: chame de um
   * efeito ou de um manipulador, nunca durante a renderização.
   */
  getSocket: () => RealtimeSocket;
  /** Assina um evento da API. Devolve a função que cancela a assinatura. */
  subscribe: <E extends keyof ServerToClientEvents>(
    event: E,
    handler: ServerToClientEvents[E],
  ) => () => void;
};

const RealtimeContext = createContext<RealtimeContextValue | null>(null);

type RealtimeProviderProps = {
  /** Endereço da API do chat, lido no servidor (`CHAT_API_PUBLIC_URL`). */
  chatApiUrl: string;
  children: React.ReactNode;
};

/**
 * Abre um socket só por aba, direto na API do chat, e o mantém entre as trocas de Conversa. O
 * cookie de sessão vai no handshake. A regra de conexão (Sessão recusada, retry, offline) está em
 * `bindConnection`: sem Sessão, a aba vai para "Entrar" pela rota que apaga o cookie.
 */
export function RealtimeProvider({ chatApiUrl, children }: RealtimeProviderProps) {
  const socketRef = useRef<RealtimeSocket | null>(null);
  const [state, setState] = useState<RealtimeState>("connecting");

  // O socket nasce só no cliente (nunca na renderização no servidor), na primeira chamada.
  const getSocket = useCallback((): RealtimeSocket => {
    if (!socketRef.current) {
      socketRef.current = io(chatApiUrl, {
        transports: ["websocket"],
        withCredentials: true,
        autoConnect: false,
      });
    }
    return socketRef.current;
  }, [chatApiUrl]);

  useEffect(() => {
    return bindConnection(getSocket() as unknown as ConnectionSocket, {
      onState: setState,
      onUnauthenticated: () => {
        window.location.assign(
          sessionExpiredPathFor(window.location.pathname + window.location.search),
        );
      },
      target: window,
    });
  }, [getSocket]);

  const subscribe = useCallback<RealtimeContextValue["subscribe"]>(
    (event, handler) => {
      // O tipo de `on` não aceita o evento genérico; o par evento/handler já vem garantido pela assinatura.
      const untyped = getSocket() as unknown as Socket;
      const listener = handler as (...args: unknown[]) => void;
      untyped.on(event as string, listener);
      return () => {
        untyped.off(event as string, listener);
      };
    },
    [getSocket],
  );

  const value = useMemo<RealtimeContextValue>(
    () => ({ state, getSocket, subscribe }),
    [state, getSocket, subscribe],
  );

  return (
    // `contents` não cria caixa: o atributo só deixa os testes esperarem a conexão sem olhar a rede.
    <div className="contents" data-realtime={state}>
      <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>
    </div>
  );
}

/** O estado da conexão desta aba, o socket tipado e a assinatura de eventos. */
export function useRealtime(): RealtimeContextValue {
  const value = useContext(RealtimeContext);
  if (!value) {
    throw new Error("useRealtime só funciona dentro do RealtimeProvider.");
  }
  return value;
}
