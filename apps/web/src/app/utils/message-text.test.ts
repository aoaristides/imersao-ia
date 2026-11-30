import { describe, expect, it } from "vitest";
import {
  canSendText,
  charactersOverLimit,
  countCharacters,
  MAX_MESSAGE_LENGTH,
} from "@/app/utils/message-text";

describe("countCharacters", () => {
  it("conta pontos de código, e não unidades UTF-16: um emoji conta 1", () => {
    expect(countCharacters("😀")).toBe(1);
    expect(countCharacters("a😀b")).toBe(3);
    expect("😀".length).toBe(2);
  });

  it("conta letras acentuadas como 1", () => {
    expect(countCharacters("ação")).toBe(4);
  });

  it("conta o texto vazio como 0", () => {
    expect(countCharacters("")).toBe(0);
  });
});

describe("charactersOverLimit", () => {
  it("é 0 com exatamente o limite, em emojis", () => {
    expect(charactersOverLimit("😀".repeat(MAX_MESSAGE_LENGTH))).toBe(0);
  });

  it("diz quantos passam do limite", () => {
    expect(charactersOverLimit("😀".repeat(MAX_MESSAGE_LENGTH + 1))).toBe(1);
    expect(charactersOverLimit("a".repeat(MAX_MESSAGE_LENGTH + 12))).toBe(12);
  });

  it("não conta os espaços e as quebras de linha das pontas", () => {
    expect(charactersOverLimit(`  \n${"a".repeat(MAX_MESSAGE_LENGTH)}\n `)).toBe(0);
  });
});

describe("canSendText", () => {
  it("recusa o texto vazio e o de só espaços", () => {
    expect(canSendText("")).toBe(false);
    expect(canSendText("  \n ")).toBe(false);
  });

  it("aceita até o limite e recusa um a mais", () => {
    expect(canSendText("😀".repeat(MAX_MESSAGE_LENGTH))).toBe(true);
    expect(canSendText("😀".repeat(MAX_MESSAGE_LENGTH + 1))).toBe(false);
  });
});
