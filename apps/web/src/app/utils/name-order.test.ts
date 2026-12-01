import { describe, expect, it } from "vitest";
import { compareConversationNames } from "@/app/utils/name-order";

function sorted(names: string[]): string[] {
  return [...names].sort(compareConversationNames);
}

describe("compareConversationNames", () => {
  it("põe acentos e maiúsculas junto da letra base", () => {
    expect(sorted(["zebra", "árvore", "Ábaco", "abelha", "b"])).toEqual([
      "Ábaco",
      "abelha",
      "árvore",
      "b",
      "zebra",
    ]);
  });

  it("desempata de forma estável quando só a caixa difere", () => {
    expect(sorted(["Abelha", "abelha"])).toEqual(sorted(["abelha", "Abelha"]));
    expect(compareConversationNames("abelha", "abelha")).toBe(0);
  });

  it("trata o nome nulo como vazio", () => {
    expect(compareConversationNames(null, "a")).toBeLessThan(0);
  });
});
