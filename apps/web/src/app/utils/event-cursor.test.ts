import { describe, expect, it } from "vitest";
import { compareCursors, createEventSequencer, latestCursor, orderPendingEvents } from "./event-cursor";

type TestEvent = { event_id?: string; name: string };

const at = (id: string) => `epoca:${id}`;

describe("compareCursors", () => {
  it("compara pelos números do id, e não pelo texto", () => {
    expect(compareCursors(at("9-0"), at("10-0"))).toBeLessThan(0);
    expect(compareCursors(at("10-2"), at("10-10"))).toBeLessThan(0);
    expect(compareCursors(at("10-0"), at("10-0"))).toBe(0);
  });

  it("devolve nulo para épocas diferentes ou texto que não é cursor", () => {
    expect(compareCursors("a:1-0", "b:2-0")).toBeNull();
    expect(compareCursors("lixo", at("1-0"))).toBeNull();
  });
});

describe("latestCursor", () => {
  it("fica com o maior cursor da mesma época", () => {
    expect(latestCursor(at("5-0"), at("7-0"))).toBe(at("7-0"));
    expect(latestCursor(at("7-0"), at("5-0"))).toBe(at("7-0"));
  });

  it("adota o que chegou quando não há atual ou a época mudou", () => {
    expect(latestCursor(null, at("1-0"))).toBe(at("1-0"));
    expect(latestCursor("velha:9-0", "nova:1-0")).toBe("nova:1-0");
  });

  it("mantém o atual quando nada chegou", () => {
    expect(latestCursor(at("1-0"), undefined)).toBe(at("1-0"));
    expect(latestCursor(at("1-0"), null)).toBe(at("1-0"));
  });
});

describe("orderPendingEvents", () => {
  it("ordena pelo id de evento e tira o repetido", () => {
    const events: TestEvent[] = [
      { event_id: at("10-0"), name: "c" },
      { event_id: at("2-0"), name: "a" },
      { event_id: at("10-0"), name: "c repetido" },
      { event_id: at("3-1"), name: "b" },
    ];

    expect(orderPendingEvents(events).map((event) => event.name)).toEqual(["a", "b", "c"]);
  });

  it("deixa os eventos sem id no fim, na ordem de chegada", () => {
    const events: TestEvent[] = [
      { name: "sem id 1" },
      { event_id: at("2-0"), name: "com id" },
      { name: "sem id 2" },
    ];

    expect(orderPendingEvents(events).map((event) => event.name)).toEqual(["com id", "sem id 1", "sem id 2"]);
  });
});

describe("createEventSequencer", () => {
  function setup() {
    const applied: string[] = [];
    const sequencer = createEventSequencer<TestEvent>((event) => applied.push(event.name));
    return { applied, sequencer };
  }

  it("segura os eventos até o sync e os aplica em ordem, sem repetir", () => {
    const { applied, sequencer } = setup();

    sequencer.receive({ event_id: at("4-0"), name: "d" });
    sequencer.receive({ event_id: at("3-0"), name: "c" });
    sequencer.receive({ event_id: at("4-0"), name: "d de novo" });
    expect(applied).toEqual([]);
    sequencer.sync({ cursor: at("2-0"), reset: false });

    expect(applied).toEqual(["c", "d"]);
    expect(sequencer.cursor()).toBe(at("4-0"));
  });

  it("depois do sync, aplica na chegada e avança o cursor", () => {
    const { applied, sequencer } = setup();
    sequencer.sync({ cursor: at("1-0"), reset: true });

    sequencer.receive({ event_id: at("2-0"), name: "a" });

    expect(applied).toEqual(["a"]);
    expect(sequencer.cursor()).toBe(at("2-0"));
  });

  it("depois do sync, descarta o evento com id menor ou igual ao cursor", () => {
    const { applied, sequencer } = setup();
    sequencer.receive({ event_id: at("5-0"), name: "reenviado" });
    sequencer.sync({ cursor: at("4-0"), reset: false });

    sequencer.receive({ event_id: at("5-0"), name: "o mesmo, ao vivo" });
    sequencer.receive({ event_id: at("3-0"), name: "antigo" });
    sequencer.receive({ event_id: at("6-0"), name: "novo" });

    expect(applied).toEqual(["reenviado", "novo"]);
    expect(sequencer.cursor()).toBe(at("6-0"));
  });

  it("o evento sem id é aplicado e não mexe no cursor", () => {
    const { applied, sequencer } = setup();
    sequencer.sync({ cursor: at("1-0"), reset: true });

    sequencer.receive({ name: "sem id" });

    expect(applied).toEqual(["sem id"]);
    expect(sequencer.cursor()).toBe(at("1-0"));
  });

  it("um sync sem reset não recua o cursor", () => {
    const { sequencer } = setup();
    sequencer.sync({ cursor: at("9-0"), reset: true });
    sequencer.disconnect();

    sequencer.sync({ cursor: at("5-0"), reset: false });

    expect(sequencer.cursor()).toBe(at("9-0"));
  });

  it("um sync com reset troca o cursor, mesmo de outra época", () => {
    const { sequencer } = setup();
    sequencer.sync({ cursor: "velha:9-0", reset: true });
    sequencer.disconnect();

    sequencer.sync({ cursor: "nova:1-0", reset: true });

    expect(sequencer.cursor()).toBe("nova:1-0");
  });

  it("depois de cair, volta a segurar os eventos até o próximo sync", () => {
    const { applied, sequencer } = setup();
    sequencer.sync({ cursor: at("1-0"), reset: true });
    sequencer.disconnect();

    sequencer.receive({ event_id: at("2-0"), name: "a" });
    expect(applied).toEqual([]);
    sequencer.sync({ cursor: at("2-0"), reset: false });

    expect(applied).toEqual(["a"]);
  });

  it("o cursor é nulo com o Redis fora: sync com reset e cursor nulo", () => {
    const { sequencer } = setup();
    sequencer.sync({ cursor: at("1-0"), reset: true });
    sequencer.disconnect();

    sequencer.sync({ cursor: null, reset: true });

    expect(sequencer.cursor()).toBeNull();
  });
});
