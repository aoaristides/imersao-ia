import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { SidebarRow } from "@/app/components/workspace-nav/sidebar-row";
import { SidebarSection } from "@/app/components/workspace-nav/sidebar-section";
import { listConversations } from "@/app/services/chat-api";
import { getSessionToken } from "@/app/services/session-cookie";
import { REQUESTED_PATH_HEADER, sessionExpiredPathFor } from "@/app/utils/return-path";

/**
 * Barra lateral: o cabeçalho com o nome do workspace e a seção "Canais", com os Canais de que a
 * Pessoa é Membro, em ordem alfabética. Se a lista falha, a seção fica vazia (a tela de erro
 * é da F02-T07).
 */
export async function Sidebar() {
  const token = await getSessionToken();
  const result = token ? await listConversations(token) : null;
  if (result?.status === "unauthenticated") {
    redirect(sessionExpiredPathFor((await headers()).get(REQUESTED_PATH_HEADER)));
  }
  const channels = result?.status === "ok" ? result.conversations : [];

  return (
    <aside
      aria-label="Workspace"
      className="w-sidebar shrink-0 bg-sidebar text-sidebar-fg-strong"
    >
      <header className="flex h-header items-center border-b border-sidebar-border px-4">
        <h1 className="text-title font-black">Full Cycle</h1>
      </header>
      <SidebarSection title="Canais">
        <ul className="space-y-px">
          {channels.map((channel) => (
            <li key={channel.id}>
              <SidebarRow href={`/conversas/${channel.id}`} name={channel.name ?? ""} />
            </li>
          ))}
        </ul>
      </SidebarSection>
    </aside>
  );
}
