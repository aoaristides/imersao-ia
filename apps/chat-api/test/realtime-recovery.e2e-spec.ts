import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { authRoutes } from './support/auth-routes.js';
import { conversationRoutes } from './support/conversation-routes.js';
import {
  listenTestApp,
  type ListeningTestApp,
} from './support/listen-test-app.js';
import { realtimeRoutes } from './support/realtime-routes.js';
import { testRedis } from './support/test-redis.js';

const CURSOR_FORMAT = /^[^:]+:\d+-\d+$/;

/** O id do stream de um cursor `<época>:<id>`. */
function entryIdOf(cursor: string | undefined): string {
  return (cursor ?? '').split(':')[1];
}

/** Verdadeiro quando o cursor `a` é igual ou posterior ao `b` (mesma época). */
function isAtLeast(a: string | null | undefined, b: string | undefined) {
  const [aMs, aSeq] = entryIdOf(a ?? '')
    .split('-')
    .map(Number);
  const [bMs, bSeq] = entryIdOf(b).split('-').map(Number);
  return aMs > bMs || (aMs === bMs && aSeq >= bSeq);
}

/**
 * Toda Pessoa nova entra em todos os Canais públicos do banco de testes, então o stream dela
 * recebe também os eventos de outros arquivos de teste que rodam ao mesmo tempo. Cada teste olha
 * só os eventos do próprio Canal.
 */
function onlyOf<T extends { message: { conversation_id: string } }>(
  events: T[],
  channelId: string,
): T[] {
  return events.filter((event) => event.message.conversation_id === channelId);
}

