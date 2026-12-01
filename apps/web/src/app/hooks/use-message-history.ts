"use client";

import { useEffect, useRef } from "react";
import useSWRInfinite from "swr/infinite";
import { useRealtime } from "@/app/components/realtime/realtime-provider";
import type { Message, MessagePage } from "@/app/services/chat-api";
import { appendToLatestPage, flattenPages, replaceLatestPage } from "@/app/utils/message-pages";
import { newerThanPage } from "@/app/utils/recent-messages";
import { sessionExpiredPathFor } from "@/app/utils/return-path";

/** Chave da primeira página, a mais recente: ela vem do servidor, no `fallbackData`. */
const LATEST_PAGE = "latest";

/**
 * Lê uma página do histórico pela rota do BFF: as Mensagens anteriores a `before` ou, sem ele, as
 * mais recentes. Um 401 leva a "Entrar".
 */
async function fetchPage(conversationId: string, before?: string): Promise<MessagePage> {
  const query = before ? `?before=${encodeURIComponent(before)}` : "";
  const response = await fetch(`/api/conversations/${encodeURIComponent(conversationId)}/messages${query}`);
  if (response.status === 401) {
    window.location.assign(sessionExpiredPathFor(`/conversas/${conversationId}`));
  }
  if (!response.ok) {
    throw new Error(`Falha ao carregar as Mensagens (${response.status}).`);
  }
  return (await response.json()) as MessagePage;
}

type UseMessageHistoryOptions = {
  /** Chamada com a Mensagem desta Conversa que chegou pelo evento, depois de entrar no cache. */
  onReceived?: (message: Message) => void;
};

/**
 * O histórico da Conversa, no cache do SWR. A primeira página, a mais recente, vem do Server
 * Component como `fallbackData`; `pages[0]` é sempre a mais recente, e as anteriores entram depois
 * dela, cada uma com a chave `["messages", id, <id da Mensagem mais antiga da página anterior>]`.
 * O cache guarda só Mensagens gravadas, e a renderização recebe a lista cronológica plana.
 *
 * Enquanto está montado, o histórico recebe as Mensagens do provedor de tempo real e recarrega a
 * página mais recente a cada `sync` com `reset`. Ao montar, junta as que o provedor guardou e a
 * primeira página não tem.
 */
export function useMessageHistory(
  conversationId: string,
  firstPage: MessagePage,
  { onReceived }: UseMessageHistoryOptions = {},
) {
  const realtime = useRealtime();
  const { data, error, size, setSize, isValidating, mutate } = useSWRInfinite<MessagePage>(
    (index, previousPage) => {
      if (index === 0) {
        return ["messages", conversationId, LATEST_PAGE] as const;
      }
      if (!previousPage?.hasMore || previousPage.messages.length === 0) {
        return null;
      }
      return ["messages", conversationId, previousPage.messages[0].id] as const;
    },
    ([, id, before]: readonly [string, string, string]) =>
      // A primeira página já está aqui, vinda do servidor: nunca vai à rede.
      before === LATEST_PAGE ? Promise.resolve(firstPage) : fetchPage(id, before),
    {
      fallbackData: [firstPage],
      revalidateFirstPage: false,
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      revalidateOnMount: false,
      // Sem tentativa automática: depois de uma falha, quem tenta de novo é o link.
      shouldRetryOnError: false,
    },
  );
  const pages = data ?? [firstPage];
  const hasOlder = pages[pages.length - 1].hasMore;
  const olderError = error !== undefined;
  const isLoadingOlder = isValidating && size > pages.length && !olderError;

  // Ao sair da Conversa, o cache dela é descartado: ao voltar, vale a primeira página do servidor.
  // O `mutate` muda de identidade com o tamanho: o efeito só pode limpar na saída, e não a cada troca.
  const mutateRef = useRef(mutate);
  useEffect(() => {
    mutateRef.current = mutate;
  });
  useEffect(() => {
    const currentMutate = () => mutateRef.current;
    return () => {
      void currentMutate()(undefined, { revalidate: false });
    };
  }, []);

  /** Acrescenta a Mensagem gravada à página mais recente, em ordem de id e sem repetir. */
  function appendMessage(message: Message): Promise<unknown> {
    return mutate((current) => appendToLatestPage(current ?? [firstPage], message), { revalidate: false });
  }

  /**
   * Busca de novo a página mais recente e a põe no lugar do cache (as anteriores saem; voltam por
   * rolagem), a menos que ela seja igual à que já está lá. As Mensagens que o provedor guardou e a página não tem entram depois dela. Uma falha
   * deixa o cache como está: o próximo `sync` tenta de novo.
   */
  async function reloadLatest(): Promise<void> {
    try {
      const latest = await fetchPage(conversationId);
      const missing = newerThanPage(realtime.recentMessages(conversationId), latest);
      const merged = missing.reduce((page, message) => appendToLatestPage([page], message)[0], latest);
      await mutate((current) => replaceLatestPage(current ?? [firstPage], merged), { revalidate: false });
    } catch {
      // Sem rede ou API fora do ar: a Conversa segue com o que tem.
    }
  }

  // A assinatura nasce uma vez; as funções que ela chama mudam a cada renderização.
  const handlersRef = useRef({ appendMessage, reloadLatest, onReceived });
  useEffect(() => {
    handlersRef.current = { appendMessage, reloadLatest, onReceived };
  });
  useEffect(() => {
    const unsubscribe = realtime.subscribe({
      onMessage: (message) => {
        if (message.conversationId !== conversationId) {
          return;
        }
        void handlersRef.current.appendMessage(message);
        handlersRef.current.onReceived?.(message);
      },
      onSync: (event) => {
        if (event.reset) {
          void handlersRef.current.reloadLatest();
        }
      },
    });
    // Assinado antes de ler o buffer: o que chegar entre os dois passos é deduplicado pelo id.
    for (const message of newerThanPage(realtime.recentMessages(conversationId), firstPage)) {
      void handlersRef.current.appendMessage(message);
    }
    return unsubscribe;
    // `firstPage` e o provedor não mudam enquanto a Conversa está montada (a página usa `key`).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);

  /** Carrega a página anterior; depois de uma falha, tenta a mesma de novo. */
  function loadOlder(): void {
    if (isLoadingOlder || !hasOlder) {
      return;
    }
    void setSize(olderError ? size : pages.length + 1);
  }

  return {
    messages: flattenPages(pages),
    hasOlder,
    isLoadingOlder,
    olderError,
    loadOlder,
    appendMessage,
  };
}
