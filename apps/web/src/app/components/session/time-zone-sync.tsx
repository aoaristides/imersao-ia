"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { COOKIE_MAX_AGE_SECONDS } from "@/app/utils/cookies";
import {
  readTimeZoneCookie,
  shouldResyncTimeZone,
  TIME_ZONE_COOKIE,
} from "@/app/utils/time-zone";

/**
 * Mantém o cookie de fuso igual ao do navegador (LLD, "Cookies do cliente"). Se o fuso com que o
 * servidor renderizou difere do do navegador, grava o cookie e renderiza a rota de novo, para as
 * horas e os divisores saírem no fuso certo; não repete quando o servidor recusou aquele fuso.
 */
export function TimeZoneSync({ serverTimeZone }: { serverTimeZone: string }) {
  const router = useRouter();

  useEffect(() => {
    const browserTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const shouldResync = shouldResyncTimeZone({
      browser: browserTimeZone,
      server: serverTimeZone,
      cookie: readTimeZoneCookie(document.cookie),
    });
    if (!shouldResync) {
      return;
    }
    document.cookie =
      `${TIME_ZONE_COOKIE}=${encodeURIComponent(browserTimeZone)}; Path=/; SameSite=Lax; ` +
      `Max-Age=${COOKIE_MAX_AGE_SECONDS}`;
    router.refresh();
  }, [serverTimeZone, router]);

  return null;
}
