import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { authRoutes } from './support/auth-routes.js';
import { conversationRoutes } from './support/conversation-routes.js';
import {
  listenTestApp,
  type ListeningTestApp,
} from './support/listen-test-app.js';
import { realtimeRoutes } from './support/realtime-routes.js';
import { uniqueChannelName } from './support/unique-channel-name.js';

describe('Mensagens em tempo real', () => {
  let listening: ListeningTestApp;
  let auth: ReturnType<typeof authRoutes>;
  let channels: ReturnType<typeof conversationRoutes>;
  let realtime: ReturnType<typeof realtimeRoutes>;

  beforeAll(async () => {
    listening = await listenTestApp();
    auth = authRoutes(listening.app);
    channels = conversationRoutes(listening.app);
    realtime = realtimeRoutes(listening);
  });

  afterEach(() => {
    realtime.closeAll();
  });

  afterAll(async () => {
    await listening.app.close();
  });

  async function loginNewPerson(name = 'Ana Souza') {
    const person = await auth.createPerson({ name });
    const { token } = await auth.login(person.email, person.password);
    return { person, token };
  }

  function sendMessage(
    token: string,
    channelId: string,
    clientId: string,
    body = 'Olá, time',
  ) {
    return request(listening.app.getHttpServer())
      .post(`/v1/conversations/${channelId}/messages`)
      .set('Cookie', auth.cookieFor(token))
      .send({ client_id: clientId, body });
  }

  /** Dois sockets de Pessoas que são Membros do mesmo Canal novo. */
  async function channelWithTwoPeople() {
    const ana = await loginNewPerson('Ana Souza');
    const beto = await loginNewPerson('Beto Lima');
    const channel = await channels.createChannel();
    return { ana, beto, channel };
  }

  it('emite sync com reset na conexão', async () => {
    const { token } = await loginNewPerson();

    const result = await realtime.connect({ token });

    await vi.waitFor(() => expect(result.syncs).toHaveLength(1));
    expect(result.syncs[0].reset).toBe(true);
    expect(result.syncs[0].cursor).toMatch(/^[^:]+:\d+-\d+$/);
  });

  it('emite message.created para os Membros depois de gravar', async () => {
    const { ana, beto, channel } = await channelWithTwoPeople();
    const anaSocket = await realtime.connectAs(ana.token);
    const betoSocket = await realtime.connectAs(beto.token);
    const anaReceived = realtime.collectMessages(anaSocket);
    const betoReceived = realtime.collectMessages(betoSocket);
    const clientId = randomUUID();

    const response = await sendMessage(ana.token, channel.id, clientId);

    await vi.waitFor(() => expect(betoReceived).toHaveLength(1));
    const stored = (response.body as { message: unknown }).message;
    expect(response.status).toBe(201);
    expect(betoReceived[0]).toEqual({
      event_id: expect.stringMatching(/^[^:]+:\d+-\d+$/),
      message: stored,
    });
    expect(anaReceived).toEqual([
      {
        event_id: expect.stringMatching(/^[^:]+:\d+-\d+$/),
        message: stored,
      },
    ]);
  });

  it('o evento chega à outra aba do autor', async () => {
    const { ana, beto, channel } = await channelWithTwoPeople();
    const firstTab = await realtime.connectAs(ana.token);
    const secondTab = await realtime.connectAs(ana.token);
    await realtime.connectAs(beto.token);
    const firstReceived = realtime.collectMessages(firstTab);
    const secondReceived = realtime.collectMessages(secondTab);

    await sendMessage(ana.token, channel.id, randomUUID());

    await vi.waitFor(() => expect(secondReceived).toHaveLength(1));
    expect(firstReceived).toHaveLength(1);
  });

  it('quem não é Membro não recebe o evento', async () => {
    const { ana, beto, channel } = await channelWithTwoPeople();
    const outsider = await loginNewPerson('Caio Rocha');
    await channels.removeMember(channel.id, outsider.person.id);
    const betoSocket = await realtime.connectAs(beto.token);
    const outsiderSocket = await realtime.connectAs(outsider.token);
    const betoReceived = realtime.collectMessages(betoSocket);
    const outsiderReceived = realtime.collectMessages(outsiderSocket);

    await sendMessage(ana.token, channel.id, randomUUID());

    // O evento chegou a quem é Membro: o emitido para a sala do outro já teria chegado também.
    await vi.waitFor(() => expect(betoReceived).toHaveLength(1));
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(outsiderReceived).toEqual([]);
  });

  it('o Canal privado não abre nem entrega o evento a quem não é Membro', async () => {
    const owner = await loginNewPerson('Ana Souza');
    const outsider = await loginNewPerson('Caio Rocha');
    const created = await request(listening.app.getHttpServer())
      .post('/v1/conversations')
      .set('Cookie', auth.cookieFor(owner.token))
      .send({
        kind: 'private_channel',
        name: uniqueChannelName('privado'),
        client_id: randomUUID(),
      })
      .expect(201);
    const channelId = (created.body as { conversation: { id: string } })
      .conversation.id;
    const ownerSocket = await realtime.connectAs(owner.token);
    const outsiderSocket = await realtime.connectAs(outsider.token);
    const ownerReceived = realtime.collectMessages(ownerSocket);
    const outsiderReceived = realtime.collectMessages(outsiderSocket);
    await realtime.openConversationOrFail(ownerSocket, channelId);

    const ack = await realtime.openConversation(outsiderSocket, channelId);
    await sendMessage(owner.token, channelId, randomUUID());

    // O evento chegou a quem é Membro: o emitido para a sala do outro já teria chegado também.
    await vi.waitFor(() => expect(ownerReceived).toHaveLength(1));
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(ack).toEqual({ ok: false, code: 'conversation_not_found' });
    expect(outsiderReceived).toEqual([]);
  });

  it('o reenvio do mesmo client_id não emite outro evento', async () => {
    const { ana, beto, channel } = await channelWithTwoPeople();
    const betoSocket = await realtime.connectAs(beto.token);
    const betoReceived = realtime.collectMessages(betoSocket);
    const clientId = randomUUID();
    await sendMessage(ana.token, channel.id, clientId, 'primeira').expect(201);
    await vi.waitFor(() => expect(betoReceived).toHaveLength(1));

    const resend = await sendMessage(
      ana.token,
      channel.id,
      clientId,
      'reenvio',
    );
    // A Mensagem seguinte é o sentinela: quando ela chega, o evento do reenvio já teria chegado.
    await sendMessage(ana.token, channel.id, randomUUID(), 'sentinela').expect(
      201,
    );

    await vi.waitFor(() => expect(betoReceived).toHaveLength(2));
    expect(resend.status).toBe(201);
    expect(betoReceived.map((event) => event.message.body)).toEqual([
      'primeira',
      'sentinela',
    ]);
  });
});
