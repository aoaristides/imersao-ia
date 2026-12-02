"use client";

import type {
  ClientToServerEvents,
  ConversationMemberAddedEvent,
  MessageCreatedEvent,
  ServerToClientEvents,
  SyncEvent,
} from "chat-events";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import type { Message } from "@/app/services/chat-api";
import { type ConversationAdded, conversationAddedFromEvent } from "@/app/utils/conversation-list";
import { createEventSequencer, type EventSequencer } from "@/app/utils/event-cursor";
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
  /**
   * Verdadeiro se esta aba já recebeu algum `sync`. Quem assina depois disso perdeu os eventos que
   * o provedor aplicou antes e deve ler o que mostra de novo.
   */
  hasSynced: () => boolean;
  /** As últimas Mensagens recebidas nesta aba para a Conversa, em ordem de id (até 100). */
  recentMessages: (conversationId: string) => Message[];
};

export type RealtimeHandlers = {
  onMessage?: (message: Message) => void;
  /** Membros entraram numa Conversa (`conversation.member_added`), na forma do web. */
  onConversationAdded?: (event: ConversationAdded) => void;
  onSync?: (event: SyncEvent) => void;
};

/**
 * Os eventos guardados por Pessoa, com o nome de cada um: entram numa fila só, na ordem do cursor,
 * porque o cursor da aba é um só para todos os tipos.
 */
type StoredRealtimeEvent =
  | ({ name: "message.created" } & MessageCreatedEvent)
  | ({ name: "conversation.member_added" } & ConversationMemberAddedEvent);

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

  // Os assinantes e o buffer moram em refs: mudar um deles não renderiza o provedor de novo.
  const handlersRef = useRef(new Set<RealtimeHandlers>());
  const recentRef = useRef(new Map<string, Message[]>());
  const hasSyncedRef = useRef(false);

  // A ordem dos eventos e o cursor desta aba, em memória: ao reconectar, o cursor vai no handshake
  // e a API reenvia o que veio depois dele. Nasce na primeira chamada e fica pela vida da aba.
  const sequencerRef = useRef<EventSequencer<StoredRealtimeEvent> | null>(null);
  const getSequencer = useCallback((): EventSequencer<StoredRealtimeEvent> => {
    if (!sequencerRef.current) {
      sequencerRef.current = createEventSequencer<StoredRealtimeEvent>((event) => {
        if (event.name === "conversation.member_added") {
          const added = conversationAddedFromEvent(event);
          for (const handlers of [...handlersRef.current]) {
            handlers.onConversationAdded?.(added);
          }
          return;
        }
        const message = messageFromPayload(event.message);
        recentRef.current.set(
          message.conversationId,
          rememberMessage(recentRef.current.get(message.conversationId) ?? [], message),
        );
        for (const handlers of [...handlersRef.current]) {
          handlers.onMessage?.(message);
        }
      });
    }
    return sequencerRef.current;
  }, []);

  // O socket nasce só no cliente (nunca na renderização no servidor), na primeira chamada.
  const getSocket = useCallback((): RealtimeSocket => {
    if (!socketRef.current) {
      socketRef.current = io(chatApiUrl, {
        transports: ["websocket"],
        withCredentials: true,
        autoConnect: false,
        // Função: o Socket.IO a lê a cada tentativa de conexão, com o cursor do momento.
        auth: (send) => {
          const cursor = getSequencer().cursor();
          send(cursor ? { cursor } : {});
        },
      });
    }
    return socketRef.current;
  }, [chatApiUrl, getSequencer]);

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

  // Um listener por evento e por socket, para o buffer guardar toda Mensagem recebida desde a
  // conexão, mesmo sem Conversa aberta que a mostre. Até o `sync`, os eventos esperam no
  // sequenciador; o `sync` os aplica em ordem e só depois avisa as telas.
  useEffect(() => {
    const socket = getSocket();
    const sequencer = getSequencer();
    const onMessageCreated = (event: MessageCreatedEvent) =>
      sequencer.receive({ name: "message.created", ...event });
    const onConversationMemberAdded = (event: ConversationMemberAddedEvent) =>
      sequencer.receive({ name: "conversation.member_added", ...event });
    const onSyncEvent = (event: SyncEvent) => {
      sequencer.sync(event);
      hasSyncedRef.current = true;
      for (const handlers of [...handlersRef.current]) {
        handlers.onSync?.(event);
      }
    };
    const onDisconnect = () => sequencer.disconnect();
    socket.on("message.created", onMessageCreated);
    socket.on("conversation.member_added", onConversationMemberAdded);
    socket.on("sync", onSyncEvent);
    socket.on("disconnect", onDisconnect);
    return () => {
      socket.off("message.created", onMessageCreated);
      socket.off("conversation.member_added", onConversationMemberAdded);
      socket.off("sync", onSyncEvent);
      socket.off("disconnect", onDisconnect);
    };
  }, [getSocket, getSequencer]);

  const subscribe = useCallback<RealtimeContextValue["subscribe"]>((handlers) => {
    handlersRef.current.add(handlers);
    return () => {
      handlersRef.current.delete(handlers);
    };
  }, []);

  const hasSynced = useCallback(() => hasSyncedRef.current, []);

  const recentMessages = useCallback(
    (conversationId: string) => recentRef.current.get(conversationId) ?? [],
    [],
  );

  const value = useMemo<RealtimeContextValue>(
    () => ({ state, getSocket, subscribe, hasSynced, recentMessages }),
    [state, getSocket, subscribe, hasSynced, recentMessages],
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
