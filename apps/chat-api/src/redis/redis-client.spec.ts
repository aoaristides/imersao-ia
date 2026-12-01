import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COMMAND_DEADLINE_MS, withDeadline } from './redis-client.js';

describe('withDeadline', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('falha quando o Redis não responde dentro do prazo', async () => {
    const neverAnswers = new Promise<string>(() => {});
    const outcome = withDeadline(neverAnswers).then(
      () => 'respondeu',
      (error: Error) => error.message,
    );

    await vi.advanceTimersByTimeAsync(COMMAND_DEADLINE_MS);

    await expect(outcome).resolves.toContain('não respondeu');
  });

  it('devolve a resposta que chega antes do prazo', async () => {
    const answer = withDeadline(Promise.resolve('ok'));

    await expect(answer).resolves.toBe('ok');
  });
});
