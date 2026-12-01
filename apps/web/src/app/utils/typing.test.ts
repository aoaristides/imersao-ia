import { describe, expect, it } from "vitest";
import {
  addTyper,
  removeTyper,
  TYPING_NOTICE_INTERVAL_MS,
  typingLabel,
  typingNotice,
  type Typer,
} from "./typing";

const ana: Typer = { id: "1", name: "Ana Souza" };
const bruno: Typer = { id: "2", name: "Bruno Lima" };
const carla: Typer = { id: "3", name: "Carla Dias" };

describe("typingNotice", () => {
  it("avisa ao começar", () => {
    expect(typingNotice("o", null, 1_000)).toBe("start");
  });

  it("não repete antes do intervalo", () => {
    expect(typingNotice("ol", 1_000, 1_000 + TYPING_NOTICE_INTERVAL_MS - 1)).toBeNull();
  });

  it("avisa de novo depois do intervalo", () => {
    expect(typingNotice("ola", 1_000, 1_000 + TYPING_NOTICE_INTERVAL_MS)).toBe("start");
  });

  it("avisa que parou ao apagar tudo", () => {
    expect(typingNotice("", 1_000, 1_500)).toBe("stop");
  });

  it("não avisa que parou sem ter avisado", () => {
    expect(typingNotice("", null, 1_500)).toBeNull();
  });
});

describe("lista de quem digita", () => {
  it("mantém a ordem de chegada", () => {
    const list = addTyper(addTyper(addTyper([], ana), bruno), ana);

    expect(list).toEqual([ana, bruno]);
  });

  it("tira a Pessoa no aviso de que parou", () => {
    const list = removeTyper([ana, bruno], ana.id);

    expect(list).toEqual([bruno]);
  });

  it("devolve a mesma lista ao tirar quem não está nela", () => {
    const list = [ana];

    expect(removeTyper(list, bruno.id)).toBe(list);
  });
});

describe("typingLabel", () => {
  it("uma Pessoa", () => {
    expect(typingLabel([ana])).toBe("Ana Souza está digitando…");
  });

  it("duas Pessoas", () => {
    expect(typingLabel([ana, bruno])).toBe("Ana Souza e Bruno Lima estão digitando…");
  });

  it("três ou mais", () => {
    expect(typingLabel([ana, bruno, carla])).toBe("Várias pessoas estão digitando…");
  });

  it("ninguém", () => {
    expect(typingLabel([])).toBe("");
  });
});
