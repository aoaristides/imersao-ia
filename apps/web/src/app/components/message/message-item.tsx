import { Avatar } from "@/app/components/ui/avatar";
import type { Message } from "@/app/services/chat-api";
import { formatTime } from "@/app/utils/format-time";

type MessageItemProps = { message: Message };

/** Mensagem completa: avatar, nome, hora e texto (MessageItem, layout `full`). */
export function MessageItem({ message }: MessageItemProps) {
  const { author } = message;

  return (
    <li className="flex gap-2 px-5 py-2">
      <Avatar personId={author.id} initials={author.initials} label={author.name} />
      <div className="min-w-0">
        <p className="flex items-baseline gap-2">
          <span className="font-black text-fg">{author.name}</span>
          <time dateTime={message.createdAt} className="text-small text-fg-muted">
            {formatTime(message.createdAt)}
          </time>
        </p>
        <p className="break-words whitespace-pre-wrap text-fg">{message.body}</p>
      </div>
    </li>
  );
}
