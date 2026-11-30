import { describe, expect, it } from "vitest";
import { dayKey, dayLabel } from "@/app/utils/day-label";

const SAO_PAULO = "America/Sao_Paulo";
/** 12:00 de 9 de novembro de 2026 em São Paulo. */
const NOW = "2026-11-09T15:00:00.000Z";

describe("dayLabel", () => {
  it("é \"Hoje\" para uma Mensagem do mesmo dia do fuso", () => {
    expect(dayLabel("2026-11-09T11:00:00.000Z", NOW, SAO_PAULO)).toBe("Hoje");
  });

  it("é \"Ontem\" para uma Mensagem do dia anterior do fuso", () => {
    expect(dayLabel("2026-11-08T20:00:00.000Z", NOW, SAO_PAULO)).toBe("Ontem");
  });

  it("mostra a data sem o ano no ano corrente", () => {
    expect(dayLabel("2026-11-03T15:00:00.000Z", NOW, SAO_PAULO)).toBe("3 de novembro");
  });

  it("mostra a data com o ano nos anos anteriores", () => {
    expect(dayLabel("2025-11-03T15:00:00.000Z", NOW, SAO_PAULO)).toBe("3 de novembro de 2025");
  });

  it("decide o dia no fuso passado: 02:30Z ainda é o dia anterior em São Paulo", () => {
    const instant = "2026-11-10T02:30:00.000Z";

    expect(dayLabel(instant, NOW, SAO_PAULO)).toBe("Hoje");
    expect(dayLabel(instant, NOW, "UTC")).toBe("10 de novembro");
  });

  it("vira o ano: o último dia do ano é \"Ontem\" no dia 1 e tem o ano no dia 2", () => {
    const instant = "2026-12-31T15:00:00.000Z";

    expect(dayLabel(instant, "2027-01-01T15:00:00.000Z", SAO_PAULO)).toBe("Ontem");
    expect(dayLabel(instant, "2027-01-02T15:00:00.000Z", SAO_PAULO)).toBe("31 de dezembro de 2026");
  });

  it("\"Ontem\" atravessa o fim do mês", () => {
    expect(dayLabel("2026-10-31T15:00:00.000Z", "2026-11-01T15:00:00.000Z", SAO_PAULO)).toBe("Ontem");
  });
});

describe("dayKey", () => {
  it("é igual para dois instantes do mesmo dia do fuso e diferente na virada", () => {
    expect(dayKey("2026-11-09T03:00:00.000Z", SAO_PAULO)).toBe("2026-11-09");
    expect(dayKey("2026-11-10T02:59:59.999Z", SAO_PAULO)).toBe("2026-11-09");
    expect(dayKey("2026-11-10T03:00:00.000Z", SAO_PAULO)).toBe("2026-11-10");
  });
});
