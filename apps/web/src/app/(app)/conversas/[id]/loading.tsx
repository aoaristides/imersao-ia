import { ConversationHeaderSkeleton } from "@/app/components/conversation/conversation-header-skeleton";
import { HistoryLoading } from "@/app/components/conversation/history-loading";

/** Troca de Canal: o desenho de "Histórico carregando", com o cabeçalho em esqueleto. */
export default function ConversationLoading() {
  return (
    <>
      <ConversationHeaderSkeleton />
      <HistoryLoading />
    </>
  );
}
