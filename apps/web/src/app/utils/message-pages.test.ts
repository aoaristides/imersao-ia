import { describe, expect, it } from "vitest";
import type { Message, MessagePage } from "@/app/services/chat-api";
import { flattenPages } from "@/app/utils/message-pages";

function message(id: string): Message {
  return {
    id,
    conversationId: "c",
    clientId: id,
    author: { id: "p", name: "Ana Souza", initials: "AS" },
    body: id,
    createdAt: "2026-11-09T14:10:00.000Z",
  };
}

describe("flattenPages", () => {
  it("devolve as Mensagens em ordem cronológica, da página mais antiga para a mais recente", () => {
    const pages: MessagePage[] = [
      { messages: [message("3"), message("4")], hasMore: true },
      { messages: [message("1"), message("2")], hasMore: false },
    ];

    const flat = flattenPages(pages);

    expect(flat.map((item) => item.id)).toEqual(["1", "2", "3", "4"]);
  });

  it("devolve a lista vazia sem páginas", () => {
    expect(flattenPages([])).toEqual([]);
  });
});
