import { describe, expect, it } from "vitest";
import { initials } from "@/app/utils/initials";

describe("initials", () => {
  it("usa só a primeira letra quando o nome tem uma palavra", () => {
    expect(initials("ana")).toBe("A");
  });

  it("junta a primeira letra da primeira e da última palavra", () => {
    expect(initials("  ana maria  souza ")).toBe("AS");
  });

  it("mantém o acento combinado junto da letra", () => {
    expect(initials("élia silva")).toBe("ÉS");
  });

  it("não parte o caractere fora do BMP", () => {
    expect(initials("😀 Souza")).toBe("😀S");
  });

  it("devolve vazio para nome só com espaços", () => {
    expect(initials("   ")).toBe("");
  });
});
