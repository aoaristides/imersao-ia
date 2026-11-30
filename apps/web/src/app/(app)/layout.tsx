import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { BfcacheReload } from "@/app/components/bfcache-reload";
import { Rail } from "@/app/components/workspace-nav/rail";
import { Sidebar } from "@/app/components/workspace-nav/sidebar";
import { getCurrentPerson } from "@/app/services/chat-api";
import { getSessionToken } from "@/app/services/session-cookie";
import { REQUESTED_PATH_HEADER, sessionExpiredPathFor } from "@/app/utils/return-path";

/** Layout das telas logadas: verifica a Sessão na API a cada renderização. */
export default async function AppLayout({ children }: LayoutProps<"/">) {
  const token = await getSessionToken();
  // Sem Sessão válida (ou, nesta tarefa, sem conseguir verificar), vai pela rota que apaga o cookie.
  const result = token ? await getCurrentPerson(token) : null;
  if (result?.status !== "ok") {
    redirect(sessionExpiredPathFor((await headers()).get(REQUESTED_PATH_HEADER)));
  }

  return (
    <div className="flex h-dvh">
      <BfcacheReload />
      <Rail person={result.person} />
      <Sidebar />
      <main className="flex min-w-0 flex-1 items-center justify-center bg-surface">{children}</main>
    </div>
  );
}
