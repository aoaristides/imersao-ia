"use client";

import { useState } from "react";
import { sendMessageAction } from "@/app/actions/send-message";
import { MessageComposer } from "@/app/components/conversation/message-composer";
import { MessageList } from "@/app/components/conversation/message-list";
import { useMessageHistory } from "@/app/hooks/use-message-history";
import type { MessagePage } from "@/app/services/chat-api";
import { sessionExpiredPathFor } from "@/app/utils/return-path";

type ConversationPanelProps = {
  conversationId: string;
  channelName: string;
  firstPage: MessagePage;
};

/** A parte viva da Conversa: o histórico no cache do SWR e a caixa de mensagem. */
export function ConversationPanel({ conversationId, channelName, firstPage }: ConversationPanelProps) {
  const { messages, appendMessage } = useMessageHistory(conversationId, firstPage);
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
      <MessageList channelName={channelName} messages={messages} />
      <MessageComposer channelName={channelName} onSend={send} errorMessage={errorMessage} />
    </>
  );
}
