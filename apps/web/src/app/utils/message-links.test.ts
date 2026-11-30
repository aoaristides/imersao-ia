import { describe, expect, it } from "vitest";
import { splitLinks } from "@/app/utils/message-links";

describe("splitLinks", () => {
  it("devolve só texto quando não há endereço", () => {
    expect(splitLinks("bom dia, time")).toEqual([{ type: "text", value: "bom dia, time" }]);
  });

  it("separa um endereço https do texto em volta", () => {
    expect(splitLinks("veja https://exemplo.com/pagina agora")).toEqual([
      { type: "text", value: "veja " },
      { type: "link", value: "https://exemplo.com/pagina" },
      { type: "text", value: " agora" },
    ]);
  });

  it("aceita http e mais de um endereço", () => {
    expect(splitLinks("http://a.com e https://b.com")).toEqual([
      { type: "link", value: "http://a.com" },
      { type: "text", value: " e " },
      { type: "link", value: "https://b.com" },
    ]);
  });

  it.each([".", ",", ";", ":", "!", "?", "?!"])("deixa a pontuação final %s fora do link", (punctuation) => {
    expect(splitLinks(`olha https://exemplo.com/x${punctuation}`)).toEqual([
      { type: "text", value: "olha " },
      { type: "link", value: "https://exemplo.com/x" },
      { type: "text", value: punctuation },
    ]);
  });

  it("deixa o ) sem par fora do link", () => {
    expect(splitLinks("(veja https://exemplo.com/x)")).toEqual([
      { type: "text", value: "(veja " },
      { type: "link", value: "https://exemplo.com/x" },
      { type: "text", value: ")" },
    ]);
  });

  it("mantém o ) que fecha um ( dentro do link", () => {
    expect(splitLinks("https://pt.wikipedia.org/wiki/Teste_(software)")).toEqual([
      { type: "link", value: "https://pt.wikipedia.org/wiki/Teste_(software)" },
    ]);
  });

  it("tira o ) sem par e a pontuação que vem depois dele", () => {
    expect(splitLinks("(https://exemplo.com/x).")).toEqual([
      { type: "text", value: "(" },
      { type: "link", value: "https://exemplo.com/x" },
      { type: "text", value:")." },
    ]);
  });

  it.each(["javascript:alert(1)", "ftp://exemplo.com/arquivo", "www.exemplo.com", "mailto:a@b.com", "xhttps://a.com"])(
    "mantém %s como texto",
    (text) => {
      expect(splitLinks(text)).toEqual([{ type: "text", value: text }]);
    },
  );

  it("não trata o esquema sem endereço como link", () => {
    expect(splitLinks("https://")).toEqual([{ type: "text", value: "https://" }]);
  });

  it("preserva as quebras de linha e a marcação HTML como texto", () => {
    expect(splitLinks("<b>oi</b>\nhttps://a.com/x\n<script>")).toEqual([
      { type: "text", value: "<b>oi</b>\n" },
      { type: "link", value: "https://a.com/x" },
      { type: "text", value: "\n<script>" },
    ]);
  });
});
