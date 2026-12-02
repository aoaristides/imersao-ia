import { ChannelIcon } from "@/app/components/conversation/channel-icon";
import { MembersButton } from "@/app/components/conversation/members-button";
import { OpenNavigationButton } from "@/app/components/workspace-nav/navigation-drawer";
import type { Conversation } from "@/app/services/chat-api";

type ConversationHeaderProps = { conversation: Conversation; personId: string };

/**
 * Cabeçalho da Conversa: `#` ou cadeado (Canal privado), nome e Tópico (o tópico some abaixo de
 * 640 px) e, no fim, o botão com a quantidade de Membros, que abre a lista.
 */
export function ConversationHeader({ conversation, personId }: ConversationHeaderProps) {
  return (
    <header className="flex h-header shrink-0 items-center gap-3 border-b border-border-subtle px-5">
      <OpenNavigationButton />
      <h1 className="flex shrink-0 items-center gap-1 text-title font-black text-fg">
        <ChannelIcon kind={conversation.kind} size={18} />
        {conversation.name}
      </h1>
      {conversation.topic && (
        <p className="hidden min-w-0 overflow-hidden text-ellipsis whitespace-nowrap text-small text-fg-muted sm:block">
          {conversation.topic}
        </p>
      )}
      <MembersButton conversation={conversation} personId={personId} />
    </header>
  );
}
