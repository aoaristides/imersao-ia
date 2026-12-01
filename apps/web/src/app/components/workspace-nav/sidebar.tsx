import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AddChannelAction } from "@/app/components/workspace-nav/add-channel-action";
import { SidebarError } from "@/app/components/workspace-nav/sidebar-error";
import { SidebarRow } from "@/app/components/workspace-nav/sidebar-row";
import { SidebarSection } from "@/app/components/workspace-nav/sidebar-section";
import { SidebarSkeleton } from "@/app/components/workspace-nav/sidebar-skeleton";
import { listConversations } from "@/app/services/chat-api";
import { getSessionToken } from "@/app/services/session-cookie";
import { REQUESTED_PATH_HEADER, sessionExpiredPathFor } from "@/app/utils/return-path";

/** A lista de Canais: lê a API, e a falha vira o erro da barra lateral, sem derrubar o resto. */
async function SidebarChannels() {
  const token = await getSessionToken();
  const result = token ? await listConversations(token) : null;
  if (result?.status === "unauthenticated") {
    redirect(sessionExpiredPathFor((await headers()).get(REQUESTED_PATH_HEADER)));
  }
  if (result?.status !== "ok") {
    return <SidebarError />;
  }

  return (
    <SidebarSection title="Canais">
      <ul className="space-y-px">
        {result.conversations.map((channel) => (
          <li key={channel.id}>
            <SidebarRow href={`/conversas/${channel.id}`} name={channel.name ?? ""} kind={channel.kind} />
          </li>
        ))}
        <li>
          <AddChannelAction />
        </li>
      </ul>
    </SidebarSection>
  );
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
