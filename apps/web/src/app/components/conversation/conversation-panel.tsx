"use client";

import { MessageComposer } from "@/app/components/conversation/message-composer";
import { MessageHistory } from "@/app/components/conversation/message-history";
import { useMessageHistory } from "@/app/hooks/use-message-history";
import { usePendingMessages } from "@/app/hooks/use-pending-messages";
import type { MessageAuthor, MessagePage } from "@/app/services/chat-api";

type ConversationPanelProps = {
  conversationId: string;
  channelName: string;
  topic: string | null;
  firstPage: MessagePage;
  /** A Pessoa da Sessão, autora das Mensagens que estão sendo enviadas. */
  author: MessageAuthor;
  timeZone: string;
  renderedAt: string;
};

/** A parte viva da Conversa: o histórico no cache do SWR, as Mensagens pendentes e a caixa de mensagem. */
export function ConversationPanel({
  conversationId,
  channelName,
  topic,
  firstPage,
  author,
  timeZone,
  renderedAt,
}: ConversationPanelProps) {
  const { messages, hasOlder, isLoadingOlder, olderError, loadOlder, appendMessage } =
    useMessageHistory(conversationId, firstPage);
  const { pending, send, retry, discard } = usePendingMessages({
    conversationId,
    author,
    onSent: appendMessage,
  });

  return (
    <>
      <MessageHistory
        channelName={channelName}
        topic={topic}
        messages={messages}
        pending={pending}
        onRetry={retry}
        onDiscard={discard}
        timeZone={timeZone}
        renderedAt={renderedAt}
        hasOlder={hasOlder}
        isLoadingOlder={isLoadingOlder}
        olderError={olderError}
        onLoadOlder={loadOlder}
      />
      <MessageComposer channelName={channelName} onSend={send} />
    </>
  );
}
