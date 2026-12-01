import { describe, expect, it } from "vitest";
import type { Message } from "@/app/services/chat-api";
import { newerThanPage, RECENT_MESSAGES_LIMIT, rememberMessage } from "@/app/utils/recent-messages";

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

function idOf(index: number): string {
  return String(index).padStart(4, "0");
}

describe("rememberMessage", () => {
  it("guarda em ordem de id e ignora o id repetido", () => {
    let recent: Message[] = [];

    for (const id of ["0002", "0001", "0002", "0003"]) {
      recent = rememberMessage(recent, message(id));
    }

    expect(recent.map((item) => item.id)).toEqual(["0001", "0002", "0003"]);
  });

  it("guarda as últimas 100 por Conversa", () => {
    let recent: Message[] = [];

    for (let index = 1; index <= RECENT_MESSAGES_LIMIT + 5; index++) {
      recent = rememberMessage(recent, message(idOf(index)));
    }

    expect(recent).toHaveLength(100);
    expect(recent[0].id).toBe(idOf(6));
    expect(recent.at(-1)?.id).toBe(idOf(105));
  });
});

describe("newerThanPage", () => {
  const page = { messages: [message("0003"), message("0005")], hasMore: false };

  it("devolve as mais novas que a página e as que ela não contém", () => {
    const recent = [message("0002"), message("0004"), message("0005"), message("0006")];

    const result = newerThanPage(recent, page);

    expect(result.map((item) => item.id)).toEqual(["0004", "0006"]);
  });

  it("devolve todas quando a página não tem Mensagens", () => {
    const recent = [message("0001"), message("0002")];

    const result = newerThanPage(recent, { messages: [], hasMore: false });

    expect(result).toEqual(recent);
  });
});