describe('Recuperação depois da queda', () => {
  let listening: ListeningTestApp;
  let auth: ReturnType<typeof authRoutes>;
  let channels: ReturnType<typeof conversationRoutes>;
  let realtime: ReturnType<typeof realtimeRoutes>;
  let redis: Awaited<ReturnType<typeof testRedis>>;

  beforeAll(async () => {
    listening = await listenTestApp();
    auth = authRoutes(listening.app);
    channels = conversationRoutes(listening.app);
    realtime = realtimeRoutes(listening);
    redis = await testRedis();
  });

  afterEach(() => {
    realtime.closeAll();
  });

  afterAll(async () => {
    await redis.close();
    await listening.app.close();
  });

  async function loginNewPerson(name: string) {
    const person = await auth.createPerson({ name });
    const { token } = await auth.login(person.email, person.password);
    return { person, token };
  }

  function sendMessage(
    app: ListeningTestApp,
    token: string,
    channelId: string,
    body: string,
  ) {
    return request(app.app.getHttpServer())
      .post(`/v1/conversations/${channelId}/messages`)
      .set('Cookie', auth.cookieFor(token))
      .send({ client_id: randomUUID(), body });
  }

  /** Ana e Beto no mesmo Canal novo. */
  async function channelWithTwoPeople() {
    const ana = await loginNewPerson('Ana Souza');
    const beto = await loginNewPerson('Beto Lima');
    const channel = await channels.createChannel();
    return { ana, beto, channel };
  }

  /**
   * Ana envia as Mensagens em sequência e espera o evento de cada uma chegar a ela: só então o
   * evento já está guardado no stream de todos os Membros.
   */
  async function anaSends(
    ana: { token: string },
    channelId: string,
    bodies: string[],
  ) {
    const socket = await realtime.connectAs(ana.token);
    const received = realtime.collectMessages(socket);
    for (const [index, body] of bodies.entries()) {
      await sendMessage(listening, ana.token, channelId, body);
      await vi.waitFor(() =>
        expect(onlyOf(received, channelId)).toHaveLength(index + 1),
      );
    }
    socket.close();
    return onlyOf(received, channelId);
  }

  it('o evento leva o cursor da Pessoa, crescente', async () => {
    const { ana, beto, channel } = await channelWithTwoPeople();
    const betoSocket = await realtime.connectAs(beto.token);
    const betoReceived = realtime.collectMessages(betoSocket);

    await sendMessage(listening, ana.token, channel.id, 'primeira');
    await vi.waitFor(() =>
      expect(onlyOf(betoReceived, channel.id)).toHaveLength(1),
    );
    await sendMessage(listening, ana.token, channel.id, 'segunda');
    await vi.waitFor(() =>
      expect(onlyOf(betoReceived, channel.id)).toHaveLength(2),
    );

    const [first, second] = onlyOf(betoReceived, channel.id).map(
      (event) => event.event_id ?? '',
    );
    expect(first).toMatch(CURSOR_FORMAT);
    expect(second).toMatch(CURSOR_FORMAT);
    expect(first.split(':')[0]).toBe(second.split(':')[0]);
    const [firstMs, firstSeq] = entryIdOf(first).split('-').map(Number);
    const [secondMs, secondSeq] = entryIdOf(second).split('-').map(Number);
    expect(
      secondMs > firstMs || (secondMs === firstMs && secondSeq > firstSeq),
    ).toBe(true);
  });

  it('reenvia em ordem os eventos depois do cursor e depois emite sync sem reset', async () => {
    const { ana, beto, channel } = await channelWithTwoPeople();
    const betoSocket = await realtime.connectAs(beto.token);
    const betoReceived = realtime.collectMessages(betoSocket);
    await sendMessage(listening, ana.token, channel.id, 'antes da queda');
    await vi.waitFor(() =>
      expect(onlyOf(betoReceived, channel.id)).toHaveLength(1),
    );
    const cursor = onlyOf(betoReceived, channel.id)[0].event_id ?? '';
    betoSocket.close();
    const sent = await anaSends(ana, channel.id, ['m2', 'm3', 'm4']);

    const result = await realtime.connect({ token: beto.token, cursor });

    await vi.waitFor(() => expect(result.syncs).toHaveLength(1));
    const replayed = onlyOf(result.messages, channel.id);
    expect(replayed.map((event) => event.message.body)).toEqual([
      'm2',
      'm3',
      'm4',
    ]);
    expect(replayed.map((event) => event.event_id)).toEqual(
      sent.map((event) => event.event_id),
    );
    const syncIndex = result.order.findIndex((item) => item.name === 'sync');
    const replayedIndexes = result.order.flatMap((item, index) =>
      item.conversationId === channel.id ? [index] : [],
    );
    expect(replayedIndexes).toHaveLength(3);
    expect(Math.max(...replayedIndexes)).toBeLessThan(syncIndex);
    expect(result.order.filter((item) => item.name === 'sync')).toHaveLength(1);
    expect(result.syncs[0].reset).toBe(false);
    expect(isAtLeast(result.syncs[0].cursor, sent[2].event_id)).toBe(true);
  });

  it('o primeiro evento depois de conectar com o stream vazio é reenviado, sem reset', async () => {
    const { ana, beto, channel } = await channelWithTwoPeople();
    const first = await realtime.connect({ token: beto.token });
    await vi.waitFor(() => expect(first.syncs).toHaveLength(1));
    const cursor = first.syncs[0].cursor ?? '';
    first.socket.close();
    await anaSends(ana, channel.id, ['a primeira da Pessoa']);

    const result = await realtime.connect({ token: beto.token, cursor });

    await vi.waitFor(() => expect(result.syncs).toHaveLength(1));
    expect(
      onlyOf(result.messages, channel.id).map((event) => event.message.body),
    ).toEqual(['a primeira da Pessoa']);
    expect(result.syncs[0].reset).toBe(false);
  });

  it('sem cursor, sync com reset e o cursor atual da Pessoa', async () => {
    const { ana, beto, channel } = await channelWithTwoPeople();
    const sent = await anaSends(ana, channel.id, ['m1', 'm2']);

    const result = await realtime.connect({ token: beto.token });

    await vi.waitFor(() => expect(result.syncs).toHaveLength(1));
    expect(onlyOf(result.messages, channel.id)).toEqual([]);
    expect(result.syncs[0].reset).toBe(true);
    expect(isAtLeast(result.syncs[0].cursor, sent[1].event_id)).toBe(true);
  });

  it('cursor de outra época, sync com reset', async () => {
    const { ana, beto, channel } = await channelWithTwoPeople();
    const sent = await anaSends(ana, channel.id, ['m1']);
    const otherEpoch = `outra-epoca:${entryIdOf(sent[0].event_id)}`;

    const result = await realtime.connect({
      token: beto.token,
      cursor: otherEpoch,
    });

    await vi.waitFor(() => expect(result.syncs).toHaveLength(1));
    expect(onlyOf(result.messages, channel.id)).toEqual([]);
    expect(result.syncs[0].reset).toBe(true);
    expect(isAtLeast(result.syncs[0].cursor, sent[0].event_id)).toBe(true);
  });

  it('cursor anterior ao corte, sync com reset', async () => {
    const { ana, beto, channel } = await channelWithTwoPeople();
    const betoSocket = await realtime.connectAs(beto.token);
    const betoReceived = realtime.collectMessages(betoSocket);
    await sendMessage(listening, ana.token, channel.id, 'm1');
    await vi.waitFor(() =>
      expect(onlyOf(betoReceived, channel.id)).toHaveLength(1),
    );
    const cursor = onlyOf(betoReceived, channel.id)[0].event_id ?? '';
    betoSocket.close();
    const sent = await anaSends(ana, channel.id, ['m2', 'm3']);
    await redis.trimBefore(beto.person.id, entryIdOf(sent[1].event_id));

    const result = await realtime.connect({ token: beto.token, cursor });

    await vi.waitFor(() => expect(result.syncs).toHaveLength(1));
    expect(onlyOf(result.messages, channel.id)).toEqual([]);
    expect(result.syncs[0].reset).toBe(true);
    expect(isAtLeast(result.syncs[0].cursor, sent[1].event_id)).toBe(true);
  });

  it('cursor sem eventos novos, sync sem reset e nenhum reenvio', async () => {
    const { ana, beto, channel } = await channelWithTwoPeople();
    const betoSocket = await realtime.connectAs(beto.token);
    const betoReceived = realtime.collectMessages(betoSocket);
    await sendMessage(listening, ana.token, channel.id, 'm1');
    await vi.waitFor(() =>
      expect(onlyOf(betoReceived, channel.id)).toHaveLength(1),
    );
    const cursor = onlyOf(betoReceived, channel.id)[0].event_id ?? '';
    betoSocket.close();

    const result = await realtime.connect({ token: beto.token, cursor });

    await vi.waitFor(() => expect(result.syncs).toHaveLength(1));
    expect(onlyOf(result.messages, channel.id)).toEqual([]);
    expect(result.syncs[0].reset).toBe(false);
    expect(isAtLeast(result.syncs[0].cursor, cursor)).toBe(true);
  });

  describe('com o Redis fora', () => {
    let down: ListeningTestApp;
    let downAuth: ReturnType<typeof authRoutes>;
    let downChannels: ReturnType<typeof conversationRoutes>;
    let downRealtime: ReturnType<typeof realtimeRoutes>;

    beforeAll(async () => {
      // A porta 1 não tem ninguém ouvindo: toda conexão é recusada na hora.
      down = await listenTestApp({ redisUrl: 'redis://127.0.0.1:1' });
      downAuth = authRoutes(down.app);
      downChannels = conversationRoutes(down.app);
      downRealtime = realtimeRoutes(down);
    });

    afterEach(() => {
      downRealtime.closeAll();
    });

    afterAll(async () => {
      await down.app.close();
    });

    it('o envio responde 201, o evento sai sem cursor e a conexão recebe reset', async () => {
      const ana = await downAuth.createPerson({ name: 'Ana Souza' });
      const beto = await downAuth.createPerson({ name: 'Beto Lima' });
      const anaLogin = await downAuth.login(ana.email, ana.password);
      const betoLogin = await downAuth.login(beto.email, beto.password);
      const channel = await downChannels.createChannel();
      const betoSocket = await downRealtime.connectAs(betoLogin.token);
      const betoReceived = downRealtime.collectMessages(betoSocket);

      const response = await sendMessage(
        down,
        anaLogin.token,
        channel.id,
        'sem redis',
      );

      await vi.waitFor(() => expect(betoReceived).toHaveLength(1));
      expect(response.status).toBe(201);
      expect(betoReceived[0].message.body).toBe('sem redis');
      expect(betoReceived[0]).not.toHaveProperty('event_id');
      const reconnected = await downRealtime.connect({
        token: betoLogin.token,
        cursor: 'qualquer-epoca:1-0',
      });
      await vi.waitFor(() => expect(reconnected.syncs).toHaveLength(1));
      expect(reconnected.syncs[0]).toEqual({ cursor: null, reset: true });
    });
  });
});
