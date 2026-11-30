import { CircleAlert } from "lucide-react";
import { DayDivider } from "@/app/components/message/day-divider";
import { Avatar } from "@/app/components/ui/avatar";
import { Button } from "@/app/components/ui/button";
import type { Message } from "@/app/services/chat-api";
import { cn } from "@/app/utils/cn";
import { formatTime } from "@/app/utils/format-time";
import { splitLinks } from "@/app/utils/message-links";

type MessageItemProps = {
  message: Message;
  timeZone: string;
  /** Forma compacta: sem avatar e sem nome, com a hora na calha. */
  compact?: boolean;
  /** Rótulo do divisor de dia, quando esta é a primeira Mensagem do dia. */
  dayLabel?: string;
  /** Mensagem ainda não gravada; sem ele, é uma Mensagem gravada. */
  status?: "sending" | "failed";
  onRetry?: () => void;
  onDiscard?: () => void;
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

/** A falha do envio: o aviso, "Tentar de novo" e "Descartar" (MessageItem, status `failed`). */
function SendFailure({ onRetry, onDiscard }: { onRetry?: () => void; onDiscard?: () => void }) {
  return (
    <p className="flex items-center gap-2 text-small">
      <CircleAlert size={14} aria-hidden className="shrink-0 text-danger-fg" />
      <span className="text-danger-fg">Não foi possível enviar.</span>
      <Button variant="link" size="sm" onClick={onRetry} className="text-small">
        Tentar de novo
      </Button>
      <Button variant="link" size="sm" onClick={onDiscard} className="text-small">
        Descartar
      </Button>
    </p>
  );
}

/**
 * Mensagem completa (avatar, nome, hora e texto) ou compacta (MessageItem, layout `full` ou
 * `compact`), gravada, "enviando" ou "falhou". O divisor do dia fica dentro do item da primeira
 * Mensagem do dia, para a lista continuar só com itens.
 */
export function MessageItem({
  message,
  timeZone,
  compact = false,
  dayLabel,
  status,
  onRetry,
  onDiscard,
}: MessageItemProps) {
  const { author } = message;
  const time = formatTime(message.createdAt, timeZone);
  const isSending = status === "sending";
  const statusNote = (
    <>
      {isSending && <span className="sr-only">Enviando…</span>}
      {status === "failed" && <SendFailure onRetry={onRetry} onDiscard={onDiscard} />}
    </>
  );

  return (
    <li data-message-id={message.id}>
      {dayLabel && <DayDivider label={dayLabel} />}
      {compact ? (
        <div className={cn("group flex gap-2 px-5 py-1", isSending && "opacity-60")}>
          <time
            dateTime={message.createdAt}
            className="w-9 shrink-0 pt-0.5 text-center text-micro text-fg-muted opacity-0 group-focus-within:opacity-100 group-hover:opacity-100"
          >
            {time}
          </time>
          <div className="min-w-0">
            <MessageBody body={message.body} />
            {statusNote}
          </div>
        </div>
      ) : (
        <div className={cn("flex gap-2 px-5 py-2", isSending && "opacity-60")}>
          <Avatar personId={author.id} initials={author.initials} label={author.name} />
          <div className="min-w-0">
            <p className="flex items-baseline gap-2">
              <span className="font-black text-fg">{author.name}</span>
              <time dateTime={message.createdAt} className="text-small text-fg-muted">
                {time}
              </time>
            </p>
            <MessageBody body={message.body} />
            {statusNote}
          </div>
        </div>
      )}
    </li>
  );
}
