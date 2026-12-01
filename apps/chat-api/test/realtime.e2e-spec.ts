import { authRoutes } from './support/auth-routes.js';
import { agingRoutes } from './support/aging-routes.js';
import {
  listenTestApp,
  type ListeningTestApp,
} from './support/listen-test-app.js';
import { realtimeRoutes } from './support/realtime-routes.js';

const DAY_IN_MS = 24 * 60 * 60 * 1000;

describe('Tempo real', () => {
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

  it('aceita a conexão com Sessão válida e a origem da web', async () => {
    const { token } = await loginNewPerson();

    const result = await realtime.connect({ token });

    expect(result.connected).toBe(true);
  });

  it('o servidor usa o ping do WebSocket', async () => {
    const { token } = await loginNewPerson();

    const { socket } = await realtime.connect({ token });

    // O cliente guarda o que o servidor anuncia na abertura da conexão, em campos privados
    // (os públicos `pingInterval` e `pingTimeout` do engine.io-client nunca são preenchidos).
    const engine = socket.io.engine as unknown as {
      _pingInterval: number;
      _pingTimeout: number;
    };
    expect([engine._pingInterval, engine._pingTimeout]).toEqual([10_000, 5_000]);
  });

  it('conecta os sockets de Pessoas diferentes ao mesmo tempo', async () => {
    const ana = await loginNewPerson();
    const beto = await loginNewPerson();
    const anaSocket = await realtime.connectAs(ana.token);

    const betoSocket = await realtime.connectAs(beto.token);

    expect([anaSocket.connected, betoSocket.connected]).toEqual([true, true]);
  });

  it('põe o socket nas salas da Pessoa e da Sessão', async () => {
    const { person, token } = await loginNewPerson();
    const sessionId = await aging.findSessionId(token);

    const { socket } = await realtime.connect({ token });

    expect(realtime.roomsOf(socket).sort()).toEqual(
      [`person:${person.id}`, `session:${sessionId}`].sort(),
    );
  });

  it('recusa sem cookie com unauthenticated', async () => {
    const result = await realtime.connect();

    expect(result.connected).toBe(false);
    expect(result.error?.message).toBe('unauthenticated');
  });

  it('recusa o token desconhecido com unauthenticated', async () => {
    const result = await realtime.connect({ token: 'token-que-nao-existe' });

    expect(result.connected).toBe(false);
    expect(result.error?.message).toBe('unauthenticated');
  });

  it('recusa a Sessão vencida com unauthenticated', async () => {
    const { token } = await loginNewPerson();
    await aging.ageSession(token, {
      expiresAt: new Date(Date.now() - DAY_IN_MS),
    });

    const result = await realtime.connect({ token });

    expect(result.connected).toBe(false);
    expect(result.error?.message).toBe('unauthenticated');
  });

  it('recusa outra origem', async () => {
    const { token } = await loginNewPerson();

    const result = await realtime.connect({
      token,
      origin: 'http://outra-origem.example',
    });

    expect(result.connected).toBe(false);
    expect(result.error?.message).toBe('websocket error');
  });

  it('recusa a conexão sem origem', async () => {
    const { token } = await loginNewPerson();

    const result = await realtime.connect({ token, origin: null });

    expect(result.connected).toBe(false);
    expect(result.error?.message).toBe('websocket error');
  });

  it('entrega o evento da sala da Pessoa só ao socket dela', async () => {
    const ana = await loginNewPerson();
    const beto = await loginNewPerson();
    const anaSocket = await realtime.connectAs(ana.token);
    const betoSocket = await realtime.connectAs(beto.token);
    const anaReceived: (string | null)[] = [];
    const betoReceived: (string | null)[] = [];
    // O `sync` da conexão (com `reset`) já chegou; só os emitidos pelo teste entram na conta.
    anaSocket.on('sync', (event) => {
      if (!event.reset) anaReceived.push(event.cursor);
    });
    betoSocket.on('sync', (event) => {
      if (!event.reset) betoReceived.push(event.cursor);
    });

    realtime.emitSyncToPerson(ana.person.id, 'para-ana');
    await vi.waitFor(() => expect(anaReceived).toEqual(['para-ana']));
    await new Promise((resolve) => setTimeout(resolve, 200));

    expect(betoReceived).toEqual([]);
  });
});
