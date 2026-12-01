import { describe, expect, it } from "vitest";
import type { Message, MessagePage } from "@/app/services/chat-api";
import { appendToLatestPage, flattenPages, replaceLatestPage } from "@/app/utils/message-pages";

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

describe("replaceLatestPage", () => {
  const pages: MessagePage[] = [
    { messages: [message("3"), message("4")], hasMore: true },
    { messages: [message("1"), message("2")], hasMore: false },
  ];

  it("troca o cache pela página mais recente quando ela mudou", () => {
    const latest: MessagePage = { messages: [message("3"), message("4"), message("5")], hasMore: true };

    const result = replaceLatestPage(pages, latest);

    expect(result).toEqual([latest]);
  });

  it("mantém o cache, com as páginas anteriores, quando a página é a mesma", () => {
    const latest: MessagePage = { messages: [message("3"), message("4")], hasMore: true };

    const result = replaceLatestPage(pages, latest);

    expect(result).toBe(pages);
  });
});

describe("appendToLatestPage", () => {
  const pages: MessagePage[] = [
    { messages: [message("3"), message("5")], hasMore: true },
    { messages: [message("1"), message("2")], hasMore: false },
  ];

  it("põe a Mensagem nova no fim da página mais recente", () => {
    const result = appendToLatestPage(pages, message("7"));

    expect(result[0].messages.map((item) => item.id)).toEqual(["3", "5", "7"]);
    expect(result[0].hasMore).toBe(true);
    expect(result[1]).toBe(pages[1]);
  });

  it("mantém a ordem de id quando a Mensagem chega fora de ordem", () => {
    const result = appendToLatestPage(pages, message("4"));

    expect(result[0].messages.map((item) => item.id)).toEqual(["3", "4", "5"]);
  });

  it("ignora o id que já está na página mais recente", () => {
    const result = appendToLatestPage(pages, message("5"));

    expect(result).toBe(pages);
  });

  it("ignora o id que já está numa página anterior", () => {
    const result = appendToLatestPage(pages, message("2"));

    expect(result).toBe(pages);
  });

  it("não duplica a resposta do envio que chega depois do evento", () => {
    const afterEvent = appendToLatestPage(pages, message("7"));

    const afterResponse = appendToLatestPage(afterEvent, message("7"));

    expect(afterResponse[0].messages.map((item) => item.id)).toEqual(["3", "5", "7"]);
  });
});
