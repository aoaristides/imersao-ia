import { cookies } from "next/headers";
import { resolveTimeZone, TIME_ZONE_COOKIE } from "@/app/utils/time-zone";

/** O fuso com que o servidor formata horas e datas: o do cookie, ou o `fuso padrão` sem ele. */
export async function getTimeZone(): Promise<string> {
  return resolveTimeZone((await cookies()).get(TIME_ZONE_COOKIE)?.value);
}
