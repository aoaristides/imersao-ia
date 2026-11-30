import type { Metadata } from "next";
import { MessageSquare } from "lucide-react";
import { LoginForm } from "@/app/components/auth/login-form";

export const metadata: Metadata = { title: "Entrar · Full Cycle Chat" };

export default function LoginPage() {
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
        <LoginForm />
      </div>
    </main>
  );
}
