"use client";

import { useState } from "react";
import { sendMessageAction } from "@/app/actions/send-message";
import { MessageComposer } from "@/app/components/conversation/message-composer";
import { MessageHistory } from "@/app/components/conversation/message-history";
import { useMessageHistory } from "@/app/hooks/use-message-history";
import type { MessagePage } from "@/app/services/chat-api";
import { sessionExpiredPathFor } from "@/app/utils/return-path";

type ConversationPanelProps = {
  conversationId: string;
  channelName: string;
  topic: string | null;
  firstPage: MessagePage;
  timeZone: string;
  renderedAt: string;
};

/** A parte viva da Conversa: o histórico no cache do SWR e a caixa de mensagem. */
export function ConversationPanel({
  conversationId,
  channelName,
  topic,
  firstPage,
  timeZone,
  renderedAt,
}: ConversationPanelProps) {
  const { messages, hasOlder, isLoadingOlder, olderError, loadOlder, appendMessage } =
    useMessageHistory(conversationId, firstPage);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function send(body: string): Promise<boolean> {
    setErrorMessage(null);
    const result = await sendMessageAction({
      conversationId,
      clientId: crypto.randomUUID(),
      body,
    });

    if (result.kind === "ok") {
      await appendMessage(result.message);
      return true;
    }
    if (result.kind === "unauthenticated") {
      window.location.assign(sessionExpiredPathFor(`/conversas/${conversationId}`));
      return false;
    }
    setErrorMessage("Não foi possível enviar a mensagem. Tente de novo.");
    return false;
  }

  return (
    <>
      <MessageHistory
        channelName={channelName}
        topic={topic}
        messages={messages}
        timeZone={timeZone}
        renderedAt={renderedAt}
        hasOlder={hasOlder}
        isLoadingOlder={isLoadingOlder}
        olderError={olderError}
        onLoadOlder={loadOlder}
      />
      <MessageComposer channelName={channelName} onSend={send} errorMessage={errorMessage} />
    </>
  );
}
