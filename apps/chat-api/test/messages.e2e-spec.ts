import type { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { authRoutes } from './support/auth-routes.js';
import { conversationRoutes } from './support/conversation-routes.js';
import { createTestApp } from './support/create-test-app.js';

describe('Mensagens', () => {
  let app: INestApplication;
  let auth: ReturnType<typeof authRoutes>;
  let channels: ReturnType<typeof conversationRoutes>;

  beforeAll(async () => {
    app = await createTestApp();
    auth = authRoutes(app);
    channels = conversationRoutes(app);
  });

  afterAll(async () => {
    await app.close();
  });

  /** Grava `count` Mensagens seguidas, da mais antiga à mais nova, e devolve os ids nessa ordem. */
  function seedHistory(channelId: string, authorId: string, count: number) {
    const start = Date.now() - 24 * 3_600_000;
    return channels.insertMessages(
      channelId,
      Array.from({ length: count }, (_, index) => ({
        authorId,
        body: `mensagem ${index + 1}`,
        at: new Date(start + index * 1000),
      })),
    );
  }

  function messageIds(body: { messages: { id: string }[] }): string[] {
    return body.messages.map((message) => message.id);
  }

  async function signIn() {
    const person = await auth.createPerson({ name: 'Ana Souza' });
    const { token } = await auth.login(person.email, person.password);
    return { person, cookie: auth.cookieFor(token) };
  }

  describe('GET /v1/conversations/:id/messages', () => {
    it('devolve a página mais recente em ordem cronológica, com has_more', async () => {
      const { person, cookie } = await signIn();
      const channel = await channels.createChannel();
      const start = Date.now() - 3_600_000;
      const seeded = Array.from({ length: 52 }, (_, index) => ({
        authorId: person.id,
        body: `mensagem ${index + 1}`,
        at: new Date(start + index * 1000),
      }));
      await channels.insertMessages(channel.id, seeded);

      const response = await request(app.getHttpServer())
        .get(`/v1/conversations/${channel.id}/messages`)
        .set('Cookie', cookie);

      const bodies = (response.body.messages as { body: string }[]).map(
        (message) => message.body,
      );
      expect(response.status).toBe(200);
      expect(response.body.has_more).toBe(true);
      expect(bodies).toHaveLength(50);
      expect(bodies[0]).toBe('mensagem 3');
      expect(bodies[49]).toBe('mensagem 52');
      expect(response.body.messages[0]).toEqual({
        id: expect.any(String),
        conversation_id: channel.id,
        client_id: expect.any(String),
        author: { id: person.id, name: 'Ana Souza' },
        body: 'mensagem 3',
        created_at: expect.any(String),
      });
    });

    it('devolve has_more falso quando o histórico cabe numa página', async () => {
      const { person, cookie } = await signIn();
      const channel = await channels.createChannel();
      await channels.insertMessages(channel.id, [
        { authorId: person.id, body: 'única' },
      ]);

      const response = await request(app.getHttpServer())
        .get(`/v1/conversations/${channel.id}/messages`)
        .set('Cookie', cookie);

      expect(response.body.has_more).toBe(false);
      expect(response.body.messages).toHaveLength(1);
    });

    it('devolve as Mensagens anteriores a before, em ordem cronológica', async () => {
      const { person, cookie } = await signIn();
      const channel = await channels.createChannel();
      const ids = await seedHistory(channel.id, person.id, 30);

      const response = await request(app.getHttpServer())
        .get(`/v1/conversations/${channel.id}/messages`)
        .query({ before: ids[20], limit: 5 })
        .set('Cookie', cookie);

      expect(response.status).toBe(200);
      expect(messageIds(response.body)).toEqual(ids.slice(15, 20));
      expect(response.body.has_more).toBe(true);
    });

    it('respeita o limit pedido', async () => {
      const { person, cookie } = await signIn();
      const channel = await channels.createChannel();
      await seedHistory(channel.id, person.id, 10);

      const response = await request(app.getHttpServer())
        .get(`/v1/conversations/${channel.id}/messages`)
        .query({ limit: 3 })
        .set('Cookie', cookie);

      expect(response.body.messages).toHaveLength(3);
      expect(response.body.has_more).toBe(true);
    });

    it('recusa before ou limit inválidos com validation_failed', async () => {
      const { cookie } = await signIn();
      const channel = await channels.createChannel();
      const get = (query: Record<string, string>) =>
        request(app.getHttpServer())
          .get(`/v1/conversations/${channel.id}/messages`)
          .query(query)
          .set('Cookie', cookie);

      const responses = await Promise.all([
        get({ before: 'nao-e-uuid' }),
        get({ limit: '0' }),
        get({ limit: '101' }),
        get({ limit: 'abc' }),
        get({ limit: '1.5' }),
      ]);

      for (const response of responses) {
        expect(response.status).toBe(400);
        expect(response.body.code).toBe('validation_failed');
      }
    });

    it('as páginas encadeadas cobrem o histórico inteiro sem repetir nem pular', async () => {
      const { person, cookie } = await signIn();
      const channel = await channels.createChannel();
      const ids = await seedHistory(channel.id, person.id, 25);
      const received: string[][] = [];
      const hasMore: boolean[] = [];

      let before: string | undefined;
      do {
        const response = await request(app.getHttpServer())
          .get(`/v1/conversations/${channel.id}/messages`)
          .query({ limit: 10, ...(before ? { before } : {}) })
          .set('Cookie', cookie);
        const page = messageIds(response.body);
        received.unshift(page);
        hasMore.push(response.body.has_more as boolean);
        before = page[0];
      } while (hasMore.at(-1));

      expect(received.flat()).toEqual(ids);
      expect(received.map((page) => page.length)).toEqual([5, 10, 10]);
      expect(hasMore).toEqual([true, true, false]);
    });

    it('usa o tamanho padrão e aceita o máximo', async () => {
      const { person, cookie } = await signIn();
      const channel = await channels.createChannel();
      await seedHistory(channel.id, person.id, 105);
      const get = (query: Record<string, string>) =>
        request(app.getHttpServer())
          .get(`/v1/conversations/${channel.id}/messages`)
          .query(query)
          .set('Cookie', cookie);

      const [byDefault, byMaximum] = await Promise.all([
        get({}),
        get({ limit: '100' }),
      ]);

      expect(byDefault.body.messages).toHaveLength(50);
      expect(byMaximum.body.messages).toHaveLength(100);
      expect(byMaximum.body.has_more).toBe(true);
    });

    it('responde 404 nas Mensagens de uma Conversa sem participação', async () => {
      const { person, cookie } = await signIn();
      const channel = await channels.createChannel();
      await channels.removeMember(channel.id, person.id);

      const response = await request(app.getHttpServer())
        .get(`/v1/conversations/${channel.id}/messages`)
        .set('Cookie', cookie);

      expect(response.status).toBe(404);
      expect(response.body.code).toBe('conversation_not_found');
    });

    it('responde 401 sem Sessão', async () => {
      const channel = await channels.createChannel();

      const response = await request(app.getHttpServer()).get(
        `/v1/conversations/${channel.id}/messages`,
      );

      expect(response.status).toBe(401);
    });
  });

  describe('POST /v1/conversations/:id/messages', () => {
    it('responde 201 e grava a Mensagem com a Pessoa da Sessão como autora', async () => {
      const { person, cookie } = await signIn();
      const channel = await channels.createChannel();
      const clientId = randomUUID();

      const response = await request(app.getHttpServer())
        .post(`/v1/conversations/${channel.id}/messages`)
        .set('Cookie', cookie)
        .send({ client_id: clientId, body: 'Olá, time' });

      const rows = await app
        .get(DataSource)
        .query<{ author_id: string; body: string }[]>(
          'SELECT author_id, body FROM messages WHERE client_id = $1',
          [clientId],
        );
      expect(response.status).toBe(201);
      expect(response.body.message).toEqual({
        id: expect.any(String),
        conversation_id: channel.id,
        client_id: clientId,
        author: { id: person.id, name: 'Ana Souza' },
        body: 'Olá, time',
        created_at: expect.any(String),
      });
      expect(rows).toEqual([{ author_id: person.id, body: 'Olá, time' }]);
    });

    it('remove os espaços e as quebras de linha das pontas', async () => {
      const { cookie } = await signIn();
      const channel = await channels.createChannel();

      const response = await request(app.getHttpServer())
        .post(`/v1/conversations/${channel.id}/messages`)
        .set('Cookie', cookie)
        .send({ client_id: randomUUID(), body: '  \n oi\ntudo bem \n ' });

      expect(response.status).toBe(201);
      expect(response.body.message.body).toBe('oi\ntudo bem');
    });

    it('aceita exatamente 4000 caracteres com emojis', async () => {
      const { cookie } = await signIn();
      const channel = await channels.createChannel();

      const response = await request(app.getHttpServer())
        .post(`/v1/conversations/${channel.id}/messages`)
        .set('Cookie', cookie)
        .send({ client_id: randomUUID(), body: '😀'.repeat(4000) });

      expect(response.status).toBe(201);
    });

    it('recusa 4001 caracteres com validation_failed', async () => {
      const { cookie } = await signIn();
      const channel = await channels.createChannel();

      const response = await request(app.getHttpServer())
        .post(`/v1/conversations/${channel.id}/messages`)
        .set('Cookie', cookie)
        .send({ client_id: randomUUID(), body: '😀'.repeat(4001) });

      expect(response.status).toBe(400);
      expect(response.body.code).toBe('validation_failed');
    });

    it('recusa texto vazio e só espaços com validation_failed', async () => {
      const { cookie } = await signIn();
      const channel = await channels.createChannel();

      const response = await request(app.getHttpServer())
        .post(`/v1/conversations/${channel.id}/messages`)
        .set('Cookie', cookie)
        .send({ client_id: randomUUID(), body: '   \n  ' });

      expect(response.status).toBe(400);
      expect(response.body.code).toBe('validation_failed');
    });

    it('o mesmo client_id devolve a Mensagem já gravada, sem gravar outra', async () => {
      const { person, cookie } = await signIn();
      const channel = await channels.createChannel();
      const clientId = randomUUID();
      const first = await request(app.getHttpServer())
        .post(`/v1/conversations/${channel.id}/messages`)
        .set('Cookie', cookie)
        .send({ client_id: clientId, body: 'Olá, time' });

      const response = await request(app.getHttpServer())
        .post(`/v1/conversations/${channel.id}/messages`)
        .set('Cookie', cookie)
        .send({ client_id: clientId, body: 'Outro texto, ignorado' });

      const rows = await app
        .get(DataSource)
        .query<{ id: string; body: string }[]>(
          'SELECT id, body FROM messages WHERE author_id = $1 AND client_id = $2',
          [person.id, clientId],
        );
      expect(response.status).toBe(201);
      expect(response.body.message).toEqual(first.body.message);
      expect(rows).toEqual([{ id: first.body.message.id, body: 'Olá, time' }]);
    });

    it('recusa o client_id já usado pelo autor em outra Conversa', async () => {
      const { cookie } = await signIn();
      const first = await channels.createChannel();
      const second = await channels.createChannel();
      const clientId = randomUUID();
      await request(app.getHttpServer())
        .post(`/v1/conversations/${first.id}/messages`)
        .set('Cookie', cookie)
        .send({ client_id: clientId, body: 'No primeiro Canal' })
        .expect(201);

      const response = await request(app.getHttpServer())
        .post(`/v1/conversations/${second.id}/messages`)
        .set('Cookie', cookie)
        .send({ client_id: clientId, body: 'No segundo Canal' });

      const rows = await app
        .get(DataSource)
        .query<unknown[]>('SELECT 1 FROM messages WHERE conversation_id = $1', [
          second.id,
        ]);
      expect(response.status).toBe(400);
      expect(response.body.code).toBe('validation_failed');
      expect(rows).toEqual([]);
    });

    it('dois envios simultâneos com o mesmo client_id gravam uma linha só', async () => {
      const { person, cookie } = await signIn();
      const channel = await channels.createChannel();
      const clientId = randomUUID();
      const send = () =>
        request(app.getHttpServer())
          .post(`/v1/conversations/${channel.id}/messages`)
          .set('Cookie', cookie)
          .send({ client_id: clientId, body: 'Olá, time' });

      const [first, second] = await Promise.all([send(), send()]);

      const rows = await app
        .get(DataSource)
        .query<{ id: string }[]>(
          'SELECT id FROM messages WHERE author_id = $1 AND client_id = $2',
          [person.id, clientId],
        );
      expect([first.status, second.status]).toEqual([201, 201]);
      expect(first.body.message.id).toBe(second.body.message.id);
      expect(rows).toHaveLength(1);
    });

    it('recusa client_id que não é uuid com validation_failed', async () => {
      const { cookie } = await signIn();
      const channel = await channels.createChannel();

      const response = await request(app.getHttpServer())
        .post(`/v1/conversations/${channel.id}/messages`)
        .set('Cookie', cookie)
        .send({ client_id: 'x', body: 'oi' });

      expect(response.status).toBe(400);
      expect(response.body.code).toBe('validation_failed');
    });

    it('responde 404 para a Pessoa sem participação', async () => {
      const { person, cookie } = await signIn();
      const channel = await channels.createChannel();
      await channels.removeMember(channel.id, person.id);

      const response = await request(app.getHttpServer())
        .post(`/v1/conversations/${channel.id}/messages`)
        .set('Cookie', cookie)
        .send({ client_id: randomUUID(), body: 'oi' });

      expect(response.status).toBe(404);
      expect(response.body.code).toBe('conversation_not_found');
    });

    it('responde 401 sem Sessão', async () => {
      const channel = await channels.createChannel();

      const response = await request(app.getHttpServer())
        .post(`/v1/conversations/${channel.id}/messages`)
        .send({ client_id: randomUUID(), body: 'oi' });

      expect(response.status).toBe(401);
    });
  });
});
