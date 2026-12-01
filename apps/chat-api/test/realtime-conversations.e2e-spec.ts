import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { authRoutes } from './support/auth-routes.js';
import {
  listenTestApp,
  type ListeningTestApp,
} from './support/listen-test-app.js';
import { realtimeRoutes } from './support/realtime-routes.js';
import { uniqueChannelName } from './support/unique-channel-name.js';

const CURSOR_FORMAT = /^[^:]+:\d+-\d+$/;

/**
 * Toda Pessoa nova entra em todo Canal público criado depois dela, então o socket recebe também os
 * Canais que outros arquivos de teste criam ao mesmo tempo. Cada teste olha só os próprios Canais.
 */
function onlyOf<T extends { conversation: { id: string } }>(
  events: T[],
  channelId: string,
): T[] {
  return events.filter((event) => event.conversation.id === channelId);
}

describe('Canais novos em tempo real', () => {
  let listening: ListeningTestApp;
  let auth: ReturnType<typeof authRoutes>;
  let realtime: ReturnType<typeof realtimeRoutes>;

  beforeAll(async () => {
    listening = await listenTestApp();
    auth = authRoutes(listening.app);
    realtime = realtimeRoutes(listening);
  });

  afterEach(() => {
    realtime.closeAll();
  });

  afterAll(async () => {
    await listening.app.close();
  });

  async function loginNewPerson(name: string) {
    const person = await auth.createPerson({ name });
    const { token } = await auth.login(person.email, person.password);
    return { person, token };
  }

  function createChannel(
    token: string,
    body: {
      kind: 'public_channel' | 'private_channel';
      name?: string;
      client_id?: string;
    },
    app: ListeningTestApp = listening,
  ) {
    return request(app.app.getHttpServer())
      .post('/v1/conversations')
      .set('Cookie', auth.cookieFor(token))
      .send({
        name: uniqueChannelName(),
        client_id: randomUUID(),
        ...body,
      });
  }

  it('o Canal público novo chega a todas as Pessoas conectadas', async () => {
    const ana = await loginNewPerson('Ana Souza');
    const beto = await loginNewPerson('Beto Lima');
    const anaSocket = await realtime.connectAs(ana.token);
    const betoSocket = await realtime.connectAs(beto.token);
    const anaReceived = realtime.collectConversations(anaSocket);
    const betoReceived = realtime.collectConversations(betoSocket);

    const response = await createChannel(ana.token, {
      kind: 'public_channel',
    });

    const conversation = (
      response.body as { conversation: { id: string; member_count: number } }
    ).conversation;
    await vi.waitFor(() =>
      expect(onlyOf(betoReceived, conversation.id)).toHaveLength(1),
    );
    await vi.waitFor(() =>
      expect(onlyOf(anaReceived, conversation.id)).toHaveLength(1),
    );
    expect(response.status).toBe(201);
    expect(conversation.member_count).toBeGreaterThanOrEqual(2);
    expect(onlyOf(betoReceived, conversation.id)).toEqual([
      {
        event_id: expect.stringMatching(CURSOR_FORMAT),
        conversation,
        person_ids: [beto.person.id],
      },
    ]);
    expect(onlyOf(anaReceived, conversation.id)).toEqual([
      {
        event_id: expect.stringMatching(CURSOR_FORMAT),
        conversation,
        person_ids: [ana.person.id],
      },
    ]);
  });

  it('o reenvio da criação não gera outro evento', async () => {
    const ana = await loginNewPerson('Ana Souza');
    const beto = await loginNewPerson('Beto Lima');
    const betoSocket = await realtime.connectAs(beto.token);
    const betoReceived = realtime.collectConversations(betoSocket);
    const clientId = randomUUID();
    const first = await createChannel(ana.token, {
      kind: 'public_channel',
      client_id: clientId,
    }).expect(201);
    const channelId = (first.body as { conversation: { id: string } })
      .conversation.id;
    await vi.waitFor(() =>
      expect(onlyOf(betoReceived, channelId)).toHaveLength(1),
    );

    const resend = await createChannel(ana.token, {
      kind: 'public_channel',
      client_id: clientId,
    });
    // O Canal seguinte é o sentinela: quando o evento dele chega, o do reenvio já teria chegado.
    const sentinel = await createChannel(ana.token, {
      kind: 'public_channel',
    }).expect(201);

    const sentinelId = (sentinel.body as { conversation: { id: string } })
      .conversation.id;
    await vi.waitFor(() =>
      expect(onlyOf(betoReceived, sentinelId)).toHaveLength(1),
    );
    expect(resend.status).toBe(201);
    expect(onlyOf(betoReceived, channelId)).toHaveLength(1);
  });

  it('o Canal privado novo chega só às abas de quem o criou', async () => {
    const ana = await loginNewPerson('Ana Souza');
    const beto = await loginNewPerson('Beto Lima');
    const firstTab = await realtime.connectAs(ana.token);
    const secondTab = await realtime.connectAs(ana.token);
    const betoSocket = await realtime.connectAs(beto.token);
    const firstReceived = realtime.collectConversations(firstTab);
    const secondReceived = realtime.collectConversations(secondTab);
    const betoReceived = realtime.collectConversations(betoSocket);

    const response = await createChannel(ana.token, {
      kind: 'private_channel',
    });
    // O Canal público seguinte é o sentinela: quando o evento dele chega a Beto, o do privado, se
    // existisse, já teria chegado.
    const sentinel = await createChannel(ana.token, {
      kind: 'public_channel',
    }).expect(201);

    const privateChannel = (
      response.body as { conversation: { id: string; kind: string } }
    ).conversation;
    const sentinelId = (sentinel.body as { conversation: { id: string } })
      .conversation.id;
    await vi.waitFor(() =>
      expect(onlyOf(betoReceived, sentinelId)).toHaveLength(1),
    );
    await vi.waitFor(() =>
      expect(onlyOf(secondReceived, privateChannel.id)).toHaveLength(1),
    );
    expect(response.status).toBe(201);
    expect(privateChannel.kind).toBe('private_channel');
    expect(onlyOf(firstReceived, privateChannel.id)).toEqual([
      expect.objectContaining({
        conversation: expect.objectContaining({
          id: privateChannel.id,
          member_count: 1,
        }),
        person_ids: [ana.person.id],
      }),
    ]);
    expect(onlyOf(betoReceived, privateChannel.id)).toEqual([]);
  });

  function addMembers(token: string, channelId: string, personIds: string[]) {
    return request(listening.app.getHttpServer())
      .post(`/v1/conversations/${channelId}/members`)
      .set('Cookie', auth.cookieFor(token))
      .send({ person_ids: personIds });
  }

  async function createPrivateChannel(token: string): Promise<string> {
    const response = await createChannel(token, {
      kind: 'private_channel',
    }).expect(201);
    return (response.body as { conversation: { id: string } }).conversation.id;
  }

  it('a adição chega aos Membros antigos e novos', async () => {
    const ana = await loginNewPerson('Ana Souza');
    const beto = await loginNewPerson('Beto Lima');
    const caio = await loginNewPerson('Caio Dias');
    const dora = await loginNewPerson('Dora Reis');
    const channelId = await createPrivateChannel(ana.token);
    await addMembers(ana.token, channelId, [caio.person.id]).expect(200);
    const anaSocket = await realtime.connectAs(ana.token);
    const caioSocket = await realtime.connectAs(caio.token);
    const betoSocket = await realtime.connectAs(beto.token);
    const doraSocket = await realtime.connectAs(dora.token);
    const anaReceived = realtime.collectConversations(anaSocket);
    const caioReceived = realtime.collectConversations(caioSocket);
    const betoReceived = realtime.collectConversations(betoSocket);
    const doraReceived = realtime.collectConversations(doraSocket);

    const response = await addMembers(ana.token, channelId, [
      beto.person.id,
      dora.person.id,
    ]);
    // O Canal público seguinte é o sentinela: quando o evento dele chega a Dora, o da adição, se
    // fosse chegar a quem não é Membro, já teria chegado.
    const outsiderSentinel = await createChannel(ana.token, {
      kind: 'public_channel',
    }).expect(201);

    const sentinelId = (
      outsiderSentinel.body as { conversation: { id: string } }
    ).conversation.id;
    await vi.waitFor(() => {
      expect(onlyOf(anaReceived, channelId)).toHaveLength(1);
      expect(onlyOf(caioReceived, channelId)).toHaveLength(1);
      expect(onlyOf(betoReceived, channelId)).toHaveLength(1);
      expect(onlyOf(doraReceived, channelId)).toHaveLength(1);
      expect(onlyOf(doraReceived, sentinelId)).toHaveLength(1);
    });
    const added = [beto.person.id, dora.person.id].sort();
    expect(response.status).toBe(200);
    expect(onlyOf(anaReceived, channelId)[0].person_ids.slice().sort()).toEqual(
      added,
    );
    expect(
      onlyOf(caioReceived, channelId)[0].person_ids.slice().sort(),
    ).toEqual(added);
    expect(onlyOf(betoReceived, channelId)).toEqual([
      expect.objectContaining({
        conversation: expect.objectContaining({
          id: channelId,
          kind: 'private_channel',
          member_count: 4,
        }),
        person_ids: [beto.person.id],
      }),
    ]);
    expect(onlyOf(doraReceived, channelId)[0].person_ids).toEqual([
      dora.person.id,
    ]);
  });

  it('a adição não chega a quem não é Membro', async () => {
    const ana = await loginNewPerson('Ana Souza');
    const beto = await loginNewPerson('Beto Lima');
    const eva = await loginNewPerson('Eva Dias');
    const channelId = await createPrivateChannel(ana.token);
    const betoSocket = await realtime.connectAs(beto.token);
    const evaSocket = await realtime.connectAs(eva.token);
    const betoReceived = realtime.collectConversations(betoSocket);
    const evaReceived = realtime.collectConversations(evaSocket);

    await addMembers(ana.token, channelId, [beto.person.id]).expect(200);
    // O Canal público seguinte é o sentinela: quando o evento dele chega a Eva, o da adição, se
    // fosse chegar a ela, já teria chegado.
    const sentinel = await createChannel(ana.token, {
      kind: 'public_channel',
    }).expect(201);

    const sentinelId = (sentinel.body as { conversation: { id: string } })
      .conversation.id;
    await vi.waitFor(() => {
      expect(onlyOf(betoReceived, channelId)).toHaveLength(1);
      expect(onlyOf(evaReceived, sentinelId)).toHaveLength(1);
    });
    expect(onlyOf(evaReceived, channelId)).toEqual([]);
  });

  it('a adição sem Pessoa nova não gera evento', async () => {
    const ana = await loginNewPerson('Ana Souza');
    const beto = await loginNewPerson('Beto Lima');
    const channelId = await createPrivateChannel(ana.token);
    await addMembers(ana.token, channelId, [beto.person.id]).expect(200);
    const anaSocket = await realtime.connectAs(ana.token);
    const anaReceived = realtime.collectConversations(anaSocket);

    const repeated = await addMembers(ana.token, channelId, [beto.person.id]);
    // O Canal público seguinte é o sentinela: quando o evento dele chega, o da repetição, se
    // existisse, já teria chegado.
    const sentinel = await createChannel(ana.token, {
      kind: 'public_channel',
    }).expect(201);

    const sentinelId = (sentinel.body as { conversation: { id: string } })
      .conversation.id;
    await vi.waitFor(() =>
      expect(onlyOf(anaReceived, sentinelId)).toHaveLength(1),
    );
    expect(repeated.body).toEqual({ added_person_ids: [], member_count: 2 });
    expect(onlyOf(anaReceived, channelId)).toEqual([]);
  });

  it('a Pessoa adicionada recebe as Mensagens e abre a Conversa', async () => {
    const ana = await loginNewPerson('Ana Souza');
    const beto = await loginNewPerson('Beto Lima');
    const channelId = await createPrivateChannel(ana.token);
    const betoSocket = await realtime.connectAs(beto.token);
    const betoMessages = realtime.collectMessages(betoSocket);
    await addMembers(ana.token, channelId, [beto.person.id]).expect(200);
    await realtime.openConversationOrFail(betoSocket, channelId);

    const sent = await request(listening.app.getHttpServer())
      .post(`/v1/conversations/${channelId}/messages`)
      .set('Cookie', auth.cookieFor(ana.token))
      .send({ client_id: randomUUID(), body: 'Bem-vindo ao canal' });

    await vi.waitFor(() => expect(betoMessages).toHaveLength(1));
    expect(sent.status).toBe(201);
    expect(betoMessages[0].message.body).toBe('Bem-vindo ao canal');
  });

  it('o evento volta na reconexão com cursor, antes do sync', async () => {
    const ana = await loginNewPerson('Ana Souza');
    const beto = await loginNewPerson('Beto Lima');
    const anaSocket = await realtime.connectAs(ana.token);
    const anaReceived = realtime.collectConversations(anaSocket);
    const first = await realtime.connect({ token: beto.token });
    await vi.waitFor(() => expect(first.syncs).toHaveLength(1));
    const cursor = first.syncs[0].cursor ?? '';
    first.socket.close();
    const created = await createChannel(ana.token, {
      kind: 'public_channel',
    }).expect(201);
    const channelId = (created.body as { conversation: { id: string } })
      .conversation.id;
    await vi.waitFor(() =>
      expect(onlyOf(anaReceived, channelId)).toHaveLength(1),
    );

    const result = await realtime.connect({ token: beto.token, cursor });

    await vi.waitFor(() => expect(result.syncs).toHaveLength(1));
    expect(onlyOf(result.conversations, channelId)).toEqual([
      {
        event_id: expect.stringMatching(CURSOR_FORMAT),
        conversation: (created.body as { conversation: unknown }).conversation,
        person_ids: [beto.person.id],
      },
    ]);
    expect(result.syncs[0].reset).toBe(false);
    const syncIndex = result.order.findIndex((item) => item.name === 'sync');
    const eventIndex = result.order.findIndex(
      (item) =>
        item.name === 'conversation.member_added' &&
        item.conversationId === channelId,
    );
    expect(eventIndex).toBeGreaterThanOrEqual(0);
    expect(eventIndex).toBeLessThan(syncIndex);
  });

  describe('com o Redis fora', () => {
    let down: ListeningTestApp;
    let downRealtime: ReturnType<typeof realtimeRoutes>;

    beforeAll(async () => {
      // A porta 1 não tem ninguém ouvindo: toda conexão é recusada na hora.
      down = await listenTestApp({ redisUrl: 'redis://127.0.0.1:1' });
      downRealtime = realtimeRoutes(down);
    });

    afterEach(() => {
      downRealtime.closeAll();
    });

    afterAll(async () => {
      await down.app.close();
    });

    it('o evento sai sem event_id e a criação responde 201', async () => {
      const downAuth = authRoutes(down.app);
      const ana = await downAuth.createPerson({ name: 'Ana Souza' });
      const beto = await downAuth.createPerson({ name: 'Beto Lima' });
      const anaLogin = await downAuth.login(ana.email, ana.password);
      const betoLogin = await downAuth.login(beto.email, beto.password);
      const betoSocket = await downRealtime.connectAs(betoLogin.token);
      const betoReceived = downRealtime.collectConversations(betoSocket);

      const response = await createChannel(
        anaLogin.token,
        { kind: 'public_channel' },
        down,
      );

      const channelId = (response.body as { conversation: { id: string } })
        .conversation.id;
      await vi.waitFor(() =>
        expect(onlyOf(betoReceived, channelId)).toHaveLength(1),
      );
      expect(response.status).toBe(201);
      const [event] = onlyOf(betoReceived, channelId);
      expect(event).not.toHaveProperty('event_id');
      expect(event.person_ids).toEqual([beto.id]);
    });
  });
});
