import { describe, expect, it } from "vitest";
import { DEFAULT_TIME_ZONE } from "@/app/utils/format-time";
import { resolveTimeZone } from "@/app/utils/time-zone";

describe("resolveTimeZone", () => {
  it("usa o fuso do cookie quando é um fuso IANA válido", () => {
    expect(resolveTimeZone("Asia/Tokyo")).toBe("Asia/Tokyo");
  });

  it("usa o fuso padrão sem cookie", () => {
    expect(resolveTimeZone(undefined)).toBe(DEFAULT_TIME_ZONE);
  });

  it("usa o fuso padrão com um fuso inválido", () => {
    expect(resolveTimeZone("Marte/Olympus")).toBe(DEFAULT_TIME_ZONE);
    expect(resolveTimeZone("")).toBe(DEFAULT_TIME_ZONE);
  });
});
