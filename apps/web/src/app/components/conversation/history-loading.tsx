import { MessageComposer } from "@/app/components/conversation/message-composer";
import { MessageSkeleton } from "@/app/components/message/message-skeleton";

const BODY_WIDTHS = ["617px", "411px", "822px", "514px", "685px", "343px"];

/**
 * "Conversa / Histórico carregando": seis Mensagens de esqueleto no fim da área e a caixa de
 * mensagem desabilitada, enquanto a primeira página do histórico não chega.
 */
export function HistoryLoading() {
  return (
    <>
      <div
        role="status"
        aria-label="Carregando as mensagens"
        className="flex min-h-0 flex-1 flex-col justify-end overflow-hidden py-4"
      >
        {BODY_WIDTHS.map((width) => (
          <MessageSkeleton key={width} bodyWidth={width} />
        ))}
      </div>
      <MessageComposer disabled />
    </>
  );
}
