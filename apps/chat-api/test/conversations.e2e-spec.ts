import type { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { authRoutes } from './support/auth-routes.js';
import { conversationRoutes } from './support/conversation-routes.js';
import { createTestApp } from './support/create-test-app.js';
import { uniqueChannelName } from './support/unique-channel-name.js';

describe('Conversas', () => {
  let app: INestApplication;
  let auth: ReturnType<typeof authRoutes>;
  let channels: ReturnType<typeof conversationRoutes>;
  let dataSource: DataSource;

  beforeAll(async () => {
    app = await createTestApp();
    dataSource = app.get(DataSource);
    auth = authRoutes(app);
    channels = conversationRoutes(app);
  });

  afterAll(async () => {
    await app.close();
  });

  async function signIn() {
    const person = await auth.createPerson();
    const { token } = await auth.login(person.email, person.password);
    return { person, cookie: auth.cookieFor(token) };
  }

  describe('GET /v1/conversations', () => {
    it('lista só as Conversas de que a Pessoa é Membro, em ordem alfabética', async () => {
      const { person, cookie } = await signIn();
      const suffix = uniqueChannelName('x');
      const second = await channels.createChannel({ name: `b-${suffix}` });
      const first = await channels.createChannel({ name: `a-${suffix}` });
      const foreign = await channels.createChannel({ name: `c-${suffix}` });
      await channels.removeMember(foreign.id, person.id);

      const response = await request(app.getHttpServer())
        .get('/v1/conversations')
        .set('Cookie', cookie);

      const ids = (response.body.conversations as { id: string }[]).map(
        (conversation) => conversation.id,
      );
      expect(response.status).toBe(200);
      expect(ids).toContain(first.id);
      expect(ids).toContain(second.id);
      expect(ids).not.toContain(foreign.id);
      expect(ids.indexOf(first.id)).toBeLessThan(ids.indexOf(second.id));
    });

    it('lista em ordem alfabética do pt-BR', async () => {
      const { person, cookie } = await signIn();
      const tag = uniqueChannelName('o');
      const zebra = await channels.createChannel({ name: `${tag}-zebra` });
      const tree = await channels.createChannel({ name: `${tag}-árvore` });
      const bee = await channels.createChannel({ name: `${tag}-abelha` });
      const single = await channels.createChannel({ name: `${tag}-b` });
      // Maiúscula só entra direto no banco: a regra do nome a recusa.
      const abacoId = randomUUID();
      await dataSource.query(
        `INSERT INTO conversations (id, kind, name) VALUES ($1, 'public_channel', $2)`,
        [abacoId, `${tag}-Ábaco`],
      );
      await dataSource.query(
        `INSERT INTO conversation_members (id, conversation_id, person_id) VALUES ($1, $2, $3)`,
        [randomUUID(), abacoId, person.id],
      );

      const response = await request(app.getHttpServer())
        .get('/v1/conversations')
        .set('Cookie', cookie);

      const ours = new Set([zebra.id, tree.id, bee.id, single.id, abacoId]);
      const ids = (response.body.conversations as { id: string }[])
        .map((conversation) => conversation.id)
        .filter((id) => ours.has(id));
      expect(ids).toEqual([abacoId, bee.id, tree.id, single.id, zebra.id]);
    });

    it('a Conversa da lista traz a quantidade de Membros', async () => {
      const { cookie } = await signIn();
      await auth.createPerson();
      const channel = await channels.createChannel();
      const [{ total }] = await dataSource.query<{ total: string }[]>(
        'SELECT count(*) AS total FROM conversation_members WHERE conversation_id = $1',
        [channel.id],
      );

      const response = await request(app.getHttpServer())
        .get('/v1/conversations')
        .set('Cookie', cookie);

      const listed = (
        response.body.conversations as { id: string; member_count: number }[]
      ).find((conversation) => conversation.id === channel.id);
      expect(listed?.member_count).toBe(Number(total));
      expect(listed?.member_count).toBeGreaterThanOrEqual(2);
    });

    it('responde 401 sem Sessão', async () => {
      const response = await request(app.getHttpServer()).get(
        '/v1/conversations',
      );

      expect(response.status).toBe(401);
      expect(response.body.code).toBe('unauthenticated');
    });
  });

  describe('GET /v1/conversations/:id', () => {
    it('responde 200 com a Conversa para um Membro', async () => {
      const { cookie } = await signIn();
      const channel = await channels.createChannel({ topic: 'Avisos' });

      const response = await request(app.getHttpServer())
        .get(`/v1/conversations/${channel.id}`)
        .set('Cookie', cookie);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        conversation: {
          id: channel.id,
          kind: 'public_channel',
          name: channel.name,
          topic: 'Avisos',
          member_count: expect.any(Number),
        },
      });
      expect(response.body.conversation.member_count).toBeGreaterThanOrEqual(1);
    });

    it('a Conversa traz a quantidade de Membros', async () => {
      const { cookie } = await signIn();
      await auth.createPerson();
      const channel = await channels.createChannel();
      const [{ total }] = await dataSource.query<{ total: string }[]>(
        'SELECT count(*) AS total FROM conversation_members WHERE conversation_id = $1',
        [channel.id],
      );

      const response = await request(app.getHttpServer())
        .get(`/v1/conversations/${channel.id}`)
        .set('Cookie', cookie);

      expect(response.body.conversation.member_count).toBe(Number(total));
    });

    it('responde 404 para id inexistente, id malformado e Pessoa sem participação, com o mesmo corpo', async () => {
      const { person, cookie } = await signIn();
      const channel = await channels.createChannel();
      await channels.removeMember(channel.id, person.id);
      const get = (id: string) =>
        request(app.getHttpServer())
          .get(`/v1/conversations/${id}`)
          .set('Cookie', cookie);

      const [missing, malformed, foreign] = await Promise.all([
        get(randomUUID()),
        get('nao-e-um-uuid'),
        get(channel.id),
      ]);

      for (const response of [missing, malformed, foreign]) {
        expect(response.status).toBe(404);
        expect(response.body).toEqual({
          type: 'about:blank',
          title: 'Not Found',
          status: 404,
          detail: 'A Conversa não foi encontrada.',
          code: 'conversation_not_found',
        });
      }
    });

    it('responde 401 sem Sessão', async () => {
      const channel = await channels.createChannel();

      const response = await request(app.getHttpServer()).get(
        `/v1/conversations/${channel.id}`,
      );

      expect(response.status).toBe(401);
    });
  });
});
