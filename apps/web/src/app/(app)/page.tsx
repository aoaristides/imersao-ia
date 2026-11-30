import { redirect } from "next/navigation";
import { EmptyState } from "@/app/components/ui/empty-state";
import { listConversations } from "@/app/services/chat-api";
import { getSessionToken } from "@/app/services/session-cookie";
import { sessionExpiredPathFor } from "@/app/utils/return-path";

/**
 * Home: abre o primeiro Canal da lista; sem Canais, o estado vazio. A última Conversa visitada e
 * a tela de erro da lista são da F02-T06.
 */
export default async function HomePage() {
  const token = await getSessionToken();
  const result = token ? await listConversations(token) : null;
  if (result?.status === "unauthenticated") {
    redirect(sessionExpiredPathFor("/"));
  }
  if (result?.status === "ok" && result.conversations.length > 0) {
    redirect(`/conversas/${result.conversations[0].id}`);
  }

  return (
    <div className="flex flex-1 items-center justify-center">
      <EmptyState
        title="Nenhuma conversa ainda"
        description="Crie um canal ou comece uma conversa pela barra lateral."
      />
    </div>
  );
}
