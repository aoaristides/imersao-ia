import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { authRoutes } from '../support/auth-routes.js';
import {
  listenTestApp,
  type ListeningTestApp,
} from '../support/listen-test-app.js';
import { realtimeRoutes } from '../support/realtime-routes.js';
import { uniqueChannelName } from '../support/unique-channel-name.js';

const SOCKET_COUNT = 50;
const CHANNEL_COUNT = 50;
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
 * Medição do CA8 da F04-T03: 50 sockets de Pessoas diferentes e 50 Canais públicos criados pelo
 * REST, um por vez, alternando quem cria. Registra, em cada socket, quando o
 * `conversation.member_added` do Canal chegou (a chegada ao socket, sem a renderização da tela).
 * Cada criação grava a participação de todas as Pessoas do banco e guarda o evento no stream de
 * cada uma. Não faz parte das suítes: roda com `pnpm measure:channels` e o resultado vai para
 * `medicao-p95.md`.
 */
describe('Latência do conversation.member_added', () => {
  let listening: ListeningTestApp;

  beforeAll(async () => {
    listening = await listenTestApp();
  });

  afterAll(async () => {
    await listening.app.close();
  });

  it('mede o p95 do início da criação à chegada em cada socket', async () => {
    const auth = authRoutes(listening.app);
    const realtime = realtimeRoutes(listening);

    const people = [];
    for (let index = 0; index < SOCKET_COUNT; index++) {
      const person = await auth.createPerson({ name: `Pessoa ${index + 1}` });
      const { token } = await auth.login(person.email, person.password);
      people.push({ person, token });
    }
    const [{ total }] = await listening.app
      .get(DataSource)
      .query<{ total: string }[]>('SELECT count(*) AS total FROM people');
    console.log(`Pessoas no banco: ${total}`);

    // Chegadas por Canal: o evento pode chegar antes de a resposta da criação ser lida.
    const arrivals = new Map<string, number[]>();
    for (const { token } of people) {
      const socket = await realtime.connectAs(token);
      socket.on('conversation.member_added', ({ conversation }) => {
        const at = performance.now();
        const list = arrivals.get(conversation.id);
        if (list) {
          list.push(at);
        } else {
          arrivals.set(conversation.id, [at]);
        }
      });
    }

    const startedToArrival: number[] = [];
    const afterResponse: number[] = [];
    let missing = 0;
    for (let index = 0; index < CHANNEL_COUNT; index++) {
      const creator = people[index % people.length];
      const startedAt = performance.now();
      const response = await request(listening.app.getHttpServer())
        .post('/v1/conversations')
        .set('Cookie', auth.cookieFor(creator.token))
        .send({
          kind: 'public_channel',
          name: uniqueChannelName('medicao'),
          client_id: randomUUID(),
        })
        .expect(201);
      const respondedAt = performance.now();
      const channelId = (response.body as { conversation: { id: string } })
        .conversation.id;

      const deadline = respondedAt + ARRIVAL_TIMEOUT_MS;
      while (
        (arrivals.get(channelId)?.length ?? 0) < SOCKET_COUNT &&
        performance.now() < deadline
      ) {
        await new Promise((resolve) => setTimeout(resolve, 1));
      }
      const received = arrivals.get(channelId) ?? [];
      missing += SOCKET_COUNT - received.length;
      for (const arrivedAt of received) {
        startedToArrival.push(arrivedAt - startedAt);
        afterResponse.push(arrivedAt - respondedAt);
      }
    }

    const expected = SOCKET_COUNT * CHANNEL_COUNT;
    console.log(
      `Chegadas: ${startedToArrival.length} de ${expected} (faltaram ${missing})`,
    );
    summarize('Do início da criação à chegada (teto)', startedToArrival);
    summarize(
      'Da resposta da criação à chegada (negativo: o evento chega antes da resposta lida)',
      afterResponse,
    );
    const ceilingP95 = percentile(
      [...startedToArrival].sort((a, b) => a - b),
      0.95,
    );
    const afterResponseP95 = percentile(
      [...afterResponse].sort((a, b) => a - b),
      0.95,
    );
    console.log(
      `p95 do início da criação à chegada (teto): ${ceilingP95.toFixed(2)} ms; ` +
        `p95 da resposta à chegada: ${afterResponseP95.toFixed(2)} ms; critério: até ${CRITERION_MS} ms`,
    );

    // O critério é afirmado sobre o teto "início da criação → chegada": a publicação sai fora da
    // resposta, então "resposta → chegada" pode sair negativa.
    expect(missing).toBe(0);
    expect(ceilingP95).toBeLessThanOrEqual(CRITERION_MS);
  });
});
