import { describe, expect, it } from "vitest";
import { reconnectDelayMs } from "./reconnect-delay";

describe("reconnectDelayMs", () => {
  it("começa em 1 s na primeira tentativa, sem aleatoriedade no meio da faixa", () => {
    expect(reconnectDelayMs(0, () => 0.5)).toBe(1000);
  });

  it("cresce com a tentativa", () => {
    expect(reconnectDelayMs(1, () => 0.5)).toBe(2000);
    expect(reconnectDelayMs(2, () => 0.5)).toBe(4000);
  });

  it("não passa de 5 s, por maior que seja a tentativa ou a aleatoriedade", () => {
    expect(reconnectDelayMs(10, () => 0.5)).toBe(5000);
    expect(reconnectDelayMs(10, () => 0.999)).toBe(5000);
  });

  it("não cai abaixo de 1 s com a aleatoriedade para menos", () => {
    expect(reconnectDelayMs(0, () => 0)).toBe(1000);
  });
});
