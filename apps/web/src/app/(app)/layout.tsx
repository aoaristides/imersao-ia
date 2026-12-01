import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ConnectionBanner } from "@/app/components/realtime/connection-banner";
import { RealtimeProvider } from "@/app/components/realtime/realtime-provider";
import { env } from "@/app/config/env";
import { AppLoading } from "@/app/components/session/app-loading";
import { SessionError } from "@/app/components/session/session-error";
import { BfcacheReload } from "@/app/components/bfcache-reload";
import { TimeZoneSync } from "@/app/components/session/time-zone-sync";
import { getTimeZone } from "@/app/services/time-zone-cookie";
import { NavigationDrawer } from "@/app/components/workspace-nav/navigation-drawer";
import { Rail } from "@/app/components/workspace-nav/rail";
import { Sidebar } from "@/app/components/workspace-nav/sidebar";
import { getCurrentPerson } from "@/app/services/chat-api";
import { getSessionToken } from "@/app/services/session-cookie";
import { REQUESTED_PATH_HEADER, sessionExpiredPathFor } from "@/app/utils/return-path";

/**
 * Verifica a Sessão na API a cada renderização. Sem Sessão válida, vai pela rota que apaga o
 * cookie; se a API falha (rede, 5xx ou tempo esgotado), mostra o erro, sem apagar o cookie.
 */
async function AuthenticatedShell({ children }: { children: React.ReactNode }) {
  const token = await getSessionToken();
  const result = token ? await getCurrentPerson(token) : null;
  if (result?.status === "failure") {
    return <SessionError />;
  }
  if (result?.status !== "ok") {
    redirect(sessionExpiredPathFor((await headers()).get(REQUESTED_PATH_HEADER)));
  }

  return (
    <RealtimeProvider chatApiUrl={env.CHAT_API_PUBLIC_URL}>
      <div className="flex h-dvh flex-col">
        <BfcacheReload />
        <TimeZoneSync serverTimeZone={await getTimeZone()} />
        <ConnectionBanner />
        <div className="flex min-h-0 flex-1">
          <NavigationDrawer rail={<Rail person={result.person} />} sidebar={<Sidebar />}>
            <main className="flex min-w-0 flex-1 flex-col bg-surface">{children}</main>
          </NavigationDrawer>
        </div>
      </div>
    </RealtimeProvider>
  );
}

/** Layout das telas logadas: "Carregando o app" enquanto a Sessão é conferida. */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<AppLoading />}>
      <AuthenticatedShell>{children}</AuthenticatedShell>
    </Suspense>
  );
}
