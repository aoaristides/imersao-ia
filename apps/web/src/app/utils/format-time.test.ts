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

describe("formatTime em outros fusos", () => {
  it("passa para o dia seguinte sem mudar o formato de 24 h", () => {
    expect(formatTime("2026-11-09T17:10:00.000Z", "Asia/Tokyo")).toBe("02:10");
    expect(formatTime("2026-11-09T03:05:00.000Z", "America/Sao_Paulo")).toBe("00:05");
  });
});
