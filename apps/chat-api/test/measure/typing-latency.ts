import { performance } from 'node:perf_hooks';
import { authRoutes } from '../support/auth-routes.js';
import { conversationRoutes } from '../support/conversation-routes.js';
import {
  listenTestApp,
  type ListeningTestApp,
} from '../support/listen-test-app.js';
import { realtimeRoutes } from '../support/realtime-routes.js';

const SOCKET_COUNT = 50;
const NOTICE_COUNT = 200;
const CRITERION_MS = 1000;
const ARRIVAL_TIMEOUT_MS = 5000;

function percentile(sorted: number[], fraction: number): number {
  const index = Math.min(
    sorted.length - 1,
    Math.ceil(fraction * sorted.length) - 1,
  );
  return sorted[index];
}

function summarize(label: string, values: number[]): void {
  const sorted = [...values].sort((a, b) => a - b);
  const format = (value: number) => `${value.toFixed(2)} ms`;
  console.log(
    `${label}: n=${sorted.length} p50=${format(percentile(sorted, 0.5))} ` +
      `p95=${format(percentile(sorted, 0.95))} p99=${format(percentile(sorted, 0.99))} ` +
      `min=${format(sorted[0])} max=${format(sorted[sorted.length - 1])}`,
  );
}

/**
 * Medição do CA8 da F03-T04: 50 sockets de Pessoas diferentes num Canal, todos com a Conversa
 * aberta (`conversation.open`). Um deles emite `typing.start`, um aviso por vez, e cada um dos
 * outros 49 registra quando o aviso chegou (a chegada ao socket, sem a renderização da tela). O
 * emissor roda em rodízio entre os 50. Não faz parte das suítes: roda com `pnpm measure:typing` e
 * o resultado vai para `medicao-p95.md`.
 */
describe('Latência do typing.start', () => {
  let listening: ListeningTestApp;

  beforeAll(async () => {
    listening = await listenTestApp();
  });

  afterAll(async () => {
    await listening.app.close();
  });

  it('mede o p95 do typing.start emitido à chegada nos outros sockets da sala', async () => {
    const auth = authRoutes(listening.app);
    const channels = conversationRoutes(listening.app);
    const realtime = realtimeRoutes(listening);

    const people = [];
    for (let index = 0; index < SOCKET_COUNT; index++) {
      const person = await auth.createPerson({ name: `Pessoa ${index + 1}` });
      const { token } = await auth.login(person.email, person.password);
      people.push({ person, token });
    }
    const channel = await channels.createChannel();

    // Chegadas por aviso. Um aviso por vez: os que chegam são do aviso corrente.
    const arrivals = new Map<string, number[]>();
    let currentNotice = '';
    const sockets = [];
    for (const { token } of people) {
      const socket = await realtime.connectAs(token);
      await realtime.openConversationOrFail(socket, channel.id);
      socket.on('typing.start', () => {
        const at = performance.now();
        const list = arrivals.get(currentNotice);
        if (list) {
          list.push(at);
        } else {
          arrivals.set(currentNotice, [at]);
        }
      });
      sockets.push(socket);
    }

    const emittedToArrival: number[] = [];
    let missing = 0;
    const expectedPerNotice = SOCKET_COUNT - 1;
    for (let index = 0; index < NOTICE_COUNT; index++) {
      const sender = sockets[index % sockets.length];
      currentNotice = `aviso-${index}`;
      const emittedAt = performance.now();
      sender.emit('typing.start', { conversation_id: channel.id });

      const deadline = emittedAt + ARRIVAL_TIMEOUT_MS;
      while (
        (arrivals.get(currentNotice)?.length ?? 0) < expectedPerNotice &&
        performance.now() < deadline
      ) {
        await new Promise((resolve) => setTimeout(resolve, 1));
      }
      const received = arrivals.get(currentNotice) ?? [];
      missing += expectedPerNotice - received.length;
      for (const arrivedAt of received) {
        emittedToArrival.push(arrivedAt - emittedAt);
      }
    }

    const expected = expectedPerNotice * NOTICE_COUNT;
    console.log(
      `Chegadas: ${emittedToArrival.length} de ${expected} (faltaram ${missing})`,
    );
    summarize('Do typing.start emitido à chegada', emittedToArrival);
    const p95 = percentile(
      [...emittedToArrival].sort((a, b) => a - b),
      0.95,
    );
    console.log(
      `p95 do typing.start emitido à chegada: ${p95.toFixed(2)} ms; critério: até ${CRITERION_MS} ms`,
    );

    expect(missing).toBe(0);
    expect(p95).toBeLessThanOrEqual(CRITERION_MS);
  });
});
