import { describe, expect, it } from "vitest";
import type { Conversation } from "@/app/services/chat-api";
import {
  applyConversationAdded,
  type ConversationAdded,
  conversationAddedFromEvent,
  replayConversationsAdded,
} from "@/app/utils/conversation-list";

const PERSON_ID = "pessoa-da-aba";

function channel(name: string, overrides: Partial<Conversation> = {}): Conversation {
  return { id: `id-${name}`, kind: "public_channel", name, topic: null, memberCount: 3, ...overrides };
}

function added(conversation: Conversation, personIds: string[]): ConversationAdded {
  return { conversation, personIds };
}

describe("applyConversationAdded", () => {
  it("insere a Conversa na ordem alfabética quando a Pessoa da aba entrou", () => {
    const list = [channel("alfa"), channel("Ótimo"), channel("zebra")];

    const result = applyConversationAdded(list, added(channel("beta"), [PERSON_ID]), PERSON_ID);

    expect(result.map((item) => item.name)).toEqual(["alfa", "beta", "Ótimo", "zebra"]);
  });

  it("põe no fim a Conversa que vem depois de todas", () => {
    const result = applyConversationAdded([channel("alfa")], added(channel("zebra"), [PERSON_ID]), PERSON_ID);

    expect(result.map((item) => item.name)).toEqual(["alfa", "zebra"]);
  });

  it("não repete o id que já está na lista e atualiza o memberCount", () => {
    const list = [channel("alfa"), channel("beta", { memberCount: 3 })];

    const result = applyConversationAdded(
      list,
      added(channel("beta", { memberCount: 4 }), [PERSON_ID]),
      PERSON_ID,
    );

    expect(result.map((item) => [item.name, item.memberCount])).toEqual([
      ["alfa", 3],
      ["beta", 4],
    ]);
  });

  it("mantém o maior memberCount quando o evento mais antigo chega depois do mais novo", () => {
    const list = [channel("alfa"), channel("beta", { memberCount: 6 })];

    const result = applyConversationAdded(
      list,
      added(channel("beta", { memberCount: 4 }), ["outra-pessoa"]),
      PERSON_ID,
    );

    expect(result.map((item) => [item.name, item.memberCount])).toEqual([
      ["alfa", 3],
      ["beta", 6],
    ]);
  });

  it("sem a Pessoa da aba, só muda o memberCount da Conversa que está na lista", () => {
    const list = [channel("alfa"), channel("beta", { memberCount: 3 })];

    const result = applyConversationAdded(
      list,
      added(channel("beta", { memberCount: 5 }), ["outra-pessoa"]),
      PERSON_ID,
    );

    expect(result.map((item) => [item.name, item.memberCount])).toEqual([
      ["alfa", 3],
      ["beta", 5],
    ]);
  });

  it("sem a Pessoa da aba, a Conversa que não está na lista não entra", () => {
    const list = [channel("alfa")];

    const result = applyConversationAdded(list, added(channel("beta"), ["outra-pessoa"]), PERSON_ID);

    expect(result).toEqual(list);
  });

  it("não muda a lista recebida", () => {
    const list = [channel("alfa")];

    applyConversationAdded(list, added(channel("beta"), [PERSON_ID]), PERSON_ID);

    expect(list.map((item) => item.name)).toEqual(["alfa"]);
  });
});

describe("replayConversationsAdded", () => {
  it("devolve ao resultado da leitura o Canal que chegou por evento enquanto ela corria", () => {
    const read = [channel("alfa"), channel("zebra")];

    const result = replayConversationsAdded(read, [added(channel("beta"), [PERSON_ID])], PERSON_ID);

    expect(result.map((item) => item.name)).toEqual(["alfa", "beta", "zebra"]);
  });

  it("não repete o Canal que a leitura já trouxe", () => {
    const read = [channel("alfa"), channel("beta")];

    const result = replayConversationsAdded(read, [added(channel("beta"), [PERSON_ID])], PERSON_ID);

    expect(result.map((item) => item.name)).toEqual(["alfa", "beta"]);
  });

  it("sem eventos, devolve a lista lida", () => {
    const read = [channel("alfa")];

    expect(replayConversationsAdded(read, [], PERSON_ID)).toEqual(read);
  });
});

describe("conversationAddedFromEvent", () => {
  it("passa a Conversa do evento para a forma do web", () => {
    const result = conversationAddedFromEvent({
      event_id: "epoca:1-0",
      conversation: { id: "c1", kind: "private_channel", name: "diretoria", topic: "T", member_count: 1 },
      person_ids: ["p1"],
    });

    expect(result).toEqual({
      conversation: { id: "c1", kind: "private_channel", name: "diretoria", topic: "T", memberCount: 1 },
      personIds: ["p1"],
    });
  });
});
