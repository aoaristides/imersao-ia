"use client";

import { WifiOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/app/components/ui/button";
import { EmptyState } from "@/app/components/ui/empty-state";

/**
 * "Portas / Erro de sessão": a verificação da Sessão falhou por rede, servidor ou tempo esgotado.
 * "Tentar de novo" refaz a renderização da rota, e com ela a verificação no layout.
 */
export function SessionError() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  return (
    <div className="flex h-dvh items-center justify-center bg-surface">
      <EmptyState
        icon={WifiOff}
        title="Não foi possível verificar sua sessão"
        description="Confira sua conexão e tente de novo."
      >
        <Button loading={isPending} onClick={() => startTransition(() => router.refresh())}>
          Tentar de novo
        </Button>
      </EmptyState>
    </div>
  );
}
