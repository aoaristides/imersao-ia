"use client";

import type { TypingToClients } from "chat-events";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRealtime } from "@/app/components/realtime/realtime-provider";
import { addTyper, removeTyper, TYPING_EXPIRY_MS, type Typer, typingNotice } from "@/app/utils/typing";

/**
 * Põe esta aba na sala da Conversa, para receber e repassar o "digitando" dela: emite
 * `conversation.open` ao montar e a cada `connect` (uma reconexão cria outro socket no servidor,
 * sem as salas), e `conversation.close` ao desmontar, ao trocar de Conversa. A aba fica numa sala
 * de Conversa por vez.
 */
export function useOpenConversation(conversationId: string): void {
  const { getSocket } = useRealtime();

  useEffect(() => {
    const socket = getSocket();
    const open = () => {
      socket.emit("conversation.open", { conversation_id: conversationId }, () => {});
    };
    if (socket.connected) {
      open();
    }
    socket.on("connect", open);
    return () => {
      socket.off("connect", open);
      if (socket.connected) {
        socket.emit("conversation.close", { conversation_id: conversationId });
      }
    };
  }, [getSocket, conversationId]);
}

/**
 * Avisa a API do que a Pessoa faz na caixa de mensagem: `typing.start` quando o texto não está
 * vazio, no máximo a cada `intervalo do aviso de digitando`, e `typing.stop` ao esvaziar o texto
 * (inclusive ao enviar) e ao sair da Conversa. A regra de quando avisar é `typingNotice`.
 * Devolve a função que a caixa chama a cada mudança do texto.
 */
export function useTypingAnnouncer(conversationId: string): (text: string) => void {
  const { getSocket } = useRealtime();
  /** O instante do último `typing.start` ainda valendo; `null` depois de um `typing.stop`. */
  const lastStartRef = useRef<number | null>(null);

  const announce = useCallback(
    (text: string) => {
      const socket = getSocket();
      // Sem conexão, nada é avisado (o socket guardaria o aviso para soltá-lo velho na volta).
      if (!socket.connected) {
        return;
      }
      const now = Date.now();
      const notice = typingNotice(text, lastStartRef.current, now);
      if (notice === "start") {
        lastStartRef.current = now;
        socket.emit("typing.start", { conversation_id: conversationId });
      } else if (notice === "stop") {
        lastStartRef.current = null;
        socket.emit("typing.stop", { conversation_id: conversationId });
      }
    },
    [getSocket, conversationId],
  );

  // Trocar de Conversa avisa que parou, se havia aviso valendo.
  useEffect(() => {
    const socket = getSocket();
    return () => {
      if (lastStartRef.current !== null && socket.connected) {
        socket.emit("typing.stop", { conversation_id: conversationId });
      }
      lastStartRef.current = null;
    };
  }, [getSocket, conversationId]);

  return announce;
}

/**
 * Quem, além desta Pessoa, está digitando na Conversa, em ordem de chegada. Cada `typing.start`
 * (re)arma o prazo da `expiração do digitando` da Pessoa; o `typing.stop` e o prazo vencido a
 * tiram; a queda da própria conexão esvazia a lista. Sem estado guardado: o aviso não é reenviado.
 */
export function useTypingPeople(conversationId: string): Typer[] {
  const { getSocket } = useRealtime();
  const [typers, setTypers] = useState<Typer[]>([]);

  useEffect(() => {
    const socket = getSocket();
    const timers = new Map<string, ReturnType<typeof setTimeout>>();

    function forget(personId: string) {
      clearTimeout(timers.get(personId));
      timers.delete(personId);
      setTypers((current) => removeTyper(current, personId));
    }

    function onStart(event: TypingToClients) {
      if (event.conversation_id !== conversationId) {
        return;
      }
      const { id, name } = event.person;
      clearTimeout(timers.get(id));
      timers.set(
        id,
        setTimeout(() => forget(id), TYPING_EXPIRY_MS),
      );
      setTypers((current) => addTyper(current, { id, name }));
    }

    function onStop(event: TypingToClients) {
      if (event.conversation_id === conversationId) {
        forget(event.person.id);
      }
    }

    function onDisconnect() {
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
      timers.clear();
      setTypers([]);
    }

    socket.on("typing.start", onStart);
    socket.on("typing.stop", onStop);
    socket.on("disconnect", onDisconnect);
    return () => {
      socket.off("typing.start", onStart);
      socket.off("typing.stop", onStop);
      socket.off("disconnect", onDisconnect);
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
    };
  }, [getSocket, conversationId]);

  return typers;
}
