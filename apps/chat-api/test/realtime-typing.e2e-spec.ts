import { authRoutes } from './support/auth-routes.js';
import { conversationRoutes } from './support/conversation-routes.js';
import {
  listenTestApp,
  type ListeningTestApp,
} from './support/listen-test-app.js';
import {
  realtimeRoutes,
  type TestClientSocket,
} from './support/realtime-routes.js';

describe('Digitando em tempo real', () => {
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

  async function loginNewPerson(name: string) {
    const person = await auth.createPerson({ name });
    const { token } = await auth.login(person.email, person.password);
    return { person, token };
  }

  /** Duas Pessoas, Membros de dois Canais novos, cada uma com um socket conectado. */
  async function twoPeopleInTwoChannels() {
    const ana = await loginNewPerson('Ana Souza');
    const beto = await loginNewPerson('Beto Lima');
    const first = await channels.createChannel();
    const second = await channels.createChannel();
    return {
      ana: { ...ana, socket: await realtime.connectAs(ana.token) },
      beto: { ...beto, socket: await realtime.connectAs(beto.token) },
      first,
      second,
    };
  }

  function emitTyping(
    socket: TestClientSocket,
    event: 'typing.start' | 'typing.stop',
    conversationId: string,
  ): void {
    socket.emit(event, { conversation_id: conversationId });
  }

  it('abre a Conversa de que a Pessoa é Membro', async () => {
    const { ana, beto, first } = await twoPeopleInTwoChannels();
    await realtime.openConversationOrFail(beto.socket, first.id);
    const anaReceived = realtime.collectTyping(ana.socket);

    const ack = await realtime.openConversation(ana.socket, first.id);

    emitTyping(beto.socket, 'typing.start', first.id);
    expect(ack).toEqual({ ok: true });
    await vi.waitFor(() =>
      expect(anaReceived).toEqual([
        {
          type: 'typing.start',
          conversation_id: first.id,
          person: { id: beto.person.id, name: 'Beto Lima' },
        },
      ]),
    );
  });

  it('recusa a Conversa de quem não é Membro e não repassa o digitando dela', async () => {
    const { ana, beto, first, second } = await twoPeopleInTwoChannels();
    await channels.removeMember(first.id, ana.person.id);
    await realtime.openConversationOrFail(beto.socket, first.id);
    const anaReceived = realtime.collectTyping(ana.socket);

    const ack = await realtime.openConversation(ana.socket, first.id);

    emitTyping(beto.socket, 'typing.start', first.id);
    await realtime.openConversationOrFail(ana.socket, second.id);
    await realtime.openConversationOrFail(beto.socket, second.id);
    emitTyping(beto.socket, 'typing.start', second.id);
    expect(ack).toEqual({ ok: false, code: 'conversation_not_found' });
    await vi.waitFor(() => expect(anaReceived.length).toBeGreaterThan(0));
    expect(anaReceived.map((event) => event.conversation_id)).toEqual([
      second.id,
    ]);
  });

  it('recusa o id de Conversa malformado', async () => {
    const { ana } = await twoPeopleInTwoChannels();

    const ack = await realtime.openConversation(ana.socket, 'nao-e-um-uuid');

    expect(ack).toEqual({ ok: false, code: 'conversation_not_found' });
  });

  it('abrir outra Conversa sai da anterior', async () => {
    const { ana, beto, first, second } = await twoPeopleInTwoChannels();
    await realtime.openConversationOrFail(ana.socket, first.id);
    await realtime.openConversationOrFail(beto.socket, first.id);
    const anaReceived = realtime.collectTyping(ana.socket);

    const ack = await realtime.openConversation(ana.socket, second.id);

    emitTyping(beto.socket, 'typing.start', first.id);
    await realtime.openConversationOrFail(beto.socket, second.id);
    emitTyping(beto.socket, 'typing.start', second.id);
    expect(ack).toEqual({ ok: true });
    await vi.waitFor(() => expect(anaReceived.length).toBeGreaterThan(0));
    expect(anaReceived.map((event) => event.conversation_id)).toEqual([
      second.id,
    ]);
  });

  it('conversation.close sai da sala da Conversa', async () => {
    const { ana, beto, first, second } = await twoPeopleInTwoChannels();
    await realtime.openConversationOrFail(ana.socket, first.id);
    await realtime.openConversationOrFail(beto.socket, first.id);
    const anaReceived = realtime.collectTyping(ana.socket);

    ana.socket.emit('conversation.close', { conversation_id: first.id });

    // O pedido recusado, na mesma conexão, garante que o `close` já foi tratado.
    await realtime.openConversation(ana.socket, 'nao-e-um-uuid');
    emitTyping(beto.socket, 'typing.start', first.id);
    await realtime.openConversationOrFail(ana.socket, second.id);
    await realtime.openConversationOrFail(beto.socket, second.id);
    emitTyping(beto.socket, 'typing.start', second.id);
    await vi.waitFor(() => expect(anaReceived.length).toBeGreaterThan(0));
    expect(anaReceived.map((event) => event.conversation_id)).toEqual([
      second.id,
    ]);
  });

  it('repassa o digitando aos outros da sala, sem as abas da própria Pessoa', async () => {
    const { ana, beto, first } = await twoPeopleInTwoChannels();
    const anaSecondTab = await realtime.connectAs(ana.token);
    await realtime.openConversationOrFail(ana.socket, first.id);
    await realtime.openConversationOrFail(anaSecondTab, first.id);
    await realtime.openConversationOrFail(beto.socket, first.id);
    const anaFirstTabReceived = realtime.collectTyping(ana.socket);
    const anaSecondTabReceived = realtime.collectTyping(anaSecondTab);
    const betoReceived = realtime.collectTyping(beto.socket);

    emitTyping(ana.socket, 'typing.start', first.id);
    emitTyping(ana.socket, 'typing.stop', first.id);

    const person = { id: ana.person.id, name: 'Ana Souza' };
    await vi.waitFor(() =>
      expect(betoReceived).toEqual([
        { type: 'typing.start', conversation_id: first.id, person },
        { type: 'typing.stop', conversation_id: first.id, person },
      ]),
    );
    // O aviso do Beto chega depois dos da Ana: se as abas dela os tivessem recebido, viriam antes.
    emitTyping(beto.socket, 'typing.start', first.id);
    const betoPerson = { id: beto.person.id, name: 'Beto Lima' };
    const expectedForAna = [
      { type: 'typing.start', conversation_id: first.id, person: betoPerson },
    ];
    await vi.waitFor(() => {
      expect(anaFirstTabReceived).toEqual(expectedForAna);
      expect(anaSecondTabReceived).toEqual(expectedForAna);
    });
  });

  it('avisa os outros da sala que a Pessoa parou ao fechar a Conversa, sem avisar as abas dela', async () => {
    const { ana, beto, first } = await twoPeopleInTwoChannels();
    const anaSecondTab = await realtime.connectAs(ana.token);
    await realtime.openConversationOrFail(ana.socket, first.id);
    await realtime.openConversationOrFail(anaSecondTab, first.id);
    await realtime.openConversationOrFail(beto.socket, first.id);
    const betoReceived = realtime.collectTyping(beto.socket);
    const anaSecondTabReceived = realtime.collectTyping(anaSecondTab);

    ana.socket.emit('conversation.close', { conversation_id: first.id });

    const anaPerson = { id: ana.person.id, name: 'Ana Souza' };
    await vi.waitFor(() =>
      expect(betoReceived).toEqual([
        { type: 'typing.stop', conversation_id: first.id, person: anaPerson },
      ]),
    );
    emitTyping(beto.socket, 'typing.start', first.id);
    await vi.waitFor(() => expect(anaSecondTabReceived.length).toBeGreaterThan(0));
    expect(anaSecondTabReceived.map((event) => event.type)).toEqual([
      'typing.start',
    ]);
  });

  it('avisa os outros da sala anterior que a Pessoa parou ao abrir outra Conversa', async () => {
    const { ana, beto, first, second } = await twoPeopleInTwoChannels();
    await realtime.openConversationOrFail(ana.socket, first.id);
    await realtime.openConversationOrFail(beto.socket, first.id);
    const betoReceived = realtime.collectTyping(beto.socket);

    await realtime.openConversation(ana.socket, second.id);

    await vi.waitFor(() =>
      expect(betoReceived).toEqual([
        {
          type: 'typing.stop',
          conversation_id: first.id,
          person: { id: ana.person.id, name: 'Ana Souza' },
        },
      ]),
    );
  });

  it('fica só na Conversa do último pedido quando a conferência do anterior termina depois', async () => {
    const { ana, beto, first, second } = await twoPeopleInTwoChannels();
    const betoSecondTab = await realtime.connectAs(beto.token);
    await realtime.openConversationOrFail(beto.socket, first.id);
    await realtime.openConversationOrFail(betoSecondTab, second.id);
    const anaReceived = realtime.collectTyping(ana.socket);
    realtime.delayMembershipCheck(first.id, 300);

    const [slowAck, fastAck] = await Promise.all([
      realtime.openConversation(ana.socket, first.id),
      realtime.openConversation(ana.socket, second.id),
    ]);

    emitTyping(beto.socket, 'typing.start', first.id);
    emitTyping(betoSecondTab, 'typing.start', second.id);
    expect([slowAck, fastAck]).toEqual([{ ok: true }, { ok: true }]);
    await vi.waitFor(() => expect(anaReceived.length).toBeGreaterThan(0));
    expect(anaReceived.map((event) => event.conversation_id)).toEqual([
      second.id,
    ]);
  });

  it('não repassa o digitando com o id de uma Conversa que não é a da sala do socket', async () => {
    const { ana, beto, first, second } = await twoPeopleInTwoChannels();
    await realtime.openConversationOrFail(ana.socket, first.id);
    await realtime.openConversationOrFail(beto.socket, second.id);
    const betoReceived = realtime.collectTyping(beto.socket);

    emitTyping(ana.socket, 'typing.start', second.id);

    // A abertura confirmada, na mesma conexão, garante que o aviso anterior já foi tratado.
    await realtime.openConversationOrFail(ana.socket, second.id);
    emitTyping(ana.socket, 'typing.stop', second.id);
    await vi.waitFor(() => expect(betoReceived.length).toBeGreaterThan(0));
    expect(betoReceived.map((event) => event.type)).toEqual(['typing.stop']);
  });

  it('ignora o digitando de quem não abriu a Conversa', async () => {
    const { ana, beto, first } = await twoPeopleInTwoChannels();
    await realtime.openConversationOrFail(beto.socket, first.id);
    const betoReceived = realtime.collectTyping(beto.socket);

    emitTyping(ana.socket, 'typing.start', first.id);

    // A abertura confirmada, na mesma conexão, garante que o aviso anterior já foi tratado.
    await realtime.openConversationOrFail(ana.socket, first.id);
    emitTyping(ana.socket, 'typing.stop', first.id);
    await vi.waitFor(() => expect(betoReceived.length).toBeGreaterThan(0));
    expect(betoReceived.map((event) => event.type)).toEqual(['typing.stop']);
  });
});
