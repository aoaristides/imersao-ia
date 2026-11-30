"use client";

import { useLayoutEffect, useRef } from "react";
import { MessageItem } from "@/app/components/message/message-item";
import type { Message } from "@/app/services/chat-api";

type MessageListProps = { channelName: string; messages: Message[] };

/**
 * A lista de Mensagens, numa área de rolagem que recebe foco (setas, Page Up e Page Down rolam).
 * Rola até a última Mensagem ao abrir e quando uma nova entra no fim.
 */
export function MessageList({ channelName, messages }: MessageListProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const lastMessageId = messages.at(-1)?.id;

  useLayoutEffect(() => {
    const scroll = scrollRef.current;
    if (scroll) {
      scroll.scrollTop = scroll.scrollHeight;
    }
  }, [lastMessageId]);

  return (
    <div
      ref={scrollRef}
      tabIndex={0}
      role="region"
      aria-label={`Mensagens de #${channelName}`}
      className="min-h-0 flex-1 overflow-y-auto"
    >
      <ol className="flex min-h-full flex-col justify-end py-4">
        {messages.map((message) => (
          <MessageItem key={message.id} message={message} />
        ))}
      </ol>
    </div>
  );
}
