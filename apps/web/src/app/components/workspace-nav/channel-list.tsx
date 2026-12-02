"use client";

import { useEffect, useRef } from "react";
import useSWR from "swr";
import { useRealtime } from "@/app/components/realtime/realtime-provider";
import { AddChannelAction } from "@/app/components/workspace-nav/add-channel-action";
import { SidebarRow } from "@/app/components/workspace-nav/sidebar-row";
import { SidebarSection } from "@/app/components/workspace-nav/sidebar-section";
import type { Conversation } from "@/app/services/chat-api";
import {
  applyConversationAdded,
  type ConversationAdded,
  replayConversationsAdded,
} from "@/app/utils/conversation-list";
import { reconnectDelayMs } from "@/app/utils/reconnect-delay";
import { retryWithBackoff } from "@/app/utils/retry";
import { sessionExpiredPathFor } from "@/app/utils/return-path";

/** A rota do BFF que lê a lista, e a primeira parte da chave dela no cache do SWR. */
const CONVERSATIONS_PATH = "/api/conversations";

/** Tentativas extras ao ler a lista de novo depois de um `sync` com `reset`. */
const RELOAD_RETRIES = 3;

/**
 * Lê a lista pela rota do BFF. Um 401 leva a "Entrar" e devolve `null`, sem tentar de novo: a aba
 * está saindo.
 */
async function fetchConversations(): Promise<Conversation[] | null> {
  const response = await fetch(CONVERSATIONS_PATH);
  if (response.status === 401) {
    window.location.assign(sessionExpiredPathFor(window.location.pathname + window.location.search));
    return null;
  }
  if (!response.ok) {
    throw new Error(`Falha ao carregar as conversas (${response.status}).`);
  }
  return ((await response.json()) as { conversations: Conversation[] }).conversations;
}

type ChannelListProps = {
  /** A lista que o Server Component leu: o ponto de partida do cache. */
  initialConversations: Conversation[];
  /** A Pessoa da Sessão: o evento só insere a Conversa se ela está entre as que entraram. */
  personId: string;
};

/**
 * A seção "Canais" da barra lateral. A lista mora no cache do SWR, com a do servidor como
 * `fallbackData`: o `conversation.member_added` do provedor de tempo real a atualiza sem nova
 * requisição e o `sync` com `reset` a lê de novo. Nada do que chega abre a Conversa nem muda o foco.
 *
 * - A chave leva a Pessoa: o cache é global, e outra Pessoa que entre nesta aba sem recarregar não
 *   enxerga a lista da anterior. As duas cópias da barra lateral (a fixa e a da gaveta) usam o
 *   mesmo cache.
 * - Quando o servidor renderiza a lista de novo (`router.refresh`), ela substitui a do cache.
 * - Os eventos que chegam enquanto a leitura do `reset` corre são reaplicados sobre o resultado.
 * - Quem monta depois de o provedor já ter recebido um `sync` perdeu os eventos que ele aplicou
 *   antes de haver assinante, e por isso lê a lista de novo ao montar.
 */
export function ChannelList({ initialConversations, personId }: ChannelListProps) {
  const realtime = useRealtime();
  const { data, mutate } = useSWR<Conversation[]>([CONVERSATIONS_PATH, personId], null, {
    fallbackData: initialConversations,
    // A lista nunca vai à rede por conta própria: só pela leitura do `reset` (sem fetcher aqui).
    revalidateOnMount: false,
    revalidateIfStale: false,
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    shouldRetryOnError: false,
  });
  const conversations = data ?? initialConversations;

  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // O servidor renderizou a lista de novo: vale a nova, e não a que o cache guarda.
  const previousInitialRef = useRef(initialConversations);
  useEffect(() => {
    if (previousInitialRef.current !== initialConversations) {
      previousInitialRef.current = initialConversations;
      void mutate(initialConversations, { revalidate: false });
    }
  }, [initialConversations, mutate]);

  // Os eventos aplicados enquanto há leitura em andamento, para reaplicar sobre o resultado dela.
  const readsInFlightRef = useRef(0);
  const addedDuringReadRef = useRef<ConversationAdded[]>([]);

  /**
   * Lê a lista de novo e a põe no cache, com os eventos que chegaram durante a leitura por cima.
   * Uma falha é tentada de novo até `RELOAD_RETRIES` vezes, com a espera crescente do
   * `reconnectDelayMs`; se todas falharem, a lista fica como está e o próximo `sync` tenta de novo.
   */
  async function reloadConversations(): Promise<void> {
    if (readsInFlightRef.current === 0) {
      addedDuringReadRef.current = [];
    }
    readsInFlightRef.current++;
    try {
      const latest = await retryWithBackoff(fetchConversations, {
        retries: RELOAD_RETRIES,
        delayMs: (attempt) => reconnectDelayMs(attempt),
        isCancelled: () => !isMountedRef.current,
      });
      if (latest && isMountedRef.current) {
        await mutate(replayConversationsAdded(latest, addedDuringReadRef.current, personId), { revalidate: false });
      }
    } catch {
      // Sem rede ou API fora do ar depois das tentativas: a lista segue como está.
    } finally {
      readsInFlightRef.current--;
    }
  }

  /** Aplica o que o criador acabou de criar, sem esperar o evento. */
  function insertConversation(conversation: Conversation) {
    const added = { conversation, personIds: [personId] };
    return mutate((current) => applyConversationAdded(current ?? initialConversations, added, personId), {
      revalidate: false,
    });
  }

  // A assinatura nasce uma vez; as funções que ela chama mudam a cada renderização.
  const handlersRef = useRef({ mutate, reloadConversations, initialConversations, personId });
  useEffect(() => {
    handlersRef.current = { mutate, reloadConversations, initialConversations, personId };
  });
  useEffect(() => {
    const unsubscribe = realtime.subscribe({
      onConversationAdded: (added) => {
        const { mutate: mutateList, initialConversations: initial, personId: currentPersonId } = handlersRef.current;
        if (readsInFlightRef.current > 0) {
          addedDuringReadRef.current.push(added);
        }
        void mutateList((current) => applyConversationAdded(current ?? initial, added, currentPersonId), {
          revalidate: false,
        });
      },
      onSync: (event) => {
        if (event.reset) {
          void handlersRef.current.reloadConversations();
        }
      },
    });
    // Assinado antes de decidir: o `sync` que chegar depois disto chama a leitura por conta própria.
    if (realtime.hasSynced()) {
      void handlersRef.current.reloadConversations();
    }
    return unsubscribe;
    // O provedor não muda enquanto a barra lateral está montada.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <SidebarSection title="Canais">
      <ul className="space-y-px">
        {conversations.map((channel) => (
          <li key={channel.id}>
            <SidebarRow href={`/conversas/${channel.id}`} name={channel.name ?? ""} kind={channel.kind} />
          </li>
        ))}
        <li>
          <AddChannelAction onCreated={insertConversation} />
        </li>
      </ul>
    </SidebarSection>
  );
}
