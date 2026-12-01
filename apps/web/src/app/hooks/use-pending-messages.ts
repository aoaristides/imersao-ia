"use client";

import { useEffect, useRef, useState } from "react";
import { sendMessageAction } from "@/app/actions/send-message";
import type { Message, MessageAuthor } from "@/app/services/chat-api";
import { withoutDelivered } from "@/app/utils/pending-messages";
import { sessionExpiredPathFor } from "@/app/utils/return-path";

/** Mensagem ainda não gravada: "enviando" ou "falhou". Fica fora do cache do SWR. */
export type PendingMessage = Message & { status: "sending" | "failed" };

type UsePendingMessagesOptions = {
  conversationId: string;
  /** A Pessoa da Sessão, autora das Mensagens pendentes. */
  author: MessageAuthor;
  /** Chamada com a Mensagem gravada, para entrar no cache. */
  onSent: (message: Message) => Promise<unknown>;
};

/**
 * As Mensagens pendentes da Conversa e a fila de envio. O cliente manda uma Mensagem por vez, para
 * a ordem gravada ser a do envio; uma falha não trava as seguintes. "Tentar de novo" reenvia com o
 * mesmo `client_id`, e a API devolve a Mensagem já gravada se o primeiro envio chegou a ela.
 */
export function usePendingMessages({ conversationId, author, onSent }: UsePendingMessagesOptions) {
  const [pending, setPending] = useState<PendingMessage[]>([]);
  const queueRef = useRef<Promise<void>>(Promise.resolve());
  // Depois de sair da Conversa, a resposta de um envio não mexe no cache: ele foi descartado na
  // saída, e regravá-lo deixaria a primeira página velha. A Mensagem volta com a do servidor.
  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  function setStatus(clientId: string, status: PendingMessage["status"]) {
    setPending((current) =>
      current.map((message) => (message.clientId === clientId ? { ...message, status } : message)),
    );
  }

  function remove(clientId: string) {
    setPending((current) => current.filter((message) => message.clientId !== clientId));
  }

  async function deliver(clientId: string, body: string): Promise<void> {
    try {
      const result = await sendMessageAction({ conversationId, clientId, body });
      if (!isMountedRef.current) {
        return;
      }
      if (result.kind === "ok") {
        await onSent(result.message);
        remove(clientId);
      } else if (result.kind === "unauthenticated") {
        window.location.assign(sessionExpiredPathFor(`/conversas/${conversationId}`));
      } else {
        setStatus(clientId, "failed");
      }
    } catch {
      // Rede fora do ar ou servidor que não respondeu: a Server Action lança.
      setStatus(clientId, "failed");
    }
  }

  function enqueue(clientId: string, body: string) {
    queueRef.current = queueRef.current.then(() => deliver(clientId, body));
  }

  /** Põe a Mensagem na lista como "enviando" e na fila de envio. */
  function send(body: string) {
    const clientId = crypto.randomUUID();
    setPending((current) => [
      ...current,
      {
        id: clientId,
        conversationId,
        clientId,
        author,
        body,
        createdAt: new Date().toISOString(),
        status: "sending",
      },
    ]);
    enqueue(clientId, body);
  }

  /** Reenvia a Mensagem que falhou, com o mesmo `client_id`. */
  function retry(clientId: string) {
    const message = pending.find((item) => item.clientId === clientId);
    if (!message || message.status !== "failed") {
      return;
    }
    setStatus(clientId, "sending");
    enqueue(clientId, message.body);
  }

  /** Tira a Mensagem que falhou da lista. */
  function discard(clientId: string) {
    remove(clientId);
  }

  /** A Mensagem gravada chegou pelo evento: sai a pendente dela (mesmo `client_id`), se houver. */
  function dropDelivered(message: Message) {
    setPending((current) => withoutDelivered(current, message));
  }

  return { pending, send, retry, discard, dropDelivered };
}
