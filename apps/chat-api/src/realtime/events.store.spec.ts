import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MessagePayload } from 'chat-events';
import type { RedisConnection } from '../redis/redis-client.js';
import { EventsStore, parseCursor } from './events.store.js';
import { EVENTS_RETENTION_MS } from './realtime-values.js';

/**
 * Um Redis falso com o pouco que o `EventsStore` usa: a época, `XADD`, `XINFO STREAM` e `XRANGE`.
 * Os ids saem do relógio do teste, como os do Redis.
 */
function fakeRedis(options: { withoutEntriesAdded?: boolean } = {}) {
  let epoch: string | null = null;
  const streams = new Map<string, { id: string; fields: string[] }[]>();
  const added = new Map<string, number>();
  let sequence = 0;

  const run = (args: string[]): unknown => {
    const [name] = args;
    if (name === 'SET') {
      if (epoch === null) {
        epoch = args[2];
        return null;
      }
      return epoch;
    }
    if (name === 'XADD') {
      const key = args[1];
      const id = `${Date.now()}-${sequence++}`;
      const entries = streams.get(key) ?? [];
      entries.push({ id, fields: args.slice(args.indexOf('*') + 1) });
      streams.set(key, entries);
      added.set(key, (added.get(key) ?? 0) + 1);
      return id;
    }
    if (name === 'XINFO') {
      const entries = streams.get(args[2]);
      if (!entries) {
        throw new Error('ERR no such key');
      }
      return {
        'last-generated-id': entries.at(-1)?.id ?? '0-0',
        length: entries.length,
        ...(options.withoutEntriesAdded
          ? {}
          : { 'entries-added': added.get(args[2]) }),
        'first-entry': entries[0] ? [entries[0].id, entries[0].fields] : null,
      };
    }
    if (name === 'XRANGE') {
      const after = args[2].slice(1);
      return (streams.get(args[1]) ?? [])
        .filter((entry) => entry.id > after)
        .map((entry) => [entry.id, entry.fields]);
    }
    throw new Error(`Comando não previsto no falso: ${name}`);
  };

  const connection: RedisConnection = {
    command: (args) => Promise.resolve().then(() => run(args)),
    commands: (list) => Promise.resolve().then(() => list.map(run)),
    waitUntilReady: () => Promise.resolve(),
    close: () => {},
  };
  return { connection, forgetEpoch: () => (epoch = null) };
}

const MESSAGE = { id: 'm1', body: 'oi' } as unknown as MessagePayload;

function cursorOf(text: string) {
  const parsed = parseCursor(text);
  if (!parsed) {
    throw new Error(`Cursor inválido: ${text}`);
  }
  return parsed;
}

describe('EventsStore', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-01T12:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  async function storeWithOneEvent(personId: string) {
    const redis = fakeRedis();
    const store = new EventsStore(redis.connection);
    const [cursor] = await store.append([personId], {
      type: 'message.created',
      message: MESSAGE,
    });
    return { store, cursor, redis };
  }

  describe('perda por falha do Redis', () => {
    it('toda reconexão com cursor anterior à perda recebe reset, de qualquer aba', async () => {
      const { store, cursor } = await storeWithOneEvent('ana');
      vi.advanceTimersByTime(1_000);
      store.markLost(['ana']);

      const firstTab = await store.readSince('ana', cursorOf(cursor));
      const secondTab = await store.readSince('ana', cursorOf(cursor));

      expect(firstTab.lost).toBe(true);
      expect(secondTab.lost).toBe(true);
    });

    it('um cursor posterior à perda não recebe reset', async () => {
      const { store } = await storeWithOneEvent('ana');
      vi.advanceTimersByTime(1_000);
      store.markLost(['ana']);
      vi.advanceTimersByTime(1_000);
      const [later] = await store.append(['ana'], {
        type: 'message.created',
        message: MESSAGE,
      });

      const read = await store.readSince('ana', cursorOf(later));

      expect(read.lost).toBe(false);
    });

    it('a perda de uma Pessoa não afeta as outras', async () => {
      const { store, cursor } = await storeWithOneEvent('ana');
      vi.advanceTimersByTime(1_000);
      store.markLost(['beto']);

      const read = await store.readSince('ana', cursorOf(cursor));

      expect(read.lost).toBe(false);
    });

    it('a marca expira depois da retenção', async () => {
      const { store, cursor } = await storeWithOneEvent('ana');
      vi.advanceTimersByTime(1_000);
      store.markLost(['ana']);
      vi.advanceTimersByTime(EVENTS_RETENTION_MS + 1);

      const read = await store.readSince('ana', cursorOf(cursor));

      expect(read.lost).toBe(false);
    });
  });

  describe('cursor 0-0 sem o campo entries-added (Redis anterior ao 7)', () => {
    it('conta como perdido, em vez de esconder o corte', async () => {
      const redis = fakeRedis({ withoutEntriesAdded: true });
      const store = new EventsStore(redis.connection);
      const epoch = (await store.currentCursor('ana')).split(':')[0];
      await store.append(['ana'], {
        type: 'message.created',
        message: MESSAGE,
      });

      const read = await store.readSince('ana', {
        epoch,
        id: '0-0',
      });

      expect(read.lost).toBe(true);
    });
  });

  it('a época nova depois de o Redis perder os dados dá reset', async () => {
    const { store, cursor, redis } = await storeWithOneEvent('ana');
    redis.forgetEpoch();

    const read = await store.readSince('ana', cursorOf(cursor));

    expect(read.lost).toBe(true);
  });
});
