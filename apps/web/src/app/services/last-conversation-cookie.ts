import { cookies } from "next/headers";
import { LAST_CONVERSATION_COOKIE } from "@/app/utils/last-conversation";

/** O id da última Conversa aberta neste navegador, se houver; a Home confere se ela ainda está na lista. */
export async function readLastConversation(): Promise<string | undefined> {
  return (await cookies()).get(LAST_CONVERSATION_COOKIE)?.value;
}
