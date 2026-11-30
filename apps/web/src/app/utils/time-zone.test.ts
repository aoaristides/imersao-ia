import { describe, expect, it } from "vitest";
import { DEFAULT_TIME_ZONE } from "@/app/utils/format-time";
import {
  readTimeZoneCookie,
  resolveTimeZone,
  shouldResyncTimeZone,
} from "@/app/utils/time-zone";

describe("shouldResyncTimeZone", () => {
  it("regrava quando o navegador difere do servidor e o cookie ainda não tem o fuso dele", () => {
    expect(
      shouldResyncTimeZone({ browser: "Asia/Tokyo", server: DEFAULT_TIME_ZONE, cookie: undefined }),
    ).toBe(true);
    expect(
      shouldResyncTimeZone({ browser: "Asia/Tokyo", server: "Europe/Lisbon", cookie: "Europe/Lisbon" }),
    ).toBe(true);
  });

  it("não regrava quando o servidor já renderizou no fuso do navegador", () => {
    expect(
      shouldResyncTimeZone({ browser: "Asia/Tokyo", server: "Asia/Tokyo", cookie: "Asia/Tokyo" }),
    ).toBe(false);
  });

  it("não regrava quando o navegador não informa o fuso", () => {
    expect(shouldResyncTimeZone({ browser: "", server: DEFAULT_TIME_ZONE, cookie: undefined })).toBe(
      false,
    );
  });

  it("não regrava quando o cookie já tem o fuso do navegador e o servidor o recusou", () => {
    expect(
      shouldResyncTimeZone({ browser: "Etc/Unknown", server: DEFAULT_TIME_ZONE, cookie: "Etc/Unknown" }),
    ).toBe(false);
  });
});

describe("readTimeZoneCookie", () => {
  it("lê e decodifica o cookie de fuso entre outros cookies", () => {
    expect(readTimeZoneCookie("a=1; fc_tz=America%2FSao_Paulo; b=2")).toBe("America/Sao_Paulo");
  });

  it("devolve undefined sem o cookie de fuso", () => {
    expect(readTimeZoneCookie("a=1; fc_tzx=nada")).toBeUndefined();
  });
});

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
