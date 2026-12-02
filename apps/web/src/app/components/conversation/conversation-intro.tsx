import { ChannelIcon } from "@/app/components/conversation/channel-icon";
import type { ConversationKind } from "@/app/services/chat-api";

type ConversationIntroProps = { channelKind: ConversationKind; channelName: string; topic: string | null };

/** O começo do Canal: o ícone do tipo num quadro de 48, o título e o Tópico (ConversationIntro). */
export function ConversationIntro({ channelKind, channelName, topic }: ConversationIntroProps) {
  return (
    <div className="px-5 pb-4">
      <div className="mb-3 flex size-12 items-center justify-center rounded-card bg-surface-inset text-fg-muted">
        <ChannelIcon kind={channelKind} size={24} />
      </div>
      <h2 className="text-heading font-black text-fg">Este é o começo do canal #{channelName}</h2>
      {topic && <p className="text-body text-fg-muted">{topic}</p>}
    </div>
  );
}
