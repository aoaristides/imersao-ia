import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { authRoutes } from './support/auth-routes.js';
import { createTestApp } from './support/create-test-app.js';
import { membershipRoutes } from './support/membership-routes.js';

describe('Membros da Conversa', () => {
  let app: INestApplication;
  let auth: ReturnType<typeof authRoutes>;
  let memberships: ReturnType<typeof membershipRoutes>;

  beforeAll(async () => {
    app = await createTestApp();
    auth = authRoutes(app);
    memberships = membershipRoutes(app);
  });

  afterAll(async () => {
    await app.close();
  });

  function listMembers(cookie: string, channelId: string) {
    return request(app.getHttpServer())
      .get(`/v1/conversations/${channelId}/members`)
      .set('Cookie', cookie);
  }

  it('devolve os Membros em ordem alfabética', async () => {
    const owner = await memberships.signIn({ name: 'Zélia Teste' });
    const channel = await memberships.createPrivateChannel(owner.cookie);
    const accented = await auth.createPerson({ name: 'Ágata Teste' });
    const plain = await auth.createPerson({ name: 'Bruno Teste' });
    await memberships.addMembers(owner.cookie, channel.id, [
      plain.id,
      accented.id,
    ]);

    const response = await listMembers(owner.cookie, channel.id);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      members: [
        { id: accented.id, name: 'Ágata Teste' },
        { id: plain.id, name: 'Bruno Teste' },
        { id: owner.person.id, name: 'Zélia Teste' },
      ],
    });
  });

  it('responde 404 para quem não é Membro', async () => {
    const owner = await memberships.signIn();
    const channel = await memberships.createPrivateChannel(owner.cookie);
    const outsider = await memberships.signIn();

    const response = await listMembers(outsider.cookie, channel.id);

    expect(response.status).toBe(404);
    expect(response.body.code).toBe('conversation_not_found');
  });

  it('responde 401 sem Sessão', async () => {
    const owner = await memberships.signIn();
    const channel = await memberships.createPrivateChannel(owner.cookie);

    const response = await request(app.getHttpServer()).get(
      `/v1/conversations/${channel.id}/members`,
    );

    expect(response.status).toBe(401);
  });
});
