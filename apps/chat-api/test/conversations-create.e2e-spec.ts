import type { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { authRoutes } from './support/auth-routes.js';
import { createTestApp } from './support/create-test-app.js';
import { uniqueChannelName } from './support/unique-channel-name.js';

describe('Criação de Canal público', () => {
  let app: INestApplication;
  let auth: ReturnType<typeof authRoutes>;
  let dataSource: DataSource;

  beforeAll(async () => {
    app = await createTestApp();
    auth = authRoutes(app);
    dataSource = app.get(DataSource);
  });

  afterAll(async () => {
    await app.close();
  });

  async function signIn() {
    const person = await auth.createPerson();
    const { token } = await auth.login(person.email, person.password);
    return { person, cookie: auth.cookieFor(token) };
  }

  function create(cookie: string, body: Record<string, unknown>) {
    return request(app.getHttpServer())
      .post('/v1/conversations')
      .set('Cookie', cookie)
      .send(body);
  }

  /** Atalho do Arrange: cria o Canal e falha sozinho se a resposta não for 201. */
  async function createOrFail(
    cookie: string,
    body: Record<string, unknown>,
  ): Promise<{ id: string; name: string }> {
    const response = await create(cookie, body).expect(201);
    return response.body.conversation as { id: string; name: string };
  }

  async function countByCreator(
    creatorId: string,
    clientId: string,
  ): Promise<number> {
    const rows = await dataSource.query<{ total: string }[]>(
      'SELECT count(*) AS total FROM conversations WHERE created_by = $1 AND client_id = $2',
      [creatorId, clientId],
    );
    return Number(rows[0].total);
  }

  it('cria o Canal público com todas as Pessoas como Membros', async () => {
    const { person, cookie } = await signIn();
    const other = await auth.createPerson();
    const name = uniqueChannelName();

    const response = await create(cookie, {
      kind: 'public_channel',
      name,
      topic: '  Avisos do time ',
      client_id: randomUUID(),
    });

    const members = await dataSource.query<{ person_id: string }[]>(
      'SELECT person_id FROM conversation_members WHERE conversation_id = $1',
      [response.body.conversation?.id],
    );
    const creators = await dataSource.query<{ created_by: string }[]>(
      'SELECT created_by FROM conversations WHERE id = $1',
      [response.body.conversation?.id],
    );
    const memberIds = members.map((member) => member.person_id);
    expect(response.status).toBe(201);
    expect(response.body.conversation).toEqual({
      id: expect.any(String),
      kind: 'public_channel',
      name,
      topic: 'Avisos do time',
      member_count: members.length,
    });
    expect(memberIds).toContain(person.id);
    expect(memberIds).toContain(other.id);
    expect(creators[0].created_by).toBe(person.id);
  });

  it('o reenvio com o mesmo client_id devolve o mesmo Canal, mesmo com outro nome', async () => {
    const { person, cookie } = await signIn();
    const clientId = randomUUID();
    const first = await createOrFail(cookie, {
      kind: 'public_channel',
      name: uniqueChannelName(),
      client_id: clientId,
    });

    const second = await create(cookie, {
      kind: 'public_channel',
      name: uniqueChannelName('outro'),
      topic: 'Outro Tópico',
      client_id: clientId,
    });

    expect(second.status).toBe(201);
    expect(second.body.conversation).toEqual({
      id: first.id,
      kind: 'public_channel',
      name: first.name,
      topic: null,
      member_count: expect.any(Number),
    });
    expect(await countByCreator(person.id, clientId)).toBe(1);
  });

  it('o mesmo client_id de outra Pessoa cria outro Canal', async () => {
    const first = await signIn();
    const second = await signIn();
    const clientId = randomUUID();
    const original = await createOrFail(first.cookie, {
      kind: 'public_channel',
      name: uniqueChannelName(),
      client_id: clientId,
    });

    const response = await create(second.cookie, {
      kind: 'public_channel',
      name: uniqueChannelName(),
      client_id: clientId,
    });

    expect(response.status).toBe(201);
    expect(response.body.conversation.id).not.toBe(original.id);
  });

  it('dois pedidos simultâneos com o mesmo client_id devolvem o mesmo Canal', async () => {
    const { person, cookie } = await signIn();
    const clientId = randomUUID();
    const body = {
      kind: 'public_channel',
      name: uniqueChannelName(),
      client_id: clientId,
    };

    const [first, second] = await Promise.all([
      create(cookie, body),
      create(cookie, body),
    ]);

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(second.body.conversation.id).toBe(first.body.conversation.id);
    expect(await countByCreator(person.id, clientId)).toBe(1);
  });

  it('dois pedidos simultâneos com o mesmo nome e client_id diferentes dão um 201 e um 409', async () => {
    const { cookie } = await signIn();
    const name = uniqueChannelName();

    const responses = await Promise.all([
      create(cookie, {
        kind: 'public_channel',
        name,
        client_id: randomUUID(),
      }),
      create(cookie, {
        kind: 'public_channel',
        name,
        client_id: randomUUID(),
      }),
    ]);

    expect(
      responses.map((response) => response.status).sort((a, b) => a - b),
    ).toEqual([201, 409]);
  });

  it('nome repetido responde 409 com o nome no detail', async () => {
    const { cookie } = await signIn();
    const name = uniqueChannelName();
    await createOrFail(cookie, {
      kind: 'public_channel',
      name,
      client_id: randomUUID(),
    });

    const response = await create(cookie, {
      kind: 'public_channel',
      name: name.normalize('NFD'),
      client_id: randomUUID(),
    });

    expect(response.status).toBe(409);
    expect(response.body.code).toBe('channel_name_taken');
    expect(response.body.detail).toBe(`Já existe um canal chamado #${name}.`);
  });

  it.each([
    ['nome com maiúscula', { name: 'Maiuscula' }],
    ['nome com espaço', { name: 'com espaco' }],
    ['nome vazio', { name: '' }],
    ['nome com 81 caracteres', { name: 'a'.repeat(81) }],
    ['Tópico com quebra de linha', { name: 'valido', topic: 'a\nb' }],
    ['Tópico com 251 caracteres', { name: 'valido', topic: 'a'.repeat(251) }],
    ['kind desconhecido', { kind: 'direct' }],
    ['kind ausente', { kind: undefined }],
    ['client_id que não é uuid', { client_id: 'nao-e-uuid' }],
  ])('responde 400 com %s', async (_case, overrides) => {
    const { cookie } = await signIn();
    const body = {
      kind: 'public_channel',
      name: uniqueChannelName(),
      client_id: randomUUID(),
      ...overrides,
    };

    const response = await create(cookie, body);

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('validation_failed');
  });

  it('responde 401 sem Sessão', async () => {
    const response = await request(app.getHttpServer())
      .post('/v1/conversations')
      .send({
        kind: 'public_channel',
        name: uniqueChannelName(),
        client_id: randomUUID(),
      });

    expect(response.status).toBe(401);
    expect(response.body.code).toBe('unauthenticated');
  });

  describe('Canal privado', () => {
    async function memberIdsOf(conversationId: string): Promise<string[]> {
      const rows = await dataSource.query<{ person_id: string }[]>(
        'SELECT person_id FROM conversation_members WHERE conversation_id = $1',
        [conversationId],
      );
      return rows.map((row) => row.person_id);
    }

    it('cria o Canal privado só com quem o criou', async () => {
      const { person, cookie } = await signIn();
      await auth.createPerson();
      const name = uniqueChannelName('privado');

      const response = await create(cookie, {
        kind: 'private_channel',
        name,
        topic: ' Só a diretoria ',
        client_id: randomUUID(),
      });

      const rows = await dataSource.query<
        { kind: string; name: string; created_by: string }[]
      >('SELECT kind, name, created_by FROM conversations WHERE id = $1', [
        response.body.conversation?.id,
      ]);
      expect(response.status).toBe(201);
      expect(response.body.conversation).toEqual({
        id: expect.any(String),
        kind: 'private_channel',
        name,
        topic: 'Só a diretoria',
        member_count: 1,
      });
      expect(rows).toEqual([
        { kind: 'private_channel', name, created_by: person.id },
      ]);
      expect(await memberIdsOf(response.body.conversation.id)).toEqual([
        person.id,
      ]);
    });

    it('o banco recusa Canal privado sem nome', async () => {
      const insert = dataSource.query(
        `INSERT INTO conversations (id, kind, name) VALUES ($1, 'private_channel', NULL)`,
        [randomUUID()],
      );

      await expect(insert).rejects.toThrow(/CK_conversations_channel_has_name/);
    });

    it('o reenvio do Canal privado devolve o mesmo Canal', async () => {
      const { person, cookie } = await signIn();
      const clientId = randomUUID();
      const first = await createOrFail(cookie, {
        kind: 'private_channel',
        name: uniqueChannelName('privado'),
        client_id: clientId,
      });

      const second = await create(cookie, {
        kind: 'private_channel',
        name: uniqueChannelName('outro'),
        client_id: clientId,
      });

      expect(second.status).toBe(201);
      expect(second.body.conversation).toEqual({
        id: first.id,
        kind: 'private_channel',
        name: first.name,
        topic: null,
        member_count: 1,
      });
      expect(await countByCreator(person.id, clientId)).toBe(1);
    });

    it('o nome de um Canal privado de que a Pessoa não é Membro responde 409', async () => {
      const owner = await signIn();
      const other = await signIn();
      const name = uniqueChannelName('privado');
      await createOrFail(owner.cookie, {
        kind: 'private_channel',
        name,
        client_id: randomUUID(),
      });

      const response = await create(other.cookie, {
        kind: 'public_channel',
        name,
        client_id: randomUUID(),
      });

      expect(response.status).toBe(409);
      expect(response.body.code).toBe('channel_name_taken');
    });

    it('o Canal privado com o nome de um público responde 409', async () => {
      const { cookie } = await signIn();
      const name = uniqueChannelName();
      await createOrFail(cookie, {
        kind: 'public_channel',
        name,
        client_id: randomUUID(),
      });

      const response = await create(cookie, {
        kind: 'private_channel',
        name,
        client_id: randomUUID(),
      });

      expect(response.status).toBe(409);
      expect(response.body.code).toBe('channel_name_taken');
    });

    /** Um Canal privado do dono e uma Pessoa de fora, ambos com Sessão. */
    async function privateChannelWithOutsider() {
      const owner = await signIn();
      const outsider = await signIn();
      const channel = await createOrFail(owner.cookie, {
        kind: 'private_channel',
        name: uniqueChannelName('privado'),
        client_id: randomUUID(),
      });
      return { channel, outsider };
    }

    it('quem não é Membro não vê o Canal privado na lista', async () => {
      const { channel, outsider } = await privateChannelWithOutsider();

      const response = await request(app.getHttpServer())
        .get('/v1/conversations')
        .set('Cookie', outsider.cookie);

      const listedIds = (response.body.conversations as { id: string }[]).map(
        (conversation) => conversation.id,
      );
      expect(response.status).toBe(200);
      expect(listedIds).not.toContain(channel.id);
    });

    it.each([
      [
        'a Conversa por id',
        (id: string, cookie: string) =>
          request(app.getHttpServer())
            .get(`/v1/conversations/${id}`)
            .set('Cookie', cookie),
      ],
      [
        'o histórico',
        (id: string, cookie: string) =>
          request(app.getHttpServer())
            .get(`/v1/conversations/${id}/messages`)
            .set('Cookie', cookie),
      ],
      [
        'o envio de Mensagem',
        (id: string, cookie: string) =>
          request(app.getHttpServer())
            .post(`/v1/conversations/${id}/messages`)
            .set('Cookie', cookie)
            .send({ client_id: randomUUID(), body: 'oi' }),
      ],
    ])(
      'quem não é Membro recebe, em %s, o mesmo 404 de uma Conversa inexistente',
      async (_route, call) => {
        const { channel, outsider } = await privateChannelWithOutsider();
        const missing = await call(randomUUID(), outsider.cookie);

        const response = await call(channel.id, outsider.cookie);

        expect(response.status).toBe(404);
        expect(response.body.code).toBe('conversation_not_found');
        expect(response.body).toEqual(missing.body);
      },
    );
  });
});
