"use client";

import { useEffect, useRef } from "react";
import useSWR from "swr";
import { useRealtime } from "@/app/components/realtime/realtime-provider";
import { AddChannelAction } from "@/app/components/workspace-nav/add-channel-action";
import { SidebarRow } from "@/app/components/workspace-nav/sidebar-row";
import { SidebarSection } from "@/app/components/workspace-nav/sidebar-section";
import type { Conversation } from "@/app/services/chat-api";
import { applyConversationAdded } from "@/app/utils/conversation-list";
import { reconnectDelayMs } from "@/app/utils/reconnect-delay";
import { retryWithBackoff } from "@/app/utils/retry";
import { sessionExpiredPathFor } from "@/app/utils/return-path";

/** Chave fixa da lista de Conversas no cache do SWR, que é também a rota do BFF que a lê. */
const CONVERSATIONS_KEY = "/api/conversations";

/** Tentativas extras ao recarregar a lista depois de um `sync` com `reset`. */
const RELOAD_RETRIES = 3;

/** Lê a lista pela rota do BFF. Um 401 leva a "Entrar". */
async function fetchConversations(): Promise<Conversation[]> {
  const response = await fetch(CONVERSATIONS_KEY);
  if (response.status === 401) {
    window.location.assign(sessionExpiredPathFor(window.location.pathname + window.location.search));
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
 */
export function ChannelList({ initialConversations, personId }: ChannelListProps) {
  const realtime = useRealtime();
  const { data, mutate } = useSWR<Conversation[]>(CONVERSATIONS_KEY, fetchConversations, {
    fallbackData: initialConversations,
    // A lista nunca vai à rede por conta própria: só pelo `reset`.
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

  /** Aplica o evento ao cache; sem nada nele ainda, parte da lista do servidor. */
  function insertConversation(conversation: Conversation) {
    return mutate(
      (current) => applyConversationAdded(current ?? initialConversations, { conversation, personIds: [personId] }, personId),
      { revalidate: false },
    );
  }

  /**
   * Busca a lista de novo e a põe no cache. Uma falha é tentada de novo até `RELOAD_RETRIES` vezes,
   * com a espera crescente do `reconnectDelayMs`; se todas falharem, a lista fica como está e o
   * próximo `sync` tenta de novo.
   */
  async function reloadConversations(): Promise<void> {
    try {
      const latest = await retryWithBackoff(fetchConversations, {
        retries: RELOAD_RETRIES,
        delayMs: (attempt) => reconnectDelayMs(attempt),
        isCancelled: () => !isMountedRef.current,
      });
      if (latest && isMountedRef.current) {
        await mutate(latest, { revalidate: false });
      }
    } catch {
      // Sem rede ou API fora do ar depois das tentativas: a lista segue como está.
    }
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
    // Ao sair, o cache é descartado: a lista é de uma Pessoa só, e outra Pessoa que entre nesta
    // aba, sem recarregar a página, parte da lista do servidor.
    return () => {
      unsubscribe();
      void handlersRef.current.mutate(undefined, { revalidate: false });
    };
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
