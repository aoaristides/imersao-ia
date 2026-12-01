import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import request from 'supertest';
import { authRoutes } from '../support/auth-routes.js';
import { conversationRoutes } from '../support/conversation-routes.js';
import {
  listenTestApp,
  type ListeningTestApp,
} from '../support/listen-test-app.js';
import {
  realtimeRoutes,
  type TestClientSocket,
} from '../support/realtime-routes.js';

const SOCKET_COUNT = 50;
const MESSAGE_COUNT = 200;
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
 * Medição do CA8 da F03-T02: 50 sockets de Pessoas diferentes num Canal, 200 Mensagens enviadas
 * pelo REST, uma por vez. Registra, em cada socket, quando o `message.created` chegou (a chegada
 * ao socket, sem a renderização da tela). Não faz
 * parte das suítes: roda com `pnpm measure:latency` e o resultado vai para `medicao-p95.md`.
 */
describe('Latência do message.created', () => {
  let listening: ListeningTestApp;

  beforeAll(async () => {
    listening = await listenTestApp();
  });

  afterAll(async () => {
    await listening.app.close();
  });

  it('mede o p95 do início do envio à chegada em cada socket', async () => {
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

    // Chegadas por Mensagem: o evento pode chegar antes de a resposta do envio ser lida.
    const arrivals = new Map<string, number[]>();
    const sockets: TestClientSocket[] = [];
    for (const { token } of people) {
      const socket = await realtime.connectAs(token);
      socket.on('message.created', ({ message }) => {
        const at = performance.now();
        const list = arrivals.get(message.id);
        if (list) {
          list.push(at);
        } else {
          arrivals.set(message.id, [at]);
        }
      });
      sockets.push(socket);
    }

    const sentToLastArrival: number[] = [];
    const afterResponse: number[] = [];
    let missing = 0;
    for (let index = 0; index < MESSAGE_COUNT; index++) {
      const sender = people[index % people.length];
      const startedAt = performance.now();
      const response = await request(listening.app.getHttpServer())
        .post(`/v1/conversations/${channel.id}/messages`)
        .set('Cookie', auth.cookieFor(sender.token))
        .send({ client_id: randomUUID(), body: `medição ${index + 1}` })
        .expect(201);
      const respondedAt = performance.now();
      const messageId = (response.body as { message: { id: string } }).message
        .id;

      const deadline = respondedAt + ARRIVAL_TIMEOUT_MS;
      while (
        (arrivals.get(messageId)?.length ?? 0) < SOCKET_COUNT &&
        performance.now() < deadline
      ) {
        await new Promise((resolve) => setTimeout(resolve, 1));
      }
      const received = arrivals.get(messageId) ?? [];
      missing += SOCKET_COUNT - received.length;
      for (const arrivedAt of received) {
        sentToLastArrival.push(arrivedAt - startedAt);
        afterResponse.push(arrivedAt - respondedAt);
      }
    }

    const expected = SOCKET_COUNT * MESSAGE_COUNT;
    console.log(
      `Chegadas: ${sentToLastArrival.length} de ${expected} (faltaram ${missing})`,
    );
    summarize('Do início do envio à chegada (teto)', sentToLastArrival);
    summarize(
      'Da resposta do envio à chegada (negativo: o evento sai antes da resposta HTTP)',
      afterResponse,
    );
    const ceilingP95 = percentile(
      [...sentToLastArrival].sort((a, b) => a - b),
      0.95,
    );
    console.log(
      `p95 do início do envio à chegada (teto): ${ceilingP95.toFixed(2)} ms; critério: até ${CRITERION_MS} ms`,
    );

    // "Resposta → chegada" sai negativa por construção (a publicação vem antes da resposta HTTP),
    // então o critério é afirmado sobre o teto "início do envio → chegada".
    expect(missing).toBe(0);
    expect(ceilingP95).toBeLessThanOrEqual(CRITERION_MS);
  });
});
