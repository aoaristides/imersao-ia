import { describe, expect, it } from "vitest";
import { safeReturnPath } from "@/app/utils/return-path";

describe("safeReturnPath", () => {
  it("aceita caminho relativo", () => {
    expect(safeReturnPath("/canais/geral?x=1")).toBe("/canais/geral?x=1");
  });

  it("recusa // e /\\", () => {
    expect(safeReturnPath("//outro-site.com")).toBe("/");
    expect(safeReturnPath("/\\outro-site.com")).toBe("/");
  });

  it("recusa o que a normalização leva para fora", () => {
    expect(safeReturnPath("/\t/outro-site.com")).toBe("/");
    expect(safeReturnPath("https://outro-site.com")).toBe("/");
    expect(safeReturnPath(null)).toBe("/");
  });
});
