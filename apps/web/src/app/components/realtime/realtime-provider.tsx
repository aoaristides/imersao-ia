"use client";

import type { ClientToServerEvents, MessageCreatedEvent, ServerToClientEvents, SyncEvent } from "chat-events";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import type { Message } from "@/app/services/chat-api";
import { messageFromPayload } from "@/app/utils/message-event";
import { bindConnection, type ConnectionSocket, type RealtimeState } from "@/app/utils/realtime-connection";
import { rememberMessage } from "@/app/utils/recent-messages";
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
  /**
   * Assina os eventos que as telas aplicam: a Mensagem criada (já na forma do web) e o `sync`.
   * Devolve a função que cancela a assinatura.
   */
  subscribe: (handlers: RealtimeHandlers) => () => void;
  /** As últimas Mensagens recebidas nesta aba para a Conversa, em ordem de id (até 100). */
  recentMessages: (conversationId: string) => Message[];
};

export type RealtimeHandlers = {
  onMessage?: (message: Message) => void;
  onSync?: (event: SyncEvent) => void;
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

  // Os assinantes e o buffer moram em refs: mudar um deles não renderiza o provedor de novo.
  const handlersRef = useRef(new Set<RealtimeHandlers>());
  const recentRef = useRef(new Map<string, Message[]>());

  // Um listener por evento e por socket, para o buffer guardar toda Mensagem recebida desde a
  // conexão, mesmo sem Conversa aberta que a mostre.
  useEffect(() => {
    const socket = getSocket();
    const onMessageCreated = ({ message: payload }: MessageCreatedEvent) => {
      const message = messageFromPayload(payload);
      recentRef.current.set(
        message.conversationId,
        rememberMessage(recentRef.current.get(message.conversationId) ?? [], message),
      );
      for (const handlers of [...handlersRef.current]) {
        handlers.onMessage?.(message);
      }
    };
    const onSyncEvent = (event: SyncEvent) => {
      for (const handlers of [...handlersRef.current]) {
        handlers.onSync?.(event);
      }
    };
    socket.on("message.created", onMessageCreated);
    socket.on("sync", onSyncEvent);
    return () => {
      socket.off("message.created", onMessageCreated);
      socket.off("sync", onSyncEvent);
    };
  }, [getSocket]);

  const subscribe = useCallback<RealtimeContextValue["subscribe"]>((handlers) => {
    handlersRef.current.add(handlers);
    return () => {
      handlersRef.current.delete(handlers);
    };
  }, []);

  const recentMessages = useCallback(
    (conversationId: string) => recentRef.current.get(conversationId) ?? [],
    [],
  );

  const value = useMemo<RealtimeContextValue>(
    () => ({ state, getSocket, subscribe, recentMessages }),
    [state, getSocket, subscribe, recentMessages],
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
