"use client";

import { WifiOff } from "lucide-react";
import { useConnectionBanner } from "@/app/hooks/use-connection-banner";

/**
 * A faixa de conexão ("Casca / Banner de reconexão"): no topo da Casca, avisa que o tempo real
 * caiu depois do atraso da faixa. A região `role="status"` fica sempre na página, para o leitor de
 * tela anunciar o texto quando ele entra; a faixa não recebe foco.
 */
export function ConnectionBanner() {
  const isVisible = useConnectionBanner();

  return (
    <div role="status">
      {isVisible && (
        <div className="flex h-[26px] items-center justify-center gap-2 bg-warning px-4 text-small font-bold text-on-warning">
          <WifiOff aria-hidden="true" className="size-4 shrink-0" />
          <span>Sem conexão em tempo real. Reconectando…</span>
        </div>
      )}
    </div>
  );
}
