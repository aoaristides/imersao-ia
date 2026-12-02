"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ConversationIntro } from "@/app/components/conversation/conversation-intro";
import { NewMessagesPill } from "@/app/components/conversation/new-messages-pill";
import { MessageItem } from "@/app/components/message/message-item";
import { Spinner } from "@/app/components/ui/spinner";
import type { PendingMessage } from "@/app/hooks/use-pending-messages";
import type { ConversationKind, Message } from "@/app/services/chat-api";
import { dayKey, dayLabel } from "@/app/utils/day-label";
import { isCompact } from "@/app/utils/message-grouping";

/** Distância do topo, em px, a partir da qual a página anterior é pedida. */
const LOAD_MARGIN_PX = 300;

/** Distância do fim da lista, em px, até a qual a Pessoa está "no fim" (LLD, "Valores e configuração"). */
const END_DISTANCE_PX = 100;

type MessageHistoryProps = {
  /** A Pessoa da Sessão: a Mensagem dela sempre rola a lista até o fim. */
  authorId: string;
  channelKind: ConversationKind;
  channelName: string;
  topic: string | null;
  /** As Mensagens gravadas, em ordem cronológica. */
  messages: Message[];
  /** As ainda não gravadas ("enviando" e "falhou"), na ordem do envio: sempre depois das gravadas. */
  pending: PendingMessage[];
  onRetry: (clientId: string) => void;
  onDiscard: (clientId: string) => void;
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
 * Rola até a última Mensagem ao abrir e quando uma nova entra com a Pessoa no fim da lista ou
 * quando a nova é dela; fora do fim, a lista fica parada e a pílula "Novas mensagens" avisa. As
 * anteriores carregam por um sentinela no topo ou pelo link, sem mover a Mensagem que a Pessoa
 * lia; sem mais Mensagens, o topo mostra o começo do Canal.
 */
export function MessageHistory({
  authorId,
  channelKind,
  channelName,
  topic,
  messages,
  pending,
  onRetry,
  onDiscard,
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
  // As pendentes vêm sempre depois das gravadas; uma que acabou de ser gravada já está no cache.
  const savedClientIds = new Set(messages.map((message) => message.clientId));
  const entries: (Message | PendingMessage)[] = [
    ...messages,
    ...pending.filter((message) => !savedClientIds.has(message.clientId)),
  ];
  const savedLast = messages.at(-1);
  const savedLastId = savedLast?.id;
  const isSavedLastOwn = savedLast?.author.id === authorId;
  // A última pendente (sempre da Pessoa da Sessão): a chave muda quando entra uma ou quando ela
  // muda de estado (a falha ganha uma linha), e some quando não resta nenhuma.
  const lastPending = pending.filter((message) => !savedClientIds.has(message.clientId)).at(-1);
  const pendingKey = lastPending ? `${lastPending.clientId}:${lastPending.status}` : undefined;
  /** Se a lista está "no fim", atualizado a cada rolagem: a chegada de uma Mensagem o consulta. */
  const isAtEndRef = useRef(true);
  const hasOpenedRef = useRef(false);
  const previousSavedLastIdRef = useRef<string>(undefined);
  const pillRef = useRef<HTMLButtonElement>(null);
  const [hasUnseen, setHasUnseen] = useState(false);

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

  // Uma Mensagem gravada entrou no fim. Rola até ela ao abrir, quando a Pessoa estava no fim
  // (medido antes de a Mensagem entrar) ou quando a Mensagem é dela; fora do fim, a lista fica
  // parada e a pílula avisa, só se a Mensagem é mais nova que a anterior (a recarga que troca a
  // lista por outra mais antiga não avisa). As pendentes ficam depois das gravadas: o gatilho é a
  // última gravada, e não a última da lista, que uma pendente "falhou" esconderia.
  useLayoutEffect(() => {
    const scroll = scrollRef.current;
    if (!scroll || savedLastId === undefined) {
      return;
    }
    const previousId = previousSavedLastIdRef.current;
    previousSavedLastIdRef.current = savedLastId;
    if (!hasOpenedRef.current || isAtEndRef.current || isSavedLastOwn) {
      hasOpenedRef.current = true;
      scroll.scrollTop = scroll.scrollHeight;
      setHasUnseen(false);
    } else if (previousId !== undefined && savedLastId > previousId) {
      setHasUnseen(true);
    }
  }, [savedLastId, isSavedLastOwn]);

  // A Mensagem pendente da Pessoa (nova ou que mudou de estado) sempre rola até o fim. Descartar a
  // última pendente não rola nem avisa: a chave some.
  useLayoutEffect(() => {
    const scroll = scrollRef.current;
    if (scroll && pendingKey !== undefined) {
      scroll.scrollTop = scroll.scrollHeight;
      setHasUnseen(false);
    }
  }, [pendingKey]);

  function handleScroll() {
    const scroll = scrollRef.current;
    if (!scroll) {
      return;
    }
    const isAtEnd = scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight <= END_DISTANCE_PX;
    isAtEndRef.current = isAtEnd;
    if (isAtEnd) {
      setHasUnseen(false);
      // A pílula some com o foco nela: o foco vai para a lista, e não para o `body`.
      if (pillRef.current && document.activeElement === pillRef.current) {
        scroll.focus();
      }
    }
  }

  function goToEnd() {
    const scroll = scrollRef.current;
    if (scroll) {
      scroll.scrollTop = scroll.scrollHeight;
      // O botão some e levaria o foco junto: ele fica na lista, de onde as setas continuam rolando.
      scroll.focus();
    }
  }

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
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        ref={scrollRef}
        tabIndex={0}
        role="region"
        aria-label={`Mensagens de #${channelName}`}
        onScroll={handleScroll}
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
            <ConversationIntro channelKind={channelKind} channelName={channelName} topic={topic} />
          )}
          <ol aria-label={`Mensagens de #${channelName}`}>
            {entries.map((message, index) => {
              const previous = entries[index - 1];
              const isNewDay =
                !previous || dayKey(previous.createdAt, timeZone) !== dayKey(message.createdAt, timeZone);
              const status = "status" in message ? message.status : undefined;
              return (
                <MessageItem
                  // O `client_id` não muda quando a Mensagem "enviando" vira a gravada: ela não sai do lugar.
                  key={message.clientId}
                  message={message}
                  timeZone={timeZone}
                  compact={isCompact(previous, message, timeZone)}
                  dayLabel={isNewDay ? dayLabel(message.createdAt, renderedAt, timeZone) : undefined}
                  status={status}
                  onRetry={() => onRetry(message.clientId)}
                  onDiscard={() => onDiscard(message.clientId)}
                />
              );
            })}
          </ol>
        </div>
      </div>
      {hasUnseen ? <NewMessagesPill ref={pillRef} onClick={goToEnd} /> : null}
    </div>
  );
}
