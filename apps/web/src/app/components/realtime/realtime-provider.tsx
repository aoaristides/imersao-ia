"use client";

import type { ClientToServerEvents, ServerToClientEvents } from "chat-events";
import { createContext, useContext, useEffect, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { reconnectDelayMs } from "@/app/utils/reconnect-delay";
import { sessionExpiredPathFor } from "@/app/utils/return-path";

export type RealtimeSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export type RealtimeState = "connecting" | "connected" | "disconnected";

type RealtimeContextValue = {
  /** Estado da conexão desta aba. */
  state: RealtimeState;
  /** O socket único desta aba, tipado pelo pacote `chat-events`. */
  socket: RealtimeSocket;
  /** Assina um evento da API. Devolve a função que cancela a assinatura. */
  subscribe: <E extends keyof ServerToClientEvents>(
    event: E,
    handler: ServerToClientEvents[E],
  ) => () => void;
};

const RealtimeContext = createContext<RealtimeContextValue | null>(null);

/** Mensagem do `connect_error` quando a Sessão não vale (a API recusa o handshake com ela). */
const UNAUTHENTICATED = "unauthenticated";

type RealtimeProviderProps = {
  /** Endereço da API do chat, lido no servidor (`CHAT_API_PUBLIC_URL`). */
  chatApiUrl: string;
  children: React.ReactNode;
};

/**
 * Abre um socket só por aba, direto na API do chat, e o mantém entre as trocas de Conversa. O
 * cookie de sessão vai no handshake. Sem Sessão (`unauthenticated`), a aba vai para "Entrar" pela
 * rota que apaga o cookie; outra falha do handshake tenta `connect()` de novo, porque o cliente
 * desiste depois de um `connect_error`.
 */
export function RealtimeProvider({ chatApiUrl, children }: RealtimeProviderProps) {
  const [socket] = useState<RealtimeSocket>(() =>
    io(chatApiUrl, { transports: ["websocket"], withCredentials: true, autoConnect: false }),
  );
  const [state, setState] = useState<RealtimeState>("connecting");

  useEffect(() => {
    let attempt = 0;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    function onConnect() {
      attempt = 0;
      setState("connected");
    }

    function onDisconnect(reason: Socket.DisconnectReason) {
      setState("disconnected");
      // Desconectado pelo servidor, o cliente não reconecta sozinho.
      if (reason === "io server disconnect") {
        socket.connect();
      }
    }

    function onConnectError(error: Error) {
      if (error.message === UNAUTHENTICATED) {
        window.location.assign(
          sessionExpiredPathFor(window.location.pathname + window.location.search),
        );
        return;
      }
      setState("disconnected");
      // Com o gerenciador reconectando, `connect()` é no-op; senão, tenta de novo depois de uma espera.
      clearTimeout(retryTimer);
      retryTimer = setTimeout(() => {
        setState("connecting");
        socket.connect();
      }, reconnectDelayMs(attempt++));
    }

    function onReconnectAttempt() {
      setState("connecting");
    }

    // O cliente ignora o `offline` do navegador quando o host é `localhost`: a aba o escuta.
    function onOffline() {
      socket.disconnect();
    }
    function onOnline() {
      setState("connecting");
      socket.connect();
    }

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onConnectError);
    socket.io.on("reconnect_attempt", onReconnectAttempt);
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    socket.connect();

    return () => {
      clearTimeout(retryTimer);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("connect_error", onConnectError);
      socket.io.off("reconnect_attempt", onReconnectAttempt);
      socket.disconnect();
    };
  }, [socket]);

  const value: RealtimeContextValue = {
    state,
    socket,
    subscribe: (event, handler) => {
      // O tipo de `on` não aceita o evento genérico; o par evento/handler já vem garantido pela assinatura.
      const untyped: Socket = socket as unknown as Socket;
      const listener = handler as (...args: unknown[]) => void;
      untyped.on(event as string, listener);
      return () => {
        untyped.off(event as string, listener);
      };
    },
  };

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
