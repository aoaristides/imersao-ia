import { DayDivider } from "@/app/components/message/day-divider";
import { Avatar } from "@/app/components/ui/avatar";
import type { Message } from "@/app/services/chat-api";
import { formatTime } from "@/app/utils/format-time";
import { splitLinks } from "@/app/utils/message-links";

type MessageItemProps = {
  message: Message;
  timeZone: string;
  /** Forma compacta: sem avatar e sem nome, com a hora na calha. */
  compact?: boolean;
  /** Rótulo do divisor de dia, quando esta é a primeira Mensagem do dia. */
  dayLabel?: string;
};

/** O texto da Mensagem: os endereços web viram links, e o resto sai como texto, nunca como HTML. */
function MessageBody({ body }: { body: string }) {
  return (
    <p className="break-words whitespace-pre-wrap text-fg">
      {splitLinks(body).map((segment, index) =>
        segment.type === "link" ? (
          <a
            key={index}
            href={segment.value}
            target="_blank"
            rel="noopener noreferrer"
            className="text-link hover:text-link-hover hover:underline"
          >
            {segment.value}
          </a>
        ) : (
          segment.value
        ),
      )}
    </p>
  );
}

/**
 * Mensagem completa (avatar, nome, hora e texto) ou compacta (MessageItem, layout `full` ou
 * `compact`). O divisor do dia fica dentro do item da primeira Mensagem do dia, para a lista
 * continuar só com itens.
 */
export function MessageItem({ message, timeZone, compact = false, dayLabel }: MessageItemProps) {
  const { author } = message;
  const time = formatTime(message.createdAt, timeZone);

  return (
    <li data-message-id={message.id}>
      {dayLabel && <DayDivider label={dayLabel} />}
      {compact ? (
        <div className="group flex gap-2 px-5 py-1">
          <time
            dateTime={message.createdAt}
            className="w-9 shrink-0 pt-0.5 text-center text-micro text-fg-muted opacity-0 group-focus-within:opacity-100 group-hover:opacity-100"
          >
            {time}
          </time>
          <MessageBody body={message.body} />
        </div>
      ) : (
        <div className="flex gap-2 px-5 py-2">
          <Avatar personId={author.id} initials={author.initials} label={author.name} />
          <div className="min-w-0">
            <p className="flex items-baseline gap-2">
              <span className="font-black text-fg">{author.name}</span>
              <time dateTime={message.createdAt} className="text-small text-fg-muted">
                {time}
              </time>
            </p>
            <MessageBody body={message.body} />
          </div>
        </div>
      )}
    </li>
  );
}
