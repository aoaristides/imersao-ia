import { describe, expect, it } from "vitest";
import {
  isValidChannelName,
  MAX_CHANNEL_NAME_LENGTH,
  MAX_TOPIC_LENGTH,
  normalizeChannelNameInput,
  normalizeTopicInput,
} from "@/app/utils/channel-name";

describe("normalizeChannelNameInput", () => {
  it("põe em minúsculas, troca espaço por hífen e tira o que a regra não aceita", () => {
    expect(normalizeChannelNameInput("Planejamento Q4!")).toBe("planejamento-q4");
  });

  it("mantém letras acentuadas, dígitos, hífen e sublinhado", () => {
    expect(normalizeChannelNameInput("Anúncios_2026-ok")).toBe("anúncios_2026-ok");
  });

  it("normaliza para NFC", () => {
    expect(normalizeChannelNameInput("anúncios")).toBe("anúncios");
  });

  it("tira o # e os outros símbolos", () => {
    expect(normalizeChannelNameInput("#geral/@time.")).toBe("geraltime");
  });

  it("corta em 80 pontos de código, sem partir uma letra de fora do plano básico", () => {
    const cut = normalizeChannelNameInput("a".repeat(100));

    expect(Array.from(cut)).toHaveLength(MAX_CHANNEL_NAME_LENGTH);
    expect(Array.from(normalizeChannelNameInput("𝒶".repeat(90)))).toHaveLength(MAX_CHANNEL_NAME_LENGTH);
  });
});

describe("normalizeTopicInput", () => {
  it("troca cada quebra de linha, ou sequência delas, por um espaço", () => {
    expect(normalizeTopicInput("Metas\ne\r\nprioridades")).toBe("Metas e prioridades");
    expect(normalizeTopicInput("a\n\n\nb")).toBe("a b");
  });

  it("corta em 250 pontos de código", () => {
    expect(Array.from(normalizeTopicInput("é".repeat(300)))).toHaveLength(MAX_TOPIC_LENGTH);
  });

  it("mantém os espaços e a caixa do texto", () => {
    expect(normalizeTopicInput("Metas do Trimestre")).toBe("Metas do Trimestre");
  });
});

describe("isValidChannelName", () => {
  it("aceita o nome já ajustado", () => {
    expect(isValidChannelName(normalizeChannelNameInput("Planejamento Q4"))).toBe(true);
  });

  it("recusa o nome vazio, em maiúsculas ou com espaço", () => {
    expect(isValidChannelName("")).toBe(false);
    expect(isValidChannelName("Geral")).toBe(false);
    expect(isValidChannelName("com espaço")).toBe(false);
  });

  it("recusa mais de 80 caracteres", () => {
    expect(isValidChannelName("a".repeat(81))).toBe(false);
  });
});
