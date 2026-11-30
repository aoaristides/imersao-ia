"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/app/components/ui/button";
import { EmptyState } from "@/app/components/ui/empty-state";
import { NarrowHeader } from "@/app/components/workspace-nav/narrow-header";

/**
 * "Conversa / Erro ao carregar a lista": a lista de Conversas falhou na Home. "Tentar de novo"
 * refaz a renderização da rota.
 */
export function ConversationListError() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  return (
    <>
      <NarrowHeader />
      <div className="flex flex-1 items-center justify-center">
        <EmptyState title="Não foi possível carregar a conversa" description="Verifique sua conexão e tente de novo.">
          <Button loading={isPending} onClick={() => startTransition(() => router.refresh())}>
            Tentar de novo
          </Button>
        </EmptyState>
      </div>
    </>
  );
}
