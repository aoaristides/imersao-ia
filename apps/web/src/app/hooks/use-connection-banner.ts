"use client";

import { useEffect, useState } from "react";
import { useRealtime } from "@/app/components/realtime/realtime-provider";

/** Atraso da faixa de conexão (LLD, "Valores e configuração"): uma queda mais curta não a mostra. */
export const CONNECTION_BANNER_DELAY_MS = 3_000;

/**
 * Diz se a faixa de conexão aparece: só depois de `CONNECTION_BANNER_DELAY_MS` sem conexão. Qualquer
 * estado que não seja "conectada" conta como sem conexão, inclusive o "conectando" da primeira
 * conexão que demora. Alternar entre "conectando" e "desconectada" não reinicia o prazo, e conectar
 * cancela o prazo e some com a faixa.
 */
export function useConnectionBanner(): boolean {
  const { state } = useRealtime();
  const isDown = state !== "connected";
  const [isDelayElapsed, setIsDelayElapsed] = useState(false);

  useEffect(() => {
    if (!isDown) {
      return;
    }
    const timer = setTimeout(() => setIsDelayElapsed(true), CONNECTION_BANNER_DELAY_MS);
    return () => {
      clearTimeout(timer);
      setIsDelayElapsed(false);
    };
  }, [isDown]);

  return isDown && isDelayElapsed;
}
