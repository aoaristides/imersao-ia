import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ChannelList } from "@/app/components/workspace-nav/channel-list";
import { SidebarError } from "@/app/components/workspace-nav/sidebar-error";
import { SidebarSkeleton } from "@/app/components/workspace-nav/sidebar-skeleton";
import { getCurrentPerson, listConversations } from "@/app/services/chat-api";
import { getSessionToken } from "@/app/services/session-cookie";
import { REQUESTED_PATH_HEADER, sessionExpiredPathFor } from "@/app/utils/return-path";

/** A lista de Canais: lê a API, e a falha vira o erro da barra lateral, sem derrubar o resto. */
async function SidebarChannels() {
  const token = await getSessionToken();
  if (!token) {
    return <SidebarError />;
  }
  // A Pessoa da Sessão já foi lida pelo layout: a leitura memorizada não chama a API de novo.
  const [result, session] = await Promise.all([listConversations(token), getCurrentPerson(token)]);
  if (result.status === "unauthenticated") {
    redirect(sessionExpiredPathFor((await headers()).get(REQUESTED_PATH_HEADER)));
  }
  if (result.status !== "ok" || session.status !== "ok") {
    return <SidebarError />;
  }

  return <ChannelList initialConversations={result.conversations} personId={session.person.id} />;
}

/**
 * Barra lateral: o cabeçalho com o nome do workspace e, num `Suspense` próprio, a seção "Canais",
 * com os Canais de que a Pessoa é Membro, em ordem alfabética. Carregando, mostra o esqueleto;
 * com a lista em falha, o erro com "Tentar de novo".
 */
export function Sidebar() {
  return (
    <aside aria-label="Workspace" className="w-sidebar shrink-0 bg-sidebar text-sidebar-fg-strong">
      <header className="flex h-header items-center border-b border-sidebar-border px-4">
        <h1 className="text-title font-black">Full Cycle</h1>
      </header>
      <Suspense fallback={<SidebarSkeleton />}>
        <SidebarChannels />
      </Suspense>
    </aside>
  );
}
