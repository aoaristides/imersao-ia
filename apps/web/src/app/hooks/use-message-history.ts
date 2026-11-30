"use client";

import { useEffect, useRef } from "react";
import useSWRInfinite from "swr/infinite";
import type { Message, MessagePage } from "@/app/services/chat-api";
import { flattenPages } from "@/app/utils/message-pages";
import { sessionExpiredPathFor } from "@/app/utils/return-path";

/** Chave da primeira página, a mais recente: ela vem do servidor, no `fallbackData`. */
const LATEST_PAGE = "latest";

/** Pede as Mensagens anteriores a `before` pela rota do BFF. Um 401 leva a "Entrar". */
async function fetchOlderPage([, conversationId, before]: readonly [unknown, string, string]): Promise<MessagePage> {
  const response = await fetch(
    `/api/conversations/${encodeURIComponent(conversationId)}/messages?before=${encodeURIComponent(before)}`,
  );
  if (response.status === 401) {
    window.location.assign(sessionExpiredPathFor(`/conversas/${conversationId}`));
  }
  if (!response.ok) {
    throw new Error(`Falha ao carregar as Mensagens anteriores (${response.status}).`);
  }
  return (await response.json()) as MessagePage;
}

/**
 * O histórico da Conversa, no cache do SWR. A primeira página, a mais recente, vem do Server
 * Component como `fallbackData`; `pages[0]` é sempre a mais recente, e as anteriores entram depois
 * dela, cada uma com a chave `["messages", id, <id da Mensagem mais antiga da página anterior>]`.
 * O cache guarda só Mensagens gravadas, e a renderização recebe a lista cronológica plana.
 */
export function useMessageHistory(conversationId: string, firstPage: MessagePage) {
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
      before === LATEST_PAGE ? Promise.resolve(firstPage) : fetchOlderPage([, id, before]),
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

  /** Carrega a página anterior; depois de uma falha, tenta a mesma de novo. */
  function loadOlder(): void {
    if (isLoadingOlder || !hasOlder) {
      return;
    }
    void setSize(olderError ? size : pages.length + 1);
  }

  /** Acrescenta a Mensagem gravada ao fim da página mais recente. */
  function appendMessage(message: Message): Promise<unknown> {
    return mutate(
      (current) => {
        const [latest, ...older] = current ?? [firstPage];
        return [{ ...latest, messages: [...latest.messages, message] }, ...older];
      },
      { revalidate: false },
    );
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
