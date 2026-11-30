"use client";

import { useEffect } from "react";
import { COOKIE_MAX_AGE_SECONDS } from "@/app/utils/cookies";
import { LAST_CONVERSATION_COOKIE } from "@/app/utils/last-conversation";

/** Grava o cookie da última Conversa ao abri-la, para a Home voltar a ela (LLD, "Cookies do cliente"). */
export function RememberConversation({ conversationId }: { conversationId: string }) {
  useEffect(() => {
    document.cookie =
      `${LAST_CONVERSATION_COOKIE}=${encodeURIComponent(conversationId)}; Path=/; SameSite=Lax; ` +
      `Max-Age=${COOKIE_MAX_AGE_SECONDS}`;
  }, [conversationId]);

  return null;
}
