import { redirect } from "next/navigation";
import { ConversationListError } from "@/app/components/conversation/conversation-list-error";
import { EmptyState } from "@/app/components/ui/empty-state";
import { listConversations } from "@/app/services/chat-api";
import { readLastConversation } from "@/app/services/last-conversation-cookie";
import { getSessionToken } from "@/app/services/session-cookie";
import { NarrowHeader } from "@/app/components/workspace-nav/narrow-header";
import { sessionExpiredPathFor } from "@/app/utils/return-path";

/**
 * Home: abre a última Conversa visitada neste navegador, se ela ainda está na lista da Pessoa; senão,
 * a primeira da lista. Sem Conversas, o estado vazio; com a lista em falha, o erro com "Tentar de novo".
 */
export default async function HomePage() {
  const token = await getSessionToken();
  if (!token) {
    redirect(sessionExpiredPathFor("/"));
  }
  const result = await listConversations(token);
  if (result.status === "unauthenticated") {
    redirect(sessionExpiredPathFor("/"));
  }
  if (result.status === "failure") {
    return <ConversationListError />;
  }

  const { conversations } = result;
  if (conversations.length > 0) {
    const lastId = await readLastConversation();
    const target = conversations.find((conversation) => conversation.id === lastId) ?? conversations[0];
    redirect(`/conversas/${target.id}`);
  }

  return (
    <>
      <NarrowHeader />
      <div className="flex flex-1 items-center justify-center">
        <EmptyState
          title="Nenhuma conversa ainda"
          description="Crie um canal ou comece uma conversa pela barra lateral."
        />
      </div>
    </>
  );
}
