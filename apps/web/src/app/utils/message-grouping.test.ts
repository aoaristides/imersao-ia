import { describe, expect, it } from "vitest";
import { COMPACT_INTERVAL_MS, isCompact, type GroupableMessage } from "@/app/utils/message-grouping";

const SAO_PAULO = "America/Sao_Paulo";

function message(authorId: string, createdAt: string): GroupableMessage {
  return { author: { id: authorId }, createdAt };
}

describe("isCompact", () => {
  it("é compacta com o mesmo autor, no mesmo dia e dentro do intervalo", () => {
    const previous = message("ana", "2026-11-09T12:00:00.000Z");
    const current = message("ana", "2026-11-09T12:02:00.000Z");

    expect(isCompact(previous, current, SAO_PAULO)).toBe(true);
  });

  it("é completa com outro autor", () => {
    const previous = message("ana", "2026-11-09T12:00:00.000Z");
    const current = message("bia", "2026-11-09T12:01:00.000Z");

    expect(isCompact(previous, current, SAO_PAULO)).toBe(false);
  });

  it("é completa no dia seguinte do fuso, mesmo dentro do intervalo", () => {
    // 02:58Z e 03:01Z: 23:58 do dia 8 e 00:01 do dia 9 em São Paulo.
    const previous = message("ana", "2026-11-09T02:58:00.000Z");
    const current = message("ana", "2026-11-09T03:01:00.000Z");

    expect(isCompact(previous, current, SAO_PAULO)).toBe(false);
    expect(isCompact(previous, current, "UTC")).toBe(true);
  });

  it("é completa na virada de ano do fuso", () => {
    const previous = message("ana", "2027-01-01T02:58:00.000Z");
    const current = message("ana", "2027-01-01T03:01:00.000Z");

    expect(isCompact(previous, current, SAO_PAULO)).toBe(false);
  });

  it("é compacta exatamente no limite do intervalo e completa um milissegundo depois", () => {
    const previous = message("ana", "2026-11-09T12:00:00.000Z");
    const limit = new Date(Date.parse(previous.createdAt) + COMPACT_INTERVAL_MS);
    const afterLimit = new Date(limit.getTime() + 1);

    expect(isCompact(previous, message("ana", limit.toISOString()), SAO_PAULO)).toBe(true);
    expect(isCompact(previous, message("ana", afterLimit.toISOString()), SAO_PAULO)).toBe(false);
  });

  it("a primeira Mensagem é sempre completa", () => {
    expect(isCompact(undefined, message("ana", "2026-11-09T12:00:00.000Z"), SAO_PAULO)).toBe(false);
  });

  it("o intervalo é de 5 minutos", () => {
    expect(COMPACT_INTERVAL_MS).toBe(300_000);
  });
});
