"use client";

import { useEffect } from "react";

/**
 * Recarrega a página quando o navegador a restaura do cache de ida e volta (`pageshow` com
 * `persisted`), para voltar pelo histórico depois de sair não mostrar conteúdo do chat.
 */
export function BfcacheReload() {
  useEffect(() => {
    function reloadWhenRestored(event: PageTransitionEvent) {
      if (event.persisted) {
        window.location.reload();
      }
    }
    window.addEventListener("pageshow", reloadWhenRestored);
    return () => window.removeEventListener("pageshow", reloadWhenRestored);
  }, []);

  return null;
}
