import { describe, expect, it } from "vitest";
import { retryWithBackoff } from "@/app/utils/retry";

const noWait = () => Promise.resolve();

describe("retryWithBackoff", () => {
  it("devolve o resultado da primeira tentativa sem esperar", async () => {
    const waits: number[] = [];

    const result = await retryWithBackoff(() => Promise.resolve("ok"), {
      retries: 3,
      delayMs: () => 10,
      wait: (ms) => {
        waits.push(ms);
        return Promise.resolve();
      },
    });

    expect(result).toBe("ok");
    expect(waits).toEqual([]);
  });

  it("tenta de novo, com a espera de cada tentativa, até dar certo", async () => {
    let calls = 0;
    const waits: number[] = [];

    const result = await retryWithBackoff(
      () => (++calls < 3 ? Promise.reject(new Error("falhou")) : Promise.resolve("ok")),
      {
        retries: 3,
        delayMs: (attempt) => 100 * (attempt + 1),
        wait: (ms) => {
          waits.push(ms);
          return Promise.resolve();
        },
      },
    );

    expect(result).toBe("ok");
    expect(calls).toBe(3);
    expect(waits).toEqual([100, 200]);
  });

  it("lança a última falha depois de esgotar as tentativas", async () => {
    let calls = 0;

    const attempt = retryWithBackoff(
      () => {
        calls++;
        return Promise.reject(new Error(`falha ${calls}`));
      },
      { retries: 2, delayMs: () => 1, wait: noWait },
    );

    await expect(attempt).rejects.toThrow("falha 3");
  });

  it("para sem lançar erro quando a tela saiu durante a espera", async () => {
    let calls = 0;

    const result = await retryWithBackoff(
      () => {
        calls++;
        return Promise.reject(new Error("falhou"));
      },
      { retries: 5, delayMs: () => 1, wait: noWait, isCancelled: () => true },
    );

    expect(result).toBeUndefined();
    expect(calls).toBe(1);
  });
});
