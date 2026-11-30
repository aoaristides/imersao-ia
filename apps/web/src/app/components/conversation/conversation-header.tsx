import { Hash } from "lucide-react";
import { OpenNavigationButton } from "@/app/components/workspace-nav/navigation-drawer";
import type { Conversation } from "@/app/services/chat-api";

type ConversationHeaderProps = { conversation: Conversation };

/** Cabeçalho da Conversa: `#`, nome e Tópico (o tópico some abaixo de 640 px). */
export function ConversationHeader({ conversation }: ConversationHeaderProps) {
  return (
    <header className="flex h-header shrink-0 items-center gap-3 border-b border-border-subtle px-5">
      <OpenNavigationButton />
      <h1 className="flex shrink-0 items-center gap-1 text-title font-black text-fg">
        <Hash size={18} aria-hidden />
        {conversation.name}
      </h1>
      {conversation.topic && (
        <p className="hidden min-w-0 overflow-hidden text-ellipsis whitespace-nowrap text-small text-fg-muted sm:block">
          {conversation.topic}
        </p>
      )}
    </header>
  );
}
