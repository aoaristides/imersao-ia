import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { MessageSquare } from "lucide-react";
import { LoginForm } from "@/app/components/auth/login-form";
import { getCurrentPerson } from "@/app/services/chat-api";
import { getSessionToken } from "@/app/services/session-cookie";
import { safeReturnPath, sessionExpiredPathFor } from "@/app/utils/return-path";

export const metadata: Metadata = { title: "Entrar · Full Cycle Chat" };

/**
 * Quem abre "Entrar" com cookie já pode estar logada: com 200 vai para a Home; com 401 passa pela
 * rota que apaga o cookie e volta aqui sem ele; com falha de rede ou 5xx, vê o formulário.
 */
async function SessionGate({ returnPath, children }: { returnPath: string; children: React.ReactNode }) {
  const token = await getSessionToken();
  if (token) {
    const result = await getCurrentPerson(token);
    if (result.status === "ok") {
      redirect("/");
    }
    if (result.status === "unauthenticated") {
      redirect(sessionExpiredPathFor(returnPath));
    }
  }
  return children;
}

export default async function LoginPage({ searchParams }: PageProps<"/entrar">) {
  const { para } = await searchParams;
  const returnPath = safeReturnPath(typeof para === "string" ? para : undefined);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-surface-subtle px-4">
      <div className="w-full max-w-md rounded-panel bg-surface-raised p-8 shadow-2">
        <div className="flex flex-col items-center gap-1 text-center">
          <div
            aria-hidden
            className="mb-2 flex size-12 items-center justify-center rounded-card bg-chrome text-sidebar-fg-strong"
          >
            <MessageSquare size={24} />
          </div>
          <h1 className="text-display font-black text-fg">Entrar no Full Cycle</h1>
          <p className="text-body text-fg-muted">Use o e-mail da sua conta de trabalho.</p>
        </div>
        <Suspense fallback={null}>
          <SessionGate returnPath={returnPath}>
            <LoginForm returnPath={returnPath} />
          </SessionGate>
        </Suspense>
      </div>
    </main>
  );
}
