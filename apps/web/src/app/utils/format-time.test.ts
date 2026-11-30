import { describe, expect, it } from "vitest";
import { formatTime } from "@/app/utils/format-time";

describe("formatTime", () => {
  it("formata horas e minutos em 24 h no fuso padrão", () => {
    expect(formatTime("2026-11-09T17:10:00.000Z")).toBe("14:10");
  });

  it("usa o fuso passado como parâmetro", () => {
    expect(formatTime("2026-11-09T17:10:00.000Z", "UTC")).toBe("17:10");
  });
});
