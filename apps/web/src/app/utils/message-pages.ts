import type { MessagePage } from "@/app/services/chat-api";

/**
 * Achata as páginas do histórico numa lista cronológica. `pages[0]` é a página mais recente e as
 * anteriores vêm depois dela, então a lista começa pela última página.
 */
export function flattenPages(pages: MessagePage[]): MessagePage["messages"] {
  return [...pages].reverse().flatMap((page) => page.messages);
}
