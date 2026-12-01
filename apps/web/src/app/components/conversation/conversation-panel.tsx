"use client";

import { useEffect, useRef } from "react";
import { MessageComposer } from "@/app/components/conversation/message-composer";
import { MessageHistory } from "@/app/components/conversation/message-history";
import { TypingIndicator } from "@/app/components/conversation/typing-indicator";
import { useMessageHistory } from "@/app/hooks/use-message-history";
import { usePendingMessages } from "@/app/hooks/use-pending-messages";
import { useOpenConversation, useTypingAnnouncer, useTypingPeople } from "@/app/hooks/use-typing";
import type { ConversationKind, Message, MessageAuthor, MessagePage } from "@/app/services/chat-api";

type ConversationPanelProps = {
  conversationId: string;
  channelKind: ConversationKind;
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
  channelKind,
  channelName,
  topic,
  firstPage,
  author,
  timeZone,
  renderedAt,
}: ConversationPanelProps) {
  // O histórico recebe a Mensagem do evento antes de avisar as pendentes, que tiram a de mesmo
  // `client_id`; `dropDelivered` vem do hook das pendentes, criado depois, por isso a ref.
  const dropDeliveredRef = useRef<(message: Message) => void>(() => {});
  const { messages, hasOlder, isLoadingOlder, olderError, loadOlder, appendMessage } = useMessageHistory(
    conversationId,
    firstPage,
    { onReceived: (message) => dropDeliveredRef.current(message) },
  );
  const { pending, send, retry, discard, dropDelivered } = usePendingMessages({
    conversationId,
    author,
    onSent: appendMessage,
  });
  useEffect(() => {
    dropDeliveredRef.current = dropDelivered;
  });
  // O aviso de que parou sai antes de a aba sair da sala (os efeitos desmontam na ordem destas
  // chamadas); a API também o repassa quando a aba sai da sala.
  const announceTyping = useTypingAnnouncer(conversationId);
  useOpenConversation(conversationId);
  const typers = useTypingPeople(conversationId);

  return (
    <>
      <MessageHistory
        authorId={author.id}
        channelKind={channelKind}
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
      <TypingIndicator typers={typers} />
      <MessageComposer channelName={channelName} onSend={send} onTextChange={announceTyping} />
    </>
  );
}
