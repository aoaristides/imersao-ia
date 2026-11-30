"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/app/components/ui/button";

/** "Tentar de novo": refaz a renderização da rota, secundário e pequeno; mostra o Spinner até ela terminar. */
export function RetryButton({ className }: { className?: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  return (
    <Button
      variant="secondary"
      size="sm"
      className={className}
      loading={isPending}
      onClick={() => startTransition(() => router.refresh())}
    >
      Tentar de novo
    </Button>
  );
}
