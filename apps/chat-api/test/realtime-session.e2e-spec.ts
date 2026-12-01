import request from 'supertest';
import { SESSION_RECHECK_INTERVAL_MS } from '../src/realtime/realtime-values.js';
import { agingRoutes } from './support/aging-routes.js';
import { authRoutes } from './support/auth-routes.js';
import {
  listenTestApp,
  type ListeningTestApp,
} from './support/listen-test-app.js';
import { conversationRoutes } from './support/conversation-routes.js';
import { realtimeRoutes } from './support/realtime-routes.js';

const DAY_IN_MS = 24 * 60 * 60 * 1000;

describe('Tempo real: Sessão que acabou', () => {
  let listening: ListeningTestApp;
  let auth: ReturnType<typeof authRoutes>;
  let aging: ReturnType<typeof agingRoutes>;
  let realtime: ReturnType<typeof realtimeRoutes>;

  beforeAll(async () => {
    listening = await listenTestApp();
    auth = authRoutes(listening.app);
    aging = agingRoutes(listening.app);
    realtime = realtimeRoutes(listening);
  });

  afterEach(() => {
    realtime.closeAll();
  });

  afterAll(async () => {
    await listening.app.close();
  });

  async function loginNewPerson() {
    const person = await auth.createPerson();
    const { token } = await auth.login(person.email, person.password);
    return { person, token };
  }

  it('sair desconecta os sockets da Sessão, e só os dela', async () => {
    const { person, token: firstToken } = await loginNewPerson();
    const { token: secondToken } = await auth.login(
      person.email,
      person.password,
    );
    const first = await realtime.connectAs(firstToken);
    const second = await realtime.connectAs(secondToken);
    const firstEvents = realtime.collectLifecycle(first);
    const secondEvents = realtime.collectLifecycle(second);
    const secondSyncs = realtime.collectSyncCursors(second);

    await request(listening.app.getHttpServer())
      .delete('/v1/sessions/current')
      .set('Cookie', auth.cookieFor(firstToken))
      .expect(204);
    await vi.waitFor(() =>
      expect(firstEvents).toEqual(['session.ended', 'disconnect']),
    );
    // Sentinela: o `sync` da sala da Pessoa chega ao segundo socket depois do sair, então o
    // aviso já teria chegado a ele se tivesse sido enviado.
    realtime.emitSyncToPerson(person.id, 'sentinela');
    await vi.waitFor(() => expect(secondSyncs).toEqual(['sentinela']));

    expect(second.connected).toBe(true);
    expect(secondEvents).toEqual([]);
  });

  it('desconecta o socket cuja Sessão acabou entre a autenticação e a entrada nas salas', async () => {
    const { token } = await loginNewPerson();
    const hold = realtime.holdHandshakeAfterAuth();
    const connecting = realtime.connect({ token });
    await hold.authenticated;
    await request(listening.app.getHttpServer())
      .delete('/v1/sessions/current')
      .set('Cookie', auth.cookieFor(token))
      .expect(204);

    hold.release();
    const { lifecycle, syncs } = await connecting;
    await vi.waitFor(() =>
      expect(lifecycle).toEqual(['session.ended', 'disconnect']),
    );

    expect(syncs).toEqual([]);
  });

  it('a reconferência desconecta a Sessão revogada', async () => {
    const { token } = await loginNewPerson();
    const socket = await realtime.connectAs(token);
    const events = realtime.collectLifecycle(socket);
    await aging.revokeSession(token);

    await realtime.recheckSessions();

    await vi.waitFor(() =>
      expect(events).toEqual(['session.ended', 'disconnect']),
    );
  });

  it('a reconferência desconecta a Sessão vencida', async () => {
    const { token } = await loginNewPerson();
    const socket = await realtime.connectAs(token);
    const events = realtime.collectLifecycle(socket);
    await aging.ageSession(token, {
      expiresAt: new Date(Date.now() - DAY_IN_MS),
    });

    await realtime.recheckSessions();

    await vi.waitFor(() =>
      expect(events).toEqual(['session.ended', 'disconnect']),
    );
  });

  it('a reconferência desconecta só a Sessão que acabou', async () => {
    const { person, token: endedToken } = await loginNewPerson();
    const { token: validToken } = await auth.login(
      person.email,
      person.password,
    );
    const ended = await realtime.connectAs(endedToken);
    const valid = await realtime.connectAs(validToken);
    const endedEvents = realtime.collectLifecycle(ended);
    const validEvents = realtime.collectLifecycle(valid);
    const validSyncs = realtime.collectSyncCursors(valid);
    await aging.revokeSession(endedToken);

    await realtime.recheckSessions();
    await vi.waitFor(() =>
      expect(endedEvents).toEqual(['session.ended', 'disconnect']),
    );
    realtime.emitSyncToPerson(person.id, 'sentinela');
    await vi.waitFor(() => expect(validSyncs).toEqual(['sentinela']));

    expect(valid.connected).toBe(true);
    expect(validEvents).toEqual([]);
  });

  it('a reconferência renova a Sessão que vale e mantém o socket', async () => {
    const { person, token } = await loginNewPerson();
    const socket = await realtime.connectAs(token);
    const events = realtime.collectLifecycle(socket);
    const syncs = realtime.collectSyncCursors(socket);
    const staleUse = new Date(Date.now() - 2 * DAY_IN_MS);
    const nearExpiry = new Date(Date.now() + DAY_IN_MS);
    await aging.ageSession(token, {
      lastUsedAt: staleUse,
      expiresAt: nearExpiry,
    });

    await realtime.recheckSessions();
    realtime.emitSyncToPerson(person.id, 'sentinela');
    await vi.waitFor(() => expect(syncs).toEqual(['sentinela']));
    const renewed = await aging.findSession(token);

    expect(renewed?.lastUsedAt.getTime()).toBeGreaterThan(staleUse.getTime());
    expect(renewed?.expiresAt.getTime()).toBeGreaterThan(nearExpiry.getTime());
    expect(socket.connected).toBe(true);
    expect(events).toEqual([]);
  });
});

