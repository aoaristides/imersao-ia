import { describe, expect, it } from "vitest";
import { messageFromPayload } from "@/app/utils/message-event";

describe("messageFromPayload", () => {
  it("converte os campos para camelCase e calcula as iniciais do autor", () => {
    const message = messageFromPayload({
      id: "m1",
      conversation_id: "c1",
      client_id: "k1",
      author: { id: "p1", name: "Ana Souza" },
      body: "oi",
      created_at: "2026-11-09T14:10:00.000Z",
    });

    expect(message).toEqual({
      id: "m1",
      conversationId: "c1",
      clientId: "k1",
      author: { id: "p1", name: "Ana Souza", initials: "AS" },
      body: "oi",
      createdAt: "2026-11-09T14:10:00.000Z",
    });
  });
});
