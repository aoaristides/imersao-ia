"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { ConversationIntro } from "@/app/components/conversation/conversation-intro";
import { MessageItem } from "@/app/components/message/message-item";
import { Spinner } from "@/app/components/ui/spinner";
import type { Message } from "@/app/services/chat-api";
import { dayKey, dayLabel } from "@/app/utils/day-label";
import { isCompact } from "@/app/utils/message-grouping";

/** Distância do topo, em px, a partir da qual a página anterior é pedida. */
const LOAD_MARGIN_PX = 300;

type MessageHistoryProps = {
  channelName: string;
  topic: string | null;
  messages: Message[];
  /** Fuso em que as horas e os dias saem: o mesmo no servidor e no cliente. */
  timeZone: string;
  /** Instante da renderização no servidor, contra o qual "Hoje" e "Ontem" são calculados. */
  renderedAt: string;
  hasOlder: boolean;
  isLoadingOlder: boolean;
  /** A última carga das anteriores falhou: o link volta a aparecer para tentar de novo. */
  olderError: boolean;
  onLoadOlder: () => void;
};

/**
 * A lista de Mensagens, numa área de rolagem que recebe foco (setas, Page Up e Page Down rolam).
 * Rola até a última Mensagem ao abrir e quando uma nova entra no fim; as anteriores carregam por
 * um sentinela no topo ou pelo link, sem mover a Mensagem que a Pessoa lia; sem mais Mensagens, o
 * topo mostra o começo do Canal.
 */
export function MessageHistory({
  channelName,
  topic,
  messages,
  timeZone,
  renderedAt,
  hasOlder,
  isLoadingOlder,
  olderError,
  onLoadOlder,
}: MessageHistoryProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  /**
   * A Mensagem de referência e a distância dela ao topo da área, medidas antes de pedir a página:
   * devolvem a rolagem depois dela. É a segunda da lista, porque a primeira pode mudar de forma
   * (perde o divisor do dia ou vira compacta) ao ganhar Mensagens acima.
   */
  const anchorRef = useRef<{ id: string; offset: number } | null>(null);
  const firstMessageId = messages.at(0)?.id;
  const lastMessageId = messages.at(-1)?.id;

  function offsetOf(scroll: HTMLElement, id: string): number | null {
    const item = scroll.querySelector(`[data-message-id="${id}"]`);
    return item ? item.getBoundingClientRect().top - scroll.getBoundingClientRect().top : null;
  }

  function loadOlder() {
    const scroll = scrollRef.current;
    const reference = messages.at(1) ?? messages.at(0);
    if (scroll && reference) {
      const offset = offsetOf(scroll, reference.id);
      anchorRef.current = offset === null ? null : { id: reference.id, offset };
    }
    onLoadOlder();
  }
  const loadOlderRef = useRef(loadOlder);
  useEffect(() => {
    loadOlderRef.current = loadOlder;
  });

  // As anteriores entraram acima: devolve a rolagem à mesma Mensagem, medindo a altura.
  useLayoutEffect(() => {
    const scroll = scrollRef.current;
    const anchor = anchorRef.current;
    if (scroll && anchor) {
      const offset = offsetOf(scroll, anchor.id);
      if (offset !== null) {
        scroll.scrollTop += offset - anchor.offset;
        anchorRef.current = null;
      }
    }
  }, [firstMessageId]);

  useLayoutEffect(() => {
    const scroll = scrollRef.current;
    if (scroll) {
      scroll.scrollTop = scroll.scrollHeight;
    }
  }, [lastMessageId]);

  // O sentinela dispara a carga a 300 px da área visível; não dispara durante uma carga nem
  // depois de uma falha, que espera o link.
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasOlder || isLoadingOlder || olderError) {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          loadOlderRef.current();
        }
      },
      { root: scrollRef.current, rootMargin: `${LOAD_MARGIN_PX}px 0px 0px 0px` },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasOlder, isLoadingOlder, olderError, firstMessageId]);

  return (
    <div
      ref={scrollRef}
      tabIndex={0}
      role="region"
      aria-label={`Mensagens de #${channelName}`}
      className="min-h-0 flex-1 overflow-y-auto [overflow-anchor:none]"
    >
      <div className="flex min-h-full flex-col justify-end py-4">
        {hasOlder ? (
          <div ref={sentinelRef} className="flex h-12 shrink-0 items-center justify-center">
            <button
              type="button"
              aria-busy={isLoadingOlder || undefined}
              onClick={() => {
                if (!isLoadingOlder) {
                  loadOlder();
                }
              }}
              className="flex h-9 items-center justify-center rounded-control px-3 text-small text-link hover:text-link-hover hover:underline"
            >
              {isLoadingOlder ? (
                <span role="status" aria-label="Carregando mensagens anteriores" className="text-fg-muted">
                  <Spinner />
                </span>
              ) : (
                "Carregar mensagens anteriores"
              )}
            </button>
          </div>
        ) : (
          <ConversationIntro channelName={channelName} topic={topic} />
        )}
        <ol aria-label={`Mensagens de #${channelName}`}>
          {messages.map((message, index) => {
            const previous = messages[index - 1];
            const isNewDay =
              !previous || dayKey(previous.createdAt, timeZone) !== dayKey(message.createdAt, timeZone);
            return (
              <MessageItem
                key={message.id}
                message={message}
                timeZone={timeZone}
                compact={isCompact(previous, message, timeZone)}
                dayLabel={isNewDay ? dayLabel(message.createdAt, renderedAt, timeZone) : undefined}
              />
            );
          })}
        </ol>
      </div>
    </div>
  );
}