describe('Tempo real: reconferência pelo intervalo', () => {
  let listening: ListeningTestApp;
  let auth: ReturnType<typeof authRoutes>;
  let aging: ReturnType<typeof agingRoutes>;
  let realtime: ReturnType<typeof realtimeRoutes>;

  beforeAll(async () => {
    // O relógio falso só pega o `setInterval`, e só até o app subir: o gateway agenda a
    // reconferência no `afterInit`, e o teste a dispara avançando o intervalo, sem esperá-lo.
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    listening = await listenTestApp();
    auth = authRoutes(listening.app);
    aging = agingRoutes(listening.app);
    realtime = realtimeRoutes(listening);
  });

  afterEach(() => {
    realtime.closeAll();
  });

  afterAll(async () => {
    await listening.app.close();
    vi.useRealTimers();
  });

  it('desconecta a Sessão revogada quando passa o intervalo de reconferência', async () => {
    const person = await auth.createPerson();
    const { token } = await auth.login(person.email, person.password);
    const socket = await realtime.connectAs(token);
    const events = realtime.collectLifecycle(socket);
    await aging.revokeSession(token);

    vi.advanceTimersByTime(SESSION_RECHECK_INTERVAL_MS);

    await vi.waitFor(() =>
      expect(events).toEqual(['session.ended', 'disconnect']),
    );
  });

  it('tira da sala da Conversa o socket de quem deixou de ser Membro e para o digitando dele', async () => {
    const channels = conversationRoutes(listening.app);
    const ana = await auth.createPerson({ name: 'Ana Souza' });
    const beto = await auth.createPerson({ name: 'Beto Lima' });
    const anaToken = (await auth.login(ana.email, ana.password)).token;
    const betoToken = (await auth.login(beto.email, beto.password)).token;
    const first = await channels.createChannel();
    const second = await channels.createChannel();
    const anaSocket = await realtime.connectAs(anaToken);
    const betoSocket = await realtime.connectAs(betoToken);
    await realtime.openConversationOrFail(anaSocket, first.id);
    await realtime.openConversationOrFail(betoSocket, first.id);
    const anaReceived = realtime.collectTyping(anaSocket);
    const betoReceived = realtime.collectTyping(betoSocket);
    await channels.removeMember(first.id, ana.id);

    vi.advanceTimersByTime(SESSION_RECHECK_INTERVAL_MS);

    await vi.waitFor(() => expect(betoReceived.length).toBe(1));
    betoSocket.emit('typing.start', { conversation_id: first.id });
    anaSocket.emit('typing.start', { conversation_id: first.id });
    // A Conversa seguinte, que os dois abrem, serve de sentinela: o que chega por ela prova que
    // os avisos anteriores já foram tratados.
    await realtime.openConversationOrFail(anaSocket, second.id);
    await realtime.openConversationOrFail(betoSocket, second.id);
    betoSocket.emit('typing.start', { conversation_id: second.id });
    anaSocket.emit('typing.start', { conversation_id: second.id });
    await vi.waitFor(() => {
      expect(anaReceived.length).toBeGreaterThan(0);
      expect(betoReceived.length).toBeGreaterThan(1);
    });
    expect(anaReceived.map((event) => event.conversation_id)).toEqual([
      second.id,
    ]);
    expect(
      betoReceived.map((event) => [event.type, event.conversation_id]),
    ).toEqual([
      ['typing.stop', first.id],
      ['typing.start', second.id],
    ]);
  });
});
