import { Hash } from "lucide-react";

type ConversationIntroProps = { channelName: string; topic: string | null };

/** O começo do Canal: o `#` num quadro de 48, o título e o Tópico (ConversationIntro). */
export function ConversationIntro({ channelName, topic }: ConversationIntroProps) {
  return (
    <div className="px-5 pb-4">
      <div className="mb-3 flex size-12 items-center justify-center rounded-card bg-surface-inset text-fg-muted">
        <Hash size={24} aria-hidden />
      </div>
      <h2 className="text-heading font-black text-fg">Este é o começo do canal #{channelName}</h2>
      {topic && <p className="text-body text-fg-muted">{topic}</p>}
    </div>
  );
}
