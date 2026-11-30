"use client";

import { useEffect } from "react";
import useSWRInfinite from "swr/infinite";
import type { Message, MessagePage } from "@/app/services/chat-api";
import { flattenPages } from "@/app/utils/message-pages";

/**
 * O histórico da Conversa, no cache do SWR. A primeira página, a mais recente, vem do Server
 * Component como `fallbackData`; `pages[0]` é sempre a mais recente, e as anteriores entram depois
 * dela (F02-T03). O cache guarda só Mensagens gravadas, e a renderização recebe a lista
 * cronológica plana.
 */
export function useMessageHistory(conversationId: string, firstPage: MessagePage) {
  const { data, mutate } = useSWRInfinite<MessagePage>(
    (index) => ["messages", conversationId, index],
    () => Promise.reject(new Error("As páginas anteriores chegam na F02-T03.")),
    {
      fallbackData: [firstPage],
      revalidateFirstPage: false,
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      revalidateOnMount: false,
    },
  );

  // Ao sair da Conversa, o cache dela é descartado: ao voltar, vale a primeira página do servidor.
  useEffect(() => {
    return () => {
      void mutate(undefined, { revalidate: false });
    };
  }, [mutate]);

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

  return { messages: flattenPages(data ?? [firstPage]), appendMessage };
}
